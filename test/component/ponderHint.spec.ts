import { expect, test } from './fixtures';

// Exercise tutorial controls through the help navigation.
test('a tutorial picked from navigation can pause at a keyframe and close', async ({ mount, page }) => {
    await mount('ponderHint');
    await page.locator('[data-probe-open-navigation]').click();
    await page.locator('[data-ponder-nav-target="panel-slide"]').click();
    const stage = page.getByTestId('ponder-stage');
    await expect(stage).toBeVisible();

    await page.getByTestId('ponder-next-keyframe').click();
    await expect(stage.locator('.lucide-play')).toHaveCount(1);
    await page.getByTestId('ponder-exit').click();
    await expect(stage).toHaveCount(0);
});

test('typing g into a focused input leaves it as text', async ({ mount, page }) => {
    await mount('ponderHint');
    const input = page.locator('[data-probe-input]');
    await input.press('g');
    await expect(input).toHaveValue('g');
});
