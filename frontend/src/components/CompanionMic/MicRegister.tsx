import React from 'react';
import { User } from 'lucide-react';

interface MicRegisterProps {
  nicknameInput: string;
  setNicknameInput: (val: string) => void;
  handleRegister: () => void;
  status: 'connecting' | 'connected' | 'disconnected';
  font: string;
}

export const MicRegister: React.FC<MicRegisterProps> = ({
  nicknameInput,
  setNicknameInput,
  handleRegister,
  status,
  font,
}) => {
  return (
    <div style={{
      width: '100%',
      maxWidth: '360px',
      background: 'var(--glass-bg)',
      border: '1px solid var(--glass-border)',
      borderRadius: '24px',
      padding: '24px',
      backdropFilter: 'blur(16px)',
      boxShadow: 'var(--shadow-premium)',
      boxSizing: 'border-box'
    }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)', fontFamily: font, fontWeight: 'bold' }}>
          <User size={18} /> Join as New Player
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '-8px 0 16px 0', fontFamily: font, lineHeight: '1.4' }}>
          Sing as your own independent player. Your score will appear separately on the TV.
        </p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            placeholder="Enter Nickname..."
            value={nicknameInput}
            onChange={(e) => setNicknameInput(e.target.value)}
            maxLength={15}
            style={{
              flex: 1,
              padding: '12px 16px',
              borderRadius: '12px',
              border: '1px solid rgba(141, 90, 151, 0.15)',
              background: 'rgba(255, 255, 255, 0.65)',
              color: 'var(--text-primary)',
              fontSize: '16px',
              outline: 'none',
              fontFamily: font
            }}
          />
          <button
            onClick={handleRegister}
            disabled={!nicknameInput.trim() || status !== 'connected'}
            style={{
              padding: '12px 20px',
              borderRadius: '12px',
              border: 'none',
              background: 'linear-gradient(135deg, var(--accent-purple) 0%, var(--accent-indigo) 100%)',
              color: '#fff',
              fontSize: '14px',
              fontWeight: 'bold',
              cursor: (nicknameInput.trim() && status === 'connected') ? 'pointer' : 'not-allowed',
              opacity: (nicknameInput.trim() && status === 'connected') ? 1 : 0.5,
              transition: 'opacity 0.2s',
              fontFamily: font
            }}
          >
            Join
          </button>
        </div>
      </div>
    </div>
  );
};
