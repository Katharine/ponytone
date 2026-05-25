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
 * Strips ALL trailing parenthetical blocks from the end of the title
 * e.g., "Just a Game (ft. Chi-Chi)" -> "Just a Game"
 * e.g., "Just a Game (Duet)" -> "Just a Game"
 */
/**
 * Strips variant trailing parentheticals, keeping blocks that are part of the main title (feat/ft, mix, cover)
 * e.g., "Just a Game (ft. Chi-Chi)" -> "Just a Game"
 * e.g., "Just a Game (Duet)" -> "Just a Game"
 * e.g., "Discord (The Living Tombstone Remix) (Instrumental)" -> "Discord (The Living Tombstone Remix)"
 */
export function getRootTitle(title: string): string {
  let currentTitle = title.trim();

  while (true) {
    const match = currentTitle.match(/\s*\(([^)]+)\)\s*$/);
    if (!match) {
      break;
    }

    const content = match[1].trim().toLowerCase();
    
    // If it contains mix or cover, we do NOT strip it (so they form separate main titles)
    if (content.includes('mix') || content.includes('cover')) {
      break;
    }

    // Otherwise, strip it (e.g. Duet, Instrumental, ft, feat)
    currentTitle = currentTitle.substring(0, match.index).trim();
  }

  return currentTitle;
}

/**
 * Extracts the base title by removing variants but keeping featured artist blocks (feat/ft) and mix/cover blocks
 * e.g., "Home (feat. ElieMonty & MEJM0123) (Duet)" -> "Home (feat. ElieMonty & MEJM0123)"
 */
export function getBaseTitle(title: string): string {
  let currentTitle = title.trim();

  while (true) {
    const match = currentTitle.match(/\s*\(([^)]+)\)\s*$/);
    if (!match) {
      break;
    }

    const content = match[1].trim().toLowerCase();
    if (
      content.startsWith('feat') ||
      content.startsWith('ft') ||
      content.includes('mix') ||
      content.includes('cover')
    ) {
      break; // Keep featured artist, mix, or cover blocks
    }

    currentTitle = currentTitle.substring(0, match.index).trim();
  }

  return currentTitle;
}

/**
 * Cleans parentheticals in variant suffixes, omitting any feat/ft or mix/cover blocks
 */
function cleanSuffix(suffix: string): string {
  const matches: string[] = [];
  const regex = /\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(suffix)) !== null) {
    const content = match[1].trim();
    const lower = content.toLowerCase();
    if (
      !lower.startsWith('feat') &&
      !lower.startsWith('ft') &&
      !lower.includes('mix') &&
      !lower.includes('cover')
    ) {
      matches.push(content);
    }
  }

  if (matches.length === 0) {
    return 'Standard';
  }

  if (matches.length > 1) {
    const first = matches[0];
    const second = matches[1];
    if (second.startsWith('as ')) {
      return `${first} (${second})`;
    }
    return matches.join(', ');
  }

  return matches[0];
}

/**
 * Resolves the variant label relative to the group's representative base title
 */
export function getVariantLabel(fullTitle: string, baseTitle: string): string {
  if (fullTitle.trim().toLowerCase() === baseTitle.trim().toLowerCase()) {
    return 'Standard';
  }

  if (fullTitle.toLowerCase().startsWith(baseTitle.toLowerCase())) {
    const suffix = fullTitle.substring(baseTitle.length).trim();
    return cleanSuffix(suffix);
  }

  // If the base title is not a prefix, this variant dropped the feat/ft block.
  // Extract all non-feat/ft parentheticals relative to the root title.
  const root = getRootTitle(fullTitle);
  const suffix = fullTitle.substring(root.length).trim();
  return cleanSuffix(suffix);
}

/**
 * Groups songs that share the same absolute root title and artist.
 */
export function groupSongs(songs: SongItem[]): GroupedSong[] {
  const groupsMap = new Map<string, SongItem[]>();

  songs.forEach((song) => {
    const root = getRootTitle(song.title);
    const key = `${root.toLowerCase()}|||${song.artist.toLowerCase()}`;
    if (!groupsMap.has(key)) {
      groupsMap.set(key, []);
    }
    groupsMap.get(key)!.push(song);
  });

  const result: GroupedSong[] = [];

  groupsMap.forEach((groupSongs, _key) => {
    // Select the representative base title for the group.
    // We prefer the base title that contains 'feat' or 'ft' if any song has it.
    let representativeBaseTitle = '';
    groupSongs.forEach((song) => {
      const base = getBaseTitle(song.title);
      const hasFeat = base.toLowerCase().includes('feat') || base.toLowerCase().includes('ft');
      
      if (!representativeBaseTitle) {
        representativeBaseTitle = base;
      } else {
        const currentHasFeat = representativeBaseTitle.toLowerCase().includes('feat') || representativeBaseTitle.toLowerCase().includes('ft');
        if (hasFeat && !currentHasFeat) {
          representativeBaseTitle = base;
        } else if (base.length > representativeBaseTitle.length) {
          representativeBaseTitle = base;
        }
      }
    });

    const firstSong = groupSongs[0];

    if (groupSongs.length === 1) {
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

      // Sort variants so "Standard" is first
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
