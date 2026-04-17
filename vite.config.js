import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/riss': {
        target: 'https://www.riss.kr',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/riss/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        configure: (proxy, options) => {
          proxy.on('proxyRes', (proxyRes, req, res) => {
            if (proxyRes.headers['location']) {
              let loc = proxyRes.headers['location'];
              if (loc.startsWith('https://www.riss.kr')) {
                loc = loc.replace('https://www.riss.kr', '/api/riss');
              } else if (loc.startsWith('/')) {
                loc = '/api/riss' + loc;
              }
              proxyRes.headers['location'] = loc;
            }
          });
        }
      }
    }
  }
})
