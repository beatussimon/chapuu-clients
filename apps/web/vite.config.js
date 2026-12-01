import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import process from 'node:process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  const backendProxyTarget = process.env.BACKEND_PROXY_TARGET || env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

  return {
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
  }
})
