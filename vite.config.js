import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) {
            return 'motion';
          }
          if (id.includes('lucide-react')) {
            return 'icons';
          }
          if (id.includes('react-router')) {
            return 'router';
          }
          if (id.includes('firebase')) {
            return 'firebase';
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/uploads': 'http://localhost:5000',
    },
  },
})
