
import React, { useEffect, useState } from 'react';
import { getSessions, getDecks, getStats, getUserProfile, saveUserProfile, addXP } from '../services/storage';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { Clock, Zap, Award, Trophy, Lock, ShoppingBag, Snowflake, Palette, ChevronRight, X, Tag, Check, Heart } from 'lucide-react';
import { AppStats, Word, UserProfile, Achievement } from '../types';

const Sparkline = ({ data, color }: { data: number[]; color: string }) => (
  <div className="h-8 w-16">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data.map((v, i) => ({ v, i }))}>
        <Area type="monotone" dataKey="v" stroke={color} fill="transparent" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

const AnalysisDashboard: React.FC = () => {
  const [stats, setStats] = useState<AppStats | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [learnedWords, setLearnedWords] = useState<{word: Word, topic: string}[]>([]);
  const [showLearnedModal, setShowLearnedModal] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);
  
  // Real Chart Data
  const [timeData, setTimeData] = useState<number[]>([]);
  const [wordsData, setWordsData] = useState<number[]>([]);
  const [weeklyMinutes, setWeeklyMinutes] = useState(0);

  const ACHIEVEMENTS: Achievement[] = [
    { id: 'first_steps', title: 'First Steps', description: 'Learn your first 10 words', target: 10, current: 0, tier: 'bronze', icon: '🌱' },
    { id: 'collector', title: 'Collector', description: 'Learn 50 words', target: 50, current: 0, tier: 'silver', icon: '📚' },
    { id: 'legend', title: 'Legend', description: 'Learn 100 words', target: 100, current: 0, tier: 'gold', icon: '👑' },
    { id: 'consistent', title: 'Consistent', description: 'Reach a 3-day streak', target: 3, current: 0, tier: 'bronze', icon: '🔥' },
    { id: 'devoted', title: 'Devoted', description: 'Reach a 7-day streak', target: 7, current: 0, tier: 'silver', icon: '⚡' },
    { id: 'unstoppable', title: 'Unstoppable', description: 'Reach a 30-day streak', target: 30, current: 0, tier: 'gold', icon: '🚀' },
    { id: 'time_traveler', title: 'Time Traveler', description: 'Study for 60 minutes total', target: 60, current: 0, tier: 'bronze', icon: '⏳' },
    { id: 'scholar', title: 'Scholar', description: 'Study for 300 minutes total', target: 300, current: 0, tier: 'silver', icon: '🎓' },
    { id: 'perfect', title: 'Perfectionist', description: 'Complete a session with 100% accuracy', target: 1, current: 0, tier: 'gold', icon: '🎯' },
    { id: 'ai_friend', title: 'AI Friend', description: 'Generate 5 AI decks', target: 5, current: 0, tier: 'silver', icon: '🤖' },
  ];

  useEffect(() => {
    const appStats = getStats();
    setStats(appStats);
    setProfile(getUserProfile());
    const decks = getDecks();
    
    // Learned Words
    const learned = decks.flatMap(d => d.words.filter(w => w.masteryScore >= 100).map(w => ({ word: w, topic: d.topic })));
    setLearnedWords(learned);

    // Calculate Weekly Usage (Time)
    const sessions = getSessions();
    const last7Days = [...Array(7)].map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
    });

    const usageByDay = last7Days.map(date => {
        const daySessions = sessions.filter(s => {
            const sessionDate = new Date(s.startTime).toISOString().split('T')[0];
            return sessionDate === date;
        });
        // Sum duration in minutes
        return daySessions.reduce((acc, s) => acc + ((s.endTime - s.startTime) / 1000 / 60), 0);
    });
    setTimeData(usageByDay);
    setWeeklyMinutes(usageByDay.reduce((a, b) => a + b, 0));

    // Words Learned (Cumulative approximation for sparkline)
    const wordsMock = [Math.max(0, learned.length - 5), Math.max(0, learned.length - 2), learned.length];
    setWordsData(wordsMock.length >= 2 ? wordsMock : [0, learned.length]);

  }, []);

  const handlePurchase = (item: string, cost: number) => {
    if (profile && profile.xp >= cost) {
        const newProfile = { ...profile, xp: profile.xp - cost };
        if (item === 'freeze') newProfile.streakFreeze = true;
        else if (item === 'gold_frame') newProfile.frameColor = 'gold';
        else if (item === 'cyan_frame') newProfile.frameColor = 'cyan';
        saveUserProfile(newProfile);
        setProfile(newProfile);
        alert(`Purchased ${item}!`);
    } else {
        alert("Not enough XP!");
    }
  };

  if (!stats || !profile) return <div className="p-6 text-gray-500">Loading...</div>;

  // Use weeklyMinutes for the display to match "Time (7d)" label
  const displayMinutes = Math.floor(weeklyMinutes);
  const timeDisplay = displayMinutes < 60 ? `${displayMinutes}m` : `${(displayMinutes / 60).toFixed(1)}h`;

  // Total lifetime minutes for achievement calculation
  const totalLifetimeMinutes = Math.floor(stats.totalUsageTime / 60);

  return (
    <div className="px-5 pt-6 pb-24 space-y-6">
      <header className="flex justify-between items-center">
        <div>
            <h1 className="text-2xl font-bold text-white">Analysis</h1>
            <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-cyan-400 font-bold px-2 py-0.5 bg-cyan-900/30 rounded border border-cyan-500/30">
                    Lvl {profile.level}
                </span>
                <span className="text-xs text-yellow-400 font-bold px-2 py-0.5 bg-yellow-900/30 rounded border border-yellow-500/30 flex items-center gap-1">
                    <Trophy size={10} /> {profile.xp} XP
                </span>
            </div>
        </div>
        <button onClick={() => setShowShopModal(true)} className="w-10 h-10 bg-navy-800 rounded-full border border-navy-700 flex items-center justify-center text-cyan-400 hover:bg-navy-750 transition-colors">
            <ShoppingBag size={20} />
        </button>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-navy-800 p-3 rounded-2xl border border-navy-700 flex flex-col justify-between h-28 relative overflow-hidden">
            <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Total Cards</span>
                <div className="text-xl font-bold text-white mt-1">{getDecks().reduce((a,b)=>a+b.words.length,0)}</div>
            </div>
            <Sparkline data={[5, 8, 12, 15, 20, 25, 30]} color="#22d3ee" />
        </div>
        <button onClick={() => setShowLearnedModal(true)} className="bg-navy-800 p-3 rounded-2xl border border-navy-700 flex flex-col justify-between h-28 relative overflow-hidden hover:border-green-500/50 transition-colors text-left">
            <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Learned</span>
                <div className="text-xl font-bold text-green-400 mt-1">{stats.totalWordsLearned}</div>
            </div>
            <Sparkline data={wordsData} color="#4ade80" />
            <ChevronRight size={14} className="absolute top-3 right-3 text-gray-600" />
        </button>
        <div className="bg-navy-800 p-3 rounded-2xl border border-navy-700 flex flex-col justify-between h-28 relative overflow-hidden">
            <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Time (7d)</span>
                {/* ID added as requested to ensure 0m visibility */}
                <div id="time-display" className="text-xl font-bold text-purple-400 mt-1">{timeDisplay}</div>
            </div>
            <Sparkline data={timeData.length > 0 ? timeData : [0,0,0,0,0,0,0]} color="#c084fc" />
        </div>
      </div>

      <div className={`rounded-2xl p-5 border flex items-center justify-between relative overflow-hidden ${stats.streakDays > 0 ? 'bg-gradient-to-r from-orange-900/20 to-navy-800 border-orange-500/30' : 'bg-navy-800 border-navy-700'}`}>
          <div className="relative z-10">
              <div className="flex items-center gap-2 mb-1">
                 <Zap size={18} className={`${stats.streakDays > 0 ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.5)]" : "text-gray-500"}`} fill="currentColor" />
                 <span className="text-sm font-bold text-white uppercase tracking-wider">Daily Streak</span>
              </div>
              <div className="text-3xl font-bold text-white flex items-center gap-2">
                 {stats.streakDays}
                 {stats.streakDays > 0 && <span className="text-xs font-normal text-orange-400 animate-pulse">🔥 Active</span>}
              </div>
          </div>
          {profile.streakFreeze && (
              <div className="bg-cyan-900/30 border border-cyan-500/30 px-3 py-1 rounded-full flex items-center gap-1">
                  <Snowflake size={14} className="text-cyan-400" />
                  <span className="text-xs font-bold text-cyan-400">Frozen</span>
              </div>
          )}
      </div>

      <div>
          <h3 className="text-sm font-bold text-gray-300 mb-4 flex items-center gap-2">
              <Award size={16} /> Achievements
          </h3>
          <div className="space-y-3">
              {ACHIEVEMENTS.map(ach => {
                  let current = 0;
                  if (ach.id.includes('consistent')) current = stats.streakDays;
                  else if (ach.id.includes('collector') || ach.id.includes('legend') || ach.id.includes('first')) current = stats.totalWordsLearned;
                  else if (ach.id.includes('time') || ach.id.includes('scholar')) current = totalLifetimeMinutes;
                  
                  current = Math.min(current, ach.target);
                  const percent = (current / ach.target) * 100;
                  const isUnlocked = current >= ach.target;

                  return (
                      <button 
                        key={ach.id}
                        onClick={() => setSelectedAchievement({...ach, current})}
                        className={`w-full bg-navy-800 border ${isUnlocked ? 'border-yellow-500/30' : 'border-navy-700'} rounded-xl p-4 flex items-center gap-4 relative overflow-hidden group hover:bg-navy-750 transition-colors`}
                      >
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl shrink-0 ${isUnlocked ? 'bg-yellow-500/10 grayscale-0' : 'bg-navy-900 grayscale opacity-50'}`}>
                              {isUnlocked ? ach.icon : <Lock size={18} className="text-gray-500" />}
                          </div>
                          <div className="flex-1 text-left">
                              <h4 className={`text-sm font-bold ${isUnlocked ? 'text-white' : 'text-gray-500'}`}>{ach.title}</h4>
                              <div className="mt-2 h-1.5 w-full bg-navy-900 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${isUnlocked ? 'bg-yellow-400' : 'bg-gray-600'}`} style={{ width: `${percent}%` }} />
                              </div>
                          </div>
                      </button>
                  );
              })}
          </div>
      </div>

      {showLearnedModal && (
          <div className="fixed inset-0 z-50 flex flex-col bg-navy-900 animate-in slide-in-from-bottom duration-300">
              <div className="p-4 border-b border-navy-700 flex items-center justify-between bg-navy-900/95 backdrop-blur">
                  <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2"><Award className="text-green-400" /> Mastered Words</h2>
                      <p className="text-xs text-gray-400">Repeated 30+ times</p>
                  </div>
                  <button onClick={() => setShowLearnedModal(false)}><X className="text-gray-400" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {learnedWords.length > 0 ? (
                      learnedWords.map((item, idx) => (
                          <div key={item.word.id + idx} className="bg-navy-800 p-4 rounded-xl border border-navy-700 flex justify-between items-center">
                              <div>
                                  <div className="font-bold text-white text-lg">{item.word.en}</div>
                                  <div className="text-gray-400 text-sm">{item.word.ar}</div>
                                  <div className="flex items-center gap-2 mt-2">
                                     <span className="text-[10px] bg-navy-900 px-2 py-0.5 rounded text-gray-500 flex items-center gap-1">
                                        <Tag size={10} /> {item.topic}
                                     </span>
                                  </div>
                              </div>
                              <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center border border-green-500/30">
                                  <Check className="text-green-500" size={16} />
                              </div>
                          </div>
                      ))
                  ) : (
                      <div className="flex flex-col items-center justify-center h-64 text-center">
                          <Lock size={24} className="text-gray-600 mb-4" />
                          <p className="text-gray-400">No mastered words yet.</p>
                          <p className="text-xs text-gray-600 mt-2">Keep training to increase mastery!</p>
                      </div>
                  )}
              </div>
          </div>
      )}

      {showShopModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <div className="bg-navy-900 border border-navy-700 w-full max-w-sm rounded-3xl p-6 shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                      <h2 className="text-xl font-bold text-white flex items-center gap-2"><ShoppingBag className="text-cyan-400" /> XP Shop</h2>
                      <button onClick={() => setShowShopModal(false)}><X className="text-gray-500" /></button>
                  </div>
                  <div className="text-center mb-6 p-4 bg-navy-800 rounded-2xl border border-navy-700">
                      <p className="text-gray-400 text-xs uppercase font-bold">Your Balance</p>
                      <p className="text-3xl font-bold text-yellow-400 mt-1">{profile.xp} XP</p>
                  </div>
                  <div className="space-y-3">
                      <button onClick={() => handlePurchase('freeze', 200)} className="w-full flex items-center justify-between p-4 bg-navy-800 rounded-xl border border-navy-700">
                          <div className="flex items-center gap-3">
                              <div className="bg-cyan-900/30 p-2 rounded-lg"><Snowflake size={20} className="text-cyan-400" /></div>
                              <div className="text-left"><p className="font-bold text-white text-sm">Streak Freeze</p><p className="text-xs text-gray-500">Protect streak for 1 day</p></div>
                          </div>
                          <span className="text-yellow-400 font-bold text-sm">200 XP</span>
                      </button>
                      <button onClick={() => handlePurchase('gold_frame', 500)} className="w-full flex items-center justify-between p-4 bg-navy-800 rounded-xl border border-navy-700">
                          <div className="flex items-center gap-3">
                              <div className="bg-yellow-900/30 p-2 rounded-lg"><Palette size={20} className="text-yellow-400" /></div>
                              <div className="text-left"><p className="font-bold text-white text-sm">Gold Frame</p><p className="text-xs text-gray-500">Shine on leaderboard</p></div>
                          </div>
                          <span className="text-yellow-400 font-bold text-sm">500 XP</span>
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default AnalysisDashboard;
