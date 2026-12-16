import React from 'react';
import { Mic, MicOff } from 'lucide-react';

interface MicActiveProps {
  assignedPartName: string;
  isMicActive: boolean;
  status: 'connecting' | 'connected' | 'disconnected';
  toggleMic: () => void;
  font: string;
}

export const MicActive: React.FC<MicActiveProps> = ({
  assignedPartName,
  isMicActive,
  status,
  toggleMic,
  font,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', boxSizing: 'border-box' }}>
      {assignedPartName && assignedPartName !== 'Solo' && (
        <div style={{
          fontSize: '15px',
          color: 'var(--text-secondary)',
          fontWeight: 'bold',
          background: 'rgba(141, 90, 151, 0.08)',
          border: '1px solid rgba(141, 90, 151, 0.2)',
          padding: '8px 16px',
          borderRadius: '12px',
          marginBottom: '20px',
          textAlign: 'center',
          fontFamily: font
        }}>
          🎤 Singing: {assignedPartName}
        </div>
      )}

      {/* Interactive Mic Button */}
      <button
        onClick={toggleMic}
        disabled={status !== 'connected'}
        style={{
          width: '160px',
          height: '160px',
          borderRadius: '50%',
          border: 'none',
          background: isMicActive
            ? 'linear-gradient(135deg, var(--accent-rose), #9d174d)'
            : 'var(--accent-gradient)',
          color: '#fff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: status === 'connected' ? 'pointer' : 'not-allowed',
          boxShadow: isMicActive
            ? '0 10px 30px rgba(219, 39, 119, 0.3)'
            : '0 10px 30px rgba(141, 90, 151, 0.2)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          transform: isMicActive ? 'scale(1.05)' : 'scale(1)',
          opacity: status === 'connected' ? 1 : 0.5,
          marginBottom: '30px',
        }}
      >
        {isMicActive ? <Mic size={48} /> : <MicOff size={48} />}
        <span style={{ marginTop: '12px', fontSize: '14px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', fontFamily: font }}>
          {isMicActive ? 'Mute Mic' : 'Tap to Sing'}
        </span>
      </button>
    </div>
  );
};
