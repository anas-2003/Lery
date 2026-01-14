
import React, { useState } from 'react';
import { generateDeck } from '../services/gemini';
import { saveDeck, getUserProfile } from '../services/storage';
import { Send, Sparkles, AlertCircle, Loader2, CheckCircle2, Phone, Plus, Book, FileText, GraduationCap, X } from 'lucide-react';
import LiveCall from './LiveCall';
import { AIMode } from '../types';

interface Props {
  onDeckCreated: () => void;
}

const AIChat: React.FC<Props> = ({ onDeckCreated }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [inCall, setInCall] = useState(false);
  
  // New States for UI
  const [mode, setMode] = useState<AIMode>('WORDS');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleGenerate = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    const profile = getUserProfile();
    const userLevel = profile.proficiencyLevel || 'A1';
    
    // Enrich prompt based on mode
    let enrichedPrompt = input;
    if (mode === 'WORDS') enrichedPrompt = `${input}. Focus on daily vocabulary.`;
    if (mode === 'TEXTS') enrichedPrompt = `${input}. Create an interesting story.`;
    if (mode === 'GRAMMAR') enrichedPrompt = `${input}. Explain this rule simply.`;

    try {
      const deck = await generateDeck(enrichedPrompt, userLevel, mode);
      saveDeck(deck);
      setSuccess(true);
      setTimeout(() => onDeckCreated(), 3000);
      setInput('');
    } catch (err: any) {
      const msg = err?.message?.toLowerCase() || "";
      if (msg.includes("quota") || msg.includes("429") || msg.includes("resource_exhausted")) {
        setError("Daily AI Quota Exceeded. Please try again later or check your API plan.");
      } else {
        setError("Failed to generate content. Please try again or check your API Key in Profile.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleModeSelect = (selectedMode: AIMode) => {
      setMode(selectedMode);
      setIsMenuOpen(false);
  };

  if (inCall) {
      return <LiveCall onEndCall={() => setInCall(false)} />;
  }

  if (success) {
      return (
          <div className="flex flex-col h-full items-center justify-center p-6 text-center animate-in zoom-in duration-300">
              <div className="w-24 h-24 bg-green-500/10 rounded-full flex items-center justify-center mb-6 relative">
                  <div className="absolute inset-0 bg-green-400/20 rounded-full animate-ping"></div>
                  <CheckCircle2 size={48} className="text-green-400 relative z-10" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Success!</h2>
              <p className="text-gray-300 text-lg font-medium max-w-xs mx-auto">
                Your new {mode === 'TEXTS' ? 'reading' : mode.toLowerCase()} card has been added to Home! <br/>
                <span className="text-cyan-400 block mt-2">Let's start learning, champion! 🚀</span>
              </p>
          </div>
      );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] px-4 pt-6 relative">
      
      {/* Floating Top Bar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-navy-800/90 backdrop-blur-md border border-navy-700 rounded-full p-1.5 flex items-center shadow-2xl z-20">
          <button 
             onClick={() => setMode('WORDS')}
             className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${mode === 'WORDS' ? 'bg-cyan-400 text-navy-900 shadow-lg' : 'text-gray-400 hover:text-white'}`}
          >
              Words
          </button>
          <button 
             onClick={() => setMode('TEXTS')}
             className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${mode === 'TEXTS' ? 'bg-purple-400 text-navy-900 shadow-lg' : 'text-gray-400 hover:text-white'}`}
          >
              Reading
          </button>
          <button 
             onClick={() => setMode('GRAMMAR')}
             className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${mode === 'GRAMMAR' ? 'bg-yellow-400 text-navy-900 shadow-lg' : 'text-gray-400 hover:text-white'}`}
          >
              Grammar
          </button>
      </div>

      {/* Top Bar for Call (Pushed down slightly) */}
      <div className="flex justify-end mb-4 mt-12">
         <button 
           onClick={() => setInCall(true)}
           className="flex items-center gap-2 bg-green-500/10 text-green-400 px-4 py-2 rounded-full border border-green-500/30 hover:bg-green-500/20 transition-all active:scale-95"
         >
             <Phone size={16} fill="currentColor" />
             <span className="text-sm font-bold">Call Lery</span>
         </button>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center text-center space-y-6 max-w-sm mx-auto">
        <div className={`w-20 h-20 rounded-full flex items-center justify-center border-2 shadow-xl transition-colors duration-500
            ${mode === 'WORDS' ? 'bg-navy-800 border-cyan-400 shadow-cyan-900/20' : ''}
            ${mode === 'TEXTS' ? 'bg-navy-800 border-purple-400 shadow-purple-900/20' : ''}
            ${mode === 'GRAMMAR' ? 'bg-navy-800 border-yellow-400 shadow-yellow-900/20' : ''}
        `}>
          {mode === 'WORDS' && <Sparkles className="text-cyan-400 animate-pulse" size={40} />}
          {mode === 'TEXTS' && <FileText className="text-purple-400 animate-bounce" size={40} />}
          {mode === 'GRAMMAR' && <GraduationCap className="text-yellow-400 animate-pulse" size={40} />}
        </div>
        
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <h2 className="text-2xl font-bold mb-2 transition-all">
              {mode === 'WORDS' && "Vocabulary Generator"}
              {mode === 'TEXTS' && "Story Weaver"}
              {mode === 'GRAMMAR' && "Grammar Tutor"}
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            {mode === 'WORDS' && <span>I create custom lessons focused on <br/> <span className="text-white font-bold">real daily life vocabulary</span>.</span>}
            {mode === 'TEXTS' && <span>I write engaging short stories using <br/> <span className="text-white font-bold">words you know</span>.</span>}
            {mode === 'GRAMMAR' && <span>I explain rules simply with <br/> <span className="text-white font-bold">examples and dialogues</span>.</span>}
          </p>
        </div>

        {/* Dynamic Suggestions based on Mode */}
        <div className="w-full grid gap-2">
          {(mode === 'WORDS' ? ['Coffee Shop Conversation', 'Job Interview', 'Travel Essentials'] 
            : mode === 'TEXTS' ? ['A day in London', 'The lost cat', 'My future plans']
            : ['Present Simple', 'Past Continuous', 'Prepositions of Place']
          ).map(suggestion => (
            <button
              key={suggestion}
              onClick={() => setInput(suggestion)}
              disabled={loading}
              className="text-xs py-3 px-4 rounded-xl border border-navy-700 hover:border-cyan-400/50 hover:bg-navy-800 transition-all text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      <div className="pb-8 w-full max-w-md mx-auto relative mt-4">
        {error && (
          <div className="absolute -top-16 left-0 right-0 bg-red-900/20 text-red-400 text-xs p-3 rounded-lg border border-red-900/50 flex items-center justify-center gap-2 mb-4 animate-in slide-in-from-bottom-2">
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        <div className="relative group">
          <div className={`absolute -inset-0.5 rounded-2xl blur opacity-0 group-focus-within:opacity-100 transition duration-500 
             ${mode === 'WORDS' ? 'bg-cyan-400/20' : mode === 'TEXTS' ? 'bg-purple-400/20' : 'bg-yellow-400/20'}
          `}></div>
          
          {loading && (
            <div className="absolute inset-0 z-20 bg-navy-900/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center animate-in fade-in duration-300">
              <div className="flex space-x-2 mb-3">
                <div className="w-2.5 h-2.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-2.5 h-2.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2.5 h-2.5 bg-yellow-400 rounded-full animate-bounce"></div>
              </div>
              <p className="text-cyan-400 text-xs font-bold tracking-widest animate-pulse">CRAFTING CONTENT...</p>
            </div>
          )}

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={mode === 'WORDS' ? "e.g. 'Emotions'" : mode === 'TEXTS' ? "e.g. 'A funny mistake'" : "e.g. 'Future tense'"}
            className="relative w-full bg-navy-800 border border-navy-700 rounded-2xl p-4 pr-14 text-white placeholder-gray-600 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 resize-none h-32 shadow-xl transition-opacity duration-300"
            disabled={loading}
            style={{ opacity: loading ? 0.2 : 1 }}
          />

          {/* Plus Button for Mode Menu */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="absolute bottom-3 left-3 p-2 rounded-lg bg-navy-700 hover:bg-navy-600 text-gray-400 hover:text-white transition-all z-10"
          >
             <Plus size={20} className={isMenuOpen ? "rotate-45 transition-transform" : "transition-transform"} />
          </button>

          {/* Send Button */}
          <button
            onClick={handleGenerate}
            disabled={loading || !input.trim()}
            className={`absolute bottom-3 right-3 p-3 rounded-xl transition-all z-10 ${
              input.trim() && !loading
                ? 'bg-cyan-400 text-navy-900 shadow-lg shadow-cyan-400/20 hover:scale-105' 
                : 'bg-navy-700 text-gray-500 cursor-not-allowed'
            }`}
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
          </button>
        </div>

        {/* + Button Context Menu */}
        {isMenuOpen && (
            <div className="absolute bottom-36 left-0 bg-navy-800 border border-navy-700 rounded-xl shadow-2xl p-2 w-48 animate-in zoom-in-95 slide-in-from-bottom-2 duration-200 z-30">
                <div className="text-[10px] text-gray-500 font-bold uppercase px-3 py-2">Select AI Mode</div>
                <button onClick={() => handleModeSelect('WORDS')} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-navy-700 rounded-lg text-left text-sm text-gray-300 hover:text-white transition-colors">
                    <Book size={16} className="text-cyan-400" /> Vocabulary
                </button>
                <button onClick={() => handleModeSelect('TEXTS')} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-navy-700 rounded-lg text-left text-sm text-gray-300 hover:text-white transition-colors">
                    <FileText size={16} className="text-purple-400" /> Stories / Reading
                </button>
                <button onClick={() => handleModeSelect('GRAMMAR')} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-navy-700 rounded-lg text-left text-sm text-gray-300 hover:text-white transition-colors">
                    <GraduationCap size={16} className="text-yellow-400" /> Grammar Rules
                </button>
            </div>
        )}
        
        <p className="text-[10px] text-center text-gray-600 mt-4 flex items-center justify-center gap-1">
          <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
          AI requires internet connection
        </p>
      </div>
    </div>
  );
};

export default AIChat;
