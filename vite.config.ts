import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { spotifyApi } from './server/spotify'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), spotifyApi()],
})
