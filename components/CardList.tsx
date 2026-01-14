
import React, { useState, useEffect } from 'react';
import { Deck, DeckType } from '../types';
import { getDecks, deleteDeck } from '../services/storage';
import { Play, MoreVertical, Trash2, RotateCcw, BookOpen, Layers, GraduationCap, FileText, Search } from 'lucide-react';

interface Props {
  onSelectDeck: (deck: Deck) => void;
}

const CardList: React.FC<Props> = ({ onSelectDeck }) => {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<'vocabulary' | 'text' | 'grammar'>('vocabulary');

  // Swipe State
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  useEffect(() => {
    setDecks(getDecks());
  }, []);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Delete this deck?")) {
      deleteDeck(id);
      setDecks(getDecks());
      setMenuOpen(null);
    }
  };

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    alert("Reset feature coming soon!");
    setMenuOpen(null);
  };

  const getActionLabel = (type: string) => {
      switch(type) {
          case 'grammar': return 'LEARN';
          case 'text': return 'READ';
          default: return 'TRAIN';
      }
  };

  // Touch Handlers for Swipe
  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null); 
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const minSwipeDistance = 50;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe) {
       // Swipe Left -> Next Tab
       if (filter === 'vocabulary') setFilter('text');
       else if (filter === 'text') setFilter('grammar');
    }
    
    if (isRightSwipe) {
       // Swipe Right -> Prev Tab
       if (filter === 'grammar') setFilter('text');
       else if (filter === 'text') setFilter('vocabulary');
    }
  };

  const filteredDecks = decks.filter(d => d.type === filter);

  return (
    <div 
        className="px-4 pb-24 pt-6 space-y-6 min-h-[85vh] touch-pan-y"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
    >
      <header className="flex flex-col gap-4">
        <div className="flex justify-between items-end">
            <div>
                <h1 className="text-2xl font-bold text-white">Collections</h1>
                <p className="text-gray-400 text-sm">Review your custom materials</p>
            </div>
            <div className="bg-navy-800 px-3 py-1 rounded-full border border-navy-700">
                 <span className="text-xs font-bold text-cyan-400">{filteredDecks.length} Items</span>
            </div>
        </div>

        {/* Segmented Filter Control */}
        <div className="bg-navy-800 p-1 rounded-full border border-navy-700 flex relative">
            {/* Animated Background Pill */}
            <div 
                className="absolute top-1 bottom-1 rounded-full bg-cyan-500 transition-all duration-300 ease-out shadow-lg shadow-cyan-500/20"
                style={{
                    left: filter === 'vocabulary' ? '4px' : filter === 'text' ? '33.33%' : '66.66%',
                    width: 'calc(33.33% - 4px)' // slightly adjust for padding
                }}
            />
            
            <button 
                onClick={() => setFilter('vocabulary')}
                className={`flex-1 relative z-10 py-2 text-sm font-bold text-center transition-colors duration-200 ${filter === 'vocabulary' ? 'text-navy-900' : 'text-gray-400 hover:text-white'}`}
            >
                Words
            </button>
            <button 
                onClick={() => setFilter('text')}
                className={`flex-1 relative z-10 py-2 text-sm font-bold text-center transition-colors duration-200 ${filter === 'text' ? 'text-navy-900' : 'text-gray-400 hover:text-white'}`}
            >
                Reading
            </button>
            <button 
                onClick={() => setFilter('grammar')}
                className={`flex-1 relative z-10 py-2 text-sm font-bold text-center transition-colors duration-200 ${filter === 'grammar' ? 'text-navy-900' : 'text-gray-400 hover:text-white'}`}
            >
                Grammar
            </button>
        </div>
      </header>

      {filteredDecks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 opacity-50 space-y-4 animate-in fade-in zoom-in-95 duration-300">
          <div className="w-20 h-20 bg-navy-800 rounded-full flex items-center justify-center border border-navy-700">
            {filter === 'vocabulary' && <Layers size={32} className="text-gray-600" />}
            {filter === 'text' && <FileText size={32} className="text-gray-600" />}
            {filter === 'grammar' && <GraduationCap size={32} className="text-gray-600" />}
          </div>
          <div className="text-center">
             <p className="font-bold text-gray-300">No {filter === 'text' ? 'reading' : filter} content yet.</p>
             <p className="text-sm text-gray-500">Go to the AI tab to generate some!</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 animate-in slide-in-from-bottom-4 duration-500">
            {filteredDecks.map((deck) => {
              // Mock Progress
              const trainedWords = deck.words.filter(w => w.attempts > 0).length;
              const progressPercent = Math.round((trainedWords / deck.words.length) * 100);
              
              const isGrammar = deck.type === 'grammar';
              const isText = deck.type === 'text';

              return (
              <div
                key={deck.id}
                onClick={() => onSelectDeck(deck)}
                className={`group relative bg-navy-800 border rounded-2xl p-5 active:scale-[0.98] transition-all duration-200 cursor-pointer overflow-hidden shadow-sm
                    ${isGrammar ? 'border-yellow-500/20 hover:border-yellow-500/50' : isText ? 'border-purple-500/20 hover:border-purple-500/50' : 'border-navy-700 hover:border-cyan-400/50'}
                `}
              >
                {/* Progress Bar Background */}
                <div className="absolute top-0 left-0 h-1 bg-navy-900 w-full" />
                <div 
                  className={`absolute top-0 left-0 h-1 transition-all duration-500 shadow-[0_0_10px_rgba(34,211,238,0.5)] 
                     ${isGrammar ? 'bg-yellow-400' : isText ? 'bg-purple-400' : 'bg-cyan-400'}
                  `} 
                  style={{ width: `${Math.max(5, progressPercent)}%` }} 
                />

                <div className="flex justify-between items-start relative z-10">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        {isGrammar && <GraduationCap size={18} className="text-yellow-400" />}
                        {isText && <FileText size={18} className="text-purple-400" />}
                        {!isGrammar && !isText && <Layers size={18} className="text-cyan-400" />}
                        <h3 className="text-lg font-bold text-white group-hover:text-white transition-colors line-clamp-1">{deck.title}</h3>
                    </div>
                    
                    <p className="text-xs text-gray-400 mb-4 line-clamp-1 pl-7 opacity-80">{deck.topic}</p>
                    
                    <div className="flex items-center gap-3 pl-1">
                        <div className={`flex items-center space-x-2 text-xs font-bold text-navy-900 px-3 py-1.5 rounded-full shadow-lg transition-colors
                             ${isGrammar ? 'bg-yellow-400 hover:bg-yellow-300' : isText ? 'bg-purple-400 hover:bg-purple-300' : 'bg-cyan-400 hover:bg-cyan-300'}
                        `}>
                            {isGrammar ? <BookOpen size={10} fill="currentColor" /> : <Play size={10} fill="currentColor" />}
                            <span>{getActionLabel(deck.type)}</span>
                        </div>
                        {!isGrammar && <span className="text-xs text-gray-500">{deck.words.length} Words</span>}
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(menuOpen === deck.id ? null : deck.id);
                    }}
                    className="p-2 -mr-2 text-gray-500 hover:text-white rounded-full hover:bg-navy-700 transition-colors"
                  >
                    <MoreVertical size={20} />
                  </button>
                </div>

                {/* Context Menu */}
                {menuOpen === deck.id && (
                  <div className="absolute right-4 top-12 bg-navy-900 border border-navy-700 rounded-xl shadow-2xl z-20 w-36 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    <button 
                      onClick={handleReset}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-navy-800 flex items-center space-x-2 text-gray-300 border-b border-navy-800"
                    >
                      <RotateCcw size={14} />
                      <span>Reset</span>
                    </button>
                    <button 
                      onClick={(e) => handleDelete(deck.id, e)}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-red-900/10 text-red-400 flex items-center space-x-2"
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            )})}
        </div>
      )}
    </div>
  );
};

export default CardList;
