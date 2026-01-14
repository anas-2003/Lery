
import React, { useState, useEffect, useRef } from 'react';
import { Deck } from '../types';
import { getDecks, getAllKnownWords, toggleSavedWord, getUserProfile, addXP } from '../services/storage';
import { translateWordInContext, preLoadTranslations } from '../services/gemini';
import { BookOpen, X, Volume2, ChevronRight, Play, Pause, Heart, Loader2, Mic, MicOff, RefreshCw, BarChart, Zap, Languages, CheckCircle2 } from 'lucide-react';

interface Props {
  initialDeckId?: string;
  onCloseReader?: () => void;
}

// --- Levenshtein / Fuzzy Matching Utility ---
const levenshteinDistance = (a: string, b: string) => {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
};

const normalize = (str: string) => str.toLowerCase().replace(/[.,!?;:()"]/g, '').trim();

const TextsView: React.FC<Props> = ({ initialDeckId, onCloseReader }) => {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [readingDeck, setReadingDeck] = useState<Deck | null>(null);
  const [selectedWord, setSelectedWord] = useState<{word: string, translation: string | null, id: string | null} | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [globalWords, setGlobalWords] = useState<Record<string, string>>({});
  
  // Background Pre-loading State
  const [preloadedTranslations, setPreloadedTranslations] = useState<Record<string, string>>({});
  const [isPreloading, setIsPreloading] = useState(false);

  // Audio Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  
  // Speaking Practice State
  const [isSpeakingMode, setIsSpeakingMode] = useState(false);
  const [isHoldingMic, setIsHoldingMic] = useState(false);
  
  // Word Statuses: 'neutral' (default), 'correct' (green), 'wrong' (red)
  const [wordStatuses, setWordStatuses] = useState<('neutral' | 'correct' | 'wrong')[]>([]);
  const [accuracy, setAccuracy] = useState(0);

  const recognitionRef = useRef<any>(null);
  const [savedWords, setSavedWords] = useState<string[]>([]);

  // Selection Menu State
  const [selectionMenu, setSelectionMenu] = useState<{ x: number, y: number, text: string } | null>(null);
  
  // Focused Practice State (Modal)
  const [practicePhrase, setPracticePhrase] = useState<string | null>(null);

  // Bottom Sheet Swipe Logic
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef<number>(0);

  useEffect(() => {
    setDecks(getDecks());
    setGlobalWords(getAllKnownWords());
    setSavedWords(getUserProfile().savedWords);
    
    if (initialDeckId) {
      const target = getDecks().find(d => d.id === initialDeckId);
      if (target) handleSelectDeck(target);
    }
  }, [initialDeckId]);

  // Clean up
  useEffect(() => {
    return () => {
      stopListening();
      window.speechSynthesis.cancel();
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  // Text Selection Listener
  useEffect(() => {
    if (readingDeck && !isSpeakingMode && !isHoldingMic) {
        document.addEventListener('selectionchange', handleSelectionChange);
    } else {
        document.removeEventListener('selectionchange', handleSelectionChange);
        setSelectionMenu(null);
    }
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [readingDeck, isSpeakingMode, isHoldingMic]);

  // Reset drag offset when word changes or closes
  useEffect(() => {
    if (!selectedWord) setDragOffset(0);
  }, [selectedWord]);

  // --- Background Translation Logic ---
  useEffect(() => {
    if (readingDeck && navigator.onLine) {
        // Clear previous cache when deck changes
        setPreloadedTranslations({});
        setIsPreloading(true);
        
        preLoadTranslations(readingDeck.context)
            .then(map => {
                setPreloadedTranslations(map);
            })
            .catch(err => console.error("Preload failed", err))
            .finally(() => setIsPreloading(false));
    }
  }, [readingDeck]);

  const handleSelectDeck = (deck: Deck) => {
      setReadingDeck(deck);
      const wordsCount = deck.context.split(/\s+/).length;
      setWordStatuses(new Array(wordsCount).fill('neutral'));
      setIsSpeakingMode(false);
      setAccuracy(0);
  };

  // --- Selection Logic ---
  const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) {
          setSelectionMenu(null);
          return;
      }

      const text = selection.toString().trim();
      // Only show menu if selection is substantial (e.g. not just a space)
      if (text.length < 2) return;

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Calculate position (centered above selection)
      setSelectionMenu({
          x: rect.left + rect.width / 2,
          y: rect.top - 50, // 50px above text
          text: text
      });
  };

  const handleMenuAction = async (action: 'listen' | 'practice' | 'translate') => {
      if (!selectionMenu) return;
      const text = selectionMenu.text;
      setSelectionMenu(null); // Close menu
      window.getSelection()?.removeAllRanges(); // Clear visual selection

      if (action === 'listen') {
          speakWord(text);
      } 
      else if (action === 'practice') {
          setPracticePhrase(text);
          // Initialize focused practice states
          setWordStatuses(new Array(text.split(/\s+/).length).fill('neutral'));
      } 
      else if (action === 'translate') {
          // Open Bottom Sheet with Phrase
          setSelectedWord({ word: text, translation: null, id: null });
          if (navigator.onLine && readingDeck) {
             setIsTranslating(true);
             try {
                const translation = await translateWordInContext(text, readingDeck.context);
                setSelectedWord(prev => prev ? { ...prev, translation } : null);
             } catch(e) { /* ignore */ }
             finally { setIsTranslating(false); }
          }
      }
  };


  const toggleHeart = (wordId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      toggleSavedWord(wordId);
      setSavedWords(prev => prev.includes(wordId) ? prev.filter(p => p !== wordId) : [...prev, wordId]);
  };

  const speakWord = (text: string) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  };

  // --- TTS Logic ---
  const handlePlayText = () => {
    if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
        setHighlightIndex(-1);
        return;
    }
    
    if (isHoldingMic) stopListening();
    if (!readingDeck) return;
    
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(readingDeck.context);
    u.lang = 'en-US';
    u.rate = 0.85; 

    u.onboundary = (event) => {
        if (event.name === 'word') {
            const textBefore = readingDeck.context.slice(0, event.charIndex);
            const words = textBefore.match(/\S+/g);
            const index = words ? words.length : 0;
            setHighlightIndex(index);
        }
    };

    u.onend = () => {
        setIsPlaying(false);
        setHighlightIndex(-1);
    };

    utteranceRef.current = u;
    window.speechSynthesis.speak(u);
    setIsPlaying(true);
  };

  // --- Advanced Real-Time Pronunciation Logic ---

  const calculateStatuses = (targetText: string, spokenText: string) => {
      const targetWords = targetText.trim().split(/\s+/);
      const spokenWords = spokenText.trim().split(/\s+/);
      
      const newStatuses: ('neutral' | 'correct' | 'wrong')[] = new Array(targetWords.length).fill('neutral');
      
      let spokenIdx = 0;
      let targetIdx = 0;

      // Greedy Matching with Fuzzy Fallback
      while (targetIdx < targetWords.length && spokenIdx < spokenWords.length) {
          const tWord = normalize(targetWords[targetIdx]);
          const sWord = normalize(spokenWords[spokenIdx]);
          
          if (tWord === sWord) {
              newStatuses[targetIdx] = 'correct';
              targetIdx++;
              spokenIdx++;
          } 
          else if (levenshteinDistance(tWord, sWord) <= 1) { // Allow 1 char error
              newStatuses[targetIdx] = 'correct';
              targetIdx++;
              spokenIdx++;
          }
          else {
              // Mismatch. Did user skip a word? Or say an extra word?
              // Look ahead in spoken words (user inserted extra word)
              let foundAhead = false;
              for(let i = 1; i <= 3; i++) {
                  if (spokenIdx + i < spokenWords.length && normalize(spokenWords[spokenIdx + i]) === tWord) {
                      spokenIdx += i; // Skip the extra spoken words
                      // Don't increment target yet, let the loop catch it next
                      foundAhead = true;
                      break; 
                  }
              }

              if (!foundAhead) {
                  // Look ahead in target words (user skipped a word)
                  let skippedWord = false;
                  for(let i = 1; i <= 2; i++) {
                       if (targetIdx + i < targetWords.length && normalize(targetWords[targetIdx + i]) === sWord) {
                           // Mark matched skipped words as wrong
                           for(let k=0; k<i; k++) newStatuses[targetIdx + k] = 'wrong';
                           targetIdx += i; // Advance target to match
                           skippedWord = true;
                           break;
                       }
                  }
                  
                  if (!skippedWord) {
                      // Just a mismatch on this specific word
                      spokenIdx++; // Move past spoken word
                  }
              }
          }
      }
      return newStatuses;
  };

  const startListening = (targetText: string) => {
      if (isPlaying) {
          window.speechSynthesis.cancel();
          setIsPlaying(false);
          setHighlightIndex(-1);
      }

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
          alert("Speech recognition not supported.");
          return;
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true; 
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsHoldingMic(true);
      recognition.onend = () => setIsHoldingMic(false);
      
      recognition.onresult = (event: any) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
              if (event.results[i].isFinal) {
                  finalTranscript += event.results[i][0].transcript;
              } else {
                  interimTranscript += event.results[i][0].transcript;
              }
          }

          // Full history of this session
          const fullSpoken = (finalTranscript + ' ' + interimTranscript).trim();
          
          // Calculate Match
          const statuses = calculateStatuses(targetText, fullSpoken);
          setWordStatuses(statuses);

          // Calculate Accuracy %
          const lastActiveIndex = statuses.map((s, i) => s !== 'neutral' ? i : -1).reduce((max, cur) => Math.max(max, cur), -1);
          
          if (lastActiveIndex > 0) {
             const relevantTotal = lastActiveIndex + 1;
             const relevantCorrect = statuses.slice(0, relevantTotal).filter(s => s === 'correct').length;
             setAccuracy(Math.round((relevantCorrect / relevantTotal) * 100));
          }
      };

      recognitionRef.current = recognition;
      recognition.start();
  };

  const stopListening = () => {
      if (recognitionRef.current) {
          recognitionRef.current.stop();
          recognitionRef.current = null;
      }
      setIsHoldingMic(false);
  };

  const resetPractice = () => {
      if (!readingDeck) return;
      const count = readingDeck.context.split(/\s+/).length;
      setWordStatuses(new Array(count).fill('neutral'));
      setAccuracy(0);
  };

  const handleWordClick = async (word: string, index: number) => {
    // Prevent single click action if the user is actually selecting text
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) return;

    // If practicing focused phrase, ignore clicks
    if (practicePhrase) return;

    if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
        setHighlightIndex(-1);
    }

    speakWord(word);
    
    const cleanWord = word.replace(/[.,!?;:()"]/g, '').toLowerCase().trim();
    
    // --- Priority 1: Check Preloaded Cache (Instant) ---
    // Try exact match or normalized match
    let cachedTranslation = preloadedTranslations[cleanWord] || preloadedTranslations[word.replace(/[.,!?;:()"]/g, '').trim()];

    // --- Priority 2: Check Global Known Words ---
    if (!cachedTranslation) {
        cachedTranslation = globalWords[cleanWord];
    }

    const deckWord = readingDeck?.words.find(w => w.en.toLowerCase() === cleanWord);
    
    setSelectedWord({
      word: word.replace(/[.,!?;:()"]/g, ''),
      translation: cachedTranslation || null,
      id: deckWord ? deckWord.id : cleanWord 
    });

    // --- Priority 3: Fetch if missing ---
    if (!cachedTranslation && navigator.onLine && readingDeck) {
        setIsTranslating(true);
        try {
            const aiTranslation = await translateWordInContext(word, readingDeck.context);
            if (aiTranslation) {
                // Update Cache for future clicks
                setPreloadedTranslations(prev => ({...prev, [cleanWord]: aiTranslation}));
                setSelectedWord(prev => prev ? { ...prev, translation: aiTranslation } : null);
            } else {
                setSelectedWord(prev => prev ? { ...prev, translation: "Translation unavailable" } : null);
            }
        } catch (e) {
            setSelectedWord(prev => prev ? { ...prev, translation: "Error fetching translation" } : null);
        } finally {
            setIsTranslating(false);
        }
    } else if (!cachedTranslation) {
        setSelectedWord(prev => prev ? { ...prev, translation: "Translation unavailable offline" } : null);
    }
  };

  // --- Swipe Logic Handlers ---
  const handleSheetTouchStart = (e: React.TouchEvent) => {
      startY.current = e.touches[0].clientY;
      setIsDragging(true);
  };

  const handleSheetTouchMove = (e: React.TouchEvent) => {
      const currentY = e.touches[0].clientY;
      const diff = currentY - startY.current;
      if (diff > 0) {
          setDragOffset(diff);
      }
  };

  const handleSheetTouchEnd = () => {
      setIsDragging(false);
      if (dragOffset > 100) {
          setSelectedWord(null);
      } else {
          setDragOffset(0);
      }
  };

  if (readingDeck) {
    const textWords = readingDeck.context.split(/\s+/);
    
    return (
      <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col animate-in slide-in-from-right duration-200">
        
        {/* Style injection for Custom Selection Color */}
        <style>{`
           ::selection {
             background-color: rgba(34, 211, 238, 0.25);
             color: inherit;
           }
        `}</style>

        {/* Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-navy-700 bg-navy-900/95 backdrop-blur z-20">
          <button 
            onClick={() => {
              window.speechSynthesis.cancel();
              if (recognitionRef.current) recognitionRef.current.stop();
              setReadingDeck(null);
              if (onCloseReader) onCloseReader();
            }} 
            className="p-2 -ml-2 text-gray-400 hover:text-white"
          >
            <X size={24} />
          </button>
          
          <div className="flex items-center gap-3">
            {isSpeakingMode && (
                <div className="flex items-center gap-2 bg-navy-800 px-3 py-1 rounded-full border border-navy-700">
                    <BarChart size={14} className={accuracy > 80 ? 'text-green-400' : 'text-cyan-400'} />
                    <span className="text-xs font-mono font-bold text-white">{accuracy}%</span>
                </div>
            )}
            
            <button 
                onClick={() => { setIsSpeakingMode(!isSpeakingMode); resetPractice(); }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-bold transition-all border ${
                    isSpeakingMode 
                    ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50' 
                    : 'bg-navy-800 text-gray-400 border-navy-600 hover:text-white'
                }`}
            >
                {isSpeakingMode ? <Mic size={16} /> : <BookOpen size={16} />}
                <span className="text-xs">{isSpeakingMode ? 'Practice' : 'Read'}</span>
            </button>
          </div>
        </div>

        {/* Text Area */}
        <div className={`flex-1 overflow-y-auto p-6 bg-navy-900 pb-40 transition-opacity duration-300 relative`}>
           
           {/* Selection Menu (Popover) */}
           {selectionMenu && (
               <div 
                  style={{ top: selectionMenu.y, left: '50%', transform: 'translateX(-50%)' }}
                  className="fixed bg-navy-800 rounded-xl border border-navy-700 shadow-2xl z-40 flex items-center p-1.5 gap-1 animate-in zoom-in-95 duration-200 select-none"
               >
                   <button onClick={() => handleMenuAction('listen')} className="p-2 hover:bg-navy-700 rounded-lg text-cyan-400 flex flex-col items-center gap-0.5">
                       <Volume2 size={18} />
                       <span className="text-[9px] font-bold">Listen</span>
                   </button>
                   <div className="w-px h-8 bg-navy-700"></div>
                   <button onClick={() => handleMenuAction('practice')} className="p-2 hover:bg-navy-700 rounded-lg text-purple-400 flex flex-col items-center gap-0.5">
                       <Mic size={18} />
                       <span className="text-[9px] font-bold">Practice</span>
                   </button>
                   <div className="w-px h-8 bg-navy-700"></div>
                   <button onClick={() => handleMenuAction('translate')} className="p-2 hover:bg-navy-700 rounded-lg text-yellow-400 flex flex-col items-center gap-0.5">
                       <Languages size={18} />
                       <span className="text-[9px] font-bold">Translate</span>
                   </button>
                   
                   {/* Triangle Arrow */}
                   <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-navy-800"></div>
               </div>
           )}

           <div className="max-w-xl mx-auto mt-4">
             <h2 className="text-2xl font-bold text-white mb-8 leading-tight">{readingDeck.topic}</h2>
             
             {/* 
                - userSelect: 'text' -> Allows highlighting so selectionchange fires
                - WebkitTouchCallout: 'none' -> Hides iOS native menu/magnifier
                - onContextMenu -> Hides Android/Desktop context menu
             */}
             <div 
                className="text-xl leading-loose font-serif"
                onContextMenu={(e) => { e.preventDefault(); return false; }} 
                style={{ WebkitTouchCallout: 'none' }}
             >
               {textWords.map((word, idx) => {
                 const isHighlighted = idx === highlightIndex; 
                 const status = isSpeakingMode ? (wordStatuses[idx] || 'neutral') : 'neutral';
                 
                 // Dynamic Styles
                 let wordClass = "text-gray-300 transition-all duration-300"; // Default
                 
                 if (isSpeakingMode) {
                     if (status === 'correct') {
                         wordClass = "text-green-400 font-bold transition-colors duration-200";
                     } else if (status === 'wrong') {
                         wordClass = "text-red-500 font-bold underline decoration-red-500 decoration-wavy transition-colors duration-200";
                     } else {
                         // Neutral in speaking mode
                         wordClass = "text-gray-500";
                     }
                 } else {
                     if (isHighlighted) wordClass = "text-yellow-400 scale-105 font-bold bg-yellow-400/10 rounded";
                     else wordClass = "text-gray-300 hover:text-cyan-400";
                 }

                 return (
                 <React.Fragment key={idx}>
                   <span 
                     onClick={() => !isSpeakingMode && handleWordClick(word, idx)} // Disable word click in full speak mode
                     className={`inline-block px-0.5 rounded select-text ${wordClass}`} 
                   >
                     {word}
                   </span>
                   {' '}
                 </React.Fragment>
               )})}
             </div>
           </div>
        </div>
        
        {/* Play Controls (Reading Mode) */}
        {!isSpeakingMode && !practicePhrase && (
            <div className="absolute bottom-8 left-0 right-0 flex justify-center z-30 pointer-events-none">
                 <button 
                    onClick={handlePlayText}
                    className="pointer-events-auto flex items-center gap-3 px-6 py-3 rounded-full font-bold transition-all bg-cyan-400 text-navy-900 shadow-xl shadow-cyan-400/20 hover:scale-105 active:scale-95"
                >
                    {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                    <span>{isPlaying ? 'Pause' : 'Listen'}</span>
                </button>
            </div>
        )}

        {/* Hold-to-Speak Controls (Speaking Mode) */}
        {isSpeakingMode && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-navy-900 via-navy-900 to-transparent pt-12 pb-8 px-6 flex flex-col items-center justify-end z-30">
                <div className="mb-6 h-6 flex items-center justify-center">
                    {isHoldingMic ? (
                        <div className="flex items-center gap-2 text-red-400 animate-pulse font-bold text-sm">
                             <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                             Listening...
                        </div>
                    ) : (
                        <p className="text-gray-400 text-xs font-medium">Hold button to read aloud</p>
                    )}
                </div>

                <div className="relative group">
                    {isHoldingMic && (
                        <>
                            <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping"></div>
                            <div className="absolute inset-[-12px] rounded-full bg-cyan-500/10 animate-pulse"></div>
                        </>
                    )}
                    <button
                        onMouseDown={() => startListening(readingDeck.context)}
                        onMouseUp={stopListening}
                        onMouseLeave={stopListening}
                        onTouchStart={(e) => { e.preventDefault(); startListening(readingDeck.context); }}
                        onTouchEnd={(e) => { e.preventDefault(); stopListening(); }}
                        className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200 shadow-2xl ${
                            isHoldingMic 
                            ? 'bg-cyan-400 text-navy-900 scale-110' 
                            : 'bg-navy-800 border-2 border-cyan-500/30 text-cyan-400 hover:border-cyan-400'
                        }`}
                    >
                        <Mic size={32} fill={isHoldingMic ? "currentColor" : "none"} />
                    </button>
                </div>
            </div>
        )}

        {/* Focused Practice Modal */}
        {practicePhrase && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200">
                <div className="bg-navy-900 border border-navy-700 rounded-3xl w-full max-w-sm p-6 relative shadow-2xl">
                    <button onClick={() => setPracticePhrase(null)} className="absolute top-4 right-4 text-gray-500 hover:text-white"><X size={20} /></button>
                    
                    <h3 className="text-xs uppercase font-bold text-cyan-400 mb-4 flex items-center gap-2">
                        <Mic size={14} /> Pronunciation Check
                    </h3>
                    
                    <div className="text-xl font-serif text-center mb-8" style={{ wordSpacing: '4px', lineHeight: '1.5' }}>
                        {practicePhrase.split(/\s+/).map((word, idx) => {
                            const status = wordStatuses[idx] || 'neutral';
                            return (
                                <React.Fragment key={idx}>
                                    <span className={`inline-block ${
                                        status === 'correct' ? 'text-green-400' :
                                        status === 'wrong' ? 'text-red-500 line-through decoration-red-500' :
                                        'text-white'
                                    }`}>
                                        {word}
                                    </span>
                                    {' '}
                                </React.Fragment>
                            );
                        })}
                    </div>

                    <div className="flex justify-center">
                        <div className="relative group">
                            {isHoldingMic && (
                                <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping"></div>
                            )}
                            <button
                                onMouseDown={() => startListening(practicePhrase)}
                                onMouseUp={stopListening}
                                onMouseLeave={stopListening}
                                onTouchStart={(e) => { e.preventDefault(); startListening(practicePhrase); }}
                                onTouchEnd={(e) => { e.preventDefault(); stopListening(); }}
                                className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200 shadow-2xl ${
                                    isHoldingMic 
                                    ? 'bg-green-400 text-navy-900 scale-110' 
                                    : 'bg-navy-800 border-2 border-cyan-500/30 text-cyan-400 hover:border-cyan-400'
                                }`}
                            >
                                <Mic size={32} fill={isHoldingMic ? "currentColor" : "none"} />
                            </button>
                        </div>
                    </div>
                    <p className="text-center text-xs text-gray-500 mt-4">Hold to speak</p>
                </div>
            </div>
        )}

        {/* Translation Sheet */}
        {selectedWord && (
          <div 
             className="fixed bottom-0 left-0 right-0 p-6 bg-navy-800 border-t border-navy-700 safe-bottom shadow-2xl z-50 rounded-t-3xl"
             style={{ 
                 transform: `translateY(${dragOffset}px)`, 
                 transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)' 
             }}
             onTouchStart={handleSheetTouchStart}
             onTouchMove={handleSheetTouchMove}
             onTouchEnd={handleSheetTouchEnd}
          >
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-6 opacity-30"></div>

            <div className="flex justify-between items-start">
              <div className="flex-1 mr-4">
                <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold text-cyan-400 line-clamp-2 leading-tight">{selectedWord.word}</h3>
                    {selectedWord.id && (
                        <button onClick={(e) => toggleHeart(selectedWord.id!, e)}>
                            <Heart 
                                size={20} 
                                className={savedWords.includes(selectedWord.id!) ? 'text-red-500 fill-red-500' : 'text-gray-500'} 
                            />
                        </button>
                    )}
                </div>
                <div className="mt-4 p-4 bg-navy-700/50 border border-navy-600 rounded-xl relative overflow-hidden">
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-cyan-400"></div>
                    {isTranslating && !selectedWord.translation ? (
                        <div className="flex items-center gap-2 text-gray-400">
                            <Loader2 size={16} className="animate-spin" />
                            <span className="text-sm">Translating...</span>
                        </div>
                    ) : (
                        <p className="text-lg text-white font-sans font-bold">{selectedWord.translation || "Translation unavailable"}</p>
                    )}
                </div>
              </div>
              <button 
                onClick={() => speakWord(selectedWord.word)}
                className="p-4 bg-navy-700 rounded-full text-cyan-400 hover:bg-navy-600 shadow-lg border border-navy-600"
              >
                <Volume2 size={24} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="px-4 pb-24 pt-6 space-y-4">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-white">Reading Library</h1>
        <p className="text-gray-400 text-sm">Read stories composed of your learned words.</p>
      </header>
      {/* ... Deck List (No changes here, handled by parent/existing code return if readingDeck is null) ... */}
       {decks.length === 0 ? (
        <div className="text-center py-20 opacity-50">
           <BookOpen size={48} className="mx-auto mb-4 text-gray-600" />
           <p>No texts available.</p>
           <p className="text-sm">Generate vocabulary cards to get stories!</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {decks.map(deck => (
            <button
              key={deck.id}
              onClick={() => handleSelectDeck(deck)}
              className="w-full text-left bg-navy-800 border border-navy-700 rounded-xl p-4 flex items-center justify-between hover:bg-navy-750 active:scale-[0.99] transition-all group"
            >
              <div className="flex-1 pr-4">
                <h3 className="font-bold text-white mb-1 group-hover:text-cyan-400 transition-colors">{deck.title}</h3>
                <p className="text-xs text-gray-400 line-clamp-2 font-serif italic">"{deck.context.substring(0, 60)}..."</p>
              </div>
              <ChevronRight size={20} className="text-gray-600 group-hover:text-cyan-400" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default TextsView;
