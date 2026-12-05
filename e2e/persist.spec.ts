import { expect, test, type Page } from '@playwright/test'

async function assignInOrder(page: Page) {
  await page.getByTestId('assign-speed-0').click()
  await page.getByTestId('assign-attack-1').click()
  await page.getByTestId('assign-defense-2').click()
  await page.getByTestId('confirm-dice').click()
  await expect(page.getByTestId('turn-panel')).toBeVisible()
}

const hp = (status: string) => Number(/(\d+)\/\d+/.exec(status)![1])

test.describe('autosave, undo and threat preview (M7)', () => {
  test('reloading mid-turn resumes the identical state (R-22)', async ({ page }) => {
    await page.goto('./?seed=1')
    await expect(page).not.toHaveURL(/seed=/)
    await assignInOrder(page)
    await page.locator('[data-testid^="move-"]').first().click()
    const hero = await page.getByTestId('hero').getAttribute('aria-label')
    const speed = await page.getByTestId('stat-speed').textContent()
    const progress = await page.getByTestId('progress').textContent()

    await page.reload()
    await expect(page.getByTestId('turn-panel')).toBeVisible()
    await expect(page.getByTestId('hero')).toHaveAttribute('aria-label', hero!)
    await expect(page.getByTestId('stat-speed')).toHaveText(speed!)
    await expect(page.getByTestId('progress')).toHaveText(progress!)
    await expect(page.getByTestId('log')).toContainText('Run resumed.')
  })

  test('the title screen offers to continue a saved run', async ({ page }) => {
    await page.goto('./?seed=7&class=skirmisher')
    await assignInOrder(page)
    await page.getByTestId('exit').click()
    await expect(page.getByTestId('continue')).toContainText('Continue: floor 1, Skirmisher')
    await page.getByTestId('continue').click()
    await expect(page.getByTestId('turn-panel')).toBeVisible()
  })

  test('an unreadable save is refused with a message, never a crash (R-24)', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('lanternfall.run', '{"version":99}')
        sessionStorage.setItem('seeded', '1')
      }
    })
    await page.goto('./')
    await expect(page.getByTestId('save-incompatible')).toContainText("can't be loaded")
    await page.getByRole('button', { name: 'Discard it' }).click()
    await expect(page.getByTestId('save-incompatible')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Begin the descent' })).toBeVisible()
  })

  test('undo steps back through moves and the dice assignment (R-21)', async ({ page }) => {
    await page.goto('./?seed=1')
    await expect(page.getByTestId('undo')).toHaveCount(0)
    await assignInOrder(page)
    const start = await page.getByTestId('hero').getAttribute('aria-label')
    await page.locator('[data-testid^="move-"]').first().click()
    await expect(page.getByTestId('hero')).not.toHaveAttribute('aria-label', start!)

    await page.getByTestId('undo').click()
    await expect(page.getByTestId('hero')).toHaveAttribute('aria-label', start!)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(page.getByTestId('dice-tray')).toBeVisible()
    await expect(page.getByTestId('undo')).toHaveCount(0)
  })

  test('undo is gone after ending the turn, and can be switched off (R-27)', async ({ page }) => {
    await page.goto('./?seed=1')
    await assignInOrder(page)
    await page.getByTestId('end-turn').click()
    await expect(page.getByTestId('dice-tray')).toBeVisible()
    await expect(page.getByTestId('undo')).toHaveCount(0)

    await page.getByTestId('toggle-undo').click()
    await expect(page.getByTestId('toggle-undo')).toHaveText('Undo: off')
    await assignInOrder(page)
    await expect(page.getByTestId('undo')).toHaveCount(0)
    await page.reload()
    await expect(page.getByTestId('toggle-undo')).toHaveText('Undo: off')
  })

  test('the threat preview matches the damage actually taken (R-20)', async ({ page }) => {
    await page.goto('./?seed=1')
    for (let turn = 0; turn < 8; turn++) {
      await assignInOrder(page)
      await expect(page.getByTestId('preview-line')).toContainText('If you end your turn here')
      const predicted = await page.getByTestId('threat-preview').getAttribute('data-damage')
      const before = await page.getByTestId('log').locator('li').count()
      const end = page.getByTestId('end-turn')
      const fatal = (await end.innerText()).includes('you will fall')
      expect(fatal).toBe(Number(predicted) >= hp(await page.getByTestId('status').innerText()))
      await end.click()
      if (fatal) await end.click() // R-28: a fatal End turn needs a second press
      await expect(page.getByTestId('dice-tray').or(page.getByTestId('game-over'))).toBeVisible()
      const newLines = (await page.getByTestId('log').locator('li').allInnerTexts()).slice(before)
      const attackLine = newLines.find((l) => /damage|No monster can reach you/.test(l))!
      const actual = attackLine.includes('No monster')
        ? 0
        : Number(/→ .*?(\d+) damage/.exec(attackLine)![1])
      expect(actual).toBe(Number(predicted))
      if (await page.getByTestId('game-over').isVisible()) return
    }
  })

  test('hovering a tile previews the damage there; the preview can be switched off', async ({
    page,
  }) => {
    await page.goto('./?seed=1')
    await assignInOrder(page)
    await page.locator('[data-testid^="move-"]').first().hover()
    await expect(page.getByTestId('threat-preview')).toHaveAttribute('data-damage', /\d+/)
    await expect(page.getByTestId('preview-line')).toContainText('Move there and end your turn')

    await page.getByTestId('toggle-preview').click()
    await expect(page.getByTestId('preview-line')).toHaveCount(0)
    await expect(page.getByTestId('threat-preview')).toHaveCount(0)
    await page.reload()
    await expect(page.getByTestId('toggle-preview')).toHaveText('Threat preview: off')
    await expect(page.getByTestId('threat-preview')).toHaveCount(0)
  })
})
