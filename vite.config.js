import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    build: {
      // three.js sau khi nén vẫn hơn 500 kB nhưng được tải sau, không chặn trang.
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        output: {
          // Tách thư viện (React, React Router, axios) ra chunk riêng: trình duyệt cache lâu hơn
          // và bundle chính không vượt ngưỡng cảnh báo 500 kB của Vite.
          // three.js (mô hình 3D) nằm riêng, chỉ tải khi mở trang có thùng máy.
          codeSplitting: {
            groups: [
              { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 2 },
              { name: 'vendor', test: /node_modules/, priority: 1 },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      // Forward /api calls to the Spring Boot backend during development,
      // so the browser sees one origin and no CORS setup is needed locally.
      proxy: {
        '/api': {
          target: env.VITE_BACKEND_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
