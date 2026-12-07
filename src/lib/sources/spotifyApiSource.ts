import {
  checkStatus,
  checkToken,
  createSpotifyApiSource,
  toTracks,
  type ApiTrack,
} from './spotifyApiCommon';
import type { TrackSource } from './types';

// Stratégie 1 : API Web officielle de Spotify, appelée avec fetch.
// Nécessite un token (et, depuis 2026, une app Spotify appartenant à un compte Premium).
export const spotifyApiSource = (token: string): TrackSource =>
  createSpotifyApiSource('API Spotify (token)', async () => {
    checkToken(token);
    const response = await fetch(
      'https://api.spotify.com/v1/me/tracks?limit=50',
      { headers: { Authorization: 'Bearer ' + token } },
    );
    checkStatus(response.status);
    const data = (await response.json()) as {
      items?: { track?: ApiTrack | null }[];
    };
    return toTracks(data.items);
  });
