import {createStudySession} from './study.js';

export const shuffle = values => createStudySession('', values).ids;
export const day = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export const freshProgress = () => ({completed:{}, run:null, xp:0, gems:0, streak:0, freezes:0, last:null, cursor:null, theme:'green', owned:['green'], reminders:{enabled:false,times:['19:00','22:00']}});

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
  return {id,kind,deckId,exercises,queue:exercises.map((_,i)=>i),total:exercises.length};
}

export function markAnswer(run, correct) {
  const index = run.queue.shift();
  if (!correct) run.queue.push(index);
}
