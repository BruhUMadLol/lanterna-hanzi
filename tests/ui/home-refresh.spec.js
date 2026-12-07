import {test,expect} from '@playwright/test';

test('illustrated path and compact reminder switch fit a narrow phone',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto('/');
  const node=page.locator('.hop-node.current');
  await expect(node).toBeInViewport();
  await expect(node).toHaveCSS('background-image',/roadmap-buttons\.png/);
  expect((await page.request.get('/roadmap-buttons.png')).ok()).toBe(true);
  expect((await page.request.get('/audio/correct-chime.mp3')).ok()).toBe(true);
  await page.screenshot({path:'screenshots/hanzihop.png'});
  await page.locator('[data-nav="settings"]').click();
  const toggle=page.getByRole('switch',{name:'Notifiche'});
  await expect(toggle).toHaveAttribute('aria-checked','false');
  await expect(toggle.locator('.hop-switch-track')).toHaveCSS('width','38px');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
