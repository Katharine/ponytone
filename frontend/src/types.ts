export interface Member {
  nick: string;
  colour: string;
  id: number;
  difficulty?: string;
  isMic?: boolean;
}

export interface SongItem {
  id: number;
  title: string;
  artist: string;
  length: number;
  cover: string;
  duet?: string[];
}
