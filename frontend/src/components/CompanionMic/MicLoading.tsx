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
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '24px',
        padding: '24px',
        backdropFilter: 'blur(10px)',
        boxSizing: 'border-box',
        textAlign: 'center',
      }}>
        <h3 style={{ margin: '0 0 8px 0', fontSize: '20px', color: '#c084fc', fontWeight: 'bold', fontFamily: font }}>Loading Song...</h3>
        {loadingSong ? (
          <p style={{ margin: '0 0 20px 0', color: '#a1a1aa', fontSize: '14px', fontFamily: font }}>
            <strong>{loadingSong.title}</strong><br />{loadingSong.artist}
          </p>
        ) : (
          <p style={{ margin: '0 0 20px 0', color: '#a1a1aa', fontSize: '14px', fontFamily: font }}>Downloading notes & audio...</p>
        )}

        <div style={{ width: '100%', padding: '12px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: '14px', boxSizing: 'border-box', marginBottom: '16px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#c084fc', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '6px', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
            TV / Computer Progress
          </h4>
          {Object.keys(playersLoadProgress).length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a1a1aa', fontSize: '13px', textAlign: 'left', fontFamily: font }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid rgba(255, 255, 255, 0.2)', borderTopColor: '#c084fc', animation: 'spin 1s linear infinite' }} />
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
                    <span>{displayName}</span>
                    <span style={{ fontFamily: 'monospace', color: '#c084fc' }}>{progress}%</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${progress}%`, height: '100%', background: 'linear-gradient(to right, #c084fc, #6366f1)', borderRadius: '3px', transition: 'width 0.2s ease-out' }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
        
        <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, fontFamily: font }}>
          Syncing audio playback. Game will start automatically when loading finishes.
        </p>
      </div>

      {duetPartsCount > 1 && (
        <div style={{
          width: '100%',
          borderRadius: '16px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '16px',
          textAlign: 'center',
          backdropFilter: 'blur(10px)',
          boxSizing: 'border-box'
        }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', color: '#c084fc', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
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
                    border: isSelected ? '1px solid #c084fc' : '1px solid rgba(255, 255, 255, 0.1)',
                    background: isSelected ? 'rgba(192, 132, 252, 0.2)' : 'rgba(255, 255, 255, 0.02)',
                    color: '#fff',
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
