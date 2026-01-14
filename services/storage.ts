
import { Deck, TrainingSession, AppStats, Word, UserProfile } from '../types';

const STORAGE_KEYS = {
  DECKS: 'lexiflow_decks',
  SESSIONS: 'lexiflow_sessions',
  STATS: 'lexiflow_stats',
  USER_PROFILE: 'lexiflow_user_profile',
  API_KEY: 'lexiflow_api_key', 
};

// --- API Key Management ---

export const getApiKey = (): string => {
  return localStorage.getItem(STORAGE_KEYS.API_KEY) || '';
};

export const saveApiKey = (key: string): void => {
  localStorage.setItem(STORAGE_KEYS.API_KEY, key);
};

// --- User Profile ---

export const getUserProfile = (): UserProfile => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    if (data) {
        const parsed = JSON.parse(data);
        if (!parsed.voiceSettings) {
            parsed.voiceSettings = { name: 'Kore', gender: 'female', speed: 1.0 };
        }
        return parsed;
    }
  } catch (e) {
    // ignore
  }
  return {
    username: 'Guest',
    xp: 0,
    level: 1,
    frameColor: 'cyan',
    streakFreeze: false,
    unlockedAchievements: [],
    proficiencyLevel: 'A1',
    voiceSettings: { name: 'Kore', gender: 'female', speed: 1.0 },
    savedWords: []
  };
};

export const saveUserProfile = (profile: UserProfile): void => {
  localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
};

export const addXP = (amount: number): UserProfile => {
  const profile = getUserProfile();
  profile.xp += amount;
  
  // Prevent negative XP
  if (profile.xp < 0) profile.xp = 0;

  // Simple level up logic: Level = 1 + floor(XP / 1000)
  profile.level = 1 + Math.floor(profile.xp / 1000);
  saveUserProfile(profile);
  return profile;
};

export const toggleSavedWord = (wordId: string): void => {
    const profile = getUserProfile();
    if (profile.savedWords.includes(wordId)) {
        profile.savedWords = profile.savedWords.filter(id => id !== wordId);
    } else {
        profile.savedWords.push(wordId);
    }
    saveUserProfile(profile);
};

// --- Decks ---

export const getDecks = (): Deck[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.DECKS);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error("Failed to load decks", e);
    return [];
  }
};

export const saveDeck = (deck: Deck): void => {
  const decks = getDecks();
  const index = decks.findIndex(d => d.id === deck.id);
  if (index >= 0) {
    decks[index] = deck;
  } else {
    decks.unshift(deck);
  }
  localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
};

export const deleteDeck = (deckId: string): void => {
  const decks = getDecks().filter(d => d.id !== deckId);
  localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
};

export const updateDeckWords = (deckId: string, updatedWords: Word[]): void => {
  const decks = getDecks();
  const deck = decks.find(d => d.id === deckId);
  if (deck) {
    deck.words = updatedWords;
    deck.lastTrained = Date.now();
    saveDeck(deck);
  }
};

export const getAllKnownWords = (): Record<string, string> => {
  const decks = getDecks();
  const map: Record<string, string> = {};
  
  // 1. Add Common Words
  const commonWords: Record<string, string> = {
    "the": "ال", "of": "من", "and": "و", "a": "أ", "to": "إلى", "in": "في",
    "is": "هو", "you": "أنت", "that": "ذلك", "it": "هو/هي", "he": "هو",
    "was": "كان", "for": "لـ", "on": "على", "are": "هم", "as": "مثل",
    "with": "مع", "his": "له", "they": "هم", "i": "أنا", "at": "في",
    "be": "كن", "this": "هذا", "have": "يملك", "from": "من", "or": "أو",
    "one": "واحد", "had": "كان لديه", "by": "بواسطة", "word": "كلمة",
    "but": "لكن", "not": "لا", "what": "ماذا", "all": "الكل", "were": "كانوا",
    "we": "نحن", "when": "متى", "your": "لك", "can": "يستطيع", "said": "قال",
    "there": "هناك", "use": "استخدم", "an": "أ", "each": "كل", "which": "الذي",
    "she": "هي", "do": "افعل", "how": "كيف", "their": "لهم", "if": "إذا",
    "will": "سوف", "up": "أعلى", "other": "آخر", "about": "عن", "out": "خارج",
    "many": "كثير", "then": "ثم", "them": "هم", "these": "هؤلاء", "so": "لذلك",
    "some": "بعض", "her": "لها", "would": "سوف", "make": "صنع", "like": "مثل",
    "him": "هو", "into": "إلى", "time": "وقت", "has": "لديه", "look": "انظر",
    "two": "اثنين", "more": "أكثر", "write": "اكتب", "go": "اذهب", "see": "انظر",
    "number": "رقم", "no": "لا", "way": "طريق", "could": "استطاع", "people": "ناس",
    "my": "لي", "than": "من", "first": "أول", "water": "ماء", "been": "كان",
    "call": "اتصل", "who": "من", "oil": "نفط", "its": "له", "now": "الآن",
    "find": "جد", "day": "يوم", "did": "فعل", "get": "احصل", "come": "تعال",
    "made": "صنع", "may": "ربما", "part": "جزء", "good": "جيد", "new": "جديد",
    "very": "جدا", "morning": "صباح", "night": "ليل", "thank": "شكرا",
    "please": "من فضلك", "sorry": "آسف", "yes": "نعم", "friend": "صديق",
    "school": "مدرسة", "work": "عمل", "house": "منزل", "car": "سيارة"
  };
  
  Object.assign(map, commonWords);

  decks.forEach(d => {
    d.words.forEach(w => {
        const cleanEn = w.en.toLowerCase().trim();
        if (!map[cleanEn]) {
            map[cleanEn] = w.ar;
        }
    });
  });

  return map;
};

// --- Sessions ---

export const getSessions = (): TrainingSession[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.SESSIONS);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
};

export const logSession = (session: TrainingSession): void => {
  const sessions = getSessions();
  sessions.push(session);
  localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  updateStats(session);
  
  // NOTE: Automatic XP addition removed from here. 
  // XP is now awarded explicitly in the components based on specific rules (25 for completion, 20 for 10 min call).
};

// --- Stats ---

export const getStats = (): AppStats => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.STATS);
    if (data) return JSON.parse(data);
  } catch (e) {
    // ignore
  }
  return {
    totalUsageTime: 0,
    totalWordsLearned: 0,
    streakDays: 0,
    lastActiveDate: '',
    averageAccuracy: 0,
  };
};

const updateStats = (session: TrainingSession) => {
  const stats = getStats();
  const durationSeconds = (session.endTime - session.startTime) / 1000;
  
  stats.totalUsageTime += durationSeconds;
  
  // Streak Logic
  const isEffectiveSession = session.wordsReviewCount >= 5 || durationSeconds > 60;

  if (isEffectiveSession) {
    const today = new Date().toISOString().split('T')[0];
    
    if (stats.lastActiveDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      if (stats.lastActiveDate === yesterday) {
        stats.streakDays += 1;
      } else {
        const profile = getUserProfile();
        if (profile.streakFreeze) {
            profile.streakFreeze = false;
            saveUserProfile(profile);
        } else {
            stats.streakDays = 1;
        }
      }
      stats.lastActiveDate = today;
    }
  }

  // Update Average Accuracy
  const sessions = getSessions();
  const totalAccuracy = sessions.reduce((acc, s) => acc + (s.accuracy || 0), 0);
  stats.averageAccuracy = sessions.length > 0 ? totalAccuracy / sessions.length : 0;

  // Recalculate learned words
  const decks = getDecks();
  let learnedCount = 0;
  decks.forEach(d => {
    d.words.forEach(w => {
      if (w.masteryScore >= 100) learnedCount++;
    });
  });
  stats.totalWordsLearned = learnedCount;

  localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
};

// --- Seed Data for Demo ---
export const seedDemoData = () => {
  if (getDecks().length === 0) {
    const demoDeck: Deck = {
      id: 'demo-1',
      title: 'Daily Essentials (A1)',
      topic: 'Daily Life',
      type: 'vocabulary',
      context: 'Hello! I wake up early every morning. I drink coffee and eat breakfast. Then I go to work by bus. It is important to be happy.',
      createdAt: Date.now(),
      lastTrained: 0,
      words: [
        { id: '1', en: 'Hello', ar: 'مرحبا', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 20 },
        { id: '2', en: 'Morning', ar: 'صباح', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '3', en: 'Coffee', ar: 'قهوة', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '4', en: 'Breakfast', ar: 'فطور', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '5', en: 'Work', ar: 'عمل', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '6', en: 'Bus', ar: 'حافلة', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '7', en: 'Happy', ar: 'سعيد', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '8', en: 'Important', ar: 'مهم', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '9', en: 'Water', ar: 'ماء', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '10', en: 'Food', ar: 'طعام', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '11', en: 'Sleep', ar: 'نوم', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 },
        { id: '12', en: 'Family', ar: 'عائلة', attempts: 0, correct: 0, lastReviewed: 0, nextReview: 0, streak: 0, masteryScore: 0 }
      ]
    };
    saveDeck(demoDeck);
  }
};
