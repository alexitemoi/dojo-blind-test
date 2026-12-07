import {
  createSpotifyApiSource,
} from './spotifyApiCommon';
import type { TrackSource } from './types';

// Stratégie 2 : même API officielle, mais via le client typé généré par orval
// depuis openapi.json (`npx orval`, voir orval.config.ts). Nécessite aussi un token.
export const orvalSource = (token: string): TrackSource =>
  createSpotifyApiSource('API Spotify (client orval)', () => {
    return Promise.resolve([]);
    // to change with orval client, see src/lib/sources/orvalSource.ts
  });
