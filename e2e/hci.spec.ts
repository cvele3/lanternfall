import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')

async function loadSave(page: Page, save: string) {
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('fixture-loaded')) {
      localStorage.setItem('lanternfall.run', s)
      sessionStorage.setItem('fixture-loaded', '1')
    }
  }, save)
  await page.goto('./')
}

async function assignInOrder(page: Page) {
  await page.getByTestId('assign-speed-0').click()
  await page.getByTestId('assign-attack-1').click()
  await page.getByTestId('assign-defense-2').click()
  await page.getByTestId('confirm-dice').click()
  await expect(page.getByTestId('turn-panel')).toBeVisible()
}

const endlessAnimations = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => (a.effect as KeyframeEffect).getTiming().iterations === Infinity).length,
  )

test.describe('M8.5 audit fixes', () => {
  test('motion can be switched off from the title and the game (WCAG 2.2.2, R-27)', async ({
    page,
  }) => {
    await page.goto('./')
    expect(await endlessAnimations(page)).toBeGreaterThan(0)
    await page.getByTestId('toggle-motion').click()
    await expect(page.getByTestId('toggle-motion')).toHaveText('Motion: off')
    expect(await endlessAnimations(page)).toBe(0)

    await page.goto('./?seed=1')
    await expect(page.getByTestId('toggle-motion')).toHaveText('Motion: off')
    expect(await endlessAnimations(page)).toBe(0)
    await page.getByTestId('toggle-motion').click()
    expect(await endlessAnimations(page)).toBeGreaterThan(0)
  })

  test('threats are marked by shape, not only colour, and read out (WCAG 1.4.1, R-30)', async ({
    page,
  }) => {
    await page.goto('./?seed=1')
    for (let turn = 0; turn < 10; turn++) {
      await assignInOrder(page)
      const attackers = page.locator('[data-testid^="ghost-"][data-attacks="true"]')
      if ((await attackers.count()) > 0) {
        const id = (await attackers.first().getAttribute('data-testid'))!.replace('ghost-', '')
        await expect(page.getByTestId(`threat-badge-${id}`)).toBeVisible()
        await page.getByTestId(`monster-${id}`).click()
        await expect(page.getByTestId(`selected-frame-${id}`)).toBeVisible()
        await page.getByTestId('board').focus()
        // Walk the cursor onto that monster and check the read-out.
        const [mx, my] = (await page.getByTestId(`monster-${id}`).getAttribute('aria-label'))!
          .match(/column (\d+), row (\d+)/)!
          .slice(1)
          .map(Number) as [number, number]
        const [hx, hy] = (await page.getByTestId('hero').getAttribute('aria-label'))!
          .match(/column (\d+), row (\d+)/)!
          .slice(1)
          .map(Number) as [number, number]
        for (let i = 0; i < Math.abs(mx - hx); i++)
          await page.keyboard.press(mx > hx ? 'ArrowRight' : 'ArrowLeft')
        for (let i = 0; i < Math.abs(my - hy); i++)
          await page.keyboard.press(my > hy ? 'ArrowDown' : 'ArrowUp')
        await expect(page.getByTestId('board-cursor')).toContainText('will hit you')
        return
      }
      await page.getByTestId('end-turn').click()
      await expect(page.getByTestId('dice-tray')).toBeVisible()
    }
    throw new Error('no monster threatened the hero within 10 turns on seed 1')
  })

  test('ending the turn into a fatal hit asks for confirmation (Nielsen #5, R-28)', async ({
    page,
  }) => {
    await loadSave(page, fixture('lethal-save.json'))
    const end = page.getByTestId('end-turn')
    await expect(end).toContainText('you will fall')
    await end.click()
    await expect(page.getByTestId('turn-panel')).toBeVisible()
    await expect(end).toContainText('Press again')
    await end.click()
    await expect(page.getByTestId('game-over')).toContainText('Defeat')
  })

  test('the fatal-turn warning is absent when the preview is off', async ({ page }) => {
    await loadSave(page, fixture('lethal-save.json'))
    await page.getByTestId('toggle-preview').click()
    await expect(page.getByTestId('end-turn')).toHaveText('End turn')
    await page.getByTestId('end-turn').click()
    await expect(page.getByTestId('game-over')).toContainText('Defeat')
  })

  test('starting a new run warns that the saved run will be replaced (R-29)', async ({ page }) => {
    await page.goto('./?seed=1&class=warden')
    await assignInOrder(page)
    await page.getByTestId('exit').click()
    await page.getByRole('button', { name: 'New run' }).click()
    await expect(page.getByTestId('replace-warning')).toContainText('replaces your saved run')
    await expect(page.getByTestId('replace-warning')).toContainText('floor 1, Warden')
  })

  test('how to play lists the accessibility features (GAG basic)', async ({ page }) => {
    await page.goto('./')
    await page.getByTestId('help-open').click()
    const help = page.getByTestId('how-to-play')
    for (const t of ['Accessibility', 'Motion', 'keyboard', 'reduce motion'])
      await expect(help).toContainText(t)
    await expect(help.getByRole('link', { name: 'Send feedback' })).toHaveAttribute(
      'href',
      'https://github.com/cvele3/lanternfall/issues',
    )
  })
})
