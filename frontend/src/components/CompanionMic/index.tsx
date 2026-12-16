import React, { useEffect } from 'react';
import { Smartphone, Wifi, WifiOff } from 'lucide-react';
import { useCompanionSocket } from './hooks/useCompanionSocket';
import { MicRegister } from './MicRegister';
import { MicLobby } from './MicLobby';
import { MicLoading } from './MicLoading';
import { MicActive } from './MicActive';

const FONT = 'Ubuntu, sans-serif';

interface CompanionMicProps {
  partyId: string;
}

export const CompanionMic: React.FC<CompanionMicProps> = ({ partyId }) => {
  const {
    status,
    songs,
    members,
    playersReadyState,
    playersLoadProgress,
    nicknameInput,
    setNicknameInput,
    isRegistered,
    registeredNick,
    isPlaying,
    isSongLoading,
    loadingSongId,
    assignedPartName,
    duetPartsCount,
    duetPartNames,
    selectedPartIndex,
    isMicActive,
    handleRegister,
    changeDifficulty,
    toggleReady,
    selectPart,
    toggleMic,
    myChannel,
  } = useCompanionSocket(partyId);

  useEffect(() => {
    // Apply layout resets to document and body for the companion mic page
    document.documentElement.classList.add('mic-page-html');
    document.body.classList.add('mic-page-body');

    return () => {
      // Clean up layout resets on document and body
      document.documentElement.classList.remove('mic-page-html');
      document.body.classList.remove('mic-page-body');
    };
  }, []);

  const showSetupScreen = !isRegistered;

  return (
    <div className="mobile-app-container" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      minHeight: '100dvh',
      width: '100%',
      color: 'var(--text-primary)',
      fontFamily: FONT,
      boxSizing: 'border-box'
    }}>
      <div style={{
        margin: 'auto 0',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
            <Smartphone size={32} style={{ color: 'var(--accent-purple)' }} />
            <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 'bold', background: 'linear-gradient(135deg, var(--accent-purple) 0%, var(--accent-indigo) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Ponytone
            </h1>
          </div>
        </div>

        {/* Connection Status Banner */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          borderRadius: '20px',
          background: 'var(--glass-bg)',
          border: '1px solid var(--glass-border)',
          boxShadow: 'var(--shadow-premium)',
          marginBottom: '30px',
          fontSize: '14px',
        }}>
          {status === 'connected' ? (
            <>
              <Wifi size={16} style={{ color: '#15803d' }} />
              <span style={{ color: '#15803d', fontFamily: FONT, fontWeight: '600' }}>Connected to Server</span>
            </>
          ) : status === 'connecting' ? (
            <>
              <div style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                border: '2px solid #b45309',
                borderTopColor: 'transparent',
                animation: 'spin 1s linear infinite'
              }} />
              <span style={{ color: '#b45309', fontFamily: FONT, fontWeight: '600' }}>Connecting...</span>
            </>
          ) : (
            <>
              <WifiOff size={16} style={{ color: '#b91c1c' }} />
              <span style={{ color: '#b91c1c', fontFamily: FONT, fontWeight: '600' }}>Disconnected</span>
            </>
          )}
        </div>

        {showSetupScreen ? (
          <MicRegister
            nicknameInput={nicknameInput}
            setNicknameInput={setNicknameInput}
            handleRegister={handleRegister}
            status={status}
            font={FONT}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', boxSizing: 'border-box' }}>
            {/* Target details */}
            <div style={{
              padding: '8px 16px',
              borderRadius: '20px',
              background: 'rgba(141, 90, 151, 0.08)',
              border: '1px solid rgba(141, 90, 151, 0.2)',
              boxShadow: 'var(--shadow-premium)',
              marginBottom: '30px',
              fontSize: '15px',
              fontWeight: 'bold',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              fontFamily: FONT
            }}>
              <span>Playing as: <span style={{ color: 'var(--text-primary)' }}>{registeredNick}</span></span>
            </div>

            {isSongLoading ? (
              <MicLoading
                songs={songs}
                loadingSongId={loadingSongId}
                playersLoadProgress={playersLoadProgress}
                members={members}
                duetPartsCount={duetPartsCount}
                duetPartNames={duetPartNames}
                selectedPartIndex={selectedPartIndex}
                selectPart={selectPart}
                font={FONT}
              />
            ) : isPlaying ? (
              <MicActive
                assignedPartName={assignedPartName}
                isMicActive={isMicActive}
                status={status}
                toggleMic={toggleMic}
                font={FONT}
              />
            ) : (
              <MicLobby
                members={members}
                playersReadyState={playersReadyState}
                myChannel={myChannel}
                isRegistered={isRegistered}
                duetPartsCount={duetPartsCount}
                duetPartNames={duetPartNames}
                selectedPartIndex={selectedPartIndex}
                selectPart={selectPart}
                changeDifficulty={changeDifficulty}
                toggleReady={toggleReady}
                font={FONT}
              />
            )}

            <button
              onClick={() => {
                window.location.reload();
              }}
              style={{
                marginTop: '20px',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: '13px',
                textDecoration: 'underline',
                cursor: 'pointer',
                fontFamily: FONT
              }}
            >
              Change Mode / Player
            </button>
          </div>
        )}
      </div>

      {/* CSS Animation styles */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0% { opacity: 0.6; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};
