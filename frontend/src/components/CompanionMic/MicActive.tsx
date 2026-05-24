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
          color: '#c084fc',
          fontWeight: 'bold',
          background: 'rgba(192, 132, 252, 0.1)',
          border: '1px solid rgba(192, 132, 252, 0.2)',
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
            ? 'linear-gradient(135deg, #ef4444, #b91c1c)'
            : 'linear-gradient(135deg, #c084fc, #6366f1)',
          color: '#fff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: status === 'connected' ? 'pointer' : 'not-allowed',
          boxShadow: isMicActive
            ? '0 0 40px rgba(239, 68, 68, 0.4)'
            : '0 0 40px rgba(192, 132, 252, 0.3)',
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
