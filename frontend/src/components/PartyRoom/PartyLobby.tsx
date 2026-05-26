import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { SONG_ASSETS_BASE_URL } from '../../config';
import type { SongItem, Member } from '../../types';
import { groupSongs, getRootTitle } from '../../utils/songGrouping';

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
  const [selectedVariants, setSelectedVariants] = useState<Record<string, number>>({});
  const [enlargeQr, setEnlargeQr] = useState(false);

  // Group all catalog songs
  const groupedSongs = useMemo(() => groupSongs(songs), [songs]);

  // Filter groups based on search query
  const filteredGroupedSongs = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return groupedSongs;

    return groupedSongs.filter((group) => {
      if (group.title.toLowerCase().includes(query) || group.artist.toLowerCase().includes(query)) {
        return true;
      }
      if (group.isGroup) {
        return group.variants.some((v) =>
          v.fullTitle.toLowerCase().includes(query) ||
          v.variantLabel.toLowerCase().includes(query)
        );
      }
      return false;
    });
  }, [groupedSongs, searchQuery]);

  // Gets the currently selected variant ID for a grouped song
  const getActiveSelectedId = (group: any): number => {
    const root = getRootTitle(group.baseTitle);
    const groupKey = `${root.toLowerCase()}|||${group.artist.toLowerCase()}`;
    if (selectedVariants[groupKey] !== undefined) {
      return selectedVariants[groupKey];
    }

    // Auto-preselect variant matching search query (e.g. if searching "duet", auto-select "Duet" chip)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const matchingVariant = group.variants.find((v: any) =>
        v.variantLabel.toLowerCase().includes(query) ||
        v.fullTitle.toLowerCase().includes(query)
      );
      if (matchingVariant) {
        return matchingVariant.id;
      }
    }

    return group.variants[0].id;
  };

  return (
    <div className="lobby-layout-grid animate-fade-in">
      {/* Left panel: Active members & Current queue */}
      <div className="lobby-left-column">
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
                        <span className={`badge-difficulty ${m.difficulty || 'normal'}`} style={{ marginLeft: '8px' }}>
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

      {/* Right panel: Song selection and search */}
      <div className="lobby-right-column">
        <section className="glass-panel search-section">
          <input
            type="text"
            placeholder="Search catalog by title or artist..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="styled-input"
          />
          <div className="song-catalog-scroll">
            {filteredGroupedSongs.map((group) => {
              const hasVariants = group.isGroup;
              const selectedId = hasVariants ? getActiveSelectedId(group) : group.id;
              
              // Resolve cover image from either the single song or the selected variant
              const activeCoverSongId = selectedId;
              const coverFilename = hasVariants 
                ? (group.variants.find((v: any) => v.id === selectedId)?.cover || 'cover.png')
                : (group.cover || 'cover.png');

              return (
                <div key={group.isGroup ? `group-${group.baseTitle}-${group.artist}` : `song-${group.id}`} className="song-list-item">
                  <img
                    src={`${SONG_ASSETS_BASE_URL}/${activeCoverSongId}/${coverFilename}`}
                    alt=""
                    onError={(e) => {
                      const img = e.target as HTMLImageElement;
                      img.onerror = null;
                      img.src = '/favicon.svg';
                    }}
                    className="song-cover"
                  />
                  <div className="song-metadata">
                    <span className="title">{group.title}</span>
                    <span className="artist">{group.artist}</span>
                    {hasVariants && (
                      <div className="variant-chips-container">
                        {group.variants.map((v: any) => {
                          const isSelected = selectedId === v.id;
                          return (
                            <button
                              key={v.id}
                              onClick={() => {
                                const root = getRootTitle(group.baseTitle);
                                const groupKey = `${root.toLowerCase()}|||${group.artist.toLowerCase()}`;
                                setSelectedVariants((prev) => ({ ...prev, [groupKey]: v.id }));
                              }}
                              className={`variant-chip ${isSelected ? 'active' : ''}`}
                            >
                              {v.variantLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <button onClick={() => addToQueue(selectedId)} className="btn-add">
                    <Plus size={16} /> Add to Queue
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* QR pairing panel in right column (only visible in Con Mode) */}
        {mode === 'con' && (
          <section className="glass-panel qr-section" style={{ marginTop: '24px' }}>
            <div className="qr-pairing-box" style={{ margin: 0, display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '20px', textAlign: 'left' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <SmartphoneIcon size={24} style={{ color: '#c084fc' }} />
                  <h4 style={{ margin: 0 }}>Connect mobile microphone</h4>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5' }}>Scan this QR code with your phone camera to join the stage as a singer.</p>
              </div>
              <div
                onClick={() => setEnlargeQr(true)}
                title="Click to enlarge"
                style={{
                  background: '#fff',
                  padding: '10px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  flexShrink: 0,
                  cursor: 'pointer',
                  transition: 'transform 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 12px 40px rgba(192, 132, 252, 0.5)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1.0)';
                  e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.4)';
                }}
              >
                {qrCodeUrl ? (
                  <img
                    src={qrCodeUrl}
                    alt="QR Code to join party room"
                    style={{ width: '100px', height: '100px', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '100px', height: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontSize: '12px', fontWeight: 'bold' }}>
                    Generating...
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Enlarge QR Modal */}
      {enlargeQr && qrCodeUrl && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => setEnlargeQr(false)}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.4)',
              borderRadius: '24px',
              padding: '32px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative',
              maxWidth: '90%',
              width: '460px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setEnlargeQr(false)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'rgba(0, 0, 0, 0.05)',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--text-primary)',
                transition: 'background 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0, 0, 0, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(0, 0, 0, 0.05)')}
            >
              <X size={18} />
            </button>

            <h3 style={{ margin: '0 0 8px 0', fontSize: '22px', color: 'var(--text-primary)', textAlign: 'center', fontWeight: 'bold' }}>
              Scan to Join Stage
            </h3>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: 'var(--text-secondary)', textAlign: 'center', maxWidth: '340px', lineHeight: '1.5' }}>
              Scan this QR code with your phone's camera to pair your mobile microphone instantly.
            </p>

            <div
              style={{
                background: '#fff',
                padding: '20px',
                borderRadius: '24px',
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)',
                border: '1px solid rgba(0, 0, 0, 0.05)',
              }}
            >
              <img
                src={qrCodeUrl}
                alt="QR Code to join party room"
                style={{ width: '360px', height: '360px', display: 'block' }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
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
