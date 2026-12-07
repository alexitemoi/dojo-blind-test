export default {
  spotify: {
    output: {
      mode: 'tags-split',
      target: 'src/lib/spotify/api',
      schemas: 'src/lib/spotify/model',
      // Fonctions fetch simples : on les branche nous-mêmes dans useQuery (@tanstack/react-query)
      client: 'fetch',
      mock: false,
      baseUrl: 'https://api.spotify.com/v1',
    },
    input: {
      target: './openapi.json',
    },
  },
};
