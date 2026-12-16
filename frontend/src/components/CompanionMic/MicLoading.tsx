import React from 'react';
import type { SongItem, Member } from '../../types';

interface MicLoadingProps {
  songs: SongItem[];
  loadingSongId: number | null;
  playersLoadProgress: Record<string, number>;
  members: Record<string, Member>;
  duetPartsCount: number;
  duetPartNames: string[];
  selectedPartIndex: number;
  selectPart: (idx: number) => void;
  font: string;
}

export const MicLoading: React.FC<MicLoadingProps> = ({
  songs,
  loadingSongId,
  playersLoadProgress,
  members,
  duetPartsCount,
  duetPartNames,
  selectedPartIndex,
  selectPart,
  font,
}) => {
  const loadingSong = songs.find((s) => s.id === loadingSongId);

  return (
    <div style={{
      width: '100%',
      maxWidth: '320px',
      display: 'flex',
      flexDirection: 'column',
      gap: '20px',
      alignItems: 'center',
    }}>
      <div style={{
        width: '100%',
        background: 'var(--glass-bg)',
        border: '1px solid var(--glass-border)',
        borderRadius: '24px',
        padding: '24px',
        backdropFilter: 'blur(16px)',
        boxShadow: 'var(--shadow-premium)',
        boxSizing: 'border-box',
        textAlign: 'center',
      }}>
        <h3 style={{ margin: '0 0 8px 0', fontSize: '20px', color: 'var(--accent-purple)', fontWeight: 'bold', fontFamily: font }}>Loading Song...</h3>
        {loadingSong ? (
          <p style={{ margin: '0 0 20px 0', color: 'var(--text-secondary)', fontSize: '14px', fontFamily: font }}>
            <strong>{loadingSong.title}</strong><br />{loadingSong.artist}
          </p>
        ) : (
          <p style={{ margin: '0 0 20px 0', color: 'var(--text-secondary)', fontSize: '14px', fontFamily: font }}>Downloading notes & audio...</p>
        )}

        <div style={{ width: '100%', padding: '12px', background: 'rgba(255, 255, 255, 0.45)', border: '1px solid rgba(141, 90, 151, 0.15)', borderRadius: '14px', boxSizing: 'border-box', marginBottom: '16px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '13px', color: 'var(--accent-purple)', borderBottom: '1px solid rgba(141, 90, 151, 0.15)', paddingBottom: '6px', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
            TV / Computer Progress
          </h4>
          {Object.keys(playersLoadProgress).length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'left', fontFamily: font }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid rgba(141, 90, 151, 0.2)', borderTopColor: 'var(--accent-purple)', animation: 'spin 1s linear infinite' }} />
              Waiting for TV to start download...
            </div>
          ) : (
            Object.entries(playersLoadProgress).map(([ch, progress]) => {
              let displayName = 'Display Screen';
              if (members[ch]) {
                displayName = members[ch].nick;
              }
              return (
                <div key={ch} style={{ width: '100%', marginBottom: '12px', textAlign: 'left' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px', fontWeight: 500, fontFamily: font }}>
                    <span style={{ color: 'var(--text-primary)' }}>{displayName}</span>
                    <span style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{progress}%</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(141, 90, 151, 0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${progress}%`, height: '100%', background: 'var(--accent-gradient)', borderRadius: '3px', transition: 'width 0.2s ease-out' }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
        
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, fontFamily: font }}>
          Syncing audio playback. Game will start automatically when loading finishes.
        </p>
      </div>

      {duetPartsCount > 1 && (
        <div style={{
          width: '100%',
          borderRadius: '16px',
          background: 'rgba(255, 255, 255, 0.45)',
          border: '1px solid rgba(141, 90, 151, 0.15)',
          padding: '16px',
          textAlign: 'center',
          backdropFilter: 'blur(10px)',
          boxSizing: 'border-box'
        }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', color: 'var(--accent-purple)', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
            Select Duet Part
          </h4>
          <div className="duet-part-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '160px', overflowY: 'auto', paddingRight: '4px' }}>
            {Array.from({ length: duetPartsCount }).map((_, idx) => {
              const partName = duetPartNames[idx] || `Part ${idx + 1}`;
              const isSelected = selectedPartIndex === idx;
              return (
                <button
                  key={idx}
                  onClick={() => selectPart(idx)}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    border: isSelected ? '1px solid var(--accent-purple)' : '1px solid rgba(141, 90, 151, 0.15)',
                    background: isSelected ? 'var(--accent-gradient)' : 'rgba(255, 255, 255, 0.65)',
                    color: isSelected ? '#fff' : 'var(--text-primary)',
                    fontWeight: isSelected ? 'bold' : 'normal',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    fontFamily: font,
                    fontSize: '14px',
                  }}
                >
                  {partName} {isSelected && '✓'}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
