import type { Track, TrackSource } from './types';

// Stratégie 3 : playlist Spotify PUBLIQUE, sans compte ni token.
// Les données viennent du serveur de dev Vite (server/spotify.ts), qui lit la page
// embed publique de Spotify. Fonctionne uniquement avec `npm run dev`.

const getPlaylistId = (urlOrId: string): string | undefined =>
  urlOrId.match(/(?:playlist[/:])?([A-Za-z0-9]{22})/)?.[1];

const getJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      data?.error ?? `L'appel à ${url} a échoué (statut ${response.status})`,
    );
  }
  return data as T;
};

export const publicPlaylistSource = (playlistUrl: string): TrackSource => ({
  label: 'Playlist publique (sans compte)',

  async fetchTracks() {
    const playlistId = getPlaylistId(playlistUrl);
    if (!playlistId) {
      throw new Error(
        'URL de playlist invalide : mets une URL du type https://open.spotify.com/playlist/... dans VITE_PLAYLIST_URL.',
      );
    }
    const playlist = await getJson<{ tracks: Track[] }>(
      `/api/playlists/${playlistId}`,
    );
    return playlist.tracks;
  },

  // L'extrait audio est fourni directement par la page embed
  getPreviewUrl: async track => track.previewUrl ?? null,

  // La pochette n'est pas dans la playlist : on la charge à la demande
  async getCoverUrl(track) {
    if (track.coverUrl) return track.coverUrl;
    const { url } = await getJson<{ url: string | null }>(
      `/api/tracks/${track.id}/cover`,
    );
    return url;
  },
});
