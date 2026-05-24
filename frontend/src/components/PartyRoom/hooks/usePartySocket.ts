import { useState, useEffect, useRef } from 'react';
import { SONG_ASSETS_BASE_URL } from '../../../config';
import { Song } from '../../../utils/ultrastar';
import { syncTime, handleNtpPong, suspendSync } from '../../../utils/ntp';
import type { PlayerState } from '../../CanvasRenderer';

export interface SongItem {
  id: number;
  title: string;
  artist: string;
  length: number;
  cover: string;
  duet?: string[];
}

export interface Member {
  nick: string;
  colour: string;
  id: number;
  difficulty?: string;
  isMic?: boolean;
}

interface UsePartySocketOptions {
  partyId: string;
  nick: string;
  mode: 'computer' | 'con';
  onLoadTrack: (songId: number, partIdx: number) => void;
  onStartGame: (serverStartTimestamp: number) => void;
}

export function usePartySocket({
  partyId,
  nick,
  mode,
  onLoadTrack,
  onStartGame,
}: UsePartySocketOptions) {
  const [activeTab, setActiveTab] = useState<'lobby' | 'game' | 'results'>('lobby');
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [playlist, setPlaylist] = useState<number[]>([]);
  const [members, setMembers] = useState<{ [channelName: string]: Member }>({});
  
  const [playersReadyState, setPlayersReadyState] = useState<{ [channel: string]: boolean }>({});
  const [playersLoadProgress, setPlayersLoadProgress] = useState<{ [channel: string]: number }>({});
  
  const [activeSong, setActiveSong] = useState<Song | null>(null);
  const [activeSongItem, setActiveSongItem] = useState<SongItem | null>(null);
  const [lobbySongParts, setLobbySongParts] = useState<string[]>([]);
  const [lobbyAssignments, setLobbyAssignments] = useState<{ [channel: string]: number }>({});
  
  const [scoreList, setScoreList] = useState<{ nick: string; score: number; difficulty?: string }[]>([]);
  const [playersState, setPlayersState] = useState<PlayerState[]>([]);

  const socketRef = useRef<WebSocket | null>(null);
  const myChannelRef = useRef<string>('');
  
  const playOnTVRef = useRef(mode === 'computer');
  const membersRef = useRef<{ [channelName: string]: Member }>({});
  const lobbySongPartsRef = useRef<string[]>([]);
  const lobbyAssignmentsRef = useRef<{ [channel: string]: number }>({});
  const lastFetchedSongIdRef = useRef<number | null>(null);
  const playersStateRef = useRef<PlayerState[]>([]);
  const activeSongRef = useRef<Song | null>(null);
  const activeSongItemRef = useRef<SongItem | null>(null);

  // Sync refs
  useEffect(() => { membersRef.current = members; }, [members]);
  useEffect(() => { lobbySongPartsRef.current = lobbySongParts; }, [lobbySongParts]);
  useEffect(() => { lobbyAssignmentsRef.current = lobbyAssignments; }, [lobbyAssignments]);
  useEffect(() => { playersStateRef.current = playersState; }, [playersState]);
  useEffect(() => { activeSongRef.current = activeSong; }, [activeSong]);
  useEffect(() => { activeSongItemRef.current = activeSongItem; }, [activeSongItem]);

  // Fetch song duet parts in the lobby
  useEffect(() => {
    if (playlist.length > 0) {
      const topSongId = playlist[0];
      if (topSongId !== lastFetchedSongIdRef.current) {
        lastFetchedSongIdRef.current = topSongId;
        setLobbyAssignments({}); // Reset assignments for new top song
        
        const fetchSongParts = async () => {
          try {
            const response = await fetch(`${SONG_ASSETS_BASE_URL}/${topSongId}/notes.txt`);
            if (!response.ok) throw new Error('Notes file could not be fetched.');
            const notesText = await response.text();
            const songObj = new Song(`${SONG_ASSETS_BASE_URL}/${topSongId}`, notesText);
            const parts = songObj.parts.map((_, i: number) => songObj.partNames[i] || `Part ${i + 1}`);
            
            if (parts.length > 1) {
              setLobbySongParts(parts);
              socketRef.current?.send(JSON.stringify({
                action: 'lobbySongParts',
                partNames: parts,
              }));
            } else {
              setLobbySongParts([]);
              socketRef.current?.send(JSON.stringify({
                action: 'lobbySongParts',
                partNames: [],
              }));
            }
          } catch (err) {
            console.error('Error fetching/parsing lobby song parts:', err);
            setLobbySongParts([]);
            socketRef.current?.send(JSON.stringify({
              action: 'lobbySongParts',
              partNames: [],
            }));
          }
        };
        fetchSongParts();
      }
    } else {
      lastFetchedSongIdRef.current = null;
      setLobbySongParts([]);
      setLobbyAssignments({});
      socketRef.current?.send(JSON.stringify({
        action: 'lobbySongParts',
        partNames: [],
      }));
    }
  }, [playlist]);

  // Handle duet assignments when members or parts change
  useEffect(() => {
    if (lobbySongParts.length <= 1) {
      return;
    }

    const numParts = lobbySongParts.length;
    const isLocalActive = playOnTVRef.current;

    setLobbyAssignments((prev) => {
      const updated = { ...prev };
      let changed = false;

      // Clean up disconnected players
      for (const ch of Object.keys(updated)) {
        if (ch !== myChannelRef.current && !membersRef.current[ch]) {
          delete updated[ch];
          changed = true;
        }
      }

      // Handle local host player if active
      if (isLocalActive) {
        const myCh = myChannelRef.current;
        if (updated[myCh] === undefined) {
          updated[myCh] = 0;
          changed = true;
          socketRef.current?.send(JSON.stringify({
            action: 'selectPart',
            part: 0,
            channel: myCh,
          }));
        }
      }

      // Handle other members
      const otherMembers = Object.entries(membersRef.current)
        .filter(([ch]) => ch !== myChannelRef.current);

      otherMembers.forEach(([ch], idx) => {
        if (updated[ch] === undefined) {
          const playerIdx = isLocalActive ? idx + 1 : idx;
          const defaultPart = playerIdx % numParts;
          updated[ch] = defaultPart;
          changed = true;
          socketRef.current?.send(JSON.stringify({
            action: 'selectPart',
            part: defaultPart,
            channel: ch,
          }));
        }
      });

      return changed ? updated : prev;
    });
  }, [members, lobbySongParts]);

  // Connect WebSockets
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = mode === 'con'
      ? `${protocol}//${window.location.host}/ws/party/${partyId}?display=true`
      : `${protocol}//${window.location.host}/ws/party/${partyId}?nick=${encodeURIComponent(nick)}`;
    
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    let pingIntervalId: any = null;

    ws.onopen = () => {
      console.log('Connected to Lobby WebSocket');
      ws.send(JSON.stringify({
        action: 'hello',
        nick: nick,
      }));
      syncTime(ws);
      pingIntervalId = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ action: 'ping' }));
        }
      }, 20000);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('WebSocket Action:', data.action);

      switch (data.action) {
        case 'ntp_pong':
          handleNtpPong(data);
          break;
        case 'hello':
          myChannelRef.current = data.channel;
          break;
        case 'member_list':
          setMembers(data.members || {});
          break;
        case 'playlist':
          setPlaylist(data.playlist || []);
          break;
        case 'new_member':
          setMembers((prev) => ({
            ...prev,
            [data.channel]: { nick: data.nick, colour: data.colour, id: data.id, difficulty: data.difficulty, isMic: data.isMic }
          }));
          setPlayersState((prev) =>
            prev.map((p) => {
              if (p.nick === data.nick) {
                console.log(`Re-associating player ${p.nick} to channel ${data.channel}`);
                return { ...p, channel: data.channel };
              }
              return p;
            })
          );
          if (lobbySongPartsRef.current.length > 0) {
            socketRef.current?.send(JSON.stringify({
              action: 'lobbySongParts',
              partNames: lobbySongPartsRef.current,
            }));
          }
          break;
        case 'member_left':
          setMembers((prev) => {
            const updated = { ...prev };
            delete updated[data.channel];
            return updated;
          });
          break;
        case 'readyCheckUpdate':
          setPlayersReadyState(data.readyStates || {});
          break;
        case 'loadProgressUpdate':
          setPlayersLoadProgress(data.progressStates || {});
          break;
        case 'loadTrack':
          setPlayersReadyState({});
          suspendSync(true);
          onLoadTrack(data.song, data.part || 0);
          break;
        case 'returnedToLobby':
          setPlayersReadyState({});
          setPlayersLoadProgress({});
          setLobbyAssignments({});
          suspendSync(false);
          setActiveTab('lobby');
          if (lobbySongPartsRef.current.length > 0) {
            socketRef.current?.send(JSON.stringify({
              action: 'lobbySongParts',
              partNames: lobbySongPartsRef.current,
            }));
          }
          break;
        case 'scoreSubmitted': {
          const songItem = activeSongItemRef.current;
          if (songItem) {
            fetch(`/api/songs/${songItem.id}/highscores`)
              .then((res) => {
                if (res.ok) return res.json();
                throw new Error('Failed to fetch rankings');
              })
              .then((rankings) => setScoreList(rankings))
              .catch((e) => console.error('Error fetching rankings:', e));
          }
          break;
        }
        case 'startGame':
          onStartGame(data.time);
          break;
        case 'sangNotes':
          updatePlayerPitches(data.channel || data.origin, data.notes);
          break;
        case 'selectPart': {
          const targetChannel = data.channel || data.origin;
          if (targetChannel) {
            setLobbyAssignments((prev) => ({
              ...prev,
              [targetChannel]: data.part
            }));
          }
          setPlayersState((prev) =>
            prev.map((p) => {
              if (p.channel === targetChannel) {
                return { ...p, part: data.part };
              }
              return p;
            })
          );
          break;
        }
      }
    };

    // Load available catalog
    fetch('/api/tracklist')
      .then((res) => res.json())
      .then((data) => setSongs(data))
      .catch((err) => console.error('Failed to load songs', err));

    return () => {
      if (pingIntervalId) clearInterval(pingIntervalId);
      ws.close();
      suspendSync(false);
    };
  }, [partyId, nick, mode]);

  // Queue actions
  const addToQueue = (songId: number) => {
    socketRef.current?.send(JSON.stringify({
      action: 'addToQueue',
      song: songId
    }));
  };

  const removeFromQueue = (songId: number) => {
    socketRef.current?.send(JSON.stringify({
      action: 'removeFromQueue',
      song: songId
    }));
  };

  // Duet assignment handlers
  const handlePartChange = (playerChannel: string, newPartIndex: number) => {
    setPlayersState((prev) =>
      prev.map((p) => (p.channel === playerChannel ? { ...p, part: newPartIndex } : p))
    );
    socketRef.current?.send(JSON.stringify({
      action: 'selectPart',
      part: newPartIndex,
      channel: playerChannel,
    }));
  };

  const handleLobbyPartChange = (playerChannel: string, newPartIndex: number) => {
    setLobbyAssignments((prev) => ({
      ...prev,
      [playerChannel]: newPartIndex,
    }));
    socketRef.current?.send(JSON.stringify({
      action: 'selectPart',
      part: newPartIndex,
      channel: playerChannel,
    }));
  };

  const updatePlayerPitches = (channelName: string, remoteNotes: { time: number; note: number }[]) => {
    setPlayersState((prev) =>
      prev.map((player) => {
        if (player.channel === channelName) {
          const updatedNotes = [...player.notes];
          remoteNotes.forEach((rn) => {
            if (!updatedNotes.some((un) => un.time === rn.time)) {
              updatedNotes.push(rn);
            }
          });
          const score = activeSongRef.current ? calculateIncrementalScore(activeSongRef.current, player.part, updatedNotes, player.difficulty) : 0;
          return {
            ...player,
            notes: updatedNotes,
            score: score,
          };
        }
        return player;
      })
    );
  };

  // Live pitch matches calculation
  const calculateIncrementalScore = (song: Song, partIdx: number, sungNotes: { time: number; note: number }[], difficulty?: string): number => {
    if (!song.parts[partIdx] || sungNotes.length === 0) return 0;
    const notesList = song.parts[partIdx].flatMap((l: any) => l.notes);
    if (notesList.length === 0) return 0;

    let hits = 0;
    sungNotes.forEach((sn) => {
      const match = notesList.find((n: any) => sn.time >= n.beat && sn.time < n.beat + n.length);
      if (match) {
        const diff = Math.abs((sn.note % 12) - (match.pitch % 12));
        let matchesPitch = false;
        if (difficulty === 'easy') {
          matchesPitch = diff <= 2 || diff >= 10;
        } else if (difficulty === 'hard') {
          matchesPitch = diff === 0;
        } else {
          matchesPitch = diff <= 1 || diff >= 11;
        }
        if (matchesPitch || match.type === 'F') {
          hits += match.type === '*' ? 2 : 1;
        }
      }
    });

    const totalWeight = notesList.reduce((sum: number, n: any) => sum + (n.type === '*' ? n.length * 2 : n.length), 0);
    return totalWeight > 0 ? Math.round((hits / totalWeight) * 10000) : 0;
  };

  return {
    activeTab,
    setActiveTab,
    songs,
    playlist,
    members,
    playersReadyState,
    playersLoadProgress,
    activeSong,
    setActiveSong,
    activeSongItem,
    setActiveSongItem,
    lobbySongParts,
    lobbyAssignments,
    setLobbyAssignments,
    setPlayersReadyState,
    setPlayersLoadProgress,
    scoreList,
    setScoreList,
    playersState,
    setPlayersState,
    myChannel: myChannelRef.current,
    socket: socketRef.current,
    addToQueue,
    removeFromQueue,
    handlePartChange,
    handleLobbyPartChange,
    calculateIncrementalScore,
    playOnTVRef,
    activeSongItemRef,
    membersRef,
    playersStateRef,
    activeSongRef,
  };
}
