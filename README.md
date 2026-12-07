# Dojo Blind Test

## Contexte

Ce repository a été créé pour le dojo du 11/04/2023. C'est une mise à jour du fameux "blind test Spotify".

## Le résultat

![Dojo Blind Test](./public/dojo.png)

Au premier chargement, une liste de morceaux est récupérée depuis Spotify. Un extrait de 30 s est joué, et il faut trouver le titre de la chanson parmi trois.

## Choisir la source des morceaux

L'API officielle de Spotify demande désormais un compte Premium au propriétaire de l'application. Le jeu peut donc récupérer ses morceaux de trois façons, interchangeables grâce au pattern **Strategy** (`src/lib/sources`) :

| `VITE_TRACK_SOURCE` | Source | Compte / token |
|---|---|---|
| `playlist` (défaut) | Playlist Spotify **publique**, lue par le serveur de dev (`server/spotify.ts`, inspiré de [SpotAPI](https://github.com/Aran404/SpotAPI)) | Aucun |
| `spotify-api` | Titres likés via l'API officielle, appelée avec `fetch` | `VITE_SPOTIFY_TOKEN` + app Spotify Premium |
| `orval` | Titres likés via le client typé généré par orval depuis `openapi.json` | `VITE_SPOTIFY_TOKEN` + app Spotify Premium |

La source se choisit avec le **sélecteur en haut de la page**, et le choix est mémorisé dans le navigateur. Le token, l'URL de la playlist et la source par défaut se règlent dans `.env.local` : `cp .env.example .env.local`, remplis-le, puis relance `npm run dev`.

Chaque source implémente l'interface `TrackSource` (`fetchTracks`, `getPreviewUrl`, `getCoverUrl`) et renvoie des `Track` au même format : le jeu (`src/App.tsx`) ne sait pas d'où viennent les morceaux. Pour ajouter une source, crée une implémentation puis déclare-la dans `src/lib/sources/index.ts`.

- **`playlist`** : l'extrait vient de Spotify et la pochette est chargée à la demande. Les routes `/api/playlists/:id` et `/api/tracks/:id/cover` n'existent qu'avec `npm run dev`. Ce n'est pas une API officielle : si Spotify modifie ses pages, il faudra adapter `server/spotify.ts`. Pour jouer avec tes titres likés, ajoute-les à une playlist publique.
- **`spotify-api` / `orval`** : Spotify ne fournit plus de `preview_url`, donc l'extrait est cherché sur Deezer (par ISRC, puis par recherche texte). Pour regénérer le client orval : `npx orval`.

## Les technos

- application : React, Typescript, react-query
- tooling: pnpm, vite, prettier

## How to contribute

Sur la branche `main` se trouve l'état initial du dojo. Les dépendances utiles tout au long du dojo sont déjà installées.

Les branches `correction/xxx` proposent une correction à différentes étapes.
