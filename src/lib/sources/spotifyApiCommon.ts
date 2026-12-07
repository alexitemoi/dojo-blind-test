import { getDeezerPreview } from './deezerPreview';
import type { Track, TrackSource } from './types';

// Code commun aux deux sources basées sur l'API Web officielle de Spotify
// (fetch "à la main" ou client généré par orval) : seule la façon d'appeler /me/tracks change.

// Forme minimale d'un morceau de l'API Spotify (compatible avec le TrackObject généré par orval)
export type ApiTrack = {
  id?: string;
  name?: string;
  artists?: { name?: string }[];
  album?: { images?: { url?: string }[] };
  external_ids?: { isrc?: string };
  preview_url?: string | null;
};

export const toTrack = (track: ApiTrack | null | undefined): Track | null => {
  if (!track?.id || !track.name) return null;
  return {
    id: track.id,
    name: track.name,
    artists: (track.artists ?? []).map(artist => artist.name).join(', '),
    coverUrl: track.album?.images?.[0]?.url ?? null,
    previewUrl: track.preview_url ?? null,
    isrc: track.external_ids?.isrc,
  };
};

export const toTracks = (
  items: { track?: ApiTrack | null }[] | undefined,
): Track[] =>
  (items ?? [])
    .map(item => toTrack(item.track))
    .filter((track): track is Track => track !== null);

export const checkToken = (token: string) => {
  if (!token) {
    throw new Error(
      'Aucun token Spotify : ajoute VITE_SPOTIFY_TOKEN dans .env.local puis relance `npm run dev`.',
    );
  }
};

export const checkStatus = (status: number) => {
  if (status === 401) {
    throw new Error(
      'Token Spotify expiré ou invalide : génères-en un nouveau.',
    );
  }
  if (status === 403) {
    throw new Error(
      "Accès refusé par Spotify (403) : l'app doit appartenir à un compte Premium et ton compte doit y être autorisé.",
    );
  }
  if (status < 200 || status >= 300) {
    throw new Error(`Fetching tracks failed with status ${status}`);
  }
};

export const createSpotifyApiSource = (
  label: string,
  fetchTracks: () => Promise<Track[]>,
): TrackSource => ({
  label,
  fetchTracks,
  // Spotify ne renvoie quasiment plus de preview_url : Deezer en secours
  getPreviewUrl: async track => track.previewUrl ?? getDeezerPreview(track),
  getCoverUrl: async track => track.coverUrl ?? null,
});
