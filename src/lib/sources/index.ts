import { orvalSource } from './orvalSource';
import { publicPlaylistSource } from './publicPlaylistSource';
import { spotifyApiSource } from './spotifyApiSource';
import type { TrackSource } from './types';

export type { Track, TrackSource } from './types';

// Factory : crée la stratégie choisie dans le sélecteur de la page.
// La source par défaut et les paramètres viennent de .env.local (voir .env.example) :
//   playlist     -> playlist publique, sans compte (VITE_PLAYLIST_URL)
//   spotify-api  -> API officielle avec fetch (VITE_SPOTIFY_TOKEN)
//   orval        -> API officielle avec le client orval (VITE_SPOTIFY_TOKEN)

const DEFAULT_PLAYLIST_URL =
  'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'; // Today's Top Hits

const sources = {
  playlist: () =>
    publicPlaylistSource(
      import.meta.env.VITE_PLAYLIST_URL || DEFAULT_PLAYLIST_URL,
    ),
  'spotify-api': () =>
    spotifyApiSource(import.meta.env.VITE_SPOTIFY_TOKEN ?? ''),
  orval: () => orvalSource(import.meta.env.VITE_SPOTIFY_TOKEN ?? ''),
} satisfies Record<string, () => TrackSource>;

export type SourceName = keyof typeof sources;

/** Les stratégies disponibles, pour le sélecteur de la page */
export const SOURCE_OPTIONS = Object.entries(sources).map(([name, create]) => ({
  name,
  label: create().label,
}));

export const DEFAULT_SOURCE: string =
  import.meta.env.VITE_TRACK_SOURCE || 'playlist';

export const createTrackSource = (
  name: string = DEFAULT_SOURCE,
): TrackSource => {
  if (name in sources) return sources[name as SourceName]();

  // Source inconnue : l'erreur s'affichera dans le jeu plutôt que de planter au chargement
  const error = new Error(
    `VITE_TRACK_SOURCE inconnue : "${name}". Valeurs possibles : ${Object.keys(
      sources,
    ).join(', ')}.`,
  );
  return {
    label: name,
    fetchTracks: () => Promise.reject(error),
    getPreviewUrl: () => Promise.reject(error),
    getCoverUrl: () => Promise.reject(error),
  };
};
