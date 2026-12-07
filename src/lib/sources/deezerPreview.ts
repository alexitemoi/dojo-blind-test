import type { Track } from './types';

// L'API Spotify officielle ne fournit plus de preview_url : on récupère l'extrait de 30 s sur Deezer.
// L'API Deezer n'autorise pas le CORS, mais elle supporte le JSONP : on charge la réponse
// via une balise <script>. Ça marche partout (local, StackBlitz...) sans proxy.
let jsonpCounter = 0;
const deezerGet = (path: string): Promise<any> =>
  new Promise(resolve => {
    const callbackName = `__deezer_cb_${Date.now()}_${jsonpCounter++}`;
    const script = document.createElement('script');
    const separator = path.includes('?') ? '&' : '?';

    const cleanup = (result: unknown) => {
      clearTimeout(timeout);
      delete (window as any)[callbackName];
      script.remove();
      resolve(result);
    };
    const timeout = setTimeout(() => cleanup(null), 8000);

    (window as any)[callbackName] = (data: any) =>
      cleanup(data?.error ? null : data);
    script.onerror = () => cleanup(null);
    script.src = `https://api.deezer.com${path}${separator}output=jsonp&callback=${callbackName}`;
    document.body.appendChild(script);
  });

export const getDeezerPreview = async (
  track: Track,
): Promise<string | null> => {
  try {
    // 1. Par ISRC : identifiant unique de l'enregistrement, donc le bon morceau
    if (track.isrc) {
      const byIsrc = await deezerGet(
        `/track/isrc:${encodeURIComponent(track.isrc)}`,
      );
      if (byIsrc?.preview) return byIsrc.preview;
    }

    // 2. Recherche texte en secours
    const artist = track.artists.split(',')[0]?.trim() ?? '';
    const title = track.name.replace(/\s*[-(].*$/, ''); // retire " - Remastered", "(feat. ...)"
    const bySearch = await deezerGet(
      `/search?q=${encodeURIComponent(`artist:"${artist}" track:"${title}"`)}`,
    );
    const found = bySearch?.data?.find((t: { preview?: string }) => t.preview);
    return found?.preview ?? null;
  } catch (error) {
    console.error('Erreur lors de la recherche sur Deezer:', error);
    return null;
  }
};
