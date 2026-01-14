
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Deck, Word, AppStats, UserProfile, AIAdvice, AIMode } from "../types";
import { getApiKey } from "./storage";

// Helper to generate a unique ID
const generateId = () => Math.random().toString(36).substr(2, 9);

// Helper for retry logic
const retryWithBackoff = async <T>(fn: () => Promise<T>, retries = 3, baseDelay = 1000): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    if (retries <= 0) throw error;
    
    const msg = (error?.message || error?.toString() || "").toLowerCase();
    
    // CRITICAL: Do not retry on hard quota/billing errors to avoid spamming the API
    if (msg.includes("quota") || msg.includes("billing") || msg.includes("plan")) {
        throw error;
    }

    // Check for transient errors
    const isRetryable = 
        msg.includes("unavailable") || 
        msg.includes("network error") || 
        msg.includes("failed to fetch") || 
        msg.includes("fetch") || 
        msg.includes("503") ||
        msg.includes("504") || 
        msg.includes("429") || 
        msg.includes("overloaded") || 
        msg.includes("internal server error") ||
        msg.includes("resource_exhausted");

    if (isRetryable) {
      console.warn(`Retrying AI request... Attempts left: ${retries}. Error: ${msg}`);
      await new Promise(resolve => setTimeout(resolve, baseDelay));
      return retryWithBackoff(fn, retries - 1, baseDelay * 2);
    }
    
    throw error;
  }
};

export const generateDeck = async (topic: string, level: string = 'A1', mode: AIMode = 'WORDS'): Promise<Deck> => {
  const apiKey = getApiKey();
  
  if (!apiKey) {
    throw new Error("API Key missing. Please set your Gemini API Key in the Profile settings.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-3-flash-preview"; 

  let prompt = "";
  let responseSchema: any = {};

  // Common Schema Parts
  const wordsSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        en: { type: Type.STRING },
        ar: { type: Type.STRING }
      },
      required: ["en", "ar"]
    }
  };

  if (mode === 'GRAMMAR') {
    prompt = `You are an expert English Grammar Teacher and Linguist.
    Task: Create a highly structured, high-quality grammar lesson on "${topic}".
    Target Level: ${level}.
    
    CRITICAL INSTRUCTION: All EXPLANATIONS must be in ARABIC. All EXAMPLES must be in ENGLISH.

    Strict Content Requirements:
    1. Title: The official English grammar rule name.
    2. Explanation (ARABIC): 
       - Start with a clear Definition.
       - Explain "When to use it".
       - Explain "When NOT to use it".
       - Be progressive: simple concepts first, then details.
    3. Structure: Show sentence formation for Affirmative, Negative, and Question forms.
    4. Examples: Provide exactly 10 high-quality sentences. 
       - Mix Affirmative, Negative, and Questions.
       - Use real-life, daily situations (work, friends, travel).
    5. Dialogue: A natural, realistic conversation (8-10 lines).
       - Context: Daily life (Coffee shop, office, calling a friend).
       - Tone: Casual/Professional (appropriate to context).
       - IMPORTANT: Enclose the specific verbs/words that apply the grammar rule in brackets []. 
         Example: "I [was waiting] for the bus when it [started] raining."
    6. CommonMistakes: Identify 3 frequent errors learners make.
       - Provide the WRONG sentence.
       - Provide the CORRECT sentence.
       - Explain WHY in Arabic (short and clear).
    7. PracticeText: A short story (1 paragraph) in PURE ENGLISH applying the rule.
    8. Exercises: 8 multiple-choice questions adapted to Level ${level}.
    9. Words: Extract 5 useful words from the lesson.
    `;

    responseSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        explanation: { type: Type.STRING },
        structure: {
          type: Type.OBJECT,
          properties: {
            affirmative: { type: Type.STRING },
            negative: { type: Type.STRING },
            question: { type: Type.STRING }
          },
          required: ["affirmative", "negative", "question"]
        },
        examples: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        },
        dialogue: { type: Type.STRING },
        practiceText: { type: Type.STRING },
        commonMistakes: { 
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
                wrong: { type: Type.STRING },
                correct: { type: Type.STRING },
                explanation: { type: Type.STRING }
            },
            required: ["wrong", "correct", "explanation"]
          }
        },
        exercises: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ["question", "options", "correctAnswer", "explanation"]
          }
        },
        words: wordsSchema
      },
      required: ["title", "explanation", "structure", "examples", "dialogue", "practiceText", "commonMistakes", "exercises", "words"]
    };

  } else if (mode === 'TEXTS') {
    prompt = `You are a professional creative writer for English learners.
    Task: Write a short story or article about "${topic}".
    Target Level: ${level}.
    
    STRICT RULES:
    1. WRITE ONLY IN ENGLISH. 
    2. DO NOT include grammar explanations, rules, or translations in the text.
    3. The text must be a cohesive story, article, or dialogue for reading practice.
    4. Ensure the vocabulary fits the target level.
    5. Title must be engaging.
    6. Context = The full story/article text.
    7. Words = 10 key vocabulary words with Arabic translation.
    `;

    responseSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        context: { type: Type.STRING },
        words: wordsSchema
      },
      required: ["title", "context", "words"]
    };

  } else {
    // WORDS Mode (Default)
    prompt = `You are a vocabulary expert.
    Task: Generate a high-frequency vocabulary list for "${topic}".
    Target Level: ${level}.
    
    Strict Output Requirements:
    1. Title: Topic Title.
    2. Context: A short paragraph (3 sentences) in English using these words naturally.
    3. Words: EXACTLY 10-15 words. Include Arabic translation. Prioritize daily usage.
    `;

    responseSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        context: { type: Type.STRING },
        words: wordsSchema
      },
      required: ["title", "context", "words"]
    };
  }

  try {
    const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    }));

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const data = JSON.parse(text);

    const words: Word[] = data.words.map((w: any) => ({
      id: generateId(),
      en: w.en,
      ar: w.ar,
      attempts: 0,
      correct: 0,
      lastReviewed: 0,
      nextReview: 0,
      streak: 0,
      masteryScore: 0
    }));

    // Construct the Deck
    const deck: Deck = {
      id: generateId(),
      title: data.title,
      topic: topic,
      type: mode === 'GRAMMAR' ? 'grammar' : (mode === 'TEXTS' ? 'text' : 'vocabulary'),
      context: mode === 'GRAMMAR' 
        ? `${data.practiceText}` // Store practice text in context
        : data.context,
      words: words,
      createdAt: Date.now(),
      lastTrained: 0,
      grammar: mode === 'GRAMMAR' ? {
        ruleName: data.title,
        explanation: data.explanation,
        structure: data.structure,
        examples: data.examples || [],
        dialogue: data.dialogue,
        practiceText: data.practiceText || data.context || "",
        commonMistakes: data.commonMistakes || [],
        exercises: data.exercises || []
      } : undefined
    };

    return deck;
  } catch (error) {
    console.error("AI Generation Error:", error);
    throw error;
  }
};

export const generateStudentAdvice = async (stats: AppStats, profile: UserProfile): Promise<AIAdvice> => {
  const apiKey = getApiKey();
  if (!apiKey) return { english: "Please add API key to get advice.", arabic: "يرجى إضافة مفتاح API للحصول على نصائح.", timestamp: Date.now() };

  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-3-flash-preview";

  const prompt = `You are a motivating English teacher. 
  Student Profile: 
  - Level: ${profile.proficiencyLevel}
  - Words Learned: ${stats.totalWordsLearned}
  - Streak: ${stats.streakDays} days
  - Average Accuracy: ${Math.round(stats.averageAccuracy * 100)}%
  
  Give a short, powerful piece of advice (max 2 sentences) in English, and its Arabic translation. 
  Focus on their specific stats.
  `;

  try {
    const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            english: { type: Type.STRING },
            arabic: { type: Type.STRING }
          },
          required: ["english", "arabic"]
        }
      }
    }));

    const data = JSON.parse(response.text || '{}');
    return {
      english: data.english || "Keep pushing forward!",
      arabic: data.arabic || "استمر في التقدم!",
      timestamp: Date.now()
    };
  } catch (e) {
    console.error("Advice Error", e);
    return { english: "Stay consistent!", arabic: "استمر بانتظام!", timestamp: Date.now() };
  }
};

export const translateWordInContext = async (word: string, fullText: string): Promise<string> => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("No API Key");
  const ai = new GoogleGenAI({ apiKey });
  
  // We use a small, fast model for quick translation
  const modelId = "gemini-3-flash-preview";

  const prompt = `Translate the English word "${word}" into Arabic based on its meaning in this text: "${fullText}". 
  Output ONLY the Arabic word. No explanations.`;

  try {
      const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
          model: modelId,
          contents: prompt,
      }));
      return response.text?.trim() || "";
  } catch (e) {
      console.error("Translation Error", e);
      return "";
  }
};

export const preLoadTranslations = async (text: string): Promise<Record<string, string>> => {
  const apiKey = getApiKey();
  if (!apiKey) return {};
  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-3-flash-preview";

  // Prompt logic: extract key words and translate them in bulk.
  const prompt = `
  Analyze this English text: "${text}".
  Identify all distinct vocabulary words (exclude very basic articles/pronouns unless critical).
  Return a list of JSON objects where 'en' is the English word and 'ar' is the Arabic translation.
  `;

  try {
    const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        // Use an array schema to avoid empty object property error
        responseSchema: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    en: { type: Type.STRING },
                    ar: { type: Type.STRING }
                },
                required: ["en", "ar"]
            }
        }
      }
    }));

    if (response.text) {
        const list = JSON.parse(response.text) as {en: string, ar: string}[];
        const map: Record<string, string> = {};
        if (Array.isArray(list)) {
            list.forEach(item => {
                if (item.en && item.ar) {
                    map[item.en.toLowerCase().trim()] = item.ar;
                }
            });
        }
        return map;
    }
    return {};
  } catch (e: any) {
    // Only log warn if it's a quota issue to reduce noise
    if (e?.message?.includes('429') || e?.message?.includes('quota')) {
        console.warn("Background Translation skipped: Quota Limit");
    } else {
        console.error("Background Translation Error", e);
    }
    return {};
  }
};
