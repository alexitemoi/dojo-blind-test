import logo from './assets/logo.svg';
import './App.css';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import swal from 'sweetalert';
import {
  createTrackSource,
  DEFAULT_SOURCE,
  SOURCE_OPTIONS,
  type Track,
  type TrackSource,
} from './lib/sources';

// La source des morceaux (stratégie) se choisit avec le sélecteur de la page.
// Le choix est mémorisé dans le navigateur ; par défaut : VITE_TRACK_SOURCE ou "playlist".
const SOURCE_STORAGE_KEY = 'blindtest-source';

type Round = {
  answer: Track;
  choices: Track[];
  previewUrl: string;
};

const NUMBER_OF_CHOICES = 3;
/*
const fetchTracks = async (): Promise<SpotifyTrack[]> => {
  if (!apiToken) {
    throw new Error(
      'Aucun token Spotify : ajoute VITE_SPOTIFY_TOKEN dans .env.local puis relance `npm run dev`.',
    );
  }
  const response = await fetch(
    'https://api.spotify.com/v1/me/tracks?limit=50',
    {
      headers: { Authorization: 'Bearer ' + apiToken },
    },
  );

  if (response.status === 401) {
    throw new Error(
      'Token Spotify expiré ou invalide : génères-en un nouveau.',
    );
  }
  if (!response.ok) {
    throw new Error(`Fetching tracks failed with status ${response.status}`);
  }
  const data = (await response.json()) as { items: SavedTrack[] };

  return data.items
    .map(item => item.track)
    .filter((track): track is SpotifyTrack => Boolean(track?.id));
};*/
import { getUsersSavedTracks } from './lib/spotify/api/tracks/tracks';

const fetchTracks = async (): Promise<SpotifyTrack[]> => {
  if (!apiToken) {
    throw new Error(
      'Aucun token Spotify : ajoute VITE_SPOTIFY_TOKEN dans .env.local puis relance `npm run dev`.',
    );
  }

  try {
    const response = await getUsersSavedTracks(
      { limit: 50 },
      { headers: { Authorization: 'Bearer ' + apiToken } },
    );

    return response.data.items
      .map(item => item.track)
      .filter((track): track is SpotifyTrack => Boolean(track?.id));
  } catch (error) {
    if (error?.response?.status === 401) {
      throw new Error('Token Spotify expiré ou invalide : génères-en un nouveau.');
    }
    throw error;
  }
};
// Spotify ne fournit plus de preview_url : on récupère l'extrait de 30 s sur Deezer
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

const getDeezerPreview = async (
  track: SpotifyTrack,
): Promise<string | null> => {
  try {
    // 1. Par ISRC : identifiant unique de l'enregistrement, donc le bon morceau
    const isrc = track.external_ids?.isrc;
    if (isrc) {
      const byIsrc = await deezerGet(`/track/isrc:${encodeURIComponent(isrc)}`);
      if (byIsrc?.preview) return byIsrc.preview;
    }

    // 2. Recherche texte en secours
    const artist = track.artists[0]?.name ?? '';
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

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

const buildRound = async (
  trackSource: TrackSource,
  tracks: Track[],
): Promise<Round | null> => {
  // On essaie plusieurs morceaux au cas où l'un n'aurait pas d'extrait
  const candidates = shuffle(tracks).slice(0, 5);
  for (const answer of candidates) {
    const previewUrl = await trackSource.getPreviewUrl(answer);
    if (!previewUrl) continue;

    const wrongTracks = shuffle(tracks.filter(t => t.id !== answer.id)).slice(
      0,
      NUMBER_OF_CHOICES - 1,
    );
    return { answer, previewUrl, choices: shuffle([answer, ...wrongTracks]) };
  }
  return null;
};

const AlbumCover = ({
  trackSource,
  track,
}: {
  trackSource: TrackSource;
  track: Track;
}) => {
  const { data: cover } = useQuery({
    queryKey: ['cover', trackSource.label, track.id],
    queryFn: () => trackSource.getCoverUrl(track),
    staleTime: Infinity,
  });
  return (
    <img
      src={cover ?? ''}
      alt={`Pochette de ${track.name}`}
      style={{ width: 200, height: 200 }}
    />
  );
};

const TrackButton = ({
  trackSource,
  track,
  onClick,
  disabled,
}: {
  trackSource: TrackSource;
  track: Track;
  onClick: () => void;
  disabled: boolean;
}) => (
  <div className="App-track-button">
    <AlbumCover trackSource={trackSource} track={track} />
    <button onClick={onClick} disabled={disabled}>
      {track.name}
    </button>
  </div>
);

const SourceSelector = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string) => void;
}) => (
  <label className="App-source">
    Source des morceaux :{' '}
    <select value={value} onChange={event => onChange(event.target.value)}>
      {SOURCE_OPTIONS.map(option => (
        <option key={option.name} value={option.name}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

const App = () => {
  const [sourceName, setSourceName] = useState(() => {
    const saved = localStorage.getItem(SOURCE_STORAGE_KEY);
    return SOURCE_OPTIONS.some(option => option.name === saved)
      ? saved!
      : DEFAULT_SOURCE;
  });
  const trackSource = useMemo(
    () => createTrackSource(sourceName),
    [sourceName],
  );

  const changeSource = (name: string) => {
    localStorage.setItem(SOURCE_STORAGE_KEY, name);
    setSourceName(name);
    setScore({ good: 0, total: 0 }); // nouvelle source, nouvelle partie
  };

  const {
    data: tracks,
    error,
    isLoading,
  } = useQuery({
    queryKey: ['tracks', sourceName],
    queryFn: () => trackSource.fetchTracks(),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const [round, setRound] = useState<Round | null>(null);
  const [roundError, setRoundError] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState({ good: 0, total: 0 });

  const roundId = useRef(0);

  const nextRound = useCallback(async () => {
    if (!tracks || tracks.length < NUMBER_OF_CHOICES) return;
    const id = ++roundId.current;
    setRound(null);
    setAnswered(false);
    setRoundError(null);
    const newRound = await buildRound(trackSource, tracks);
    if (id !== roundId.current) return; // une manche plus récente a été lancée
    if (newRound) setRound(newRound);
    else
      setRoundError(
        'Impossible de trouver un extrait audio pour ces morceaux.',
      );
  }, [trackSource, tracks]);

  useEffect(() => {
    nextRound();
  }, [nextRound]);

  const checkAnswer = async (track: Track) => {
    if (!round || answered) return;
    setAnswered(true);
    const isRight = track.id === round.answer.id;
    setScore(s => ({ good: s.good + (isRight ? 1 : 0), total: s.total + 1 }));

    const artist = round.answer.artists;
    await swal(
      isRight ? 'Bravo !' : 'Dommage !',
      isRight
        ? `C'était bien « ${round.answer.name} » de ${artist}`
        : `C'était « ${round.answer.name} » de ${artist}`,
      isRight ? 'success' : 'error',
    );
    nextRound();
  };

  const renderContent = () => {
    if (isLoading)
      return <p>Chargement des morceaux ({trackSource.label})...</p>;
    if (error) return <p className="App-error">{(error as Error).message}</p>;
    if (tracks && tracks.length < NUMBER_OF_CHOICES)
      return (
        <p>
          Il faut au moins {NUMBER_OF_CHOICES} morceaux pour jouer : la source «{' '}
          {trackSource.label} » en a renvoyé {tracks.length}.
        </p>
      );
    if (roundError)
      return (
        <>
          <p className="App-error">{roundError}</p>
          <button onClick={nextRound}>Réessayer</button>
        </>
      );
    if (!round) return <p>Chargement de l'extrait audio...</p>;

    return (
      <>
        <audio
          key={round.previewUrl}
          src={round.previewUrl}
          controls
          autoPlay
        />
        <div className="App-buttons">
          {round.choices.map(track => (
            <TrackButton
              trackSource={trackSource}
              key={track.id}
              track={track}
              disabled={answered}
              onClick={() => checkAnswer(track)}
            />
          ))}
        </div>
        <button onClick={nextRound}>Passer</button>
      </>
    );
  };

  return (
    <div className="App">
      <header className="App-header">
        <img src={logo} className="App-logo" alt="logo" />
        <h1 className="App-title">Bienvenue sur le blind test</h1>
      </header>
      <div className="App-images">
        <SourceSelector value={sourceName} onChange={changeSource} />
        <p className="App-score">
          Score : {score.good} / {score.total}
        </p>
        {renderContent()}
      </div>
    </div>
  );
};

export default App;
