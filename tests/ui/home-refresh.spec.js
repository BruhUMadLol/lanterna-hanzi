import {test,expect} from '@playwright/test';

test('illustrated path and compact reminder switch fit a narrow phone',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto('/');
  const node=page.locator('.hop-node.current');
  await expect(node).toBeInViewport();
  await expect(page.locator('#hop-continue')).toHaveCount(0);
  await page.locator('#hop-xp').click();
  await expect(page.locator('#hop-level-title')).toHaveText('Livello 1');
  await expect(page.locator('.hop-level progress')).toHaveAttribute('value','0');
  await page.locator('[data-nav="home"]').click();
  await expect(node).toHaveCSS('border-radius','50%');
  await expect(node).toHaveCSS('background-image',/base-green\.png/);
  const imageURL=await node.evaluate(el=>getComputedStyle(el).backgroundImage.match(/url\("(.*)"\)/)[1]);
  expect((await page.request.get(new URL(imageURL,page.url()).href)).ok()).toBe(true);
  await expect(page.locator('.hop-node:disabled').first()).toHaveCSS('background-image',/base-locked\.png/);
  await expect(node.locator('img')).toHaveAttribute('src','roadmap/icon-words.png');
  const colors=await page.locator('[data-unit-color]').evaluateAll(units=>units.map(unit=>unit.dataset.unitColor));
  expect(colors[0]).toBe('green');
  await expect(page.locator('[data-unit-color=green] h2').first()).toHaveCSS('background-color','rgb(89, 201, 0)');
  await expect(page.locator('[data-unit-color=purple] h2').first()).toHaveCSS('background-color','rgb(159, 61, 232)');
  expect(colors.slice(1).every((color,i)=>![color+' '+colors[i],colors[i]+' '+color].includes('yellow orange'))).toBe(true);
  for(const color of [...new Set(colors),'locked']){
    expect((await page.request.get('/roadmap/base-'+color+'.png')).ok()).toBe(true);
  }
  expect(await node.evaluate(el=>{
    const ring=getComputedStyle(el,'::before');
    return [ring.inset,ring.borderRadius,ring.borderTopWidth];
  })).toEqual(['-8px','50%','5px']);
  for(const file of ['toggle_001.ogg','confirmation_001.ogg','error_003.ogg','error_004.ogg','confirmation_002.ogg','confirmation_003.ogg','confirmation_004.ogg']){
    const response=await page.request.get('/audio/'+file);
    expect(response.ok()).toBe(true);
    expect((await response.body()).length).toBeGreaterThan(1000);
  }
  expect(await node.evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('hop-next-pulse');
  expect(await node.evaluate(el=>getComputedStyle(el,'::before').maskImage.split('linear-gradient').length-1)).toBe(4);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await node.evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('none');
  await page.screenshot({path:'screenshots/hanzihop.png'});
  const laterUnit=page.locator('[data-unit-color]').nth(4);
  await laterUnit.scrollIntoViewIfNeeded();
  await expect(page.locator('.path-top')).toBeInViewport({ratio:1});
  expect(await page.locator('.path-top').evaluate(el=>el.getBoundingClientRect().top)).toBeCloseTo(0);
  expect(await page.evaluate(()=>window.scrollY)).toBeGreaterThan(500);
  await page.locator('#hop-xp').click();
  await expect(page.locator('#hop-level-title')).toHaveText('Livello 1');
  await page.locator('[data-nav="home"]').click();
  await page.locator('[data-nav="settings"]').click();
  const toggle=page.getByRole('switch',{name:'Notifiche'});
  await expect(toggle).toHaveAttribute('aria-checked','false');
  await expect(toggle.locator('.hop-switch-track')).toHaveCSS('width','38px');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
