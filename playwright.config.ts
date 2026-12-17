import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 90000,
  use: {
    baseURL: 'http://127.0.0.1:4128',
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium-browser') ? '/usr/bin/chromium-browser' : undefined),
    },
  },
  webServer: {
    command: 'npm start',
    url: 'http://127.0.0.1:4128/health',
    env: {
      HOST: '127.0.0.1',
      PORT: '4128',
      DATABASE_PATH: 'test-results/game.sqlite',
      LIVEKIT_URL: '',
      LIVEKIT_API_KEY: '',
      LIVEKIT_API_SECRET: '',
    },
  },
})
