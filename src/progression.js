import {createStudySession} from './study.js';

export const shuffle = values => createStudySession('', values).ids;
export const day = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export const freshProgress = () => ({completed:{}, run:null, xp:0, gems:0, streak:0, freezes:0, last:null, cursor:null, activeDays:[], theme:'green', owned:['green'], reminders:{enabled:false,times:['19:00','22:00']}});

export function streakWeek(progress, today) {
  const weekday = new Date(today * 86400000).getUTCDay();
  const monday = today - (weekday + 6) % 7;
  const active = new Set(progress.activeDays ?? []);
  if (Number.isInteger(progress.last)) active.add(progress.last);
  return Array.from({length:7}, (_, index) => {
    const date = monday + index;
    return {date, today:date === today, active:date <= today && active.has(date)};
  });
}

export function reconcileDay(progress, today) {
  if (progress.cursor === null || today <= progress.cursor) return;
  const missed = Math.max(0, today - progress.cursor - (progress.last === progress.cursor ? 1 : 0));
  if (progress.streak && missed) {
    const covered = Math.min(progress.freezes, missed);
    progress.freezes -= covered;
    if (covered < missed) progress.streak = 0;
  }
  progress.cursor = today;
}

export function finish(progress, today) {
  const run = progress.run;
  if (!run || run.queue.length) return null;
  reconcileDay(progress, today);
  const first = run.kind === 'path' && !progress.completed[run.id];
  const daily = progress.last === null || today > progress.last;
  const xp = first ? 20 : 10;
  const gems = (first ? 10 : 0) + (daily ? 5 : 0);
  if (first) progress.completed[run.id] = true;
  if (daily) {
    const history = new Set(progress.activeDays ?? []);
    // Older saves recorded the last completed day but no earlier dates.
    if (Number.isInteger(progress.last)) history.add(progress.last);
    history.add(today);
    progress.activeDays = [...history].filter(date => date >= today - 13 && date <= today);
    progress.last = progress.cursor = today;
    progress.streak++;
  }
  progress.xp += xp;
  progress.gems += gems;
  progress.run = null;
  return {xp,gems,daily};
}

export function buildPath(units) {
  return units.map(unit => {
    const lessons = [];
    for (let i=0; i<unit.words.length; i+=4) {
      lessons.push({id:unit.id+'-words-'+(i/4+1), kind:'words', words:unit.words.slice(i,i+4)});
    }
    lessons.push({id:unit.id+'-sentences',kind:'sentences',words:unit.words,examples:unit.examples});
    lessons.push({id:unit.id+'-review',kind:'review',words:unit.words,examples:unit.examples});
    return {...unit,lessons};
  });
}

export function makeRun(id,kind,exercises,deckId) {
  return {id,kind,deckId,exercises,queue:exercises.map((_,i)=>i),total:exercises.length,traced:[],errors:0,strokeMistakes:{},missedItems:[],elapsedMs:0};
}

function markMiss(run,index) {
  if(!run.missedItems){
    run.legacyErrors=run.errors??0;
    run.missedItems=[];
  }
  if(!run.missedItems.includes(index))run.missedItems.push(index);
}

export function lessonStats(run) {
  const total=run.total;
  const missed=Math.min(total,(run.missedItems?.length??0)+(run.legacyErrors??(run.missedItems?0:run.errors??0)));
  const elapsedMs=Math.max(0,run.elapsedMs??0);
  return {accuracy:total?Math.round((total-missed)/total*100):100,elapsedMs,total};
}

export function markAnswer(run, correct, alreadyCounted=false) {
  const index = run.queue.shift();
  run.combo=correct?(run.combo??0)+1:0;
  if(correct&&run.exercises[index].kind==='trace')run.traced=[...new Set([...(run.traced??[]),run.exercises[index].hanzi])];
  if(!correct){
    markMiss(run,index);
    if(!alreadyCounted)run.errors=(run.errors??0)+1;
    delete run.strokeMistakes?.[index];
  }
  if (!correct) run.queue.push(index);
}

// Old saves and skipped tracing exercises still need a successful guided pass.
export function requireTracing(run) {
  const item=run.exercises[run.queue[0]];
  if(!item||!['write','sentence'].includes(item.kind)||(run.traced??[]).includes(item.hanzi))return;
  const existing=run.queue.findIndex(index=>run.exercises[index].kind==='trace'&&run.exercises[index].hanzi===item.hanzi);
  if(existing>=0){run.queue.unshift(run.queue.splice(existing,1)[0]);return;}
  run.queue.unshift(run.exercises.length);
  run.exercises.push({kind:'trace',hanzi:item.hanzi});
  run.total++;
}

export function countStrokeMistake(run) {
  const index=run.queue[0];
  markMiss(run,index);
  run.strokeMistakes??={};
  run.strokeMistakes[index]=(run.strokeMistakes[index]??0)+1;
  run.errors=(run.errors??0)+1;
  return run.strokeMistakes[index];
}
