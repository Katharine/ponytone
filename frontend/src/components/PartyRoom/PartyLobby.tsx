import React, { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { SONG_ASSETS_BASE_URL } from '../../config';
import type { SongItem, Member } from './hooks/usePartySocket';

interface PartyLobbyProps {
  partyId: string;
  mode: 'computer' | 'con';
  nick: string;
  songs: SongItem[];
  playlist: number[];
  members: Record<string, Member>;
  playersReadyState: Record<string, boolean>;
  myChannel: string;
  socket: WebSocket | null;
  qrCodeUrl: string;
  lobbySongParts: string[];
  lobbyAssignments: Record<string, number>;
  addToQueue: (songId: number) => void;
  removeFromQueue: (songId: number) => void;
  handleLobbyPartChange: (playerChannel: string, newPartIndex: number) => void;
}

export const PartyLobby: React.FC<PartyLobbyProps> = ({
  partyId: _partyId,
  mode,
  nick: _nick,
  songs,
  playlist,
  members,
  playersReadyState,
  myChannel,
  socket,
  qrCodeUrl,
  lobbySongParts,
  lobbyAssignments,
  addToQueue,
  removeFromQueue,
  handleLobbyPartChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSongsList = songs.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="lobby-layout-grid animate-fade-in">
      {/* Left panel: Song selection and search */}
      <div className="lobby-left-column">
        <section className="glass-panel search-section">
          <input
            type="text"
            placeholder="Search catalog by title or artist..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="styled-input"
          />
          <div className="song-catalog-scroll">
            {filteredSongsList.map((song) => (
              <div key={song.id} className="song-list-item">
                <img
                  src={`${SONG_ASSETS_BASE_URL}/${song.id}/${song.cover || 'cover.png'}`}
                  alt=""
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    img.onerror = null;
                    img.src = '/favicon.svg';
                  }}
                  className="song-cover"
                />
                <div className="song-metadata">
                  <span className="title">{song.title}</span>
                  <span className="artist">{song.artist}</span>
                </div>
                <button onClick={() => addToQueue(song.id)} className="btn-add">
                  <Plus size={16} /> Add to Queue
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Right panel: Active members & Current queue */}
      <div className="lobby-right-column">
        {/* Connected players */}
        <section className="glass-panel members-section">
          <h3>
            <Users size={18} /> Connected Singers ({Object.keys(members).length})
          </h3>
          <div className="members-list">
            {Object.entries(members)
              .filter(([ch]) => mode === 'con' ? ch !== myChannel : true)
              .map(([ch, m]) => {
                const isMe = ch === myChannel;
                const isReady = playersReadyState[ch] || false;
                return (
                  <div key={m.id} className="member-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div className="member-color-indicator" style={{ backgroundColor: m.colour, margin: 0 }} />
                      <span className="member-nick">{m.nick}</span>
                      {isMe && mode === 'computer' && (
                        <span className="member-you-badge">You</span>
                      )}
                      {isMe ? (
                        <select
                          value={m.difficulty || 'normal'}
                          onChange={(e) => {
                            const newDiff = e.target.value;
                            socket?.send(JSON.stringify({
                              action: 'setDifficulty',
                              difficulty: newDiff
                            }));
                          }}
                          className="styled-select animate-hover"
                          style={{ marginLeft: '8px', padding: '2px 4px', fontSize: '11px', height: '22px' }}
                        >
                          <option value="easy">Easy</option>
                          <option value="normal">Normal</option>
                          <option value="hard">Hard</option>
                        </select>
                      ) : (
                        <span style={{
                          fontSize: '10px',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          fontWeight: 'bold',
                          marginLeft: '8px',
                          textTransform: 'uppercase',
                          color: m.difficulty === 'easy' ? '#4ade80' : m.difficulty === 'hard' ? '#f87171' : '#fbbf24',
                          background: m.difficulty === 'easy' ? 'rgba(74,222,128,0.15)' : m.difficulty === 'hard' ? 'rgba(248,113,113,0.15)' : 'rgba(251,191,36,0.15)',
                          border: m.difficulty === 'easy' ? '1px solid rgba(74,222,128,0.25)' : m.difficulty === 'hard' ? '1px solid rgba(248,113,113,0.25)' : '1px solid rgba(251,191,36,0.25)',
                        }}>
                          {m.difficulty || 'normal'}
                        </span>
                      )}
                    </div>
                    {lobbySongParts.length > 1 && (
                      <select
                        value={lobbyAssignments[ch] !== undefined ? lobbyAssignments[ch] : 0}
                        onChange={(e) => handleLobbyPartChange(ch, parseInt(e.target.value))}
                        className="styled-select"
                        style={{ margin: '0 8px', padding: '4px 8px', fontSize: '12px' }}
                      >
                        {lobbySongParts.map((partName, pIdx) => (
                          <option key={pIdx} value={pIdx}>{partName}</option>
                        ))}
                      </select>
                    )}
                    <span className={`ready-status-badge ${isReady ? 'ready' : 'not-ready'}`} style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      color: isReady ? '#4ade80' : '#f87171',
                      background: isReady ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)',
                      border: isReady ? '1px solid rgba(74,222,128,0.2)' : '1px solid rgba(248,113,113,0.2)',
                    }}>
                      {isReady ? 'Ready ✓' : 'Not Ready •'}
                    </span>
                  </div>
                );
              })}
          </div>

          {mode === 'computer' && (
            <div style={{ marginTop: '16px' }}>
              <button
                onClick={() => {
                  const currentReady = playersReadyState[myChannel] || false;
                  socket?.send(JSON.stringify({
                    action: 'readyToGo',
                    ready: !currentReady,
                  }));
                }}
                className={`btn ${playersReadyState[myChannel] ? 'btn-secondary' : 'btn-primary'}`}
                style={{ width: '100%', padding: '12px', borderRadius: '12px', fontWeight: 'bold' }}
              >
                {playersReadyState[myChannel] ? "I'm Not Ready" : 'Ready to Sing!'}
              </button>
            </div>
          )}

          {/* QR pairing panel (only visible in Con Mode) */}
          {mode === 'con' && (
            <div className="qr-pairing-box" style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <SmartphoneIcon size={24} style={{ color: '#c084fc' }} />
                <h4 style={{ margin: 0 }}>Connect mobile microphone</h4>
              </div>
              <p style={{ margin: '0 0 12px 0' }}>Scan this QR code with your phone camera to join the stage:</p>
              <div style={{
                background: '#fff',
                padding: '12px',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.1)'
              }}>
                {qrCodeUrl ? (
                  <img
                    src={qrCodeUrl}
                    alt="QR Code to join party room"
                    style={{ width: '150px', height: '150px', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '150px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontSize: '14px', fontWeight: 'bold' }}>
                    Generating...
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Current Playlist Queue */}
        <section className="glass-panel queue-section">
          <h3>Playlist Queue</h3>
          {playlist.length === 0 ? (
            <p className="empty-queue-msg">The playlist is empty. Add songs to get started!</p>
          ) : (
            <div className="queue-list-scroll">
              {playlist.map((songId, index) => {
                const song = songs.find((s) => s.id === songId);
                if (!song) return null;
                return (
                  <div key={`${songId}-${index}`} className="queue-row">
                    <span className="number">#{index + 1}</span>
                    <div className="song-detail">
                      <span className="title">{song.title}</span>
                      <span className="artist">{song.artist}</span>
                    </div>
                    <div className="actions">
                      <button onClick={() => removeFromQueue(songId)} className="btn-remove">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const SmartphoneIcon = ({ size = 20, style }: { size?: number; style?: React.CSSProperties }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={style}
  >
    <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
    <path d="M12 18h.01" />
  </svg>
);
