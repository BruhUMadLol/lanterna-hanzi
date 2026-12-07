import {test, expect} from '@playwright/test';

test('compact learning path exposes fewer labels without hiding navigation names from assistive technology', async ({page}) => {
  await page.setViewportSize({width:320,height:680});
  await page.goto('/');
  await expect(page.getByRole('heading', {name:'Percorso'})).toHaveCount(1);
  await expect(page.locator('#collection-bar')).toBeHidden();
  await expect(page.locator('.compact-path .hop-node.current')).toBeInViewport();
  await expect(page.locator('.compact-path .compact-unit li > span')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button',{name:'Collezioni',exact:true}).click();
  await expect(page.locator('#collection-bar')).toBeVisible();
});
