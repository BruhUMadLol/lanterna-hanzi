import {test,expect} from '@playwright/test';

test('streak badges change at the milestones and the gallery shows the current streak',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto('/');
  const button=page.locator('#hop-streak');
  await expect(button.locator('.streak-inactive')).toBeVisible();
  for(const [days,tier] of [[1,0],[7,1],[30,2],[100,3]]){
    await page.evaluate(days=>{
      const state=JSON.parse(localStorage.getItem('lanterna'));
      state.course.streak=days;
      localStorage.setItem('lanterna',JSON.stringify(state));
    },days);
    await page.reload();
    await expect(button.locator('.streak-tier-'+tier+':not(.streak-inactive)')).toBeVisible();
  }
  expect((await page.request.get('/streak-badges.png')).ok()).toBe(true);
  await button.click();
  await expect(page.locator('.streak-gallery li.reached')).toHaveCount(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
