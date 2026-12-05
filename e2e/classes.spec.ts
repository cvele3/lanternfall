import { expect, test, type Page } from '@playwright/test'

async function assignInOrder(page: Page) {
  await page.getByTestId('assign-speed-0').click()
  await page.getByTestId('assign-attack-1').click()
  await page.getByTestId('assign-defense-2').click()
  await page.getByTestId('confirm-dice').click()
  await expect(page.getByTestId('turn-panel')).toBeVisible()
}

test.describe('classes (M6)', () => {
  test('choose a class from the title screen', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: 'Begin the descent' }).click()
    for (const c of ['warden', 'tinker', 'skirmisher', 'emberwitch', 'none'])
      await expect(page.getByTestId(`class-${c}`)).toBeVisible()
    await expect(page.getByTestId('class-warden')).toContainText('take 1 less damage')
    await page.getByTestId('class-warden').click()
    await expect(page.getByTestId('class-status')).toContainText('Warden · Brace: ready')
    await expect(page.getByTestId('progress')).toContainText('Floor 1 of 12')
  })

  test('Tinker flips a die for 1 Health, once per floor', async ({ page }) => {
    await page.goto('./?seed=1&class=tinker')
    const before = Number(await page.getByTestId('rolled-0').innerText())
    await page.getByTestId('flip-0').click()
    await expect(page.getByTestId('rolled-0')).toHaveText(String(7 - before))
    await expect(page.getByTestId('status')).toContainText('5/6')
    await expect(page.getByTestId('log')).toContainText(`You flip a ${before} into a ${7 - before}`)
    await expect(page.getByTestId('flip-1')).toBeDisabled()
    await expect(page.getByTestId('class-status')).toContainText('used on this floor')
  })

  test('Warden braces for the turn', async ({ page }) => {
    await page.goto('./?seed=1&class=warden')
    await assignInOrder(page)
    await page.getByTestId('power-brace').click()
    await expect(page.getByTestId('braced')).toContainText('Braced: 1 less damage')
    await expect(page.getByTestId('log')).toContainText('You brace')
    await page.getByTestId('end-turn').click()
    await expect(page.getByTestId('dice-tray')).toBeVisible()
    await expect(page.getByTestId('class-status')).toContainText('used on this floor')
  })

  test('Emberwitch sears a monster in reach', async ({ page }) => {
    await page.goto('./?seed=1&class=emberwitch')
    for (let turn = 0; turn < 12; turn++) {
      await assignInOrder(page)
      const monsters = page.locator('[data-testid^="monster-"]')
      for (let i = 0; i < (await monsters.count()); i++) {
        await monsters.nth(i).click()
        if (await page.getByTestId('power-ember').isVisible()) {
          await page.getByTestId('power-ember').click()
          await expect(page.getByTestId('log')).toContainText('Ember sears')
          await expect(page.getByTestId('class-status')).toContainText('used on this floor')
          return
        }
      }
      await page.getByTestId('end-turn').click()
      await expect(page.getByTestId('dice-tray').or(page.getByTestId('game-over'))).toBeVisible()
      if (await page.getByTestId('game-over').isVisible()) break
    }
    throw new Error('No monster came within Ember reach in 12 turns on seed 1')
  })
})
