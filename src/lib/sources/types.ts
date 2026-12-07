// Pattern Strategy : le jeu ne connaît que cette interface.
// Chaque façon de récupérer les morceaux (API officielle, client orval, playlist publique)
// en est une implémentation interchangeable, choisie dans src/lib/sources/index.ts.

// Morceau "normalisé" : le format commun à toutes les sources
export type Track = {
  id: string;
  name: string;
  artists: string;
  coverUrl?: string | null; // connu tout de suite, ou chargé plus tard via getCoverUrl
  previewUrl?: string | null; // idem, via getPreviewUrl
  isrc?: string; // identifiant de l'enregistrement, utile pour retrouver l'extrait ailleurs
};

export interface TrackSource {
  /** Nom affiché dans l'interface */
  readonly label: string;
  /** Liste des morceaux parmi lesquels le blind test pioche */
  fetchTracks(): Promise<Track[]>;
  /** URL d'un extrait audio du morceau, ou null s'il n'y en a pas */
  getPreviewUrl(track: Track): Promise<string | null>;
  /** URL de la pochette du morceau, ou null */
  getCoverUrl(track: Track): Promise<string | null>;
}
