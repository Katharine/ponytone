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
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: '24px',
      padding: '24px',
      backdropFilter: 'blur(10px)',
      boxSizing: 'border-box',
      textAlign: 'center',
    }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: '20px', color: '#c084fc', fontWeight: 'bold', fontFamily: font }}>Lobby Ready Check</h3>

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
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.05)',
              padding: '10px 14px',
              borderRadius: '10px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: member.colour }} />
                <span style={{ fontSize: '14px', fontWeight: 500, fontFamily: font }}>
                  {member.nick} {isMe && ' (You)'}
                </span>
                {member.difficulty && (
                  <span style={{
                    fontSize: '8px',
                    padding: '1px 4px',
                    borderRadius: '3px',
                    fontWeight: 'bold',
                    textTransform: 'uppercase',
                    color: member.difficulty === 'easy' ? '#4ade80' : member.difficulty === 'hard' ? '#f87171' : '#fbbf24',
                    background: member.difficulty === 'easy' ? 'rgba(74,222,128,0.15)' : member.difficulty === 'hard' ? 'rgba(248,113,113,0.15)' : 'rgba(251,191,36,0.15)',
                    border: member.difficulty === 'easy' ? '1px solid rgba(74,222,128,0.25)' : member.difficulty === 'hard' ? '1px solid rgba(248,113,113,0.25)' : '1px solid rgba(251,191,36,0.25)',
                    fontFamily: font,
                  }}>
                    {member.difficulty}
                  </span>
                )}
              </div>
              <span style={{
                fontSize: '12px',
                fontWeight: 'bold',
                color: isMemberReady ? '#4ade80' : '#fbbf24',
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
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '16px',
          textAlign: 'center',
          backdropFilter: 'blur(10px)',
          boxSizing: 'border-box',
          marginBottom: '20px',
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

      {/* Vocal Difficulty Selection */}
      <div style={{
        width: '100%',
        borderRadius: '16px',
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '16px',
        textAlign: 'center',
        backdropFilter: 'blur(10px)',
        boxSizing: 'border-box',
        marginBottom: '20px',
      }}>
        <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', color: '#c084fc', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: font }}>
          Vocal Difficulty
        </h4>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
          {['easy', 'normal', 'hard'].map((diff) => {
            const currentDiff = myMember?.difficulty || 'normal';
            const isSelected = currentDiff === diff;
            let activeColor = '#fbbf24'; // normal
            if (diff === 'easy') activeColor = '#4ade80';
            if (diff === 'hard') activeColor = '#f87171';

            return (
              <button
                key={diff}
                onClick={() => changeDifficulty(diff)}
                style={{
                  flex: 1,
                  padding: '10px 4px',
                  borderRadius: '8px',
                  border: isSelected ? `1px solid ${activeColor}` : '1px solid rgba(255, 255, 255, 0.1)',
                  background: isSelected ? `rgba(255, 255, 255, 0.08)` : 'rgba(255, 255, 255, 0.02)',
                  color: isSelected ? activeColor : '#a1a1aa',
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
          border: 'none',
          background: isReady
            ? 'rgba(255, 255, 255, 0.1)'
            : 'linear-gradient(135deg, #c084fc, #6366f1)',
          color: '#fff',
          fontSize: '15px',
          fontWeight: 'bold',
          cursor: 'pointer',
          boxShadow: isReady
            ? 'none'
            : '0 0 20px rgba(192, 132, 252, 0.3)',
          fontFamily: font,
        }}
      >
        {isReady ? "I'm Not Ready" : 'Ready to Sing!'}
      </button>
    </div>
  );
};
