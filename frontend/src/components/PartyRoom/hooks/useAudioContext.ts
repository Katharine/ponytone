import { useState, useEffect, useRef } from 'react';

export function useAudioContext() {
  const [audioContextState, setAudioContextState] = useState<string>('suspended');
  const [audioInteractive, setAudioInteractive] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Initialize AudioContext early
  useEffect(() => {
    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtxClass) {
      const audioCtx = new AudioCtxClass();
      audioContextRef.current = audioCtx;
      setAudioContextState(audioCtx.state);
      console.log('AudioContext initialized early. State:', audioCtx.state);

      const handleStateChange = () => {
        console.log('AudioContext state changed listener:', audioCtx.state);
        setAudioContextState(audioCtx.state);
      };
      audioCtx.addEventListener('statechange', handleStateChange);

      return () => {
        audioCtx.removeEventListener('statechange', handleStateChange);
      };
    }
  }, []);

  // Global handler to resume audio context on user interaction
  useEffect(() => {
    const resume = () => {
      const ctx = audioContextRef.current;
      if (ctx) {
        // Unlock browser audio hardware by playing a short, low-volume sine wave beep
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, ctx.currentTime);
          
          gain.gain.setValueAtTime(0.002, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.05);
          
          osc.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(0);
          osc.stop(ctx.currentTime + 0.05);
        } catch (e) {
          console.warn('Failed to play unlock beep:', e);
        }

        if (ctx.state === 'suspended') {
          ctx.resume().then(() => {
            setAudioContextState(ctx.state);
            setAudioInteractive(true);
          }).catch((err) => {
            console.warn('Failed to resume audio context:', err);
          });
        } else {
          setAudioContextState(ctx.state);
          setAudioInteractive(true);
        }
      }
    };
    window.addEventListener('click', resume);
    window.addEventListener('keydown', resume);
    return () => {
      window.removeEventListener('click', resume);
      window.removeEventListener('keydown', resume);
    };
  }, []);

  return {
    audioContextRef,
    audioContextState,
    audioInteractive,
  };
}
