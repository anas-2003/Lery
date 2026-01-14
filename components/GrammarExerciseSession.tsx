
import React, { useState, useRef, useEffect } from 'react';
import { GrammarExercise, TrainingSession } from '../types';
import { logSession, addXP } from '../services/storage';
import { Check, X, ArrowRight, Award } from 'lucide-react';

interface Props {
  exercises: GrammarExercise[];
  deckId: string;
  onComplete: () => void;
  onClose: () => void;
}

const GrammarExerciseSession: React.FC<Props> = ({ exercises, deckId, onComplete, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const startTimeRef = useRef(Date.now());

  const currentExercise = exercises[currentIndex];
  const progress = ((currentIndex) / exercises.length) * 100;

  const handleLog = () => {
      const endTime = Date.now();
      const session: TrainingSession = {
          id: Math.random().toString(),
          deckId: deckId,
          startTime: startTimeRef.current,
          endTime: endTime,
          wordsReviewCount: exercises.length, // approximate intensity
          accuracy: score / exercises.length
      };
      logSession(session);
      
      // REWARD: +25 XP for completion
      addXP(25);
  };

  const handleOptionSelect = (option: string) => {
    if (selectedOption) return; // Prevent changing answer
    
    setSelectedOption(option);
    const correct = option === currentExercise.correctAnswer;
    setIsCorrect(correct);
    
    if (correct) {
      setScore(s => s + 1);
      // Auto advance if correct after short delay
      setTimeout(() => {
         handleNext();
      }, 1200);
    } else {
      // PENALTY: Subtract XP for mistake
      addXP(-2);
    }
  };

  const handleNext = () => {
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsCorrect(null);
    } else {
      setShowResult(true);
      handleLog();
    }
  };

  if (showResult) {
     return (
        <div className="flex flex-col items-center justify-center h-full p-6 text-center animate-in zoom-in duration-300">
            <div className="w-24 h-24 bg-navy-800 rounded-full flex items-center justify-center mb-6 border-4 border-yellow-400 shadow-xl">
                <Award size={48} className="text-yellow-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Practice Complete!</h2>
            <p className="text-gray-400 text-lg mb-8">
                You got <span className="text-white font-bold">{score}</span> out of <span className="text-white font-bold">{exercises.length}</span> correct.
                <br/>
                <span className="text-green-400 font-bold mt-2 block">+25 XP Earned</span>
            </p>
            <button 
              onClick={onComplete}
              className="w-full max-w-xs bg-yellow-400 text-navy-900 font-bold py-4 rounded-xl hover:bg-yellow-300 transition-colors shadow-lg"
            >
                Finish Lesson
            </button>
        </div>
     );
  }

  return (
    <div className="flex flex-col h-full bg-navy-900">
       {/* Progress Bar */}
       <div className="h-1 bg-navy-800 w-full">
           <div className="h-full bg-cyan-400 transition-all duration-300" style={{ width: `${progress}%` }}></div>
       </div>

       <div className="flex-1 flex flex-col p-6 overflow-y-auto">
           {/* Question Card */}
           <div className="bg-navy-800 rounded-2xl p-6 border border-navy-700 shadow-lg mb-8 min-h-[140px] flex items-center justify-center relative">
               <span className="absolute top-4 left-4 text-xs font-bold text-gray-500 uppercase tracking-widest">
                   Exercise {currentIndex + 1}/{exercises.length}
               </span>
               <h3 className="text-xl font-medium text-white text-center leading-relaxed">
                   {currentExercise.question}
               </h3>
           </div>

           {/* Options */}
           <div className="space-y-3">
               {currentExercise.options.map((option, idx) => {
                   let buttonStyle = "bg-navy-800 border-navy-700 text-gray-300 hover:bg-navy-750";
                   
                   if (selectedOption) {
                       if (option === currentExercise.correctAnswer) {
                           buttonStyle = "bg-green-500/20 border-green-500 text-green-400 font-bold";
                       } else if (option === selectedOption && !isCorrect) {
                           buttonStyle = "bg-red-500/20 border-red-500 text-red-400";
                       } else {
                           buttonStyle = "bg-navy-800 border-navy-700 text-gray-600 opacity-50";
                       }
                   }

                   return (
                       <button
                         key={idx}
                         onClick={() => handleOptionSelect(option)}
                         disabled={!!selectedOption}
                         className={`w-full p-4 rounded-xl border text-left transition-all duration-200 active:scale-[0.98] ${buttonStyle}`}
                       >
                           {option}
                       </button>
                   );
               })}
           </div>

           {/* Feedback Area (Visible only after selection) */}
           {selectedOption && (
               <div className={`mt-6 rounded-xl p-4 animate-in slide-in-from-bottom duration-300 border ${isCorrect ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                   <div className="flex items-start gap-3">
                       <div className={`p-2 rounded-full shrink-0 ${isCorrect ? 'bg-green-500 text-navy-900' : 'bg-red-500 text-white'}`}>
                           {isCorrect ? <Check size={16} /> : <X size={16} />}
                       </div>
                       <div>
                           <h4 className={`font-bold text-sm mb-1 ${isCorrect ? 'text-green-400' : 'text-red-400'}`}>
                               {isCorrect ? "Correct!" : "Incorrect"}
                           </h4>
                           {!isCorrect && (
                               <p className="text-gray-300 text-sm leading-relaxed" dir="rtl">
                                   {currentExercise.explanation}
                               </p>
                           )}
                       </div>
                   </div>
                   
                   {!isCorrect && (
                       <button 
                         onClick={handleNext}
                         className="mt-4 w-full py-3 bg-red-500/20 text-red-400 font-bold rounded-lg hover:bg-red-500/30 transition-colors flex items-center justify-center gap-2"
                       >
                           Next <ArrowRight size={16} />
                       </button>
                   )}
               </div>
           )}
       </div>
       
       <div className="p-4 border-t border-navy-800 flex justify-center">
            <button onClick={() => {
                // Log even if incomplete (no reward though)
                logSession({
                    id: Math.random().toString(),
                    deckId: deckId,
                    startTime: startTimeRef.current,
                    endTime: Date.now(),
                    wordsReviewCount: exercises.length,
                    accuracy: score / exercises.length
                });
                onClose();
            }} className="text-gray-500 text-xs hover:text-white">Quit Practice</button>
       </div>
    </div>
  );
};

export default GrammarExerciseSession;
