/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** playlist (défaut) | spotify-api | orval */
  readonly VITE_TRACK_SOURCE?: string;
  /** Token Spotify, pour les sources spotify-api et orval */
  readonly VITE_SPOTIFY_TOKEN?: string;
  /** URL d'une playlist publique, pour la source playlist */
  readonly VITE_PLAYLIST_URL?: string;
}
