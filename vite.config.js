import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 使用相對路徑，部署在 GitHub Pages 子路徑（例如 /7788/）或 Firebase Hosting 都能運作
  base: './',
});
