import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api được chuyển tiếp sang Careers-Service (cổng 5000)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000' },
  },
});
