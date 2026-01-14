
import React, { useRef, useEffect } from 'react';
import { drawAdvancedFace, FaceState, Emotion } from '../utils/renderUtils';

interface Props {
  volume: number; // 0 to 1
  color?: string;
  emotion: Emotion;
  isUserSpeaking: boolean;
  isThinking: boolean;
}

const TalkingFace: React.FC<Props> = ({ 
  volume, 
  color = '#22d3ee', 
  emotion, 
  isUserSpeaking, 
  isThinking 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Physics State
  const currentState = useRef<FaceState>({
    headRotation: { x: 0, y: 0 },
    mouthOpenness: 0,
    mouthWidth: 1,
    eyeOpenness: 1,
    eyebrowLift: 0,
    gaze: { x: 0, y: 0 },
    blink: 0
  });

  const targetState = useRef<FaceState>({
    headRotation: { x: 0, y: 0 },
    mouthOpenness: 0,
    mouthWidth: 1,
    eyeOpenness: 1,
    eyebrowLift: 0,
    gaze: { x: 0, y: 0 },
    blink: 0
  });

  const timeRef = useRef(0);
  const blinkTimer = useRef(0);
  const gazeTimer = useRef(0);

  // --- Logic Loop ---
  useEffect(() => {
    const t = targetState.current;
    
    // 1. Mouth Dynamics
    const vol = Math.min(1, volume * 2.5);
    t.mouthOpenness = vol;
    
    if (vol > 0.4) {
        t.mouthWidth = 0.85 + (1 - vol) * 0.2; 
    } else if (vol > 0.1) {
        t.mouthWidth = 1.1; 
    } else {
        t.mouthWidth = 1.0; 
    }

    // 2. Emotion Mapping
    if (isThinking) {
        t.eyebrowLift = -0.1;
        t.eyeOpenness = 0.7; 
        // Gaze wanders in animation loop
    } else if (isUserSpeaking) {
        // Active Listening
        t.eyebrowLift = 0.1;
        t.eyeOpenness = 1.05; 
        t.mouthWidth = 1.0;
        t.headRotation = { x: 0, y: 0.1 }; 
        t.gaze = { x: 0, y: 0 };
    } else {
        // Specific Emotions
        switch (emotion) {
            case 'happy':
                t.eyebrowLift = 0.4;
                t.mouthWidth = 1.15;
                t.eyeOpenness = 0.85; 
                t.headRotation = { x: 0, y: -0.05 };
                break;
            case 'surprised':
                t.eyebrowLift = 0.9;
                t.mouthWidth = 0.7; 
                t.eyeOpenness = 1.25; 
                t.headRotation = { x: 0, y: -0.1 };
                break;
            case 'confused':
                t.eyebrowLift = 0.2; 
                t.mouthWidth = 0.9;
                t.eyeOpenness = 0.9;
                t.headRotation = { x: 0.15, y: 0.05 };
                break;
            case 'curious':
                t.eyebrowLift = 0.4;
                t.mouthWidth = 1.0;
                t.eyeOpenness = 1.1; // Slightly wide eyes
                t.headRotation = { x: -0.1, y: 0.05 }; // Slight head tilt
                break;
            default: // Neutral
                t.eyebrowLift = 0.05;
                t.mouthWidth = 1.0;
                t.eyeOpenness = 1.0;
                t.headRotation = { x: 0, y: 0 };
                break;
        }
    }
  }, [volume, emotion, isUserSpeaking, isThinking]);


  // --- Animation Loop ---
  useEffect(() => {
    let animationFrameId: number;
    const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

    const loop = () => {
      timeRef.current += 0.016;
      const now = timeRef.current;
      const c = currentState.current;
      const t = targetState.current;

      // 1. Blinking Logic
      if (blinkTimer.current <= 0) {
          c.blink = 1; 
          blinkTimer.current = 3 + Math.random() * 5; 
      } else {
          blinkTimer.current -= 0.016;
          if (c.blink > 0) c.blink -= 0.15; 
          if (c.blink < 0) c.blink = 0;
      }

      // 2. Gaze & Head Idling
      if (isThinking) {
          t.headRotation.x = Math.sin(now * 0.5) * 0.1 + 0.1;
          t.headRotation.y = Math.cos(now * 0.3) * 0.1 - 0.2;
          t.gaze.x = 0.5;
          t.gaze.y = -0.6;
      } else if (isUserSpeaking) {
          // Micro-nods
          const nod = Math.abs(Math.sin(now * 4)) * 0.05;
          c.headRotation.y = lerp(c.headRotation.y, t.headRotation.y + nod, 0.1);
          t.gaze.x = 0;
          t.gaze.y = 0;
      } else {
          // Idle Breathing
          t.headRotation.y = Math.sin(now * 1.2) * 0.02; 
          
          // Saccades
          gazeTimer.current -= 0.016;
          if (gazeTimer.current <= 0) {
              if (Math.random() > 0.8) {
                  t.gaze.x = (Math.random() - 0.5) * 0.5;
                  t.gaze.y = (Math.random() - 0.5) * 0.3;
              } else {
                  t.gaze.x = 0;
                  t.gaze.y = 0;
              }
              gazeTimer.current = 1.5 + Math.random() * 3;
          }
      }

      // 3. Physics Interpolation
      c.headRotation.x = lerp(c.headRotation.x, t.headRotation.x, 0.05);
      c.headRotation.y = lerp(c.headRotation.y, t.headRotation.y, 0.05);
      
      const mouthSpeed = volume > 0 ? 0.4 : 0.15;
      c.mouthOpenness = lerp(c.mouthOpenness, t.mouthOpenness, mouthSpeed); 
      c.mouthWidth = lerp(c.mouthWidth, t.mouthWidth, 0.1);
      
      c.eyebrowLift = lerp(c.eyebrowLift, t.eyebrowLift, 0.1);
      c.eyeOpenness = lerp(c.eyeOpenness, t.eyeOpenness, 0.12);
      
      // Gaze snaps faster (saccadic)
      c.gaze.x = lerp(c.gaze.x, t.gaze.x, 0.2);
      c.gaze.y = lerp(c.gaze.y, t.gaze.y, 0.2);

      // 4. Render
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
            drawAdvancedFace(
                ctx, 
                canvas.width, 
                canvas.height, 
                c, 
                color, 
                volume > 0.01,
                emotion
            );
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [volume, isUserSpeaking, isThinking, emotion]);

  return (
    <canvas 
      ref={canvasRef} 
      width={400} 
      height={400} 
      className="w-72 h-72 mx-auto"
    />
  );
};

export default TalkingFace;
