
export interface Word {
  id: string;
  en: string;
  ar: string;
  attempts: number;
  correct: number;
  lastReviewed: number; // timestamp
  nextReview: number; // timestamp
  streak: number; // consecutive correct answers
  masteryScore: number; // 0-100, increases with practice
}

export type DeckType = 'vocabulary' | 'text' | 'grammar';

export interface GrammarExercise {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string; // Explanation in Arabic
}

export interface CommonMistake {
  wrong: string;
  correct: string;
  explanation: string;
}

export interface GrammarContent {
  ruleName: string;
  explanation: string;
  structure: {
    affirmative: string;
    negative: string;
    question: string;
  };
  examples: string[]; // List of 10+ examples
  dialogue: string;
  practiceText: string; // Full English text practicing the rule
  commonMistakes?: CommonMistake[]; 
  exercises: GrammarExercise[];
}

export interface Deck {
  id: string;
  title: string;
  topic: string; // The original topic prompt
  type: DeckType;
  context: string; // Used for stories or general context
  grammar?: GrammarContent; // Optional, only for grammar decks
  words: Word[];
  createdAt: number;
  lastTrained: number;
}

export interface TrainingSession {
  id: string;
  deckId: string;
  startTime: number;
  endTime: number;
  wordsReviewCount: number;
  accuracy: number; // 0-1
}

export interface AppStats {
  totalUsageTime: number; // in seconds
  totalWordsLearned: number; // words with masteryScore >= 100
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  averageAccuracy: number;
}

export type ProficiencyLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface AIAdvice {
  english: string;
  arabic: string;
  timestamp: number;
}

export interface VoiceSettings {
  name: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Aoede';
  gender: 'male' | 'female';
  speed: number; // 0.5 to 1.5
}

export interface UserProfile {
  username: string;
  xp: number;
  level: number;
  frameColor: string;
  streakFreeze: boolean;
  unlockedAchievements: string[]; // IDs of unlocked achievements
  proficiencyLevel: ProficiencyLevel;
  voiceSettings: VoiceSettings;
  aiAdvice?: AIAdvice;
  savedWords: string[]; // IDs of saved words
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  tier: 'bronze' | 'silver' | 'gold';
  icon: string;
}

export enum Tab {
  HOME = 'HOME',
  TEXTS = 'TEXTS',
  AI = 'AI',
  ANALYSIS = 'ANALYSIS',
  PROFILE = 'PROFILE',
}

export type AIMode = 'WORDS' | 'TEXTS' | 'GRAMMAR';

export type Screen = {
  name: Tab;
} | {
  name: 'TRAINING';
  deckId: string;
} | {
  name: 'TEXT_READER';
  deckId: string;
} | {
  name: 'GRAMMAR_VIEW';
  deckId: string;
} | {
  name: 'LIVE_CALL';
};
