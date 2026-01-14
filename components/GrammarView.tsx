
import React, { useState } from 'react';
import { Deck } from '../types';
import { X, BookOpen, MessageCircle, AlertTriangle, Check, Volume2, ArrowRight, FileText, List, Brain, User, Bot } from 'lucide-react';
import GrammarExerciseSession from './GrammarExerciseSession';

interface Props {
  deck: Deck;
  onClose: () => void;
}

const GrammarView: React.FC<Props> = ({ deck, onClose }) => {
  const { grammar } = deck;
  const [isPracticing, setIsPracticing] = useState(false);

  if (!grammar) return null;

  if (isPracticing && grammar.exercises && grammar.exercises.length > 0) {
      return (
          <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col animate-in slide-in-from-right duration-300">
               <div className="h-16 px-4 flex items-center justify-between border-b border-navy-700 bg-navy-900/95 backdrop-blur">
                   <h2 className="font-bold text-white">Practice: {grammar.ruleName}</h2>
                   <button onClick={() => setIsPracticing(false)} className="p-2 text-gray-400"><X size={20} /></button>
               </div>
               <div className="flex-1 overflow-hidden">
                   <GrammarExerciseSession 
                      exercises={grammar.exercises}
                      deckId={deck.id}
                      onComplete={() => setIsPracticing(false)}
                      onClose={() => setIsPracticing(false)}
                   />
               </div>
          </div>
      );
  }

  const speak = (text: string) => {
    window.speechSynthesis.cancel();
    // Clean text from brackets for speech
    const cleanText = text.replace(/\[/g, '').replace(/\]/g, '');
    const u = new SpeechSynthesisUtterance(cleanText);
    u.lang = 'en-US';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  };

  const renderDialogueText = (text: string) => {
      // Splits by brackets to find highlighted parts: "I [was waiting]" -> ["I ", "[was waiting]"]
      const parts = text.split(/(\[.*?\])/); 
      return (
          <span>
              {parts.map((part, i) => {
                  if (part.startsWith('[') && part.endsWith(']')) {
                      // Remove brackets and render highlight
                      return <span key={i} className="text-yellow-400 font-bold bg-yellow-400/10 rounded px-1">{part.slice(1, -1)}</span>;
                  }
                  return <span key={i}>{part}</span>;
              })}
          </span>
      );
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col animate-in slide-in-from-right duration-300 overflow-y-auto bg-gradient-to-b from-navy-900 to-[#0F1623]">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-navy-900/95 backdrop-blur border-b border-navy-700 px-4 py-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400/10 rounded-lg">
                <BookOpen size={20} className="text-yellow-400" />
            </div>
            <h2 className="text-lg font-bold text-white leading-tight">{grammar.ruleName}</h2>
        </div>
        <button onClick={onClose} className="p-2 text-gray-400 hover:text-white bg-navy-800 rounded-full hover:bg-navy-700 transition-colors">
            <X size={20} />
        </button>
      </div>

      <div className="p-5 space-y-8 max-w-2xl mx-auto w-full pb-32">
        
        {/* Explanation Card */}
        <section className="bg-navy-800 rounded-2xl p-6 border border-navy-700 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-cyan-500/5 rounded-bl-full"></div>
            <h3 className="text-xs uppercase font-bold text-cyan-400 mb-4 tracking-widest flex items-center gap-2">
                <Brain size={14} /> Teacher's Explanation
            </h3>
            <p className="text-white text-lg leading-loose font-medium text-right font-arabic whitespace-pre-line" dir="rtl">
                {grammar.explanation}
            </p>
        </section>

        {/* Structure Table */}
        <section className="space-y-4">
            <h3 className="text-sm font-bold text-gray-300 tracking-wide px-1">Structure</h3>
            
            <div className="bg-navy-800 rounded-2xl border border-navy-700 overflow-hidden shadow-lg">
                <div className="p-4 border-b border-navy-700 bg-green-500/5">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-green-400 font-bold text-xs uppercase flex items-center gap-1"><Check size={12}/> Affirmative</span>
                    </div>
                    <div className="text-white font-mono text-base font-medium">{grammar.structure.affirmative}</div>
                </div>
                <div className="p-4 border-b border-navy-700 bg-red-500/5">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-red-400 font-bold text-xs uppercase flex items-center gap-1"><X size={12}/> Negative</span>
                    </div>
                    <div className="text-white font-mono text-base font-medium">{grammar.structure.negative}</div>
                </div>
                <div className="p-4 bg-cyan-500/5">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-cyan-400 font-bold text-xs uppercase flex items-center gap-1">Question ?</span>
                    </div>
                    <div className="text-white font-mono text-base font-medium">{grammar.structure.question}</div>
                </div>
            </div>
        </section>

        {/* Examples List */}
        {grammar.examples && grammar.examples.length > 0 && (
            <section className="space-y-4">
                <h3 className="text-sm font-bold text-gray-300 tracking-wide px-1 flex items-center gap-2">
                    <List size={16} /> Real-life Examples
                </h3>
                <div className="bg-navy-800 rounded-2xl border border-navy-700 overflow-hidden divide-y divide-navy-700">
                    {grammar.examples.map((ex, i) => (
                        <div key={i} className="p-4 flex items-start gap-4 hover:bg-navy-750 transition-colors group">
                            <span className="text-xs font-bold text-cyan-500/50 mt-1 min-w-[1.5rem]">{(i + 1).toString().padStart(2, '0')}</span>
                            <p className="text-white text-base leading-relaxed flex-1 font-medium">{ex}</p>
                            <button onClick={() => speak(ex)} className="text-gray-600 hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition-opacity p-1">
                                <Volume2 size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            </section>
        )}

        {/* Dialogue (Enhanced UI) */}
        <section>
             <h3 className="text-sm font-bold text-gray-300 mb-4 tracking-wide flex items-center gap-2">
                 <MessageCircle size={16} /> Conversation Practice
             </h3>
             <div className="space-y-4">
                 {grammar.dialogue.split('\n').map((line, idx) => {
                     const [speaker, text] = line.includes(':') ? line.split(':') : ['', line];
                     if (!text) return null;
                     const isA = idx % 2 === 0;
                     
                     return (
                         <div key={idx} className={`flex gap-3 items-end ${isA ? 'justify-start' : 'justify-end'}`}>
                             {/* Avatar Left (Speaker A) */}
                             {isA && (
                                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-cyan-900 border border-cyan-500/30 text-cyan-400 shadow-md shrink-0">
                                    <User size={20} />
                                </div>
                             )}

                             {/* Bubble */}
                             <button 
                                onClick={() => speak(text)}
                                className={`
                                    max-w-[80%] p-4 rounded-2xl text-left shadow-lg active:scale-[0.98] transition-all relative group
                                    ${isA 
                                        ? 'bg-navy-800 text-white border border-navy-700 rounded-bl-none' 
                                        : 'bg-navy-700 text-white border border-navy-600 rounded-br-none'
                                    }
                                `}
                             >
                                 <p className="text-base leading-relaxed">{renderDialogueText(text.trim())}</p>
                                 
                                 {/* Audio Indicator */}
                                 <div className={`absolute -bottom-2 ${isA ? '-right-2' : '-left-2'} bg-navy-900 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm border border-navy-700`}>
                                     <Volume2 size={12} className="text-cyan-400" />
                                 </div>
                             </button>

                             {/* Avatar Right (Speaker B) */}
                             {!isA && (
                                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-purple-900 border border-purple-500/30 text-purple-400 shadow-md shrink-0">
                                    <Bot size={20} />
                                </div>
                             )}
                         </div>
                     );
                 })}
             </div>
        </section>

        {/* Common Mistakes (Structured) */}
        {deck.grammar?.commonMistakes && Array.isArray(deck.grammar.commonMistakes) && deck.grammar.commonMistakes.length > 0 && (
            <section className="space-y-4">
                 <div className="flex items-center gap-2 px-1">
                     <AlertTriangle size={16} className="text-red-400" />
                     <h3 className="text-sm font-bold text-gray-300 tracking-wide">Common Mistakes</h3>
                 </div>
                 
                 <div className="grid gap-4">
                     {deck.grammar.commonMistakes.map((mistake, idx) => (
                         <div key={idx} className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden shadow-lg">
                             <div className="grid grid-cols-[3rem_1fr] border-b border-navy-700">
                                 <div className="bg-red-500/10 flex items-center justify-center border-r border-navy-700">
                                     <X className="text-red-500" size={20} />
                                 </div>
                                 <div className="p-3 bg-red-900/5 text-gray-300 text-sm font-medium flex items-center">
                                     {mistake.wrong}
                                 </div>
                             </div>
                             <div className="grid grid-cols-[3rem_1fr]">
                                 <div className="bg-green-500/10 flex items-center justify-center border-r border-navy-700">
                                     <Check className="text-green-500" size={20} />
                                 </div>
                                 <div className="p-3 bg-green-900/5 text-white font-bold text-sm flex items-center">
                                     {mistake.correct}
                                 </div>
                             </div>
                             <div className="p-3 bg-navy-900/50 border-t border-navy-700 flex gap-3 items-start">
                                 <Brain size={14} className="text-gray-500 mt-1 shrink-0" />
                                 <p className="text-xs text-gray-400 leading-relaxed font-arabic" dir="rtl">
                                     {mistake.explanation}
                                 </p>
                             </div>
                         </div>
                     ))}
                 </div>
            </section>
        )}

        {/* Practice Text */}
        {grammar.practiceText && (
            <section className="space-y-4">
                <h3 className="text-sm font-bold text-gray-300 tracking-wide px-1 flex items-center gap-2">
                    <FileText size={16} /> Story Application
                </h3>
                <div className="bg-navy-800 rounded-2xl border border-navy-700 p-6 shadow-lg relative">
                     <div className="absolute top-0 left-0 w-1.5 h-full bg-yellow-400 rounded-l-2xl"></div>
                     <p className="text-lg leading-loose font-serif text-gray-200">
                         {grammar.practiceText.split(/\s+/).map((word, i) => (
                             <span 
                                key={i} 
                                onClick={() => speak(word)}
                                className="hover:text-yellow-400 hover:bg-yellow-400/10 rounded cursor-pointer transition-colors px-0.5 inline-block"
                             >
                                 {word}{' '}
                             </span>
                         ))}
                     </p>
                     <div className="mt-4 flex justify-end">
                        <button 
                            onClick={() => speak(grammar.practiceText)}
                            className="text-xs font-bold text-yellow-400 flex items-center gap-2 hover:underline"
                        >
                            <Volume2 size={14} /> Listen to Story
                        </button>
                     </div>
                </div>
            </section>
        )}
      </div>

      {/* Floating Action Button */}
      {grammar.exercises && grammar.exercises.length > 0 && (
         <div className="fixed bottom-6 left-0 right-0 px-6 z-20">
             <button 
                onClick={() => setIsPracticing(true)}
                className="w-full max-w-md mx-auto bg-yellow-400 text-navy-900 font-bold py-4 rounded-2xl shadow-xl shadow-yellow-400/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3"
             >
                 <span>Start Exercises</span>
                 <div className="bg-navy-900/10 p-1 rounded-full"><ArrowRight size={18} /></div>
             </button>
         </div>
      )}
    </div>
  );
};

export default GrammarView;
