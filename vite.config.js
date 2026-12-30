import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // chemins relatifs : le dossier dist/ fonctionne depuis n'importe quel sous-dossier d'un serveur
  base: './',
  plugins: [vue()],
  // les données des cinq scénarios et des trois modes (~900 ko de JSON) sont dans le paquet principal
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
})
