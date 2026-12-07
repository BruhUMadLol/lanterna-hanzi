import {test,expect} from '@playwright/test';

test('compact course keeps the action visible and updates progress immediately',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await page.locator('.hop-node.current').click();
  await expect(page.locator('nav')).toBeHidden();
  await page.locator('.word-hint summary').click();
  await expect(page.locator('.word-hint-card')).toContainText('nǐ hǎo');
  await page.locator('.word-hint summary').click();
  await page.locator('#hop-skip').click();
  await expect(page.locator('#hop-next')).toBeInViewport({ratio:1});
  await page.locator('#hop-next').click();
  const correct=await page.evaluate(()=>{
    const run=JSON.parse(localStorage.getItem('lanterna')).course.run;
    const exercise=run.exercises[run.queue[0]];
    return exercise.choices.indexOf(exercise.answer);
  });
  await page.locator('[data-answer]').nth(correct).click();
  await expect(page.locator('progress')).toHaveAttribute('value','1');
  await expect(page.locator('.bao-happy')).toBeVisible();
  await page.screenshot({path:'screenshots/lesson-hanzihop.png'});
  await expect(page.locator('#hop-next')).toBeInViewport({ratio:1});
  await page.locator('#hop-exit').click();
  await expect(page.locator('nav')).toBeVisible();
});

test('lantern tap reveals a meaning without using a life',async({page})=>{
  await page.goto('/');
  await page.locator('[data-nav="exercises"]').click();
  await page.locator('#game-card').click();
  await page.locator('#play').click();
  const lantern=page.locator('[data-game-hint]');
  await lantern.click();
  await expect(lantern).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#game-gloss')).not.toBeEmpty();
  await expect(page.locator('#lives')).toHaveAttribute('aria-label','3 vite disponibili');
  await page.locator('#game-help').click();
  await expect(page.locator('#game-gloss')).toContainText('scegli il pinyin');
});
