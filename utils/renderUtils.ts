
export type Emotion = 'neutral' | 'happy' | 'surprised' | 'confused' | 'thinking' | 'listening' | 'curious';

export interface FaceState {
  headRotation: { x: number; y: number }; // -1 to 1 (Left/Right, Up/Down)
  mouthOpenness: number; // 0 to 1
  mouthWidth: number; // 0.8 to 1.2
  eyeOpenness: number; // 0 to 1
  eyebrowLift: number; // -1 (frown) to 1 (raised)
  gaze: { x: number; y: number }; // -1 to 1 relative to eyes
  blink: number; // 0 (open) to 1 (closed)
}

const THEME_NAVY = '#151E32';

export const drawAdvancedFace = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: FaceState,
  color: string,
  isTalking: boolean,
  emotion: Emotion
) => {
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const scale = Math.min(width, height) / 220;

  // Parallax Constants for 3D effect
  const headX = cx + state.headRotation.x * 12 * scale;
  const headY = cy + state.headRotation.y * 12 * scale;
  
  const faceX = cx + state.headRotation.x * 24 * scale;
  const faceY = cy + state.headRotation.y * 24 * scale;

  // 1. Head Shape
  ctx.beginPath();
  ctx.ellipse(headX, headY, 95 * scale, 105 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = THEME_NAVY;
  ctx.fill();
  
  // Outer Glow / Stroke
  if (isTalking) {
      ctx.shadowBlur = 15 + (10 * state.mouthOpenness);
      ctx.shadowColor = color;
  } else {
      ctx.shadowBlur = 8;
      ctx.shadowColor = color + '50';
  }
  ctx.lineWidth = 4 * scale;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.shadowBlur = 0; // Reset

  // 2. Eyes Container
  const eyeBaseY = faceY - 15 * scale;
  const eyeBaseXOffset = 38 * scale;
  const leftEyeX = faceX - eyeBaseXOffset;
  const rightEyeX = faceX + eyeBaseXOffset;

  // Eye Dimensions
  const eyeW = 26 * scale;
  const eyeH = 22 * scale;
  
  // Eyelid Calculation (blink 0 = open, 1 = closed)
  const currentEyeH = eyeH * (1 - state.blink) * state.eyeOpenness;

  // --- Draw Eyes ---
  ctx.fillStyle = color; 
  
  // Left Eye Sclera
  ctx.beginPath();
  ctx.ellipse(leftEyeX, eyeBaseY, eyeW / 2, Math.max(0.1, currentEyeH / 2), 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Right Eye Sclera
  ctx.beginPath();
  ctx.ellipse(rightEyeX, eyeBaseY, eyeW / 2, Math.max(0.1, currentEyeH / 2), 0, 0, Math.PI * 2);
  ctx.fill();

  // Pupils / Iris (Gaze)
  if (state.blink < 0.9) {
      const pupilXOffset = state.gaze.x * 10 * scale;
      const pupilYOffset = state.gaze.y * 8 * scale;
      const irisSize = 10 * scale;
      
      ctx.fillStyle = '#0B1121'; // Dark Navy for Iris
      
      // Left Iris
      ctx.beginPath();
      ctx.arc(leftEyeX + pupilXOffset, eyeBaseY + pupilYOffset, irisSize, 0, Math.PI * 2);
      ctx.fill();

      // Right Iris
      ctx.beginPath();
      ctx.arc(rightEyeX + pupilXOffset, eyeBaseY + pupilYOffset, irisSize, 0, Math.PI * 2);
      ctx.fill();

      // Reflection dot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(leftEyeX + pupilXOffset + 3*scale, eyeBaseY + pupilYOffset - 3*scale, 2.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rightEyeX + pupilXOffset + 3*scale, eyeBaseY + pupilYOffset - 3*scale, 2.5 * scale, 0, Math.PI * 2);
      ctx.fill();
  }

  // 3. Eyebrows
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5 * scale;
  ctx.lineCap = 'round';
  
  const browBaseY = eyeBaseY - 28 * scale;
  const browWidth = 24 * scale;

  // Calculate Asymmetric Lifts
  let leftLift = state.eyebrowLift;
  let rightLift = state.eyebrowLift;

  if (emotion === 'confused') {
      leftLift = 0.6; // Raised
      rightLift = -0.2; // Furrowed
  } else if (emotion === 'thinking') {
      leftLift = -0.1;
      rightLift = 0.3;
  } else if (emotion === 'curious') {
      leftLift = 0.4;
      rightLift = 0.4;
  }
  
  // Left Brow
  const lbInnerY = browBaseY + (leftLift < 0 ? 8 * scale : -2 * scale * leftLift); 
  const lbOuterY = browBaseY + (leftLift > 0 ? -6 * scale * leftLift : 0);
  const lbMidY = browBaseY - 6 * scale - (leftLift * 5 * scale);

  ctx.beginPath();
  ctx.moveTo(leftEyeX - browWidth/2 - 2*scale, lbOuterY);
  ctx.quadraticCurveTo(leftEyeX, lbMidY, leftEyeX + browWidth/2 + 2*scale, lbInnerY);
  ctx.stroke();

  // Right Brow
  const rbInnerY = browBaseY + (rightLift < 0 ? 8 * scale : -2 * scale * rightLift);
  const rbOuterY = browBaseY + (rightLift > 0 ? -6 * scale * rightLift : 0);
  const rbMidY = browBaseY - 6 * scale - (rightLift * 5 * scale);

  ctx.beginPath();
  ctx.moveTo(rightEyeX - browWidth/2 - 2*scale, rbInnerY);
  ctx.quadraticCurveTo(rightEyeX, rbMidY, rightEyeX + browWidth/2 + 2*scale, rbOuterY);
  ctx.stroke();


  // 4. Mouth
  const mouthY = faceY + 40 * scale;
  const mW = 40 * scale * state.mouthWidth;
  const mH = 5 * scale + (40 * scale * state.mouthOpenness); 

  ctx.fillStyle = color;
  ctx.beginPath();
  
  if (state.mouthOpenness < 0.05) {
      // Closed / Idle Mouth Expressions
      ctx.lineWidth = 3 * scale;
      ctx.lineCap = 'round';
      
      if (emotion === 'happy') {
           // Big Smile
           ctx.beginPath();
           ctx.arc(faceX, mouthY - 10*scale, 20*scale, 0.2*Math.PI, 0.8*Math.PI);
           ctx.stroke();
      } else if (emotion === 'confused' || emotion === 'thinking') {
           // Pursed lips
           ctx.beginPath();
           ctx.moveTo(faceX - 6*scale, mouthY);
           ctx.lineTo(faceX + 6*scale, mouthY);
           ctx.stroke();
      } else if (emotion === 'surprised') {
           // Small O
           ctx.beginPath();
           ctx.ellipse(faceX, mouthY, 6*scale, 8*scale, 0, 0, Math.PI*2);
           ctx.stroke();
      } else if (emotion === 'curious') {
           // Small neutral mouth
           ctx.beginPath();
           ctx.moveTo(faceX - 8*scale, mouthY);
           ctx.quadraticCurveTo(faceX, mouthY + 1*scale, faceX + 8*scale, mouthY);
           ctx.stroke();
      } else {
           // Neutral
           ctx.beginPath();
           ctx.moveTo(faceX - 10*scale, mouthY);
           ctx.quadraticCurveTo(faceX, mouthY + 2*scale, faceX + 10*scale, mouthY);
           ctx.stroke();
      }
  } else {
      // Talking / Open
      // Upper Lip
      ctx.moveTo(faceX - mW/2, mouthY);
      ctx.quadraticCurveTo(faceX, mouthY - (mH * 0.2), faceX + mW/2, mouthY);
      // Lower Lip
      ctx.quadraticCurveTo(faceX, mouthY + mH, faceX - mW/2, mouthY);
      ctx.fill();
      
      // Inner Mouth
      ctx.fillStyle = '#0B1121';
      ctx.beginPath();
      if (mH > 10 * scale) {
        ctx.moveTo(faceX - mW/2 + 4*scale, mouthY + 2*scale);
        ctx.quadraticCurveTo(faceX, mouthY + 2*scale, faceX + mW/2 - 4*scale, mouthY + 2*scale);
        ctx.quadraticCurveTo(faceX, mouthY + mH - 4*scale, faceX - mW/2 + 4*scale, mouthY + 2*scale);
        ctx.fill();
      }
  }
};
