import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  test: { include: ['src/tests/**/*.test.ts'], testTimeout: 30000 },
  build: { chunkSizeWarningLimit: 1600 },
});
