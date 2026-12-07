import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    window.playedEffects=[];
    HTMLMediaElement.prototype.play=function(){
      window.playedEffects.push(this.getAttribute('src'));
      return Promise.resolve();
    };
  });
});

test('first lesson resumes, checks real strokes, retries an error and unlocks the next lesson',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.locator('.hop-unit:not(.path-endless)')).toHaveCount(12);
  await expect(page.locator('[data-lesson]:enabled')).toHaveCount(1);
  await page.locator('.hop-node.current').click();
  const active=()=>page.evaluate(()=>{
    const run=JSON.parse(localStorage.getItem('lanterna')).course.run;
    return run.exercises[run.queue[0]];
  });
  async function drawWord(hanzi){
    for(const char of hanzi){
      const grid=page.locator('#hop-writing svg');
      await grid.scrollIntoViewIfNeeded();
      const medians=await page.evaluate(async char=>(await(await fetch('/data/strokes/'+char+'.json')).json()).medians,char);
      await page.waitForTimeout(100);
      const box=await grid.boundingBox();
      const scale=(box.width-30)/1024;
      for(const stroke of medians){
        for(const [i,[x,y]] of stroke.entries()){
          await page.mouse.move(box.x+15+x*scale,box.y+15+(900-y)*scale);
          if(!i)await page.mouse.down();
        }
        await page.mouse.up();
        await page.waitForTimeout(100);
      }
    }
  }
  await drawWord((await active()).hanzi);
  await expect(page.locator('#hop-feedback')).toHaveText('Esatto!');
  await page.locator('#hop-next').click();
  let item=await active();
  await page.locator('[data-answer]').nth(item.choices.findIndex(x=>x!==item.answer)).click();
  await expect(page.locator('#hop-feedback')).toContainText('fine sessione');
  await page.locator('#hop-next').click();
  await page.reload();await page.locator('.hop-node.current').click();
  await expect(page.locator('progress')).toHaveAttribute('value','1');
  for(let i=0;i<7;i++){
    item=await active();
    if(item.choices)await page.locator('[data-answer]').nth(item.choices.indexOf(item.answer)).click();
    else await drawWord(item.hanzi);
    await expect(page.locator('#hop-feedback')).toHaveText('Esatto!');
    await page.locator('#hop-next').click();
  }
  await expect(page.locator('h1')).toHaveText('Sessione completata!');
  await expect(page.locator('.hop-result-card dt')).toHaveText(['XP','Precisione','Tempo']);
  await expect(page.locator('.hop-result-target dd')).toHaveText('88%');
  await expect(page.locator('.hop-result-clock dd')).toHaveText(/^\d+:\d{2}$/);
  await expect(page.locator('.hop-result-xp')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>window.playedEffects.at(-1))).toBe('audio/confirmation_001.ogg');
  await expect(page.locator('.hop-result-clock')).toBeVisible();
  const resultSounds=await page.evaluate(()=>window.playedEffects.filter(file=>['audio/confirmation_004.ogg','audio/confirmation_001.ogg'].includes(file)));
  expect(resultSounds).toEqual(['audio/confirmation_001.ogg',...Array(3).fill('audio/confirmation_004.ogg')]);
  const bao=page.locator('.hop-result-pose');
  await expect(bao).toHaveAttribute('src','bao-results/chef.png');
  await expect.poll(()=>bao.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(()=>page.evaluate(()=>window.playedEffects)).toEqual(expect.arrayContaining([
    'audio/confirmation_002.ogg','audio/confirmation_004.ogg','audio/confirmation_001.ogg'
  ]));
  await page.screenshot({path:'screenshots/lesson-result.png',animations:'disabled'});
  await expect(page.locator('.hop-streak-renewal')).toContainText('Streak aggiornata');
  await expect(page.locator('.hop-week-day[aria-current="date"]')).toHaveClass(/is-active/);
  await expect(page.locator('#hop-done')).toBeInViewport({ratio:1});
  await page.locator('#hop-done').click();
  await expect(page.locator('[data-lesson]:enabled')).toHaveCount(2);
  await expect(page.locator('.hop-stats')).toContainText('20 XP');
  await expect(page.locator('.hop-stats')).toContainText('1 giorno');
  await page.screenshot({path:'screenshots/hanzihop.png'});
});

test('sentence exercise accepts tile order and renders a blank without exposing the answer',async({page})=>{
  await page.goto('/');
  await expect(page.locator('.hop-unit:not(.path-endless)')).toHaveCount(12);
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('lanterna'));
    for(let i=1;i<=6;i++)s.course.completed['saluti-words-'+i]=true;
    s.course.answerCombo=9;
    localStorage.setItem('lanterna',JSON.stringify(s));
  });
  await page.reload();await page.locator('.hop-node.current').click();
  await expect(page.locator('.hop-prompt')).toContainText('____');
  const current=()=>page.evaluate(()=>{const run=JSON.parse(localStorage.getItem('lanterna')).course.run;return run.exercises[run.queue[0]];});
  let item=await current();
  await page.locator('[data-answer]').nth(item.choices.indexOf(item.answer)).click();
  await expect.poll(()=>page.evaluate(()=>window.playedEffects)).toContain('audio/confirmation_003.ogg');
  await page.locator('#hop-next').click();
  item=await current();
  for(let i=0;i<item.tiles.length;i++)await page.locator('#hop-tiles [data-tile="'+i+'"]').click();
  await page.locator('#hop-check').click();
  await expect(page.locator('#hop-feedback')).toHaveText('Esatto!');
});

