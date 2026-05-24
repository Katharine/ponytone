import { useState, useEffect, useRef } from 'react';
import { fixedTimestamp } from '../../../utils/ntp';

export function useGameLoop() {
  const [gameTime, setGameTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const audioNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);
  const gameTimeRef = useRef(0);
  const isPlayingRef = useRef(false);

  // Keep refs synchronized
  useEffect(() => { gameTimeRef.current = gameTime; }, [gameTime]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);

  const cleanupAudio = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (audioNodeRef.current) {
      try {
        audioNodeRef.current.stop();
      } catch (e) {}
      audioNodeRef.current.disconnect();
      audioNodeRef.current = null;
    }
    setIsPlaying(false);
    setCountdown(null);
  };

  const handleStartGame = (
    serverStartTimestamp: number,
    audioContext: AudioContext | null,
    audioBuffer: AudioBuffer | null,
    onFinish: () => void
  ) => {
    if (!audioContext || !audioBuffer) {
      console.error('Failed to start game loop: Audio subsystem not fully loaded.');
      return;
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch((err) => {
        console.warn('Failed to resume audio context in handleStartGame:', err);
      });
    }

    const now = fixedTimestamp();
    const delay = (serverStartTimestamp - now) / 1000;

    try {
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      audioNodeRef.current = source;

      if (delay > 0) {
        const playTime = audioContext.currentTime + delay;
        source.start(playTime);
        startTimeRef.current = playTime;
      } else {
        source.start(0, -delay);
        startTimeRef.current = audioContext.currentTime + delay;
      }
    } catch (err) {
      console.error('Error starting audio source node:', err);
    }

    setIsPlaying(true);

    const frame = () => {
      if (!audioContext || !audioBuffer) return;
      const elapsedSec = audioContext.currentTime - startTimeRef.current;
      const elapsedMs = Math.max(0, elapsedSec * 1000);
      setGameTime(elapsedMs);

      if (elapsedSec < 0) {
        setCountdown(Math.ceil(-elapsedSec));
      } else {
        setCountdown(null);
      }

      if (elapsedMs >= audioBuffer.duration * 1000) {
        onFinish();
      } else {
        animationFrameRef.current = requestAnimationFrame(frame);
      }
    };
    animationFrameRef.current = requestAnimationFrame(frame);
  };

  // Auto clean up loop on unmount
  useEffect(() => {
    return () => cleanupAudio();
  }, []);

  return {
    gameTime,
    isPlaying,
    countdown,
    audioNodeRef,
    startTimeRef,
    animationFrameRef,
    gameTimeRef,
    isPlayingRef,
    cleanupAudio,
    handleStartGame,
  };
}
