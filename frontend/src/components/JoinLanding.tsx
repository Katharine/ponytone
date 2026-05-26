import React, { useState } from 'react';
import { Music, Monitor, Users, ArrowRight } from 'lucide-react';

interface JoinLandingProps {
  partyId: string;
  onJoin: (nick: string, mode: 'computer' | 'con') => void;
  onCancel: () => void;
}

export const JoinLanding: React.FC<JoinLandingProps> = ({
  partyId,
  onJoin,
  onCancel,
}) => {
  const [nick, setNick] = useState(() => {
    const saved = localStorage.getItem('ponytone_nick');
    return saved === 'Host' ? '' : saved || '';
  });
  const [mode, setMode] = useState<'computer' | 'con'>('computer');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'computer' && !nick.trim()) {
      alert('Please enter a nickname to join as a singer!');
      return;
    }
    const finalNick = mode === 'con' ? 'Host' : nick.trim();
    if (mode === 'computer') {
      localStorage.setItem('ponytone_nick', finalNick);
    }
    onJoin(finalNick, mode);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: '24px',
      boxSizing: 'border-box',
    }}>
      <header className="hero-section" style={{ marginBottom: '24px', textAlign: 'center' }}>
        <div className="logo-glow" />
        <Music className="hero-icon" size={64} style={{ color: 'var(--accent-purple)' }} />
        <h1 className="hero-title" style={{ fontSize: '40px', marginTop: '16px' }}>Join Ponytone Party</h1>
        <p className="hero-subtitle" style={{ fontSize: '15px' }}>
          You've been invited to join room <strong style={{ color: 'var(--text-primary)' }}>{partyId}</strong>
        </p>
      </header>

      <section className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '440px' }}>
        <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>Select Play Mode</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setMode('computer')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '16px',
                  background: mode === 'computer' ? 'rgba(222, 108, 131, 0.12)' : 'rgba(255, 255, 255, 0.45)',
                  border: mode === 'computer' ? '1px solid var(--accent-purple)' : '1px solid var(--glass-border)',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s',
                  boxShadow: mode === 'computer' ? '0 4px 12px rgba(222, 108, 131, 0.1)' : 'none',
                }}
              >
                <Monitor size={22} color={mode === 'computer' ? 'var(--accent-purple)' : 'var(--text-secondary)'} />
                <span style={{ fontSize: '14px', fontWeight: '700' }}>Singing Player</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: 0.85, textAlign: 'center', lineHeight: '1.4' }}>Sing using computer mic, one per computer</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('con')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '16px',
                  background: mode === 'con' ? 'rgba(141, 90, 151, 0.12)' : 'rgba(255, 255, 255, 0.45)',
                  border: mode === 'con' ? '1px solid var(--accent-indigo)' : '1px solid var(--glass-border)',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s',
                  boxShadow: mode === 'con' ? '0 4px 12px rgba(141, 90, 151, 0.1)' : 'none',
                }}
              >
                <Users size={22} color={mode === 'con' ? 'var(--accent-indigo)' : 'var(--text-secondary)'} />
                <span style={{ fontSize: '14px', fontWeight: '700' }}>Con Mode</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: 0.85, textAlign: 'center', lineHeight: '1.4' }}>Spectator / Host screen, sing into your phone</span>
              </button>
            </div>
          </div>

          {mode === 'computer' ? (
            <div className="input-group">
              <label htmlFor="join-nick" style={{ color: 'var(--text-secondary)' }}>Your Nickname</label>
              <input
                id="join-nick"
                type="text"
                placeholder="E.g. Rainbow Sing"
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                maxLength={20}
                className="styled-input"
                autoFocus
                required
              />
            </div>
          ) : (
            <div
              className="animate-fade-in"
              style={{
                padding: '12px 14px',
                background: 'rgba(141, 90, 151, 0.08)',
                border: '1px solid rgba(141, 90, 151, 0.25)',
                borderRadius: '12px',
                fontSize: '13px',
                color: 'var(--text-secondary)',
                lineHeight: '1.5'
              }}
            >
              Joining as a non-playing TV display. Singers will pair their microphones separately using phones.
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={onCancel}
              className="btn btn-secondary animate-hover"
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary animate-hover"
              style={{
                flex: 2,
                justifyContent: 'center',
                background: mode === 'con' ? 'linear-gradient(135deg, var(--accent-indigo), #701a75)' : undefined,
                border: mode === 'con' ? 'none' : undefined,
              }}
            >
              Join Room <ArrowRight size={16} style={{ marginLeft: '6px' }} />
            </button>
          </div>

        </form>
      </section>
    </div>
  );
};
