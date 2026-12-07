import type { Plugin } from 'vite';

// Mini "backend" Spotify sans clé d'API, inspiré de SpotAPI (https://github.com/Aran404/SpotAPI).
//
// Depuis 2026, l'API officielle impose un compte Premium au propriétaire de l'app.
// À la place, on lit les pages publiques de Spotify, comme le lecteur intégré (embed)
// sur n'importe quel site :
//   - https://open.spotify.com/embed/playlist/:id -> titres, artistes, extrait audio de 30 s
//   - https://open.spotify.com/oembed            -> pochette d'un morceau
// Aucun compte, aucun token : seules les playlists PUBLIQUES sont accessibles.
// Ce n'est pas une API officielle : si Spotify change ses pages, c'est ce fichier qu'il faut adapter.
//
// Le navigateur ne peut pas appeler open.spotify.com (CORS) : ces routes sont servies par
// le serveur de dev Vite (`npm run dev`) et appelées par l'app via /api/...

export type Track = {
  id: string;
  name: string;
  artists: string;
  previewUrl: string | null;
};

export type Playlist = {
  name: string;
  tracks: Track[];
};

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type EmbedTrack = {
  uri?: string;
  title?: string;
  subtitle?: string;
  audioPreview?: { url?: string } | null;
};

const fetchPlaylist = async (id: string): Promise<Playlist> => {
  const response = await fetch(
    `https://open.spotify.com/embed/playlist/${id}`,
    {
      headers: { 'user-agent': USER_AGENT },
    },
  );
  if (!response.ok) {
    throw new HttpError(
      502,
      `Spotify a répondu ${response.status} pour la playlist.`,
    );
  }

  const html = await response.text();
  const json = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s,
  )?.[1];
  const pageProps = json ? JSON.parse(json)?.props?.pageProps : undefined;
  // Spotify renvoie une page "404" (avec un statut HTTP 200) pour une playlist privée ou inexistante
  if (pageProps?.status === 404) {
    throw new HttpError(
      404,
      'Playlist introuvable : vérifie l’URL et que la playlist est bien publique.',
    );
  }
  const entity = pageProps?.state?.data?.entity;
  if (!entity || !Array.isArray(entity.trackList)) {
    throw new HttpError(
      502,
      'Format de la page Spotify inattendu (Spotify a peut-être changé sa page embed).',
    );
  }

  const tracks = (entity.trackList as EmbedTrack[])
    .filter(track => track.uri?.startsWith('spotify:track:') && track.title)
    .map(track => ({
      id: track.uri!.split(':')[2]!,
      name: track.title!,
      artists: track.subtitle ?? '',
      previewUrl: track.audioPreview?.url ?? null,
    }));

  return { name: entity.name ?? '', tracks };
};

const fetchCover = async (trackId: string): Promise<string | null> => {
  const url = encodeURIComponent(`https://open.spotify.com/track/${trackId}`);
  const response = await fetch(`https://open.spotify.com/oembed?url=${url}`);
  if (!response.ok) return null;
  const data = (await response.json()) as { thumbnail_url?: string };
  return data.thumbnail_url ?? null;
};

// Petits caches mémoire : évite de rappeler Spotify à chaque manche
const playlistCache = new Map<string, Promise<Playlist>>();
const coverCache = new Map<string, Promise<string | null>>();

const cached = <T>(
  cache: Map<string, Promise<T>>,
  key: string,
  load: () => Promise<T>,
) => {
  let value = cache.get(key);
  if (!value) {
    value = load();
    cache.set(key, value);
    value.catch(() => cache.delete(key)); // on ne garde pas les erreurs en cache
  }
  return value;
};

export const spotifyApi = (): Plugin => ({
  name: 'spotify-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const playlistId = url.pathname.match(/^\/api\/playlists\/([^/]+)$/)?.[1];
      const coverId = url.pathname.match(
        /^\/api\/tracks\/([^/]+)\/cover$/,
      )?.[1];
      if (!playlistId && !coverId) return next();

      const send = (status: number, body: unknown) => {
        res.statusCode = status;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(body));
      };

      try {
        const id = (playlistId ?? coverId)!;
        if (!SPOTIFY_ID.test(id))
          throw new HttpError(400, `Identifiant Spotify invalide : ${id}`);

        if (playlistId) {
          send(200, await cached(playlistCache, id, () => fetchPlaylist(id)));
        } else {
          send(200, {
            url: await cached(coverCache, id, () => fetchCover(id)),
          });
        }
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 500;
        send(status, { error: (error as Error).message });
      }
    });
  },
});
