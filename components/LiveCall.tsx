
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { getApiKey, getUserProfile, logSession, addXP } from '../services/storage';
import TalkingFace from './TalkingFace';
import { Emotion } from '../utils/renderUtils';
import { Mic, MicOff, PhoneOff, Pause, Play, RotateCcw, Volume2, Video } from 'lucide-react';
import { TrainingSession } from '../types';

interface Props {
  onEndCall: () => void;
}

const LiveCall: React.FC<Props> = ({ onEndCall }) => {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'paused' | 'error'>('connecting');
  const [volume, setVolume] = useState(0); // AI Volume
  
  // Animation Logic States
  const [emotion, setEmotion] = useState<Emotion>('curious'); 
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  
  // Controls
  const [isMuted, setIsMuted] = useState(false);
  const [outputVolume, setOutputVolume] = useState(1.0);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [connectionId, setConnectionId] = useState(0);
  
  // Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeRef = useRef(true);
  const isPausedRef = useRef(false);
  const startTimeRef = useRef<number>(Date.now());
  
  // Silence Detection
  const silenceTimerRef = useRef<number | null>(null);

  const profile = getUserProfile();

  // --- Timer ---
  useEffect(() => {
    let interval: any;
    if (status === 'connected') {
        // Start timer logic
        interval = setInterval(() => {
            setTimerSeconds(s => s + 1);
        }, 1000);
    }
    return () => clearInterval(interval);
  }, [status]);

  const formatTime = (totalSeconds: number) => {
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- AGGRESSIVE CLEANUP FUNCTION ---
  const cleanupAudio = () => {
      // 1. KILL SWITCH: Prevent any further async execution
      activeRef.current = false;

      // 2. Stop Processor (The "Ear") - Stops sending data to AI
      if (processorRef.current) {
          processorRef.current.disconnect();
          processorRef.current.onaudioprocess = null;
          processorRef.current = null;
      }

      // 3. Stop Media Stream (The "Mic") - Releases Hardware
      if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach(track => {
              track.stop(); // Hardware stop
              track.enabled = false; // Software stop
          });
          mediaStreamRef.current = null;
      }

      // 4. Close Audio Context (The "Engine") - Stops playback/processing
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close().catch(e => console.error("Error closing AudioContext", e));
          audioContextRef.current = null;
      }
      
      if (outputGainRef.current) {
          outputGainRef.current.disconnect();
          outputGainRef.current = null;
      }

      // 5. Kill Timers
      if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
      }

      // 6. Kill Session Reference
      sessionRef.current = null;
  };

  // --- Connection ---
  useEffect(() => {
    activeRef.current = true;
    startTimeRef.current = Date.now(); // Reset start time
    
    // Improved Connect function with exponential backoff
    const connect = async (retries = 3, delay = 1000) => {
        // Immediate check: If user cancelled/left, stop immediately
        if (!activeRef.current) return;

        const apiKey = getApiKey();
        if (!apiKey) {
            if (activeRef.current) setStatus('error');
            return;
        }

        const ai = new GoogleGenAI({ apiKey });

        try {
            // Setup Audio Context inside try block to catch init errors
            const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
            audioContextRef.current = ac;

            const gainNode = ac.createGain();
            gainNode.connect(ac.destination);
            outputGainRef.current = gainNode;

            // Get Media Stream (only once if possible, or retry if failed)
            if (!mediaStreamRef.current) {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                // Double check active state after async getUserMedia
                if (!activeRef.current) {
                    stream.getTracks().forEach(t => t.stop());
                    return;
                }
                mediaStreamRef.current = stream;
            }
            const stream = mediaStreamRef.current!;

            // Voice Config from Profile
            const voiceName = profile.voiceSettings?.name || 'Kore';
            
            const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-12-2025',
            callbacks: {
                onopen: () => {
                if (activeRef.current) {
                    setStatus('connected');
                    setEmotion('curious'); 
                    
                    // FORCE GREETING
                    const greetingInstruction = "Hi friend, how are you?";

                    // Send hidden instruction to force greeting
                    sessionPromise.then(session => {
                        if (activeRef.current) {
                            session.sendRealtimeInput([{ 
                                text: `System: User has connected. Say EXACTLY this sentence now: "${greetingInstruction}"` 
                            }]);
                        }
                    });
                }
                
                const source = ac.createMediaStreamSource(stream);
                const processor = ac.createScriptProcessor(4096, 1, 1);
                processorRef.current = processor;
                
                processor.onaudioprocess = (e) => {
                    // Strict Guard: If inactive or paused, do absolutely nothing
                    if (!activeRef.current || isPausedRef.current) return;

                    const input = e.inputBuffer.getChannelData(0);
                    
                    // 1. Detect User Speaking (RMS Volume)
                    let sum = 0;
                    for(let i=0; i<input.length; i+=10) sum += input[i] * input[i];
                    const rms = Math.sqrt(sum / (input.length/10));
                    
                    // VAD Threshold
                    if (rms > 0.02) {
                        if (!isUserSpeaking) setIsUserSpeaking(true);
                        if (isThinking) setIsThinking(false);
                        // Reset silence timer
                        if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
                        silenceTimerRef.current = window.setTimeout(() => {
                            if (activeRef.current) {
                                setIsUserSpeaking(false);
                                setIsThinking(true); // User stopped -> Thinking
                            }
                        }, 800);
                    }

                    if (isMuted) return;

                    const l = input.length;
                    const int16 = new Int16Array(l);
                    for (let i = 0; i < l; i++) {
                        const s = Math.max(-1, Math.min(1, input[i]));
                        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                    }
                    
                    let binary = '';
                    const bytes = new Uint8Array(int16.buffer);
                    const len = bytes.byteLength;
                    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
                    const b64 = btoa(binary);
                    
                    // Use sessionRef if available, otherwise fallback to promise
                    if (sessionRef.current) {
                        sessionRef.current.sendRealtimeInput({ 
                            media: { mimeType: `audio/pcm;rate=${ac.sampleRate}`, data: b64 } 
                        });
                    } else {
                        sessionPromise.then(session => {
                            if (activeRef.current) {
                                session.sendRealtimeInput({ 
                                    media: { mimeType: `audio/pcm;rate=${ac.sampleRate}`, data: b64 } 
                                });
                            }
                        });
                    }
                };
                
                source.connect(processor);
                processor.connect(ac.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                const data = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (data && activeRef.current && !isPausedRef.current) {
                    // AI is speaking
                    setIsThinking(false);
                    setIsUserSpeaking(false);
                    // While speaking, neutral is good, but subtle happy looks real
                    setEmotion('neutral'); 

                    const binaryString = atob(data);
                    const len = binaryString.length;
                    const bytes = new Uint8Array(len);
                    for(let i=0; i<len; i++) bytes[i] = binaryString.charCodeAt(i);
                    
                    const dataInt16 = new Int16Array(bytes.buffer);
                    const float32 = new Float32Array(dataInt16.length);
                    let sum = 0;
                    for(let i=0; i<dataInt16.length; i++) {
                        const floatSample = dataInt16[i] / 32768.0;
                        float32[i] = floatSample;
                        sum += Math.abs(floatSample);
                    }
                    
                    // Volume for Lip Sync (normalized heavily)
                    setVolume(Math.min(1, (sum / float32.length) * 8));

                    // Guard against closed context
                    if (ac.state === 'closed') return;

                    const audioBuffer = ac.createBuffer(1, float32.length, 24000);
                    audioBuffer.getChannelData(0).set(float32);

                    const source = ac.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(outputGainRef.current!);
                    
                    const currentTime = ac.currentTime;
                    if (nextStartTimeRef.current < currentTime) nextStartTimeRef.current = currentTime;
                    
                    source.start(nextStartTimeRef.current);
                    nextStartTimeRef.current += audioBuffer.duration;
                    
                    setTimeout(() => {
                        if(activeRef.current) setVolume(0);
                    }, audioBuffer.duration * 1000);
                }
                },
                onclose: () => { 
                    // No op
                },
                onerror: (e) => { 
                    console.error("Live API Error:", e); 
                    if (activeRef.current) {
                        // Optional: Handle error state
                    }
                }
            },
            config: {
                responseModalities: [Modality.AUDIO],
                // Optimized System Instructions for Speed and Natural Conversation
                systemInstruction: `You are Lery, a friendly English tutor. User Level: ${profile.proficiencyLevel}. 
                CRITICAL INSTRUCTIONS:
                1. Keep responses SHORT, CLEAR, and LOW-LATENCY. No long lectures.
                2. Speak at a natural human pace.
                3. Avoid long pauses or overlong explanations.
                4. Maintain a friendly, relaxed tone.
                5. If the user makes a mistake, correct them gently and briefly.`,
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } } }
            }
            });

            // CRITICAL FIX: Await the session promise to catch network errors during connection phase
            const session = await sessionPromise;
            // Only assign if we are still active
            if (activeRef.current) {
                sessionRef.current = session;
            } else {
                // If we became inactive during await, close immediately
                session.close();
            }

        } catch (e) {
            console.error("Connection failed", e);
            // Cleanup previous context attempt
            if (audioContextRef.current) {
                audioContextRef.current.close().catch(() => {});
                audioContextRef.current = null;
            }

            if (retries > 0) {
                console.warn(`Retrying connection... (${retries} attempts left)`);
                await new Promise(r => setTimeout(r, delay));
                // RECURSIVE CHECK: Only retry if still active
                if (activeRef.current) connect(retries - 1, delay * 2);
            } else {
                if (activeRef.current) setStatus('error');
            }
        }
    };

    connect();

    return () => {
      cleanupAudio();
    };
  }, [connectionId]);

  const handleEndCall = () => {
      // 1. HARD STOP: Immediately kill all audio and processing
      cleanupAudio();

      // Log Session Duration
      const endTime = Date.now();
      const durationSeconds = (endTime - startTimeRef.current) / 1000;
      
      // LOGIC: Reward +20 XP ONLY if call > 10 mins (600 seconds)
      const earnedXP = durationSeconds >= 600 ? 20 : 0;

      if (durationSeconds > 5) {
          const session: TrainingSession = {
              id: Math.random().toString(),
              deckId: 'ai-conversation', // Special ID for AI calls
              startTime: startTimeRef.current,
              endTime: endTime,
              wordsReviewCount: Math.floor(durationSeconds / 10), // Approx 1 word interaction per 10s
              accuracy: 1 // Calls are practice, assume 100% effort
          };
          logSession(session);
          
          if (earnedXP > 0) {
              addXP(earnedXP);
              alert(`Great conversation! +${earnedXP} XP earned.`);
          }
      }

      onEndCall();
  };

  const togglePause = () => {
      if (status === 'paused') {
          isPausedRef.current = false;
          setStatus('connected');
          setEmotion('curious');
      } else {
          isPausedRef.current = true;
          setStatus('paused');
          setEmotion('neutral');
          setVolume(0);
      }
  };

  const toggleMute = () => setIsMuted(!isMuted);

  const handleRestart = () => {
      if (sessionRef.current) {
          sessionRef.current.sendRealtimeInput({
              content: { parts: [{ text: "System: Reset conversation. Greet user again with 'Hi friend, how are you?'." }] }
          });
          setEmotion('curious');
      }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = parseFloat(e.target.value);
      setOutputVolume(v);
      if (outputGainRef.current) {
          outputGainRef.current.gain.setValueAtTime(v, audioContextRef.current!.currentTime);
      }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-900 flex flex-col items-center justify-between p-6 animate-in slide-in-from-bottom duration-300">
       
       <div className="mt-8 flex flex-col items-center w-full relative">
           <h2 className="text-xl font-bold text-white mb-1 tracking-wide">Lery</h2>
           <div className={`px-3 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-2 ${status === 'connected' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
               <span className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'}`}></span>
               {status === 'paused' ? 'PAUSED' : formatTime(timerSeconds)}
           </div>
       </div>

       <div className="flex-1 flex flex-col items-center justify-center w-full relative">
           <TalkingFace 
                volume={volume} 
                color={profile.frameColor === 'gold' ? '#facc15' : '#22d3ee'} 
                emotion={emotion}
                isUserSpeaking={isUserSpeaking}
                isThinking={isThinking}
           />
           {status === 'paused' && (
               <div className="absolute inset-0 flex items-center justify-center bg-navy-900/50 backdrop-blur-sm z-10 rounded-3xl">
                   <Play size={48} className="text-white opacity-80" />
               </div>
           )}
           {status === 'error' && (
               <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-900/80 backdrop-blur-sm z-10 rounded-3xl text-center px-6">
                   <PhoneOff size={48} className="text-red-500 mb-4" />
                   <p className="text-red-400 font-bold mb-2">Connection Failed</p>
                   <button onClick={() => { setStatus('connecting'); setConnectionId(c => c + 1); }} className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors">
                       Retry
                   </button>
               </div>
           )}
       </div>

       <div className="w-full max-w-sm mb-8 space-y-6">
           <div className="flex items-center gap-4 px-4">
               <Volume2 size={16} className="text-gray-500" />
               <input 
                 type="range" min="0" max="1" step="0.1" 
                 value={outputVolume}
                 onChange={handleVolumeChange}
                 className="w-full h-1.5 bg-navy-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
               />
           </div>

           <div className="flex items-center justify-between px-2">
               <button 
                  onClick={toggleMute}
                  className={`p-4 rounded-full transition-all duration-200 border ${isMuted ? 'bg-white text-navy-900 border-white' : 'bg-navy-800 text-white border-navy-700 hover:bg-navy-750'}`}
               >
                   {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
               </button>

               <button 
                 onClick={handleEndCall}
                 className="p-6 rounded-full bg-red-500 text-white hover:bg-red-600 shadow-xl shadow-red-500/30 transform active:scale-95 transition-all"
               >
                   <PhoneOff size={32} fill="currentColor" />
               </button>

               <button 
                  onClick={togglePause}
                  className={`p-4 rounded-full transition-all duration-200 border ${status === 'paused' ? 'bg-yellow-400 text-navy-900 border-yellow-400' : 'bg-navy-800 text-white border-navy-700 hover:bg-navy-750'}`}
               >
                   {status === 'paused' ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
               </button>
           </div>
           
           <div className="text-center">
               <button 
                onClick={handleRestart}
                className="text-gray-500 text-xs flex items-center justify-center gap-1 mx-auto hover:text-cyan-400 transition-colors py-2"
               >
                   <RotateCcw size={12} /> Restart Conversation
               </button>
           </div>
       </div>
    </div>
  );
};

export default LiveCall;
