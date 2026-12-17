import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const worker = process.env.TEST_WORKER === '1'
const port = worker ? 8791 : 4128
const baseURL = 'http://127.0.0.1:' + port

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 90000,
  use: {
    baseURL,
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium-browser') ? '/usr/bin/chromium-browser' : undefined),
    },
  },
  webServer: {
    command: worker
      ? 'npx wrangler dev --local --ip 127.0.0.1 --port ' + port + ' --persist-to test-results/worker'
      : 'npm start',
    url: baseURL + '/health',
    env: {
      HOST: '127.0.0.1',
      PORT: String(port),
      DATABASE_PATH: 'test-results/game.sqlite',
      WRANGLER_SEND_METRICS: 'false',
      WRANGLER_HIDE_BANNER: 'true',
      LIVEKIT_URL: '',
      LIVEKIT_API_KEY: '',
      LIVEKIT_API_SECRET: '',
    },
  },
})
