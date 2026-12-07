import {icon} from './ui.js';
import {streakBadge} from './streak-badges.js';

const unitColors=['green','blue','yellow','purple','orange','red'];

export function homeMarkup({path,next,progress,local,localized,escape,dailyLabel}) {
  const title=local('Percorso','Lernpfad');
  const streakUnit=progress.streak===1?local('giorno','Tag'):local('giorni','Tage');
  const active=progress.run?.kind==='path'?path.flatMap(unit=>unit.lessons).find(lesson=>lesson.id===progress.run.id)??next:next;
  return `<section class="hop-home compact-path">
    <h1 class="path-visually-hidden">${title}</h1>
    <div class="path-top">
      <img class="path-brand" src="hanzihop.png" alt="HanziHop" width="44" height="44">
      <div class="hop-stats">
        <button id="hop-streak" aria-label="${progress.streak} ${streakUnit}. ${dailyLabel()}">${streakBadge(progress.streak)} <b>${progress.streak}</b> <span class="path-visually-hidden">${streakUnit}</span></button>
        <button id="hop-xp" aria-label="${progress.xp} XP · ${local('Livello','Stufe')} ${1+Math.floor(progress.xp/100)}">${icon('xp')} <b>${progress.xp}</b> <span class="path-visually-hidden">XP</span></button>
        <button id="hop-rewards" aria-label="${local('Gemme e premi','Edelsteine und Belohnungen')} · ${progress.gems}">${icon('rewards')} <b>${progress.gems}</b></button>
      </div>
    </div>
    <p data-daily-status class="path-visually-hidden">${dailyLabel()}</p>
    ${path.map((unit,i)=>`<section class="hop-unit compact-unit" data-unit-color="${unitColors[i%unitColors.length]}" style="--unit-button:url('/roadmap/base-${unitColors[i%unitColors.length]}.png')"><h2><small>${local('Unità','Einheit')} ${i+1}</small>${localized(unit)}</h2><ol>${unit.lessons.map((lesson,j)=>{
      const done=progress.completed[lesson.id];
      const isNext=lesson===active;
      const label=lesson.kind==='words'?lesson.words.join(' · '):lesson.kind==='sentences'?local('Frasi','Sätze'):local('Ripasso','Wiederholung');
      const status=isNext?(progress.run?local('Riprendi','Fortsetzen'):local('Inizia','Starten')):done?local('Completata','Abgeschlossen'):local('Bloccata','Gesperrt');
      const glyph=done&&!isNext?'completed':lesson.kind;
      return `<li style="--step:${[0,-1,-1,0,1,1][j%6]}"><button type="button" class="hop-node ${isNext?'current':done?'done':''}" data-lesson="${lesson.id}" ${done||isNext?'':'disabled'} ${isNext?'aria-current="step"':''} aria-label="${escape(status+' · '+label)}"><img class="hop-node-glyph" src="roadmap/icon-${glyph}.png" alt=""></button>${isNext?`<span ${lesson.kind==='words'?'lang="zh-Hans"':''}>${escape(label)}</span>`:''}</li>`;
    }).join('')}</ol></section>`).join('')}
    <section class="hop-unit compact-unit path-endless"><h2>${local('Ripasso infinito','Endlos üben')}</h2><p>${next?local('Completa il percorso per sbloccarlo.','Schließe den Lernpfad ab, um ihn freizuschalten.'):local('Un nuovo mix di parole e frasi a ogni giro.','In jeder Runde ein neuer Mix aus Wörtern und Sätzen.')}</p><button id="hop-infinite" class="hop-primary" ${next?'disabled':'aria-current="step"'}>${progress.run&&!next?local('Riprendi','Fortsetzen'):local('Inizia il ripasso','Übung starten')}</button></section>
  </section>`;
}
