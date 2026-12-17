import { expect, test, type Page } from '@playwright/test'

const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
async function answer(p: Page, text: string) {
  await p.getByLabel('Deine Antwort', { exact: true }).fill(text)
  await click(p, 'Abschicken')
}

test('opens a practice room, lets a person replace a bot and resumes after reload', async ({
  browser,
  page,
}) => {
  await page.goto('/')
  await click(page, 'Testrunde mit Bots')
  await expect(page.getByLabel('Bot', { exact: true })).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Show starten' })).toBeEnabled()
  await click(page, 'Tom entfernen')
  await click(page, 'Platz freigeben')
  const code = await page.locator('.roomNumber strong').innerText()
  const player = await browser.newPage()
  try {
    await player.goto('/?join=' + code)
    await player.getByLabel('Dein Name').fill('Nina')
    await click(player, 'Mitspielen')
    await expect(page.getByText('Nina')).toBeVisible()
    await click(page, 'Show starten')
    await expect(page.locator('.grade')).toBeVisible()
    await page.reload()
    await click(page, 'Weiterspielen')
    await click(page, 'Richtig')
    await click(page, 'Weiter mit Max')
    await click(page, 'Falsch')
    await click(page, 'Weiter mit Anna')
    await click(page, 'Richtig')
    await click(page, 'Weiter mit Nina')
    await answer(player, 'Meine Antwort')
    await expect(page.getByText('Meine Antwort')).toBeVisible()
  } finally {
    await player.close()
  }
})

test('plays a whole show with four players, a steal, host reconnect, a private OBS feed and a rematch', async ({
  browser,
  page: host,
}) => {
  const names = ['Lisa', 'Max', 'Anna', 'Tom']
  const players: Page[] = []
  const failures: string[] = []
  const show = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const track = (page: Page) => page.on('pageerror', (e) => failures.push(e.message))
  track(host)
  track(show)
  try {
    await host.goto('/')
    await click(host, 'Eigene Show hosten')
    const code = await host.locator('.roomNumber strong').innerText()
    await click(host, 'Fragen')
    await host.getByLabel('Name der Kategorie').fill('Reisen')
    await click(host, 'Übernehmen')
    await expect(host.locator('dialog')).toHaveCount(0)
    await click(host, '30 Sek.')
    await host.getByRole('combobox').selectOption('0')
    await click(host, 'Schließen')
    for (const name of names) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
      track(page)
      players.push(page)
      await page.goto(host.url() + '?join=' + code)
      await page.getByLabel('Dein Name').fill(name)
      await click(page, 'Mitspielen')
      await expect(page.getByText('Du bist dabei, ' + name + '!')).toBeVisible()
    }
    const [lisa, max, anna] = players
    await click(lisa, 'OBS')
    await lisa.getByLabel('Mein Kamerafeld transparent lassen').check()
    await show.goto((await lisa.getByRole('link', { name: 'Show öffnen' }).getAttribute('href'))!)
    await click(lisa, 'Schließen')
    await expect(show.locator('.seat')).toHaveCount(5)
    await expect(show.locator('.cutout')).toContainText('Lisa')
    await expect(show.locator('body')).not.toContainText(code)
    await click(host, 'Show starten')
    await expect(show.locator('.chosen')).toHaveText('Reisen')
    await lisa.reload()
    await lisa.getByLabel('Deine Antwort', { exact: true }).fill('Noch nicht fertig')
    await click(host, 'Pausieren')
    await expect(lisa.locator('.paused')).toBeVisible()
    await click(host, 'Weiterspielen')
    await expect(lisa.getByLabel('Deine Antwort', { exact: true })).toHaveValue('Noch nicht fertig')
    await answer(lisa, 'probe-privat')
    await expect(host.getByText('probe-privat')).toBeVisible()
    await expect(show.locator('.grade')).toBeVisible()
    await expect(show.locator('body')).not.toContainText('probe-privat')
    await host.reload()
    await expect(show.locator('.paused')).toBeVisible()
    await click(host, 'Weiterspielen')
    await expect(host.getByText('probe-privat')).toBeVisible()
    await click(host, 'Richtig')
    await click(host, 'Weiter mit Max')
    for (let i = 1; i < 4; i++) {
      await answer(players[i], 'Beispiel')
      await click(host, 'Richtig')
      await click(host, 'Weiter mit ' + names[(i + 1) % 4])
    }
    await answer(lisa, 'Falsch geraten')
    await click(host, 'Falsch')
    await click(anna, 'Frage klauen')
    await click(max, 'Frage klauen')
    await expect(show.locator('.claim')).toBeVisible()
    await expect(show.locator('.steal')).toBeVisible({ timeout: 8000 })
    await answer(max, 'Geklaut')
    await click(host, 'Richtig')
    await expect(show.locator('.seat.active')).toContainText('Max')
    await expect(show.locator('.used')).toHaveCount(1)
    await click(host, 'Weiter mit Max')
    // Max is now on level 3 and still takes his ordinary turn.
    for (let i = 0; i < 13; i++) {
      await answer(players[(i + 1) % 4], 'Test ' + i)
      await click(host, 'Richtig')
      if (i < 12) await click(host, 'Weiter mit ' + names[(i + 2) % 4])
    }
    for (const page of [host, ...players, show]) {
      await expect(page.locator('.won h2')).toHaveText('Max gewinnt!')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await click(host, 'Revanche vorbereiten')
    await expect(show.locator('.lobby .used')).toHaveCount(0)
    await expect(host.getByText('4 von 4 dabei')).toBeVisible()
    await expect(show.locator('.lobby .done')).toHaveCount(0)
    await click(host, 'Raum verlassen')
    await click(host, 'Raum schließen')
    await expect(lisa.getByRole('alert')).toContainText('Raum geschlossen')
    await expect(show.locator('.broadcast')).toHaveCount(0)
    expect(failures).toEqual([])
  } finally {
    await Promise.all([...players, show].map((p) => p.close()))
  }
})
