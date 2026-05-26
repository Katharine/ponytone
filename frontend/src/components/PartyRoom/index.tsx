import React, { useState, useEffect } from 'react';
import { Music, Copy, Check } from 'lucide-react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';

import { useAudioEngine } from '../../hooks/useAudioEngine';
import type { PlayerState } from '../CanvasRenderer';

import { usePartySocket } from './hooks/usePartySocket';
import { useTrackDownloader } from './hooks/useTrackDownloader';
import { useAudioContext } from './hooks/useAudioContext';
import { useGameLoop } from './hooks/useGameLoop';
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
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  // 1. AudioContext hook
  const { audioContextRef, audioContextState, audioInteractive } = useAudioContext();

  // 2. Game loop hook
  const {
    gameTime,
    isPlaying,
    countdown,
    cleanupAudio,
    handleStartGame,
    isPlayingRef,
    gameTimeRef,
  } = useGameLoop();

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
        width: 512,
        margin: 1,
      })
      .then((url) => setQrCodeUrl(url))
      .catch((err) => console.error('Failed to generate QR code:', err));
    }
  }, [partyId, mode]);

  // 3. Core socket hooks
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
    socketRef,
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
    onLoadTrack: (songId) => handleLoadTrack(songId),
    onStartGame: (serverStartTimestamp) => {
      handleStartGame(
        serverStartTimestamp,
        audioContextRef.current,
        audioBufferRef.current,
        handleSongFinish
      );
    },
  });

  // 4. Downloader hook
  const { downloadTrack, loadingSong, audioBufferRef } = useTrackDownloader(socketRef);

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

      socketRef.current?.send(JSON.stringify({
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

  const handlePitchDetected = (note: any) => {
    if (!isPlayingRef.current || !activeSongRef.current) return;

    const currentBeat = activeSongRef.current.msToBeats(gameTimeRef.current);
    if (currentBeat < 0) return;

    socketRef.current?.send(JSON.stringify({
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

    socketRef.current?.send(JSON.stringify({ action: 'songFinished' }));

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
      socketRef.current?.send(JSON.stringify({ action: 'scoreSubmitted' }));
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

      {/* Top Navbar */}
      {activeTab !== 'game' && (
        <header className="party-navbar glass-panel">
          <div className="nav-brand">
            <Music size={24} style={{ color: '#c084fc' }} />
            <span>Ponytone Lobby: <strong>{partyId}</strong></span>
            <button onClick={handleCopyLink} className="btn-nav" title="Copy Invite Link">
              {copiedLink ? <Check size={18} style={{ color: '#4ade80' }} /> : <Copy size={18} />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
          {activeTab !== 'results' && (
            <div className="nav-controls">
              <button onClick={onLeave} className="btn-leave">
                Leave Room
              </button>
            </div>
          )}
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
          socket={socketRef.current}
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
            socketRef.current?.send(JSON.stringify({ action: 'returnedToLobby' }));
            setActiveTab('lobby');
          }}
        />
      )}
    </div>
  );
};
