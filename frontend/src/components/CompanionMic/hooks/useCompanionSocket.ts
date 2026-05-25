import { useState, useEffect, useRef } from 'react';
import { useAudioEngine, type DetectedNote } from '../../../hooks/useAudioEngine';
import { syncTime, fixedTimestamp, suspendSync, handleNtpPong } from '../../../utils/ntp';
import type { SongItem } from '../../../types';
import { usePartyState } from '../../../hooks/usePartyState';

export function useCompanionSocket(partyId: string) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [songs, setSongs] = useState<SongItem[]>([]);

  // Registration / Pairing States
  const [nicknameInput, setNicknameInput] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [registeredNick, setRegisteredNick] = useState('');

  // Duet & Game States
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSongLoading, setIsSongLoading] = useState(false);
  const [loadingSongId, setLoadingSongId] = useState<number | null>(null);

  const [assignedPartName, setAssignedPartName] = useState('');
  const [duetPartsCount, setDuetPartsCount] = useState(0);
  const [duetPartNames, setDuetPartNames] = useState<string[]>([]);
  const [selectedPartIndex, setSelectedPartIndex] = useState(-1);

  const [myChannel, setMyChannel] = useState('');

  const socketRef = useRef<WebSocket | null>(null);
  const serverStartTimestampRef = useRef(0);
  const myChannelRef = useRef('');

  // Shared membership states
  const {
    members,
    setMembers,
    playersReadyState,
    playersLoadProgress,
    handleCommonSocketMessage,
  } = usePartyState();

  // Auto-select default duet part when duet parts or members change to avoid stale or unselected state
  useEffect(() => {
    if (duetPartsCount <= 1 || !myChannel) return;

    const memberEntries = Object.entries(members);
    const myIndex = memberEntries.findIndex(([ch]) => ch === myChannel);
    if (myIndex !== -1) {
      const defaultPart = myIndex % duetPartsCount;
      if (selectedPartIndex < 0 || selectedPartIndex >= duetPartsCount) {
        setSelectedPartIndex(defaultPart);
        socketRef.current?.send(JSON.stringify({
          action: 'selectPart',
          part: defaultPart,
          channel: myChannel,
        }));
      }
    }
  }, [duetPartsCount, members, myChannel, selectedPartIndex]);

  const handlePitch = (note: DetectedNote) => {
    if (note.number !== null && socketRef.current?.readyState === WebSocket.OPEN) {
      const now = fixedTimestamp();
      const serverStart = serverStartTimestampRef.current;
      const playbackMs = serverStart > 0 ? (now - serverStart - 50) : 0;

      socketRef.current.send(JSON.stringify({
        action: 'micPitch',
        note: note.number,
        time: playbackMs,
      }));
    }
  };

  const { isActive: isMicActive, start: startAudioEngine, stop: stopAudioEngine } = useAudioEngine(handlePitch);

  const isRegisteredRef = useRef(isRegistered);
  const registeredNickRef = useRef(registeredNick);

  useEffect(() => {
    isRegisteredRef.current = isRegistered;
  }, [isRegistered]);

  useEffect(() => {
    registeredNickRef.current = registeredNick;
  }, [registeredNick]);

  // Load available tracklist on mount
  useEffect(() => {
    fetch('/api/tracklist')
      .then((r) => r.json())
      .then((data) => setSongs(data))
      .catch((err) => console.error('Error fetching tracklist:', err));
  }, []);

  // WebSocket Connection Management
  useEffect(() => {
    let isDisposed = false;
    let reconnectTimeoutId: any = null;
    let pingIntervalId: any = null;

    const connect = () => {
      if (isDisposed) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/party/${partyId}?mic=true`;

      setStatus('connecting');
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        if (isDisposed) {
          ws.close();
          return;
        }
        setStatus('connected');
        console.log('WebSocket connected as companion mic');

        syncTime(ws);

        pingIntervalId = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: 'ping' }));
          }
        }, 20000);

        if (isRegisteredRef.current && registeredNickRef.current) {
          console.log(`Re-registering player: ${registeredNickRef.current}`);
          ws.send(JSON.stringify({
            action: 'registerPlayer',
            nick: registeredNickRef.current,
          }));
        }
      };

      ws.onmessage = (event) => {
        if (isDisposed) return;
        const data = JSON.parse(event.data);

        // Handle common messages first
        handleCommonSocketMessage(data);

        switch (data.action) {
          case 'ntp_pong':
            handleNtpPong(data);
            break;

          case 'hello':
            myChannelRef.current = data.channel || '';
            setMyChannel(data.channel || '');
            setMembers(data.members || {});
            break;

          case 'loadTrack':
            setIsSongLoading(true);
            setLoadingSongId(data.song);
            suspendSync(true);
            break;

          case 'trackLoaded': {
            const numParts = data.numParts || 1;
            const partNames = data.partNames || [];
            setDuetPartsCount(numParts);
            setDuetPartNames(partNames);

            const myCh = myChannelRef.current;
            if (myCh && data.assignments && data.assignments[myCh] !== undefined) {
              setSelectedPartIndex(data.assignments[myCh]);
            }
            break;
          }

          case 'lobbySongParts':
            setDuetPartsCount(data.partNames ? data.partNames.length : 0);
            setDuetPartNames(data.partNames || []);
            break;

          case 'selectPart': {
            const myCh = myChannelRef.current;
            const targetCh = data.channel || data.target;
            if (targetCh === myCh) {
              setSelectedPartIndex(data.part);
            }
            break;
          }

          case 'startGame':
            serverStartTimestampRef.current = data.time;
            setIsPlaying(true);
            setIsSongLoading(false);
            setLoadingSongId(null);

            const myCh = myChannelRef.current;
            if (myCh && data.assignments && data.assignments[myCh]) {
              setAssignedPartName(data.assignments[myCh].partName);
            } else {
              setAssignedPartName('');
            }

            startAudioEngine().catch((e) => console.error('Failed to trigger audio engine:', e));
            break;

          case 'songFinished':
          case 'returnedToLobby':
            setIsPlaying(false);
            setIsSongLoading(false);
            setLoadingSongId(null);
            setAssignedPartName('');
            setDuetPartsCount(0);
            setDuetPartNames([]);
            setSelectedPartIndex(-1);
            stopAudioEngine();
            suspendSync(false);
            break;
        }
      };

      ws.onclose = () => {
        if (pingIntervalId) clearInterval(pingIntervalId);
        if (isDisposed) return;
        setStatus('disconnected');

        console.log('WebSocket closed. Retrying connection in 2 seconds...');
        reconnectTimeoutId = setTimeout(connect, 2000);
      };

      ws.onerror = (err) => {
        console.error('WebSocket error:', err);
        ws.close();
      };
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimeoutId) clearTimeout(reconnectTimeoutId);
      if (pingIntervalId) clearInterval(pingIntervalId);
      if (socketRef.current) socketRef.current.close();
      stopAudioEngine();
      suspendSync(false);
    };
  }, [partyId]);

  const handleRegister = () => {
    if (!nicknameInput.trim() || !socketRef.current) return;
    socketRef.current.send(JSON.stringify({
      action: 'registerPlayer',
      nick: nicknameInput.trim(),
    }));
    setRegisteredNick(nicknameInput.trim());
    setIsRegistered(true);
    window.history.replaceState({}, document.title, window.location.pathname);
  };

  const changeDifficulty = (difficulty: string) => {
    socketRef.current?.send(JSON.stringify({
      action: 'setDifficulty',
      difficulty,
    }));
  };

  const toggleReady = (currentReady: boolean) => {
    socketRef.current?.send(JSON.stringify({
      action: 'readyToGo',
      ready: !currentReady,
    }));
  };

  const selectPart = (partIndex: number) => {
    setSelectedPartIndex(partIndex);
    socketRef.current?.send(JSON.stringify({
      action: 'selectPart',
      part: partIndex,
      channel: myChannelRef.current,
    }));
  };

  const toggleMic = async () => {
    if (isMicActive) {
      stopAudioEngine();
    } else {
      await startAudioEngine();
    }
  };

  return {
    status,
    songs,
    members,
    playersReadyState,
    playersLoadProgress,
    nicknameInput,
    setNicknameInput,
    isRegistered,
    setIsRegistered,
    registeredNick,
    setRegisteredNick,
    isPlaying,
    isSongLoading,
    loadingSongId,
    assignedPartName,
    duetPartsCount,
    duetPartNames,
    selectedPartIndex,
    isMicActive,
    myChannel,
    handleRegister,
    changeDifficulty,
    toggleReady,
    selectPart,
    toggleMic,
  };
}
