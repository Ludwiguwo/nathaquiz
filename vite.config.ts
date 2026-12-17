import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/server/**', '**/*.sqlite*'],
    },
  },
  test: { include: ['**/*.test.ts'] },
  build: { chunkSizeWarningLimit: 700 },
})
