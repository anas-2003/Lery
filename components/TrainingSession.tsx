
import React, { useState, useEffect, useRef } from 'react';
import { Deck, Word, TrainingSession as TSession } from '../types';
import { updateDeckWords, logSession, addXP } from '../services/storage';
import { X, Check, Volume2 } from 'lucide-react';

interface Props {
  deck: Deck;
  onClose: () => void;
}

function shuffle<T>(array: T[]): T[] {
  return [...array].sort(() => Math.random() - 0.5);
}

const speak = (text: string) => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.85; 
    window.speechSynthesis.speak(utterance);
  }
};

type CardItem = {
  id: string;
  content: string;
  type: 'en' | 'ar';
};

const BATCH_SIZE = 6; 

const TrainingSession: React.FC<Props> = ({ deck, onClose }) => {
  const [pool, setPool] = useState<Word[]>([]);
  const [leftCards, setLeftCards] = useState<CardItem[]>([]);
  const [rightCards, setRightCards] = useState<CardItem[]>([]);
  const [selectedEn, setSelectedEn] = useState<string | null>(null);
  const [selectedAr, setSelectedAr] = useState<string | null>(null);
  const [matches, setMatches] = useState<Set<string>>(new Set());
  const [errorCardId, setErrorCardId] = useState<string | null>(null); 
  const [progress, setProgress] = useState(0);
  const [totalGoal, setTotalGoal] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const startTime = useRef(Date.now());
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    const sessionWords = shuffle<Word>(deck.words).slice(0, 20);
    setTotalGoal(sessionWords.length);
    const initialBatch = sessionWords.slice(0, BATCH_SIZE);
    const remainingPool = sessionWords.slice(BATCH_SIZE);
    setPool(remainingPool);
    setupGrid(initialBatch);
  }, [deck.words]);

  const setupGrid = (words: Word[]) => {
    const enItems: CardItem[] = words.map(w => ({ id: w.id, content: w.en, type: 'en' }));
    const arItems: CardItem[] = words.map(w => ({ id: w.id, content: w.ar, type: 'ar' }));
    setLeftCards(shuffle<CardItem>(enItems));
    setRightCards(shuffle<CardItem>(arItems));
  };

  const handleCardTap = (card: CardItem) => {
    if (matches.has(card.id)) return;

    if (card.type === 'en') {
      speak(card.content);
      setSelectedEn(selectedEn === card.id ? null : card.id);
      if (selectedAr) checkMatch(card.id, selectedAr, card.id);
    } else {
      setSelectedAr(selectedAr === card.id ? null : card.id);
      if (selectedEn) checkMatch(selectedEn, card.id, card.id);
    }
  };

  const checkMatch = (enId: string, arId: string, clickedId: string) => {
    if (enId === arId) {
        handleCorrectMatch(enId);
    } else {
        handleIncorrectMatch(clickedId);
    }
  };

  const handleCorrectMatch = (matchedId: string) => {
    setMatches(prev => new Set(prev).add(matchedId));
    setProgress(prev => prev + 1);
    setSelectedEn(null);
    setSelectedAr(null);

    setTimeout(() => {
        setLeftCards(prev => prev.filter(c => c.id !== matchedId));
        setRightCards(prev => prev.filter(c => c.id !== matchedId));

        if (pool.length > 0) {
            const nextWord = pool[0];
            const newEn: CardItem = { id: nextWord.id, content: nextWord.en, type: 'en' };
            const newAr: CardItem = { id: nextWord.id, content: nextWord.ar, type: 'ar' };
            setLeftCards(prev => shuffle<CardItem>([...prev, newEn]));
            setRightCards(prev => shuffle<CardItem>([...prev, newAr]));
            setPool(prev => prev.slice(1));
        }

        if (matches.size + 1 >= totalGoal) {
            finishSession();
        }
    }, 150);
  };

  const handleIncorrectMatch = (clickedId: string) => {
    setMistakes(prev => prev + 1);
    setErrorCardId(clickedId);
    
    // PENALTY: Subtract XP immediately for mistake
    addXP(-2);

    // Immediate reset of selection state
    setSelectedEn(null);
    setSelectedAr(null);
    
    setTimeout(() => {
        setErrorCardId(null);
    }, 600);
  };

  const finishSession = () => {
    const totalAttempts = totalGoal + mistakes;
    const accuracy = totalGoal / (totalAttempts || 1);
    setIsFinished(true);

    const session: TSession = {
        id: Math.random().toString(),
        deckId: deck.id,
        startTime: startTime.current,
        endTime: Date.now(),
        wordsReviewCount: totalGoal,
        accuracy: accuracy
    };
    
    const updatedWords = deck.words.map(w => {
       if (matches.has(w.id)) {
           // Enforce ~33 reps for 100 mastery. Each session contributes +3
           const newMastery = Math.min(100, (w.masteryScore || 0) + 3);
           return { ...w, correct: w.correct + 1, attempts: w.attempts + 1, streak: w.streak + 1, masteryScore: newMastery };
       } else if (w.id === selectedEn) { // Was part of mistake
           return { ...w, attempts: w.attempts + 1, streak: 0 };
       }
       return w;
    });
    
    updateDeckWords(deck.id, updatedWords);
    logSession(session);
    
    // REWARD: +25 XP for completion
    addXP(25);
  };

  if (isFinished) {
    return (
        <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-300">
            <div className="relative mb-8">
                <div className="absolute inset-0 bg-cyan-400 blur-3xl opacity-20 rounded-full"></div>
                <div className="w-24 h-24 bg-navy-800 border-4 border-cyan-400 rounded-full flex items-center justify-center relative z-10 shadow-2xl">
                    <Check className="text-cyan-400" size={48} strokeWidth={3} />
                </div>
            </div>
            
            <h2 className="text-3xl font-bold mb-2 text-white tracking-tight">Legendary!</h2>
            <p className="text-gray-400 mb-8 text-lg">Training Complete. +25 XP</p>
            
            <button 
              onClick={onClose}
              className="w-full max-w-xs bg-cyan-400 text-navy-900 font-bold py-4 rounded-xl hover:bg-cyan-300 transition-colors shadow-lg shadow-cyan-400/20 active:scale-95"
            >
                Claim Rewards
            </button>
        </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col">
      <div className="h-14 px-4 flex items-center justify-between border-b border-navy-700 bg-navy-900/95 backdrop-blur z-20">
        <button onClick={onClose} className="p-2 -ml-2 text-gray-400 hover:text-white"><X size={28} /></button>
        <div className="flex-1 mx-4 max-w-xs">
          <div className="h-2 bg-navy-800 rounded-full overflow-hidden">
            <div className="h-full bg-yellow-400 transition-all duration-500 ease-out shadow-[0_0_10px_rgba(250,204,21,0.5)]" style={{ width: `${(progress / (totalGoal || 1)) * 100}%` }} />
          </div>
        </div>
        <div className="text-sm font-mono font-bold text-cyan-400 w-8 text-right">{progress}/{totalGoal}</div>
      </div>

      <div className="flex-1 flex gap-3 p-4 overflow-y-auto items-center justify-center max-w-2xl mx-auto w-full">
         <div className="flex-1 flex flex-col gap-3 h-full justify-center">
             {leftCards.map((card) => {
                 const isSelected = selectedEn === card.id;
                 const isError = errorCardId === card.id; // STRICT ERROR CHECK
                 return (
                     <button
                        key={`en-${card.id}`}
                        onClick={() => handleCardTap(card)}
                        className={`
                            h-28 w-full rounded-2xl flex items-center justify-center p-3 text-center text-xl font-bold transition-all duration-200 relative
                            ${isError 
                                ? 'bg-navy-800 border-2 border-red-500 text-red-500 z-20' 
                                : isSelected
                                  ? 'bg-navy-800 border-2 border-cyan-400 text-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.2)] z-10 scale-[1.03]'
                                  : 'bg-navy-800 border border-navy-700 text-white hover:bg-navy-750 active:scale-95'
                            }
                        `}
                     >
                         {card.content}
                         <Volume2 size={16} className="absolute top-2 left-2 opacity-30 text-gray-400" />
                     </button>
                 );
             })}
         </div>

         <div className="flex-1 flex flex-col gap-3 h-full justify-center">
             {rightCards.map((card) => {
                 const isSelected = selectedAr === card.id;
                 const isError = errorCardId === card.id; // STRICT ERROR CHECK
                 return (
                     <button
                        key={`ar-${card.id}`}
                        onClick={() => handleCardTap(card)}
                        className={`
                            h-28 w-full rounded-2xl flex items-center justify-center p-3 text-center text-xl font-sans font-bold transition-all duration-200 relative
                            ${isError 
                                ? 'bg-navy-800 border-2 border-red-500 text-red-500 z-20' 
                                : isSelected
                                  ? 'bg-navy-800 border-2 border-cyan-400 text-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.2)] z-10 scale-[1.03]'
                                  : 'bg-navy-800 border border-navy-700 text-white hover:bg-navy-750 active:scale-95'
                            }
                        `}
                     >
                         {card.content}
                     </button>
                 );
             })}
         </div>
      </div>
    </div>
  );
};

export default TrainingSession;
