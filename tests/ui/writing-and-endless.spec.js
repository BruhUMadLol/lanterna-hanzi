import {test,expect} from '@playwright/test';

test('five wrong strokes trigger a demonstration and mark the completed run imperfect',async({page})=>{
  await page.goto('/');
  await expect(page.locator('.hop-node.current')).toBeVisible();
  await page.evaluate(()=>{
    const state=JSON.parse(localStorage.getItem('lanterna'));
    state.course.run={id:'review',kind:'review',deckId:'first',exercises:[{kind:'trace',hanzi:'一'}],queue:[0],total:1};
    localStorage.setItem('lanterna',JSON.stringify(state));
  });
  await page.reload();await page.locator('.hop-node.current').click();
  const grid=page.locator('#hop-writing svg');
  await expect(grid).toBeVisible();
  await page.waitForTimeout(140);
  const stroke=await page.evaluate(async()=>(await(await fetch('/data/strokes/一.json')).json()).medians[0]);
  const box=await grid.boundingBox();
  async function draw(points){
    const scale=(box.width-30)/1024;
    for(const [index,[x,y]] of points.entries()){
      await page.mouse.move(box.x+15+x*scale,box.y+15+(900-y)*scale);
      if(!index)await page.mouse.down();
    }
    await page.mouse.up();
    await page.waitForTimeout(90);
  }
  for(let i=0;i<5;i++)await draw([...stroke].reverse());
  await expect(page.locator('#hop-feedback')).toContainText('tutti i tratti');
  await page.locator('#hop-next').click();
  await page.waitForTimeout(180);
  await draw(stroke);
  await expect(page.locator('#hop-feedback')).toHaveText('Esatto!');
  await page.locator('#hop-next').click();
  await expect(page.locator('.hop-accuracy')).toHaveText('Errori: 5');
});

test('infinite mode unlocks only after the roadmap and starts a mixed round',async({page})=>{
  await page.goto('/');
  const button=page.locator('#hop-infinite');
  await expect(button).toBeDisabled();
  const lessonIds=await page.locator('[data-lesson]').evaluateAll(nodes=>nodes.map(node=>node.dataset.lesson));
  await page.evaluate(ids=>{
    const state=JSON.parse(localStorage.getItem('lanterna'));
    state.course.completed=Object.fromEntries(ids.map(id=>[id,true]));
    localStorage.setItem('lanterna',JSON.stringify(state));
  },lessonIds);
  await page.reload();
  await expect(button).toBeEnabled();
  await button.click();
  const run=await page.evaluate(()=>JSON.parse(localStorage.getItem('lanterna')).course.run);
  expect(run.kind).toBe('infinite');
  expect(run.exercises.map(item=>item.kind)).toEqual(['trace','write','trace','write','blank','compose','trace','sentence']);
});

test('word hints close outside and after a few seconds',async({page})=>{
  await page.goto('/');await page.locator('.hop-node.current').click();
  const hint=page.locator('.word-hint');
  await hint.locator('summary').click();
  await expect(hint).toHaveAttribute('open','');
  await page.locator('h1').click();
  await expect(hint).not.toHaveAttribute('open','');
  await hint.locator('summary').click();
  await expect(hint).not.toHaveAttribute('open','',{timeout:6000});
});
