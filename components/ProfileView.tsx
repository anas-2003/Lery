
import React, { useState, useEffect } from 'react';
import { User, Settings, LogOut, Shield, Key, X, Check, Save, Activity, Layers, Clock, Edit2, ChevronDown, Sparkles, Languages, RotateCcw, Volume2, Mic, Zap, TrendingUp, Book, Lightbulb } from 'lucide-react';
import { getApiKey, saveApiKey, getStats, getDecks, getUserProfile, saveUserProfile } from '../services/storage';
import { generateStudentAdvice } from '../services/gemini';
import { AppStats, UserProfile, ProficiencyLevel, VoiceSettings } from '../types';

const LEVELS: ProficiencyLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const DAILY_TIPS = [
    { title: "Context is King", content: "Don't just learn isolated words. Try to learn phrases or full sentences to understand how words connect." },
    { title: "Shadowing Technique", content: "Listen to native speakers and repeat exactly what they say immediately after. Copy their speed and emotion." },
    { title: "Think in English", content: "Try to narrate your daily activities in your head in English. 'I am making coffee', 'I am walking to the bus'." },
    { title: "Label Your Home", content: "Put sticky notes on items around your house with their English names (Fridge, Mirror, Shelf)." },
    { title: "The 5-Minute Rule", content: "Study for just 5 minutes a day. Consistency beats intensity. It's better than 1 hour once a week." },
    { title: "Record Yourself", content: "Record yourself speaking for 1 minute and listen to it. You will spot mistakes you didn't notice while speaking." },
    { title: "Synonyms Power", content: "When you learn a word like 'Happy', try to learn 'Glad' and 'Joyful' at the same time." }
];

const ProfileView: React.FC = () => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState<AppStats | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [deckCount, setDeckCount] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  
  // Voice Settings State
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({ name: 'Kore', gender: 'female', speed: 1.0 });

  // Advice State
  const [adviceTranslated, setAdviceTranslated] = useState(false);
  const [adviceLoading, setAdviceLoading] = useState(false);

  // Daily Tip
  const [dailyTip, setDailyTip] = useState(DAILY_TIPS[0]);

  useEffect(() => {
    if (isSettingsOpen) {
        setApiKey(getApiKey());
        setSaved(false);
    }
    const currentStats = getStats();
    setStats(currentStats);
    const user = getUserProfile();
    setProfile(user);
    setNewName(user.username);
    setVoiceSettings(user.voiceSettings || { name: 'Kore', gender: 'female', speed: 1.0 });
    setDeckCount(getDecks().length);

    // Fetch Advice if stale (> 24h)
    if (user && currentStats) {
       const now = Date.now();
       if (!user.aiAdvice || (now - user.aiAdvice.timestamp > 86400000)) {
           refreshAdvice(currentStats, user);
       }
    }

    // Set Daily Tip based on Day of Year
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
    setDailyTip(DAILY_TIPS[dayOfYear % DAILY_TIPS.length]);

  }, [isSettingsOpen]);

  const refreshAdvice = async (currentStats: AppStats, user: UserProfile) => {
      setAdviceLoading(true);
      const advice = await generateStudentAdvice(currentStats, user);
      const updated = { ...user, aiAdvice: advice };
      saveUserProfile(updated);
      setProfile(updated);
      setAdviceLoading(false);
  };

  const handleSaveKey = () => {
    saveApiKey(apiKey.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  
  const handleSaveVoice = () => {
      if (profile) {
          const updated = { ...profile, voiceSettings };
          saveUserProfile(updated);
          setProfile(updated);
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
      }
  };

  const saveName = () => {
    if (profile && newName.trim()) {
        const updated = { ...profile, username: newName.trim() };
        saveUserProfile(updated);
        setProfile(updated);
        setEditingName(false);
    }
  };

  const updateLevel = (level: ProficiencyLevel) => {
    if (profile) {
        const updated = { ...profile, proficiencyLevel: level };
        saveUserProfile(updated);
        setProfile(updated);
    }
  };

  return (
    <div className="px-6 pt-8 pb-24 relative overflow-y-auto">
       {/* Header Profile Info */}
       <div className="flex flex-col items-center mb-8">
         <div className="relative group mb-4">
            <div className={`absolute inset-0 rounded-full blur-2xl opacity-30 transition-opacity ${profile?.frameColor === 'gold' ? 'bg-yellow-400' : 'bg-cyan-500'}`}></div>
            <div className={`w-28 h-28 bg-navy-800 rounded-full border-4 flex items-center justify-center relative z-10 shadow-2xl ${profile?.frameColor === 'gold' ? 'border-yellow-400' : 'border-cyan-500'}`}>
                <User size={48} className={profile?.frameColor === 'gold' ? 'text-yellow-400' : 'text-cyan-400'} />
            </div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-navy-900 border border-navy-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg z-20 whitespace-nowrap uppercase tracking-wider">
                Level {profile?.level || 1}
            </div>
         </div>
         
         <div className="flex items-center gap-2 mb-1">
            {editingName ? (
                <div className="flex items-center gap-2 animate-in fade-in">
                    <input 
                        value={newName} 
                        onChange={e => setNewName(e.target.value)}
                        className="bg-navy-800 border border-navy-700 text-white px-3 py-1 rounded-lg text-lg font-bold w-40 text-center focus:outline-none focus:border-cyan-400"
                        autoFocus
                    />
                    <button onClick={saveName} className="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30"><Check size={16} /></button>
                </div>
            ) : (
                <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-bold text-white tracking-tight">{profile?.username}</h1>
                    <button onClick={() => setEditingName(true)} className="p-1 text-gray-600 hover:text-white transition-colors"><Edit2 size={14} /></button>
                </div>
            )}
         </div>
         <p className="text-gray-500 text-sm font-medium">{profile?.proficiencyLevel} Student</p>
       </div>

       {/* Quick Stats Grid */}
       <div className="grid grid-cols-3 gap-3 mb-8">
           <div className="bg-navy-800 border border-navy-700 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
               <Zap size={20} className="text-yellow-400 mb-1" fill="currentColor" />
               <span className="text-xl font-bold text-white">{profile?.xp}</span>
               <span className="text-[10px] text-gray-500 uppercase font-bold">Total XP</span>
           </div>
           <div className="bg-navy-800 border border-navy-700 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
               <TrendingUp size={20} className="text-orange-400 mb-1" />
               <span className="text-xl font-bold text-white">{stats?.streakDays || 0}</span>
               <span className="text-[10px] text-gray-500 uppercase font-bold">Day Streak</span>
           </div>
           <div className="bg-navy-800 border border-navy-700 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
               <Book size={20} className="text-cyan-400 mb-1" />
               <span className="text-xl font-bold text-white">{deckCount}</span>
               <span className="text-[10px] text-gray-500 uppercase font-bold">Cards</span>
           </div>
       </div>

       {/* AI Insight Card */}
       <div className="relative overflow-hidden bg-gradient-to-br from-indigo-900 to-navy-900 rounded-2xl border border-indigo-500/30 p-5 mb-6 shadow-lg">
           <div className="absolute top-0 right-0 p-6 opacity-20"><Sparkles size={80} className="text-indigo-400" /></div>
           <div className="relative z-10">
               <div className="flex justify-between items-center mb-3">
                    <h3 className="text-indigo-300 font-bold text-xs uppercase tracking-widest flex items-center gap-2">
                        <Sparkles size={12} /> Daily Insight
                    </h3>
                    <div className="flex gap-2">
                        <button 
                            onClick={() => setAdviceTranslated(!adviceTranslated)} 
                            className="p-1.5 bg-black/20 rounded-lg text-indigo-200 hover:text-white transition-colors"
                        >
                            <Languages size={14} />
                        </button>
                        <button 
                            onClick={() => stats && profile && refreshAdvice(stats, profile)} 
                            disabled={adviceLoading}
                            className={`p-1.5 bg-black/20 rounded-lg text-indigo-200 hover:text-white transition-colors ${adviceLoading ? 'animate-spin' : ''}`}
                        >
                            <RotateCcw size={14} />
                        </button>
                    </div>
               </div>
               
               <p className="text-white text-base font-medium leading-relaxed min-h-[3rem]">
                   {adviceLoading ? "Generating new insight..." : (adviceTranslated ? profile?.aiAdvice?.arabic : profile?.aiAdvice?.english)}
               </p>
           </div>
       </div>

        {/* Learning Strategy Tip */}
        <div className="bg-navy-800 rounded-2xl border border-navy-700 p-5 mb-8 flex items-start gap-4 shadow-md">
            <div className="p-3 bg-yellow-400/10 rounded-xl text-yellow-400 shrink-0">
                <Lightbulb size={24} />
            </div>
            <div>
                <h3 className="text-sm font-bold text-white mb-1">{dailyTip.title}</h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                    {dailyTip.content}
                </p>
            </div>
        </div>

       {/* Settings List */}
       <div className="space-y-4">
           <h3 className="text-gray-500 text-xs font-bold uppercase tracking-wider px-2">Account & Settings</h3>
           <div className="bg-navy-800 border border-navy-700 rounded-2xl overflow-hidden divide-y divide-navy-700">
               <button 
                 onClick={() => setIsSettingsOpen(true)}
                 className="w-full flex items-center justify-between p-4 hover:bg-navy-750 transition-colors group"
               >
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-navy-700 flex items-center justify-center group-hover:bg-cyan-500/10 group-hover:text-cyan-400 transition-colors text-gray-400">
                        <Settings size={16} />
                    </div>
                    <div className="text-left">
                        <p className="text-sm font-bold text-white">Preferences</p>
                        <p className="text-xs text-gray-500">API Key, Voice, Level</p>
                    </div>
                 </div>
                 <ChevronDown size={16} className="text-gray-600 -rotate-90" />
               </button>

               <button 
                 onClick={() => setIsPrivacyOpen(true)}
                 className="w-full flex items-center justify-between p-4 hover:bg-navy-750 transition-colors group"
               >
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-navy-700 flex items-center justify-center group-hover:bg-purple-500/10 group-hover:text-purple-400 transition-colors text-gray-400">
                        <Shield size={16} />
                    </div>
                    <div className="text-left">
                        <p className="text-sm font-bold text-white">Privacy & Security</p>
                        <p className="text-xs text-gray-500">Data usage & storage</p>
                    </div>
                 </div>
                 <ChevronDown size={16} className="text-gray-600 -rotate-90" />
               </button>

               <button className="w-full flex items-center justify-between p-4 hover:bg-red-900/10 transition-colors group">
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-navy-700 flex items-center justify-center group-hover:bg-red-500/10 group-hover:text-red-400 transition-colors text-gray-400">
                        <LogOut size={16} />
                    </div>
                    <div className="text-left">
                        <p className="text-sm font-bold text-red-400 group-hover:text-red-300">Reset Data</p>
                        <p className="text-xs text-gray-500">Clear all progress</p>
                    </div>
                 </div>
               </button>
           </div>
           
           <p className="text-center text-[10px] text-navy-600 font-bold pt-4">LeryEnv v1.0.0</p>
       </div>

       {/* Settings Modal */}
       {isSettingsOpen && (
         <div className="fixed inset-0 z-50 flex items-end justify-center">
            <div 
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={() => setIsSettingsOpen(false)}
            />
            
            <div className="relative w-full max-w-lg bg-navy-900 border-t border-navy-700 rounded-t-3xl p-6 shadow-2xl transform transition-transform animate-in slide-in-from-bottom duration-200 h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-lg font-bold text-white">Preferences</h2>
                    <button 
                        onClick={() => setIsSettingsOpen(false)}
                        className="p-2 bg-navy-800 rounded-full text-gray-400 hover:text-white"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-8">
                    {/* Level Selector in Settings */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-gray-300 flex items-center gap-2">
                             <Activity size={16} className="text-green-400" /> Proficiency Level
                        </label>
                        <div className="grid grid-cols-6 gap-2">
                            {LEVELS.map(lvl => (
                                <button 
                                    key={lvl}
                                    onClick={() => updateLevel(lvl)}
                                    className={`h-9 rounded-lg text-xs font-bold transition-all border ${
                                        profile?.proficiencyLevel === lvl 
                                        ? 'bg-green-500/20 border-green-500 text-green-400' 
                                        : 'bg-navy-800 border-navy-700 text-gray-400 hover:border-gray-500'
                                    }`}
                                >
                                    {lvl}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-px bg-navy-800"></div>

                    {/* API KEY SECTION */}
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-300 flex items-center gap-2">
                            <Key size={16} className="text-cyan-400" />
                            Gemini API Key
                        </label>
                        <div className="relative">
                            <input 
                                type="password" 
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                placeholder="Enter your API Key"
                                className="w-full bg-navy-800 border border-navy-700 rounded-xl p-4 text-white placeholder-gray-600 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 font-mono text-sm"
                            />
                            <button 
                                onClick={handleSaveKey}
                                className="absolute right-2 top-2 bottom-2 bg-navy-700 hover:bg-navy-600 text-white px-4 rounded-lg text-xs font-bold transition-colors"
                            >
                                Save
                            </button>
                        </div>
                         {saved && <p className="text-green-500 text-xs mt-1 text-right">Saved successfully!</p>}
                    </div>

                    <div className="h-px bg-navy-800"></div>

                    {/* VOICE SETTINGS SECTION */}
                    <div className="space-y-4">
                         <div className="flex items-center gap-2 mb-2">
                             <Mic size={16} className="text-purple-400" />
                             <h3 className="text-sm font-bold text-gray-300">AI Voice Settings</h3>
                         </div>
                         
                         {/* Voice Selection */}
                         <div className="grid grid-cols-2 gap-3">
                             {[
                                 { id: 'Kore', label: 'Kore (Fem)', gender: 'female' },
                                 { id: 'Puck', label: 'Puck (Male)', gender: 'male' },
                                 { id: 'Fenrir', label: 'Fenrir (Deep)', gender: 'male' },
                                 { id: 'Aoede', label: 'Aoede (Soft)', gender: 'female' }
                             ].map((v: any) => (
                                 <button
                                    key={v.id}
                                    onClick={() => setVoiceSettings({...voiceSettings, name: v.id, gender: v.gender })}
                                    className={`p-3 rounded-xl border text-sm font-bold flex items-center justify-between transition-all ${
                                        voiceSettings.name === v.id 
                                        ? 'bg-purple-500/20 border-purple-500 text-white' 
                                        : 'bg-navy-800 border-navy-700 text-gray-400 hover:bg-navy-750'
                                    }`}
                                 >
                                     <span>{v.label}</span>
                                     {voiceSettings.name === v.id && <Check size={14} className="text-purple-400" />}
                                 </button>
                             ))}
                         </div>

                         {/* Speed Slider */}
                         <div className="bg-navy-800 p-4 rounded-xl border border-navy-700">
                             <div className="flex justify-between text-xs text-gray-400 mb-2">
                                 <span>Slow</span>
                                 <span className="text-white font-bold">{voiceSettings.speed}x</span>
                                 <span>Fast</span>
                             </div>
                             <input 
                                type="range" 
                                min="0.5" 
                                max="1.5" 
                                step="0.1"
                                value={voiceSettings.speed}
                                onChange={(e) => setVoiceSettings({...voiceSettings, speed: parseFloat(e.target.value)})}
                                className="w-full h-1 bg-navy-900 rounded-lg appearance-none cursor-pointer accent-purple-400"
                             />
                         </div>

                         <button 
                            onClick={handleSaveVoice}
                            className="w-full bg-purple-500 hover:bg-purple-600 text-white font-bold py-3 rounded-xl transition-colors shadow-lg shadow-purple-500/20"
                         >
                             Update Voice
                         </button>
                    </div>

                </div>
            </div>
         </div>
       )}

       {/* Privacy Modal */}
        {isPrivacyOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div 
                    className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
                    onClick={() => setIsPrivacyOpen(false)}
                />
                <div className="relative w-full max-w-sm bg-navy-900 border border-navy-700 rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-center">
                    <div className="w-16 h-16 bg-navy-800 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-cyan-500 shadow-lg shadow-cyan-500/20">
                        <Shield size={32} className="text-cyan-400" />
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">LeryEnv Privacy</h2>
                    <p className="text-gray-300 text-sm leading-relaxed mb-6 font-medium">
                        This app is protected and developed by <span className="text-cyan-400 font-bold text-base block mt-1">Anas Erami</span>
                    </p>
                    <p className="text-gray-500 text-xs mb-8">
                        Designed for learning English via repetition. Your data is stored locally on your device.
                    </p>
                    <button 
                        onClick={() => setIsPrivacyOpen(false)}
                        className="w-full py-3 bg-cyan-400 hover:bg-cyan-300 text-navy-900 font-bold rounded-xl transition-colors shadow-lg"
                    >
                        Close
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default ProfileView;
