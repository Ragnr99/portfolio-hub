import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // served from the domain root at https://nicholaslubold.com/
  // (custom domain; GitHub redirects the old ragnr99.github.io/portfolio-hub path here)
  base: '/',
  plugins: [react()],
  // Changes every build, so embedded apps (Mana Vault) are re-fetched after each deploy instead of served from cache.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
})
