import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const VICTORY_SAVE = readFileSync(new URL('./fixtures/victory-save.json', import.meta.url), 'utf8')

async function assignInOrder(page: Page) {
  await page.getByTestId('assign-speed-0').click()
  await page.getByTestId('assign-attack-1').click()
  await page.getByTestId('assign-defense-2').click()
  await page.getByTestId('confirm-dice').click()
  await expect(page.getByTestId('turn-panel')).toBeVisible()
}

/** Fail on serious or critical axe violations, listing them readably. */
async function expectAccessible(page: Page, where: string) {
  const result = await new AxeBuilder({ page }).analyze()
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(bad.map((v) => `${where}: ${v.id} — ${v.help} (${v.nodes[0]?.target.join(' ')})`)).toEqual(
    [],
  )
}

/** Press Tab until the element with `testId` has focus (fails after 60 presses). */
async function tabTo(page: Page, testId: string) {
  for (let i = 0; i < 60; i++) {
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
    if (focused === testId) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Could not reach ${testId} with Tab`)
}

async function loadVictoryFixture(page: Page) {
  await page.addInitScript((save) => {
    if (!sessionStorage.getItem('fixture-loaded')) {
      localStorage.setItem('lanternfall.run', save)
      sessionStorage.setItem('fixture-loaded', '1')
    }
  }, VICTORY_SAVE)
  await page.goto('./')
}

test.describe('accessibility and polish (M8)', () => {
  test('no serious accessibility violations on any screen (R-25)', async ({ page }) => {
    await page.goto('./')
    await expectAccessible(page, 'title')
    await page.getByTestId('help-open').click()
    await expectAccessible(page, 'help')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Begin the descent' }).click()
    await expectAccessible(page, 'class select')
    await page.goto('./?seed=1&class=tinker')
    await expectAccessible(page, 'assign')
    await assignInOrder(page)
    await page.getByTestId('monster-1').click()
    await page.locator('[data-testid^="move-"]').first().hover()
    await expectAccessible(page, 'hero turn')
  })

  test('a whole turn can be played with the keyboard alone (R-25)', async ({ page }) => {
    await page.goto('./?seed=1')
    for (const id of ['assign-speed-0', 'assign-attack-1', 'assign-defense-2', 'confirm-dice']) {
      await tabTo(page, id)
      await page.keyboard.press('Enter')
    }
    await expect(page.getByTestId('turn-panel')).toBeVisible()

    await tabTo(page, 'board')
    await expect(page.getByTestId('cursor')).toBeVisible()
    await expect(page.getByTestId('board-cursor')).toContainText('you, 6 of 6 Health')
    const start = await page.getByTestId('hero').getAttribute('aria-label')
    await page.keyboard.press('ArrowUp')
    await expect(page.getByTestId('board-cursor')).toContainText('move here for 2 Speed')
    await expect(page.getByTestId('board-cursor')).toContainText('ending here:')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('hero')).not.toHaveAttribute('aria-label', start!)

    await tabTo(page, 'end-turn')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('progress')).toContainText('Turn 2')
  })

  test('the keyboard cursor can select a monster', async ({ page }) => {
    await page.goto('./?seed=1')
    await assignInOrder(page)
    await page.getByTestId('board').focus()
    // From the hero at column 4, row 7 to the Cinder Mite at column 2, row 2.
    for (const key of [
      'ArrowLeft',
      'ArrowLeft',
      'ArrowUp',
      'ArrowUp',
      'ArrowUp',
      'ArrowUp',
      'ArrowUp',
    ])
      await page.keyboard.press(key)
    await expect(page.getByTestId('board-cursor')).toContainText('Cinder Mite')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('target-info')).toContainText('Cinder Mite')
  })

  test('nothing scrolls sideways on a 375px phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 })
    const noOverflow = async (where: string) => {
      const [scroll, inner] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ])
      expect(scroll, where).toBeLessThanOrEqual(inner)
    }
    await page.goto('./')
    await noOverflow('title')
    await page.getByRole('button', { name: 'Begin the descent' }).click()
    await noOverflow('class select')
    await page.goto('./?seed=1&class=tinker')
    await noOverflow('assign')
    await assignInOrder(page)
    await noOverflow('hero turn')
    await page.getByTestId('help-open').click()
    await noOverflow('help')
  })

  test('new log lines do not scroll the page on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 })
    await page.goto('./?seed=1')
    await page.getByTestId('assign-speed-0').click()
    await page.getByTestId('assign-attack-1').click()
    await page.getByTestId('assign-defense-2').click()
    await page.evaluate(() => window.scrollTo(0, 0))
    // Click without Playwright's automatic scroll-into-view, so only the app could scroll.
    await page.getByTestId('confirm-dice').evaluate((b) => (b as HTMLButtonElement).click())
    await expect(page.getByTestId('log')).toContainText('Speed')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('how to play explains the rules and closes with Escape (M8-02)', async ({ page }) => {
    await page.goto('./')
    await page.getByTestId('help-open').click()
    const help = page.getByTestId('how-to-play')
    await expect(help).toBeVisible()
    for (const text of [
      'Each turn',
      '2 Speed',
      '3 Speed',
      'line of sight',
      "target's Defense",
      'round down',
      'Warden',
      'Threat preview',
      'arrow keys',
    ])
      await expect(help).toContainText(text)
    await page.keyboard.press('Escape')
    await expect(help).toBeHidden()
    await expect(page.getByTestId('help-open')).toBeFocused()

    await page.goto('./?seed=1')
    await page.getByTestId('help-open').click()
    await expect(page.getByTestId('how-to-play')).toBeVisible()
    await page.getByTestId('help-close').click()
    await expect(page.getByTestId('how-to-play')).toBeHidden()
  })

  test('reduced motion switches off movement and idle animation (R-25)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?seed=1')
    const style = await page
      .locator('[data-testid="monster-1"] > g')
      .evaluate((g) => [
        getComputedStyle(g).animationName,
        getComputedStyle(g.parentElement!).transitionDuration,
      ])
    expect(style).toEqual(['none', '0s'])
  })

  test('clearing the last floor shows the victory screen and ends the save (M5-02)', async ({
    page,
  }) => {
    await loadVictoryFixture(page)
    await expect(page.getByTestId('progress')).toContainText('Floor 12 of 12')
    await page.getByTestId('assign-speed-0').click()
    await page.getByTestId('assign-attack-1').click()
    await page.getByTestId('assign-defense-2').click()
    await page.getByTestId('confirm-dice').click()
    await page.getByTestId('monster-99').click()
    await page.getByTestId('hit-1').click()
    const over = page.getByTestId('game-over')
    await expect(over).toContainText('Victory')
    await expect(over).toContainText('You cleared all 12 floors')
    await expect(page.getByTestId('log')).toContainText('You win!')
    await expectAccessible(page, 'victory')
    expect(await page.evaluate(() => localStorage.getItem('lanternfall.run'))).toBeNull()
  })
})
