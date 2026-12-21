import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/js/main.jsx'],
            refresh: true,
        }),
        react(),
    ],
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
});
