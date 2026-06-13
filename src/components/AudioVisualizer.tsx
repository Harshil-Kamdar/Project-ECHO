/**
 * Audio Visualizer Component
 * Vertical dual-sided energy wave visualization with center line
 * Shows provider on one side and patient on the other
 */

import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  audioStream: MediaStream | null;
  providerActive: boolean;
  patientActive: boolean;
  providerColor: string; // Hex color value
  patientColor: string; // Hex color value
  isRecording: boolean;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  audioStream,
  providerActive,
  patientActive,
  providerColor,
  patientColor,
  isRecording,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const timeRef = useRef<number>(0);

  useEffect(() => {
    if (!audioStream || !isRecording) {
      // Clear canvas when inactive
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#f9fafb';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          // Draw center line
          ctx.strokeStyle = '#e5e7eb';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(canvas.width / 2, 0);
          ctx.lineTo(canvas.width / 2, canvas.height);
          ctx.stroke();
        }
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set up audio context and analyser
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    const source = audioContext.createMediaStreamSource(audioStream);

    // Higher FFT size for better frequency resolution
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.3; // Less smoothing for more responsiveness
    analyser.minDecibels = -90; // Lower threshold for more sensitivity
    analyser.maxDecibels = -10;
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    audioContextRef.current = audioContext;
    analyserRef.current = analyser;
    dataArrayRef.current = dataArray;

    // Animation function
    const animate = (currentTime: number) => {
      if (!isRecording || !analyser || !dataArray) {
        return;
      }

      analyser.getByteFrequencyData(dataArray);
      timeRef.current = currentTime;

      // Clear canvas with light background
      ctx.fillStyle = '#f9fafb';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const centerX = canvas.width / 2;
      const maxHeight = canvas.height;
      
      // Simplified visualization - use fewer bins for minimal look
      const frequencyBins = Math.min(32, bufferLength);
      const binHeight = maxHeight / frequencyBins;
      
      // Lower sensitivity for minimal visualization
      const sensitivity = 1.5;

      // Draw center line
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, canvas.height);
      ctx.stroke();

      // Minimal bar visualization - Provider side (left)
      if (providerActive) {
        const barCount = 8; // Fewer bars for minimal look
        const barWidth = (centerX * 0.8) / barCount;
        const barSpacing = centerX * 0.8 / barCount;
        
        for (let i = 0; i < barCount; i++) {
          const freqIndex = Math.floor((i / barCount) * frequencyBins);
          const freqValue = dataArray[freqIndex] || 0;
          const normalized = Math.min(1, (freqValue / 255) * sensitivity);
          
          if (normalized < 0.1) continue;
          
          const barHeight = normalized * maxHeight * 0.6;
          const x = centerX - (i + 1) * barSpacing;
          const y = (maxHeight - barHeight) / 2;
          
          ctx.fillStyle = `rgba(64, 224, 208, ${0.3 + normalized * 0.5})`;
          ctx.fillRect(x, y, barWidth * 0.8, barHeight);
        }
      }

      // Minimal bar visualization - Patient side (right)
      if (patientActive) {
        const barCount = 8; // Fewer bars for minimal look
        const barWidth = (centerX * 0.8) / barCount;
        const barSpacing = centerX * 0.8 / barCount;
        
        for (let i = 0; i < barCount; i++) {
          const freqIndex = Math.floor((i / barCount) * frequencyBins);
          const freqValue = dataArray[freqIndex] || 0;
          const normalized = Math.min(1, (freqValue / 255) * sensitivity);
          
          if (normalized < 0.1) continue;
          
          const barHeight = normalized * maxHeight * 0.6;
          const x = centerX + i * barSpacing;
          const y = (maxHeight - barHeight) / 2;
          
          ctx.fillStyle = `rgba(64, 224, 208, ${0.3 + normalized * 0.5})`;
          ctx.fillRect(x, y, barWidth * 0.8, barHeight);
        }
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [audioStream, providerActive, patientActive, providerColor, patientColor, isRecording]);

  return (
    <div className="w-full h-full relative" style={{ background: '#0a2e1a' }}>
      {/* Metallic frame */}
      <div className="absolute inset-0 border-4 border-gray-400 rounded-lg" style={{ 
        boxShadow: 'inset 0 0 20px rgba(0, 0, 0, 0.5), 0 0 10px rgba(200, 200, 200, 0.3)',
        background: 'linear-gradient(135deg, rgba(200, 200, 200, 0.1) 0%, rgba(100, 100, 100, 0.1) 100%)'
      }}>
        {/* Inner dark border */}
        <div className="absolute inset-1 border-2 border-black rounded" style={{ background: '#0a2e1a' }}>
          <canvas
            ref={canvasRef}
            width={100}
            height={400}
            className="w-full h-full"
            style={{ display: 'block' }}
          />
          
          {/* Top connector (white cylinder) */}
          <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-4 rounded-full bg-white" style={{
            boxShadow: '0 2px 8px rgba(255, 255, 255, 0.5), inset 0 1px 2px rgba(0, 0, 0, 0.2)',
            zIndex: 10
          }} />
          
          {/* Bottom connector (white cylinder) */}
          <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-8 h-4 rounded-full bg-white" style={{
            boxShadow: '0 -2px 8px rgba(255, 255, 255, 0.5), inset 0 -1px 2px rgba(0, 0, 0, 0.2)',
            zIndex: 10
          }} />
        </div>
      </div>
      
      {/* Labels - positioned outside frame */}
      <div className="absolute -left-16 top-1/2 transform -translate-y-1/2 text-xs font-semibold text-white rotate-90 whitespace-nowrap" style={{ textShadow: '0 0 10px rgba(255, 255, 255, 0.8)' }}>
        Provider
      </div>
      <div className="absolute -right-16 top-1/2 transform -translate-y-1/2 text-xs font-semibold text-white rotate-90 whitespace-nowrap" style={{ textShadow: '0 0 10px rgba(255, 255, 255, 0.8)' }}>
        Patient
      </div>
    </div>
  );
};

