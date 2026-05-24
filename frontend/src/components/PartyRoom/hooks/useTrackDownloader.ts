import { useState, useRef } from 'react';
import { SONG_ASSETS_BASE_URL } from '../../../config';
import { Song } from '../../../utils/ultrastar';

export interface SongItem {
  id: number;
  title: string;
  artist: string;
  length: number;
  cover: string;
  duet?: string[];
}

export function useTrackDownloader(socketRef: React.MutableRefObject<WebSocket | null>) {
  const [loadingSong, setLoadingSong] = useState(false);
  const audioBufferRef = useRef<AudioBuffer | null>(null);

  const downloadTrack = async (
    songId: number,
    songs: SongItem[],
    audioContext: AudioContext,
    setActiveSong: (song: Song | null) => void,
    setActiveSongItem: (item: SongItem | null) => void
  ) => {
    setLoadingSong(true);
    try {
      const songItem = songs.find((s) => s.id === songId) || null;
      setActiveSongItem(songItem);

      // Fetch notes file from S3 / Base URL
      const response = await fetch(`${SONG_ASSETS_BASE_URL}/${songId}/notes.txt`);
      if (!response.ok) throw new Error('Notes file could not be downloaded.');
      const notesText = await response.text();

      const songObj = new Song(`${SONG_ASSETS_BASE_URL}/${songId}`, notesText);
      setActiveSong(songObj);

      // Fetch audio file with progress tracking
      const audioUrl = songObj.mp3 || `${SONG_ASSETS_BASE_URL}/${songId}/music.mp3`;
      const audioResponse = await fetch(audioUrl);
      if (!audioResponse.ok) throw new Error('Audio file could not be downloaded.');

      const contentLength = audioResponse.headers.get('content-length');
      const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

      let receivedBytes = 0;
      const chunks = [];
      const reader = audioResponse.body?.getReader();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            receivedBytes += value.length;
            if (totalBytes > 0) {
              const pct = Math.round((receivedBytes / totalBytes) * 100);
              const reportPct = Math.min(99, pct);
              socketRef.current?.send(JSON.stringify({
                action: 'loadProgress',
                progress: reportPct,
              }));
            }
          }
        }
      }

      // Combine chunks into a single Uint8Array
      const allChunks = new Uint8Array(receivedBytes);
      let position = 0;
      for (const chunk of chunks) {
        allChunks.set(chunk, position);
        position += chunk.length;
      }

      console.log('Decoding audio data...');
      const decodedBuffer = await audioContext.decodeAudioData(allChunks.buffer);
      audioBufferRef.current = decodedBuffer;
      console.log('Audio decoded successfully. Duration:', decodedBuffer.duration);

      return { songObj, songItem, decodedBuffer };
    } catch (err) {
      setLoadingSong(false);
      throw err;
    } finally {
      setLoadingSong(false);
    }
  };

  return { downloadTrack, loadingSong, audioBufferRef };
}
