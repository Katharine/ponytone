import React, { useState } from 'react';
import { Settings, X } from 'lucide-react';
import { CanvasRenderer } from '../CanvasRenderer';
import type { PlayerState } from '../CanvasRenderer';
import { Song } from '../../utils/ultrastar';
import type { SongItem, Member } from './hooks/usePartySocket';

interface GameArenaProps {
  activeSong: Song | null;
  playersState: PlayerState[];
  gameTime: number;
  audioBufferDuration: number;
  dimensions: { width: number; height: number };
  isPlaying: boolean;
  countdown: number | null;
  loadingSong: boolean;
  playersLoadProgress: Record<string, number>;
  activeSongItem: SongItem | null;
  mode: 'computer' | 'con';
  nick: string;
  myChannel: string;
  members: Record<string, Member>;
  handlePartChange: (playerChannel: string, newPartIndex: number) => void;
  handleSongFinish: () => void;
}

export const GameArena: React.FC<GameArenaProps> = ({
  activeSong,
  playersState,
  gameTime,
  audioBufferDuration,
  dimensions,
  isPlaying,
  countdown,
  loadingSong,
  playersLoadProgress,
  activeSongItem,
  mode,
  nick,
  myChannel,
  members,
  handlePartChange,
  handleSongFinish,
}) => {
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  return (
    <div className="gameplay-arena">
      {/* Main Karaoke Screen rendering Canvas */}
      <div className="game-screen-wrapper">
        {activeSong && (
          <CanvasRenderer
            song={activeSong}
            players={playersState}
            currentTime={gameTime}
            duration={audioBufferDuration}
            width={dimensions.width}
            height={dimensions.height}
            videoUrl={activeSong.video}
            posterUrl={activeSong.background}
            isPlaying={isPlaying && countdown === null}
          />
        )}

        {/* Waiting/Loading details */}
        {!isPlaying && (
          <div className="screen-waiting-overlay" style={{ zIndex: 20 }}>
            {/* Centered Glass Card */}
            <div className="glass-panel" style={{
              padding: '32px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              maxWidth: '480px',
              width: '90%',
              backdropFilter: 'blur(20px)',
              background: 'rgba(15, 10, 25, 0.75)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
              textAlign: 'center',
              boxSizing: 'border-box'
            }}>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '24px', fontWeight: 'bold', color: '#fff' }}>
                {loadingSong ? 'Loading Song Assets...' : 'Waiting for Players...'}
              </h3>
              <p style={{ margin: '0 0 20px 0', color: '#a1a1aa', fontSize: '15px' }}>
                {activeSongItem?.title} - {activeSongItem?.artist}
              </p>

              {/* Render per-computer loading progress bars */}
              <div style={{ width: '100%', margin: '0 0 24px 0', padding: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', boxSizing: 'border-box' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#c084fc', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px', textAlign: 'left' }}>
                  Computer Nodes Progress
                </h4>
                {Object.keys(playersLoadProgress).length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a1a1aa', fontSize: '14px' }}>
                    <div className="spinner" style={{ width: '16px', height: '16px', margin: 0 }} />
                    Initializing connection...
                  </div>
                ) : (
                  Object.entries(playersLoadProgress).map(([ch, progress]) => {
                    let displayName = 'Display Screen';
                    if (ch === myChannel) {
                      displayName = mode === 'computer' ? `${nick} (You)` : 'TV Display (You)';
                    } else if (members[ch]) {
                      displayName = members[ch].nick;
                    }
                    return (
                      <div key={ch} style={{ width: '100%', marginBottom: '14px', textAlign: 'left' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px', fontWeight: 500 }}>
                          <span>{displayName}</span>
                          <span style={{ fontFamily: 'monospace', color: 'var(--accent-purple)' }}>{progress}%</span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '4px', overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                          <div style={{ width: `${progress}%`, height: '100%', background: 'linear-gradient(to right, var(--accent-purple), var(--accent-indigo))', borderRadius: '4px', transition: 'width 0.2s ease-out' }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              
              {/* Per-player duet part assignment */}
              {activeSong && activeSong.parts.length > 1 && (
                <div style={{
                  margin: '0 0 24px 0',
                  width: '100%',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '16px',
                  boxSizing: 'border-box',
                }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#c084fc', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
                    Assign Duet Parts
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {playersState.map((player) => (
                      <div key={player.channel} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: player.colour, flexShrink: 0 }} />
                          {player.nick}
                        </span>
                        <select
                          value={player.part}
                          onChange={(e) => handlePartChange(player.channel || '', parseInt(e.target.value))}
                          className="styled-select"
                          style={{ margin: 0, padding: '6px 12px', fontSize: '13px', flexShrink: 0 }}
                        >
                          {activeSong.parts.map((_, pIdx) => {
                            const partName = activeSong.partNames?.[pIdx] || activeSongItem?.duet?.[pIdx] || `Part ${pIdx + 1}`;
                            return <option key={pIdx} value={pIdx}>{partName}</option>;
                          })}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Countdown Overlay */}
        {countdown !== null && (
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            background: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(4px)',
            flexDirection: 'column',
          }}>
            <div style={{
              fontSize: '120px',
              fontWeight: 900,
              color: '#fff',
              textShadow: '0 0 40px var(--accent-purple), 0 0 80px var(--accent-indigo)',
              animation: 'pulse 1s infinite',
            }}>
              {countdown}
            </div>
            <div style={{
              fontSize: '24px',
              fontWeight: 'bold',
              letterSpacing: '2px',
              color: 'var(--accent-purple)',
              textTransform: 'uppercase',
              marginTop: '20px',
            }}>
              Get Ready!
            </div>
          </div>
        )}
      </div>

      {/* Floating Settings Toggle Button */}
      <button
        onClick={() => setShowSettingsPanel((prev) => !prev)}
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          zIndex: 30,
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.08)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          backdropFilter: 'blur(10px)',
          transition: 'all 0.2s',
        }}
        className="settings-toggle-btn animate-hover"
        title="Gameplay Settings"
      >
        {showSettingsPanel ? <X size={20} /> : <Settings size={20} />}
      </button>

      {/* Floating Settings Dropdown Panel */}
      {showSettingsPanel && (
        <div
          className="glass-panel"
          style={{
            position: 'absolute',
            top: '76px',
            right: '20px',
            zIndex: 30,
            width: '320px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            backdropFilter: 'blur(20px)',
            background: 'rgba(15, 10, 25, 0.85)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '20px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            boxSizing: 'border-box'
          }}
        >
          <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#c084fc' }}>Gameplay Settings</h4>
          
          <button
            onClick={() => {
              setShowSettingsPanel(false);
              handleSongFinish();
            }}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontWeight: '600',
              cursor: 'pointer',
              fontSize: '14px',
              transition: 'background 0.2s',
            }}
            className="animate-hover"
          >
            Abort Song
          </button>
        </div>
      )}
    </div>
  );
};
