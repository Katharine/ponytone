import React, { useState, useEffect, useRef } from 'react';
import { Music, Copy, Check } from 'lucide-react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';

import { useAudioEngine } from '../../hooks/useAudioEngine';
import { fixedTimestamp } from '../../utils/ntp';
import type { PlayerState } from '../CanvasRenderer';

import { usePartySocket } from './hooks/usePartySocket';
import { useTrackDownloader } from './hooks/useTrackDownloader';
import { PartyLobby } from './PartyLobby';
import { GameArena } from './GameArena';
import { PartyResults } from './PartyResults';

interface PartyRoomProps {
  partyId: string;
  nick: string;
  mode: 'computer' | 'con';
  onLeave: () => void;
}

export const PartyRoom: React.FC<PartyRoomProps> = ({ partyId, nick, mode, onLeave }) => {
  // Tabs & Settings Panels
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [audioContextState, setAudioContextState] = useState<string>('suspended');
  const [audioInteractive, setAudioInteractive] = useState(false);
  const [gameTime, setGameTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);
  
  const gameTimeRef = useRef(0);
  const isPlayingRef = useRef(false);

  // Sync refs
  useEffect(() => { gameTimeRef.current = gameTime; }, [gameTime]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);

  // Settings and Dimensions
  const [dimensions, setDimensions] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initialize AudioContext early to bypass browser autoplay blocks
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

  // Early microphone permission request for computer mode
  useEffect(() => {
    if (mode === 'computer') {
      console.log('Requesting early microphone permission...');
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then((stream) => {
          stream.getTracks().forEach((track) => track.stop());
        })
        .catch((err) => {
          console.warn('Early microphone permission denied or failed:', err);
        });
    }
  }, [mode]);

  // Generate QR Code for Con Mode mic pairing
  useEffect(() => {
    if (mode === 'con') {
      const pairingUrl = `${window.location.origin}/mic/${partyId}`;
      QRCode.toDataURL(pairingUrl, {
        width: 150,
        margin: 1,
      })
      .then((url) => setQrCodeUrl(url))
      .catch((err) => console.error('Failed to generate QR code:', err));
    }
  }, [partyId, mode]);

  // Core socket hooks
  const {
    activeTab,
    setActiveTab,
    songs,
    playlist,
    members,
    playersReadyState,
    playersLoadProgress,
    activeSong,
    setActiveSong,
    activeSongItem,
    setActiveSongItem,
    lobbySongParts,
    lobbyAssignments,
    scoreList,
    setScoreList,
    playersState,
    setPlayersState,
    myChannel,
    socket,
    addToQueue,
    removeFromQueue,
    handlePartChange,
    handleLobbyPartChange,
    calculateIncrementalScore,
    playOnTVRef,
    activeSongItemRef,
    membersRef,
    playersStateRef,
    activeSongRef,
  } = usePartySocket({
    partyId,
    nick,
    mode,
    onLoadTrack: (songId, _partIdx) => handleLoadTrack(songId),
    onStartGame: (serverStartTimestamp) => handleStartGame(serverStartTimestamp),
  });

  const { downloadTrack, loadingSong, audioBufferRef } = useTrackDownloader({ current: socket });

  // Clean audio source node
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

  // Launch Game Gameplay Setup
  const handleLoadTrack = async (songId: number) => {
    cleanupAudio();
    setActiveTab('game');

    const audioCtx = audioContextRef.current || new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContextRef.current = audioCtx;

    try {
      const { songObj, songItem } = await downloadTrack(
        songId,
        songs,
        audioCtx,
        setActiveSong,
        setActiveSongItem
      );

      const hasDuet = songObj.parts.length > 1;
      const numParts = songObj.parts.length;

      const isLocalActive = playOnTVRef.current;
      const activePlayers: PlayerState[] = [];

      const getAssignedPart = (ch: string, idx: number) => {
        if (!hasDuet) return 0;
        if (lobbyAssignments[ch] !== undefined) {
          return lobbyAssignments[ch];
        }
        return idx % numParts;
      };

      if (isLocalActive) {
        const myMember = membersRef.current[myChannel];
        activePlayers.push({
          id: 0,
          nick: myMember?.nick || nick,
          colour: myMember?.colour || '#058fbe',
          part: getAssignedPart(myChannel, 0),
          score: 0,
          notes: [],
          channel: myChannel,
          difficulty: (myMember?.difficulty || 'normal') as any,
        });
      }

      Object.entries(membersRef.current)
        .filter(([ch]) => ch !== myChannel)
        .forEach(([ch, m], idx) => {
          const playerIdx = isLocalActive ? idx + 1 : idx;
          activePlayers.push({
            id: playerIdx,
            nick: m.nick,
            colour: m.colour,
            part: getAssignedPart(ch, playerIdx),
            score: 0,
            notes: [],
            channel: ch,
            difficulty: (m.difficulty || 'normal') as any,
          });
        });

      setPlayersState(activePlayers);

      const initialAssignments: { [channel: string]: number } = {};
      activePlayers.forEach((p) => {
        if (p.channel) initialAssignments[p.channel] = p.part;
      });

      const partNames = songObj.parts.map((_, i: number) => songObj.partNames?.[i] || songItem?.duet?.[i] || `Part ${i + 1}`);

      socket?.send(JSON.stringify({
        action: 'trackLoaded',
        song: songId,
        numParts: songObj.parts.length,
        partNames: partNames,
        assignments: initialAssignments
      }));

    } catch (err) {
      console.error('Error loading game track:', err);
      alert('Failed to load song files. Returning to lobby.');
      setActiveTab('lobby');
    }
  };

  const handleCopyLink = () => {
    const inviteUrl = `${window.location.origin}/party/${partyId}`;
    navigator.clipboard.writeText(inviteUrl)
      .then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      })
      .catch((err) => console.error('Failed to copy link:', err));
  };

  // Start Sync Playback
  const handleStartGame = (serverStartTimestamp: number) => {
    if (!audioContextRef.current || !audioBufferRef.current) {
      console.error('Failed to start sync playback: AudioBuffer not fully decoded.');
      return;
    }

    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch((err) => {
        console.warn('Failed to resume audio context in handleStartGame:', err);
      });
    }

    const now = fixedTimestamp();
    const delay = (serverStartTimestamp - now) / 1000;

    try {
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBufferRef.current;
      source.connect(audioContextRef.current.destination);
      audioNodeRef.current = source;

      if (delay > 0) {
        const playTime = audioContextRef.current.currentTime + delay;
        source.start(playTime);
        startTimeRef.current = playTime;
      } else {
        source.start(0, -delay);
        startTimeRef.current = audioContextRef.current.currentTime + delay;
      }
    } catch (err) {
      console.error('Error starting audio source:', err);
    }

    setIsPlaying(true);

    const frame = () => {
      if (!audioContextRef.current || !audioBufferRef.current) return;
      const elapsedSec = audioContextRef.current.currentTime - startTimeRef.current;
      const elapsedMs = Math.max(0, elapsedSec * 1000);
      setGameTime(elapsedMs);

      if (elapsedSec < 0) {
        setCountdown(Math.ceil(-elapsedSec));
      } else {
        setCountdown(null);
      }

      if (elapsedMs >= audioBufferRef.current.duration * 1000) {
        handleSongFinish();
      } else {
        animationFrameRef.current = requestAnimationFrame(frame);
      }
    };
    animationFrameRef.current = requestAnimationFrame(frame);
  };

  const handlePitchDetected = (note: any) => {
    if (!isPlayingRef.current || !activeSongRef.current) return;

    const currentBeat = activeSongRef.current.msToBeats(gameTimeRef.current);
    if (currentBeat < 0) return;

    socket?.send(JSON.stringify({
      action: 'sangNotes',
      notes: [{ time: currentBeat, note: note.number }]
    }));

    setPlayersState((prev) =>
      prev.map((player) => {
        if (player.channel === myChannel) {
          const exists = player.notes.some((n: any) => n.time === currentBeat);
          if (exists) return player;
          
          const updatedNotes = [...player.notes, { time: currentBeat, note: note.number }];
          const score = calculateIncrementalScore(activeSongRef.current!, player.part, updatedNotes, player.difficulty);

          return {
            ...player,
            notes: updatedNotes,
            score: score,
          };
        }
        return player;
      })
    );
  };

  // Run native microphone autocorrelation hook
  const { start: startMic, stop: stopMic } = useAudioEngine(handlePitchDetected);

  useEffect(() => {
    const hasLocalPlayer = playersStateRef.current.some(p => p.channel === myChannel);
    if (isPlaying && activeTab === 'game' && hasLocalPlayer) {
      startMic().catch((e) => console.error('Failed to trigger mic capture:', e));
    } else {
      stopMic();
    }
  }, [isPlaying, activeTab]);

  const handleSongFinish = async () => {
    cleanupAudio();
    setActiveTab('results');
    
    const songItem = activeSongItemRef.current;
    if (!songItem) return;

    socket?.send(JSON.stringify({ action: 'songFinished' }));

    const activePlayers = playersStateRef.current;
    const sortedMembers = Object.entries(membersRef.current).sort((a, b) => a[1].id - b[1].id);
    const isCoordinator = mode === 'con' 
      ? !playOnTVRef.current 
      : (sortedMembers.length === 0 || sortedMembers[0][0] === myChannel);

    const mySubmissions = activePlayers.filter((player) => {
      if (!player.channel) return false;
      if (player.channel === myChannel) return true;
      const memberInfo = membersRef.current[player.channel];
      return !!(isCoordinator && memberInfo && (memberInfo as any).isMic);
    });

    let didSubmit = false;
    for (const player of mySubmissions) {
      try {
        const response = await fetch(`/api/songs/${songItem.id}/highscores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nick: player.nick,
            part: player.part,
            replay_log: player.notes.map((n: any) => ({ time: n.time, note: n.note })),
            difficulty: player.difficulty || 'normal'
          }),
        });

        if (response.ok) {
          confetti({ particleCount: 50, spread: 60 });
          didSubmit = true;
        }
      } catch (e) {
        console.error(`Error submitting scoring verification for ${player.nick}:`, e);
      }
    }

    try {
      const scoresRes = await fetch(`/api/songs/${songItem.id}/highscores`);
      if (scoresRes.ok) {
        const rankings = await scoresRes.json();
        setScoreList(rankings);
      }
    } catch (e) {
      console.error('Error fetching rankings:', e);
    }

    if (didSubmit) {
      socket?.send(JSON.stringify({ action: 'scoreSubmitted' }));
    }
  };

  return (
    <div className="party-room-container">
      {mode === 'con' && (!audioInteractive || audioContextState === 'suspended') && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
          background: 'rgba(239, 68, 68, 0.9)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          borderRadius: '16px',
          padding: '16px 24px',
          color: '#fff',
          fontWeight: 'bold',
          fontSize: '15px',
          boxShadow: '0 8px 32px rgba(239, 68, 68, 0.3)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          animation: 'pulse 2s infinite',
          cursor: 'pointer',
        }}>
          <span style={{ fontSize: '20px' }}>🔊</span>
          <span>Click anywhere on this screen to enable audio playback!</span>
        </div>
      )}

      {/* Top Navbar (only rendered outside active game screen for immersive TV projection) */}
      {activeTab !== 'game' && (
        <header className="party-navbar glass-panel">
          <div className="nav-brand">
            <Music size={24} style={{ color: '#c084fc' }} />
            <span>Ponytone Lobby: <strong>{partyId}</strong></span>
          </div>
          
          <div className="nav-controls">
            <button onClick={handleCopyLink} className="btn-nav" title="Copy Invite Link">
              {copiedLink ? <Check size={18} style={{ color: '#4ade80' }} /> : <Copy size={18} />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>

            <button onClick={onLeave} className="btn-leave">
              Leave Room
            </button>
          </div>
        </header>
      )}

      {/* Conditional Presentation Views */}
      {activeTab === 'lobby' && (
        <PartyLobby
          partyId={partyId}
          mode={mode}
          nick={nick}
          songs={songs}
          playlist={playlist}
          members={members}
          playersReadyState={playersReadyState}
          myChannel={myChannel}
          socket={socket}
          qrCodeUrl={qrCodeUrl}
          lobbySongParts={lobbySongParts}
          lobbyAssignments={lobbyAssignments}
          addToQueue={addToQueue}
          removeFromQueue={removeFromQueue}
          handleLobbyPartChange={handleLobbyPartChange}
        />
      )}

      {activeTab === 'game' && (
        <GameArena
          activeSong={activeSong}
          playersState={playersState}
          gameTime={gameTime}
          audioBufferDuration={audioBufferRef.current ? audioBufferRef.current.duration * 1000 : 0}
          dimensions={dimensions}
          isPlaying={isPlaying}
          countdown={countdown}
          loadingSong={loadingSong}
          playersLoadProgress={playersLoadProgress}
          activeSongItem={activeSongItem}
          mode={mode}
          nick={nick}
          myChannel={myChannel}
          members={members}
          handlePartChange={handlePartChange}
          handleSongFinish={handleSongFinish}
        />
      )}

      {activeTab === 'results' && (
        <PartyResults
          playersState={playersState}
          scoreList={scoreList}
          onReturnToLobby={() => {
            socket?.send(JSON.stringify({ action: 'returnedToLobby' }));
            setActiveTab('lobby');
          }}
        />
      )}
    </div>
  );
};
