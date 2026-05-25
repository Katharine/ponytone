import type { SongItem } from '../types';

export interface GroupedSong {
  isGroup: boolean;
  // Single song/default representative fields
  id: number;
  title: string;
  artist: string;
  cover?: string;
  songItem: SongItem;
  
  // Group properties
  baseTitle: string;
  variants: VariantSongItem[];
}

export interface VariantSongItem {
  id: number;
  fullTitle: string;
  variantLabel: string;
  cover?: string;
  songItem: SongItem;
}

/**
 * Extracts the base title of a song by removing trailing parenthetical blocks
 * e.g., "Neigh Anything (Duet) (Instrumental)" -> "Neigh Anything"
 */
export function getBaseTitle(title: string): string {
  let currentTitle = title.trim();

  while (true) {
    const match = currentTitle.match(/\s*\(([^)]+)\)\s*$/);
    if (!match) {
      break;
    }

    const content = match[1].trim().toLowerCase();
    if (content.startsWith('feat') || content.startsWith('ft')) {
      break;
    }

    currentTitle = currentTitle.substring(0, match.index).trim();
  }

  return currentTitle;
}

/**
 * Extracts the specific variant suffix and cleans it up into a readable label
 * e.g., "(Duet)" -> "Duet"
 * e.g., "(Instrumental) (as Gabby)" -> "Instrumental (as Gabby)"
 */
export function getVariantLabel(fullTitle: string, baseTitle: string): string {
  if (fullTitle.trim().toLowerCase() === baseTitle.trim().toLowerCase()) {
    return 'Standard';
  }

  const suffix = fullTitle.substring(baseTitle.length).trim();
  
  // Find all matches inside parenthesis
  const matches: string[] = [];
  const regex = /\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(suffix)) !== null) {
    matches.push(match[1]);
  }

  if (matches.length === 0) {
    return suffix;
  }

  if (matches.length > 1) {
    const first = matches[0];
    const second = matches[1];
    // Check if the second block starts with "as " (e.g. "as Gabby", "as the CMCs")
    if (second.startsWith('as ')) {
      return `${first} (${second})`;
    }
    return matches.join(', ');
  }

  return matches[0];
}

/**
 * Groups songs that share the same base title and artist.
 * If a group has only 1 song, it is treated as a flat item (isGroup = false) and shows its original title.
 */
export function groupSongs(songs: SongItem[]): GroupedSong[] {
  const groupsMap = new Map<string, SongItem[]>();

  songs.forEach((song) => {
    const base = getBaseTitle(song.title);
    const key = `${base.toLowerCase()}|||${song.artist.toLowerCase()}`;
    if (!groupsMap.has(key)) {
      groupsMap.set(key, []);
    }
    groupsMap.get(key)!.push(song);
  });

  const result: GroupedSong[] = [];

  groupsMap.forEach((groupSongs, _key) => {
    const firstSong = groupSongs[0];
    const representativeBaseTitle = getBaseTitle(firstSong.title);

    if (groupSongs.length === 1) {
      // Single version song - present flat using original full title
      result.push({
        isGroup: false,
        id: firstSong.id,
        title: firstSong.title,
        artist: firstSong.artist,
        cover: firstSong.cover,
        songItem: firstSong,
        baseTitle: representativeBaseTitle,
        variants: []
      });
    } else {
      // Multiple variants! Group them.
      const variants: VariantSongItem[] = groupSongs.map((song) => {
        const label = getVariantLabel(song.title, representativeBaseTitle);
        return {
          id: song.id,
          fullTitle: song.title,
          variantLabel: label,
          cover: song.cover,
          songItem: song
        };
      });

      // Sort variants so "Standard" is first, then alphabetical
      variants.sort((a, b) => {
        if (a.variantLabel === 'Standard') return -1;
        if (b.variantLabel === 'Standard') return 1;
        return a.variantLabel.localeCompare(b.variantLabel);
      });

      result.push({
        isGroup: true,
        id: variants[0].id,
        title: representativeBaseTitle,
        artist: firstSong.artist,
        cover: firstSong.cover,
        songItem: firstSong,
        baseTitle: representativeBaseTitle,
        variants
      });
    }
  });

  // Sort groups alphabetically by artist, then by title
  result.sort((a, b) => {
    const artistCompare = a.artist.localeCompare(b.artist);
    if (artistCompare !== 0) return artistCompare;
    return a.title.localeCompare(b.title);
  });

  return result;
}
