const rawBaseUrl = (import.meta.env.VITE_SONG_ASSETS_BASE_URL as string) || 'https://music.ponytone.online';
export const SONG_ASSETS_BASE_URL = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;
