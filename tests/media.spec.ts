import { expect, test, type Page } from '@playwright/test'

test.use({
  launchOptions: async ({ launchOptions }, use) =>
    use({
      ...launchOptions,
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--autoplay-policy=no-user-gesture-required',
      ],
    }),
})

async function videoPlaying(page: Page) {
  await page.waitForFunction(() => {
    const video = document.querySelector('video')
    return video && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime > 0
  })
}

test('keeps preview private, publishes once, and silences player mics during questions', async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage()
  const second = await browser.newPage()
  const show = await browser.newPage()
  try {
    let captureCount = 0
    for (const page of [guest, show]) {
      await page.exposeFunction('countCapture', () => {
        captureCount++
      })
      await page.addInitScript(() => {
        const devices = navigator.mediaDevices
        const capture = devices.getUserMedia.bind(devices)
        devices.getUserMedia = async (constraints) => {
          await (window as typeof window & { countCapture: () => Promise<void> }).countCapture()
          return capture(constraints)
        }
      })
    }
    await host.goto('/')
    await host.getByRole('button', { name: 'Eigene Show hosten' }).click()
    const code = await host.locator('.roomNumber strong').innerText()
    for (const [page, name] of [
      [guest, 'Ida'],
      [second, 'Leo'],
    ] as const) {
      await page.goto(host.url() + '?join=' + code)
      await page.getByLabel('Dein Name').fill(name)
      await page.getByRole('button', { name: 'Mitspielen' }).click()
      await expect(page.getByText('Du bist dabei, ' + name + '!')).toBeVisible()
    }
    await host.getByRole('button', { name: 'OBS', exact: true }).click()
    const source = await host.getByRole('link', { name: 'Show öffnen' }).getAttribute('href')
    await show.goto(source!)
    await expect(show.locator('.broadcast')).toBeVisible()
    await host.getByRole('button', { name: 'Schließen' }).click()

    await guest.getByRole('button', { name: 'Kameravorschau öffnen' }).click()
    const camera = guest.getByRole('combobox', { name: 'Kamera' })
    await camera.selectOption({ label: 'Nur OBS Virtual Camera' })
    await guest.getByRole('button', { name: 'Vorschau starten' }).click()
    await expect(guest.getByRole('alert')).toContainText('OBS Virtual Camera ist nicht sichtbar')
    expect(captureCount).toBe(0)
    await camera.selectOption({ label: 'Standardkamera' })
    await guest.getByRole('button', { name: 'Vorschau starten' }).click()
    await videoPlaying(guest)
    await expect(host.locator('video')).toHaveCount(0)
    await expect(show.locator('video')).toHaveCount(0)

    await guest.getByRole('button', { name: 'Live gehen' }).click()
    await guest.getByRole('button', { name: 'Schließen' }).click()
    await Promise.all([videoPlaying(host), videoPlaying(show)])
    expect(captureCount).toBe(1)
    await guest.getByRole('button', { name: 'Mikrofon ein', exact: true }).click()
    await expect(host.locator('audio')).toHaveCount(1)
    await expect(show.locator('audio')).toHaveCount(0)
    await host.getByRole('button', { name: 'Show starten' }).click()
    await expect(host.locator('audio')).toHaveCount(0)
    await guest.getByLabel('Deine Antwort').fill('Wien')
    await guest.getByRole('button', { name: 'Abschicken' }).click()
    await host.getByRole('button', { name: 'Richtig' }).click()
    await expect(host.locator('audio')).toHaveCount(1)
    expect(captureCount).toBe(2)
    await guest.getByRole('button', { name: 'Kamera aus' }).click()
    await expect(show.locator('video')).toHaveCount(0)
  } finally {
    await Promise.all([guest.close(), second.close(), show.close()])
  }
})
