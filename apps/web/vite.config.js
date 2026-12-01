import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import process from 'node:process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const backendProxyTarget = process.env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:8008'

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.json', '.mjs'],
    alias: {
      'react': path.resolve(__dirname, 'node_modules/react'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': { target: backendProxyTarget, changeOrigin: true },
      '/ws': { target: backendProxyTarget, changeOrigin: true, ws: true },
      '/media': { target: backendProxyTarget, changeOrigin: true },
      '/static': { target: backendProxyTarget, changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          motion: ['framer-motion'],
          qr: ['qrcode.react'],
        }
      }
    },
    chunkSizeWarningLimit: 700,
    sourcemap: false,
  },
})

