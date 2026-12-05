import { expect, test, type Page } from '@playwright/test'

/** Assign dice with the highest roll on Attack (others in order). */
async function assignDice(page: Page, prefer: 'attack' | 'speed' = 'attack') {
  const tray = page.getByTestId('dice-tray')
  await expect(tray).toBeVisible()
  const values = await Promise.all(
    [0, 1, 2].map(async (i) => Number(await page.getByTestId(`rolled-${i}`).innerText())),
  )
  const best = values.indexOf(Math.max(...values))
  const rest = [0, 1, 2].filter((i) => i !== best)
  const other = prefer === 'attack' ? 'speed' : 'attack'
  await page.getByTestId(`assign-${prefer}-${best}`).click()
  await page.getByTestId(`assign-${other}-${rest[0]}`).click()
  await page.getByTestId(`assign-defense-${rest[1]}`).click()
  await page.getByTestId('confirm-dice').click()
  await expect(page.getByTestId('turn-panel')).toBeVisible()
}

test.describe('one floor vertical slice (M4)', () => {
  test('assign dice, move, end the turn, and see the monsters respond', async ({ page }) => {
    await page.goto('./?seed=1')
    await expect(page.getByTestId('progress')).toContainText('Floor 1 of 12 · Turn 1')

    // Confirm stays disabled until every stat has a die; picking a held die swaps it.
    const confirm = page.getByTestId('confirm-dice')
    await expect(confirm).toBeDisabled()
    await page.getByTestId('assign-speed-0').click()
    await page.getByTestId('assign-attack-0').click()
    await expect(page.getByTestId('assign-speed-0')).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByTestId('assign-attack-0')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('assign-speed-1').click()
    await page.getByTestId('assign-defense-2').click()
    await expect(confirm).toBeEnabled()
    await confirm.click()

    // Move to the first highlighted tile.
    const hero = page.getByTestId('hero')
    const before = await hero.getAttribute('aria-label')
    const tile = page.locator('[data-testid^="move-"]').first()
    await expect(tile).toBeVisible()
    await tile.click()
    await expect(hero).not.toHaveAttribute('aria-label', before ?? '')
    await expect(page.getByTestId('log')).toContainText('You move')

    await page.getByTestId('end-turn').click()
    await expect(page.getByTestId('progress')).toContainText('Turn 2')
    await expect(page.getByTestId('log')).toContainText(
      /Defense → \d+ damage|No monster can reach you/,
    )
    await expect(page.getByTestId('dice-tray')).toBeVisible()
  })

  test('a monster that comes into range can be inspected and hit', async ({ page }) => {
    await page.goto('./?seed=1')
    for (let turn = 0; turn < 12; turn++) {
      await assignDice(page)
      const attackable = page.locator('[data-attackable="true"]')
      if ((await attackable.count()) > 0) {
        await attackable.first().click()
        await expect(page.getByTestId('target-info')).toBeVisible()
        await page.getByTestId('hit-1').click()
        await expect(page.getByTestId('log')).toContainText('You hit')
        return
      }
      await page.getByTestId('end-turn').click()
      await expect(page.getByTestId('dice-tray').or(page.getByTestId('game-over'))).toBeVisible()
      if (await page.getByTestId('game-over').isVisible()) break
    }
    throw new Error('No monster became attackable within 12 turns on seed 1')
  })

  test('an out-of-reach monster explains why it cannot be hit', async ({ page }) => {
    await page.goto('./?seed=1')
    await assignDice(page)
    await page.getByTestId('monster-1').click()
    await expect(page.getByTestId('target-info')).toContainText(/Out of Range|No line of sight/)
  })

  test('clearing a floor offers a reward and descends to the next floor (R-05, R-15)', async ({
    page,
  }) => {
    await page.goto('./?seed=1')
    for (let turn = 0; turn < 30; turn++) {
      await assignDice(page)
      // Hit every monster in reach with as many hits as affordable.
      for (;;) {
        if (await page.getByTestId('reward-panel').isVisible()) break
        const attackable = page.locator('[data-attackable="true"]')
        if ((await attackable.count()) === 0) break
        await attackable.first().click()
        const hits = page.locator('[data-testid^="hit-"]')
        await hits.last().click()
      }
      if (await page.getByTestId('reward-panel').isVisible()) {
        await expect(page.getByTestId('log')).toContainText('Floor 1 cleared!')
        await page.getByTestId('reward-heal').click()
        await expect(page.getByTestId('progress')).toContainText('Floor 2 of 12')
        await expect(page.getByTestId('dice-tray')).toBeVisible()
        return
      }
      await page.getByTestId('end-turn').click()
      await expect(page.getByTestId('dice-tray').or(page.getByTestId('game-over'))).toBeVisible()
      if (await page.getByTestId('game-over').isVisible())
        throw new Error('Died on floor 1 with seed 1')
    }
    throw new Error('Floor 1 not cleared within 30 turns on seed 1')
  })
})
