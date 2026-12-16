import React from 'react';
import type { Member } from '../../types';

interface MicLobbyProps {
  members: Record<string, Member>;
  playersReadyState: Record<string, boolean>;
  myChannel: string;
  isRegistered: boolean;
  duetPartsCount: number;
  duetPartNames: string[];
  selectedPartIndex: number;
  selectPart: (idx: number) => void;
  changeDifficulty: (diff: string) => void;
  toggleReady: (ready: boolean) => void;
  font: string;
}

export const MicLobby: React.FC<MicLobbyProps> = ({
  members,
  playersReadyState,
  myChannel,
  isRegistered,
  duetPartsCount,
  duetPartNames,
  selectedPartIndex,
  selectPart,
  changeDifficulty,
  toggleReady,
  font,
}) => {
  const effectiveChannel = isRegistered ? myChannel : '';
  const myMember = members[effectiveChannel];
  const isReady = playersReadyState[effectiveChannel] || false;

  return (
    <div style={{
      width: '100%',
      maxWidth: '320px',
      background: 'var(--glass-bg)',
      border: '1px solid var(--glass-border)',
      borderRadius: '24px',
      padding: '24px',
      backdropFilter: 'blur(16px)',
      boxShadow: 'var(--shadow-premium)',
      boxSizing: 'border-box',
      textAlign: 'center',
    }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: '20px', color: 'var(--accent-purple)', fontWeight: 'bold', fontFamily: font }}>Lobby Ready Check</h3>

      {/* Member checklist */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px', textAlign: 'left' }}>
        {Object.entries(members).map(([ch, member]) => {
          const isMe = ch === effectiveChannel;
          const isMemberReady = playersReadyState[ch] || false;
          return (
            <div key={ch} style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(255, 255, 255, 0.45)',
              border: '1px solid rgba(141, 90, 151, 0.12)',
              padding: '10px 14px',
              borderRadius: '10px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: member.colour }} />
                <span style={{ fontSize: '14px', fontWeight: 500, fontFamily: font, color: 'var(--text-primary)' }}>
                  {member.nick} {isMe && ' (You)'}
                </span>
                {member.difficulty && (
                  <span style={{
                    fontSize: '8px',
                    padding: '1px 4px',
                    borderRadius: '3px',
                    fontWeight: 'bold',
                    textTransform: 'uppercase',
                    color: member.difficulty === 'easy' ? '#047857' : member.difficulty === 'hard' ? '#be123c' : '#b45309',
                    background: member.difficulty === 'easy' ? 'rgba(5, 150, 105, 0.1)' : member.difficulty === 'hard' ? 'rgba(219, 39, 119, 0.1)' : 'rgba(217, 119, 6, 0.1)',
                    border: member.difficulty === 'easy' ? '1px solid rgba(5, 150, 105, 0.2)' : member.difficulty === 'hard' ? '1px solid rgba(219, 39, 119, 0.2)' : '1px solid rgba(217, 119, 6, 0.2)',
                    fontFamily: font,
                  }}>
                    {member.difficulty}
                  </span>
                )}
              </div>
              <span style={{
                fontSize: '12px',
                fontWeight: 'bold',
                color: isMemberReady ? '#15803d' : '#b45309',
                fontFamily: font,
              }}>
                {isMemberReady ? 'Ready ✓' : 'Not Ready •'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Duet part selector if duet parts count > 1 */}
      {duetPartsCount > 1 && (
        <div style={{
          width: '100%',
          borderRadius: '16px',
          background: 'rgba(255, 255, 255, 0.45)',
          border: '1px solid rgba(141, 90, 151, 0.15)',
          padding: '16px',
          textAlign: 'center',
          backdropFilter: 'blur(10px)',
          boxSizing: 'border-box',
          marginBottom: '20px',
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

      {/* Vocal Difficulty Selection */}
      <div style={{
        width: '100%',
        borderRadius: '16px',
        background: 'rgba(255, 255, 255, 0.45)',
        border: '1px solid rgba(141, 90, 151, 0.15)',
        padding: '16px',
        textAlign: 'center',
        backdropFilter: 'blur(10px)',
        boxSizing: 'border-box',
        marginBottom: '20px',
      }}>
        <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', color: 'var(--accent-purple)', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
          Vocal Difficulty
        </h4>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
          {['easy', 'normal', 'hard'].map((diff) => {
            const currentDiff = myMember?.difficulty || 'normal';
            const isSelected = currentDiff === diff;
            let activeColor = '#d97706'; // normal
            let activeBg = 'rgba(217, 119, 6, 0.15)';
            if (diff === 'easy') {
              activeColor = '#059669';
              activeBg = 'rgba(5, 150, 105, 0.15)';
            }
            if (diff === 'hard') {
              activeColor = '#dc2626';
              activeBg = 'rgba(220, 38, 38, 0.15)';
            }

            return (
              <button
                key={diff}
                onClick={() => changeDifficulty(diff)}
                style={{
                  flex: 1,
                  padding: '10px 4px',
                  borderRadius: '8px',
                  border: isSelected ? `1px solid ${activeColor}` : '1px solid rgba(141, 90, 151, 0.15)',
                  background: isSelected ? activeBg : 'rgba(255, 255, 255, 0.65)',
                  color: isSelected ? activeColor : 'var(--text-secondary)',
                  fontWeight: 'bold',
                  textTransform: 'uppercase',
                  fontSize: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: font,
                }}
              >
                {diff}
              </button>
            );
          })}
        </div>
      </div>

      <button
        onClick={() => toggleReady(isReady)}
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '12px',
          border: isReady ? '1px solid rgba(220, 38, 38, 0.3)' : 'none',
          background: isReady
            ? 'rgba(220, 38, 38, 0.1)'
            : 'var(--accent-gradient)',
          color: isReady ? '#be123c' : '#fff',
          fontSize: '15px',
          fontWeight: 'bold',
          cursor: 'pointer',
          boxShadow: isReady
            ? 'none'
            : 'var(--shadow-premium)',
          fontFamily: font,
        }}
      >
        {isReady ? "I'm Not Ready" : 'Ready to Sing!'}
      </button>
    </div>
  );
};
