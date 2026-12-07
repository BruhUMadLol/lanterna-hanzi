import {icon} from './ui.js';
import {streakBadge,streakTiers} from './streak-badges.js';
import HanziWriter from 'hanzi-writer';
import {meaningFor} from './collections.js';
import {buildPath,day,finish,freshProgress,makeRun,markAnswer,reconcileDay,shuffle} from './progression.js';
import {nativeReminders,notificationPermission,refreshReminders,reminderEvents} from './reminders.js';

export function setupCourse({units,words,state,persist,language,escape,navigate,speak}) {
  const path = buildPath(units);
  const lessons = path.flatMap(unit=>unit.lessons);
  const dictionary = new Map(words.map(word=>[word.hanzi,word]));
  const progress = state.course ??= freshProgress();
  const local = (it,de)=>language()==='de'?de:it;
  const today = ()=>day(new Date());
  const content = ()=>document.querySelector('#content');
  const current = ()=>lessons.find(lesson=>!progress.completed[lesson.id]);
  let writer, epoch=0, result=null;
  const refresh = ()=>refreshReminders(()=>progress,language);
  let observedDay=today();
  function close() {epoch++;writer?.cancelQuiz();writer=null;}
  function sync() {
    const changed=observedDay!==today();
    observedDay=today();
    reconcileDay(progress,today());
    persist();
    document.querySelectorAll('[data-daily-status]').forEach(el=>{el.textContent=dailyLabel();});
    if(changed&&content()?.querySelector('.hop-unit'))home();
    refresh();
  }
  reminderEvents(sync,()=>navigate('home'));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
  setInterval(()=>{if(!document.hidden&&observedDay!==today())sync();},30000);

  function localized(record) {return escape(record[language()]);}
  function dailyLabel() {
    return progress.last===today()?local('Obiettivo di oggi completato','Tagesziel erreicht'):local('Una sessione per la streak di oggi','Eine Übung für deine heutige Serie');
  }
  function home() {
    reconcileDay(progress,today());
    const next = current();
    document.documentElement.dataset.hanziTheme=progress.theme;
    content().innerHTML=`<section class="hop-home"><h1>${local('Percorso','Lernpfad')}</h1>
      <div class="hop-stats"><button id="hop-streak" aria-label="${progress.streak} ${local('giorni di streak','Tage in Serie')}">${streakBadge(progress.streak)} <b>${progress.streak}</b> ${progress.streak===1?local('giorno','Tag'):local('giorni','Tage')}</button><span>${icon('xp')} <b>${progress.xp}</b> XP</span><button id="hop-rewards" aria-label="${local('Gemme e premi','Edelsteine und Belohnungen')}">${icon('rewards')} ${progress.gems}</button></div>
      <p data-daily-status>${dailyLabel()}</p><button class="hop-primary" id="hop-continue" ${!next&&!progress.run?'disabled':''}>${progress.run||next?local('Continua','Weiterlernen'):local('Percorso completato','Lernpfad abgeschlossen')}</button>
      ${path.map((unit,i)=>`<section class="hop-unit"><h2><small>${local('Unità','Einheit')} ${i+1}</small>${localized(unit)}</h2><ol>${unit.lessons.map((lesson,j)=>{
        const done = progress.completed[lesson.id];
        const available = done||lesson===next;
        const label = lesson.kind==='words'?lesson.words.join(' · '):lesson.kind==='sentences'?local('Frasi','Sätze'):local('Ripasso','Wiederholung');
        return `<li style="--step:${[0,-1,-1,0,1,1][j%6]}"><button class="hop-node ${done?'done':lesson===next?'current':''}" data-lesson="${lesson.id}" ${available?'':'disabled'} ${lesson===next?'aria-current="step"':''} aria-label="${escape(label)}"><span aria-hidden="true">${icon(done?'check':lesson===next?'play':'lock')}</span></button><span>${escape(label)}</span></li>`;
      }).join('')}</ol></section>`).join('')}</section>`;
    content().querySelector('#hop-rewards').onclick=()=>navigate('rewards');
    content().querySelector('#hop-streak').onclick=()=>{navigate('rewards');document.querySelector('#hop-streak-gallery').focus();};
    content().querySelector('#hop-continue').onclick=()=>progress.run?navigate('course'):next&&start(next);
    content().querySelectorAll('[data-lesson]:enabled').forEach(button=>button.onclick=()=>start(lessons.find(x=>x.id===button.dataset.lesson)));
  }

  function wordExercise(hanzi,kind,pool) {
    if (kind==='trace'||kind==='write') return {kind,hanzi};
    const labels = h => { const w=dictionary.get(h); return kind==='pinyin'?[w.pinyin]:['it','de'].map(lang=>meaningFor(w,lang)); };
    const candidates=[hanzi];
    for(const other of shuffle(pool)){
      if(candidates.every(h=>labels(h).every((label,i)=>label!==labels(other)[i])))candidates.push(other);
      if(candidates.length===3)break;
    }
    return {kind,hanzi,choices:shuffle(candidates),answer:hanzi};
  }
  function sentenceExercise(example,kind,pool) {
    const tokens=example.tokens;
    const hanzi=tokens.join('');
    if(kind==='compose') {
      const tiles=shuffle(tokens.map((_,i)=>i));
      if(tiles.every((value,i)=>value===i)) tiles.reverse();
      return {kind,hanzi,example,tiles};
    }
    if(kind==='sentence') return {kind,hanzi,example};
    const blank=tokens.length-1;
    const answer=tokens[blank];
    const others=shuffle(pool).filter(h=>h!==answer&&!tokens.includes(h)).slice(0,2);
    return {kind,hanzi,example,blank,answer,choices:shuffle([answer,...others])};
  }
  function start(lesson) {
    if(!lesson || (!progress.completed[lesson.id]&&lesson!==current()))return;
    if(progress.run?.id===lesson.id){navigate('course');return;}
    if(progress.run&&!window.confirm(local('Sostituire la sessione in corso?','Laufende Übung ersetzen?')))return;
    const unit=path.find(unit=>unit.lessons.includes(lesson));
    const unitIndex=path.indexOf(unit);
    const pool=[...path.slice(0,unitIndex).flatMap(u=>u.words),...unit.lessons.slice(0,unit.lessons.indexOf(lesson)+1).filter(x=>x.kind==='words').flatMap(x=>x.words)];
    const items=lesson.words;
    const exercises=lesson.kind==='words'
      ? Array.from({length:8},(_,i)=>wordExercise(items[i%items.length],i<4?(i%2?'meaning':'trace'):(i%2?'write':'pinyin'),pool))
      : [...lesson.examples.flatMap(ex=>['blank','compose','sentence'].map(kind=>sentenceExercise(ex,kind,pool))),
         ...Array.from({length:2},(_,i)=>wordExercise(items[i],i?'write':'pinyin',pool))];
    progress.run=makeRun(lesson.id,'path',exercises);
    persist();navigate('course');
  }
  function review(deck) {
    if(progress.run?.kind==='review'&&progress.run.deckId===deck.id){navigate('course');return;}
    const reviewWords=shuffle(words.filter(w=>deck.ids.includes(w.id)&&w.writable).map(w=>w.hanzi));
    if(!reviewWords.length) return false;
    if(progress.run&&!window.confirm(local('Sostituire la sessione in corso?','Laufende Übung ersetzen?')))return true;
    const pool=reviewWords.length>=3?reviewWords:[...reviewWords,...units[0].words];
    const exercises=Array.from({length:5},(_,i)=>wordExercise(reviewWords[i%reviewWords.length],['meaning','pinyin','trace','write','meaning'][i],pool));
    progress.run=makeRun('review','review',exercises,deck.id);
    persist();navigate('course');return true;
  }
  function exercise() {
    document.documentElement.dataset.hanziTheme=progress.theme;
    close();
    if(result){
      const earned=result;result=null;
      const milestone=earned.daily&&streakTiers.includes(progress.streak);
      content().innerHTML=`<section class="hop-exercise hop-success"><h1>${local('Sessione completata!','Übung abgeschlossen!')}</h1>${milestone?`<div class="streak-celebration">${streakBadge(progress.streak)}<p>${progress.streak} ${progress.streak===1?local('giorno di streak','Tag in Serie'):local('giorni di streak','Tage in Serie')}</p></div>`:''}<p>+${earned.xp} XP · +${earned.gems} ${icon('rewards')}</p><p>${dailyLabel()}</p><button id="hop-done" class="hop-primary">${local('Vai al percorso','Zum Lernpfad')}</button></section>`;
      content().querySelector('#hop-done').onclick=()=>navigate('home');return;
    }
    const run=progress.run;
    if(!run){navigate('home');return;}
    const item=run.exercises[run.queue[0]];
    const {kind,hanzi}=item;
    const tracing=kind==='trace';
    const writing=tracing||kind==='write'||kind==='sentence';
    const word=dictionary.get(hanzi);
    const title={pinyin:local('Scegli il pinyin','Wähle das Pinyin'),meaning:local('Scegli il significato','Wähle die Bedeutung'),trace:local('Ricalca la parola','Spure das Wort nach'),write:local('Scrivi la parola','Schreibe das Wort'),blank:local('Completa la frase','Ergänze den Satz'),compose:local('Componi la frase','Bilde den Satz'),sentence:local('Scrivi la frase','Schreibe den Satz')}[kind];
    const prompt=kind==='blank'?item.example.tokens.map((token,i)=>i===item.blank?'____':token).join(' '):item.example?item.example[language()]:kind==='write'?meaningFor(word,language())+' · '+word.pinyin:hanzi;
    const choices=item.choices;
    const choiceLabel=choice=>kind==='meaning'?meaningFor(dictionary.get(choice),language()):kind==='pinyin'?dictionary.get(choice).pinyin:choice;
    content().innerHTML=`<section class="hop-exercise"><div class="hop-exercise-head"><button id="hop-exit" aria-label="${local('Torna al percorso','Zurück zum Lernpfad')}">${icon('close')}</button><progress max="${run.total}" value="${run.total-run.queue.length}" aria-label="${local('Avanzamento','Fortschritt')}"></progress><span>${run.total-run.queue.length}/${run.total}</span></div>
      <h1>${title}</h1><p class="hop-prompt">${escape(prompt)}</p>
      ${kind==='blank'?'':`<button id="hop-audio">${icon('audio')} ${local('Ascolta','Anhören')}</button>`}
      <div id="hop-interaction">${writing?'<div id="hop-writing"></div><p id="hop-character"></p><button id="hop-skip">'+local('Riprova più tardi','Später erneut versuchen')+'</button>':choices?choices.map((choice,i)=>`<button class="hop-choice" data-answer="${i}">${escape(choiceLabel(choice))}</button>`).join(''):'<div id="hop-selected" class="hop-tiles"></div><div id="hop-tiles" class="hop-tiles"></div><button id="hop-check" class="hop-primary" disabled>'+local('Controlla','Prüfen')+'</button>'}</div>
      <div id="hop-feedback" aria-live="polite"></div><button id="hop-next" class="hop-primary" hidden>${local('Continua','Weiter')}</button></section>`;
    const el=id=>content().querySelector('#'+id);
    el('hop-exit').onclick=()=>navigate(run.kind==='review'?'exercises':'home');
    if(el('hop-audio'))el('hop-audio').onclick=()=>speak({hanzi});
    let answered=false;
    function answer(correct,showSolution=true) {
      if(answered)return;
      answered=true;
      close();
      el('hop-interaction').querySelectorAll('button').forEach(btn=>btn.disabled=true);
      const feedback=el('hop-feedback');
      feedback.className=correct?'correct':'incorrect';
      feedback.textContent=correct?local('Esatto!','Richtig!'):local('Lo riproverai a fine sessione.','Du versuchst es am Ende erneut.')+(showSolution?' '+(item.answer?choiceLabel(item.answer):hanzi):'');
      el('hop-next').hidden=false;
      el('hop-next').onclick=()=>{
        markAnswer(run,correct);
        if(!run.queue.length){result=finish(progress,today());refresh();}
        persist();exercise();window.scrollTo(0,0);
      };
      el('hop-next').focus({preventScroll:true});
    }
    if(choices)content().querySelectorAll('[data-answer]').forEach(btn=>btn.onclick=()=>answer(choices[Number(btn.dataset.answer)]===item.answer));
    if(kind==='compose'){
      const selected=[];
      const renderTiles=()=>{
        const tile=(i,used)=>`<button data-tile="${i}" data-used="${used}">${escape(item.example.tokens[i])}</button>`;
        el('hop-tiles').innerHTML=item.tiles.filter(i=>!selected.includes(i)).map(i=>tile(i,false)).join('');
        el('hop-selected').innerHTML=selected.map(i=>tile(i,true)).join('');
        el('hop-check').disabled=selected.length!==item.tiles.length;
        content().querySelectorAll('[data-tile]').forEach(btn=>btn.onclick=()=>{
          const index=Number(btn.dataset.tile);
          if(btn.dataset.used==='true')selected.splice(selected.indexOf(index),1);else selected.push(index);
          renderTiles();
        });
      };
      el('hop-check').onclick=()=>{
        const built=selected.map(i=>item.example.tokens[i]).join('');
        answer(built===hanzi||item.example.alternatives?.includes(built));
      };
      renderTiles();
    }
    if(writing){
      const letters=[...hanzi];let index=0;
      const mount=()=>{
        const token=++epoch;
        const grid=el('hop-writing');grid.replaceChildren();
        const size=Math.max(160,Math.min(grid.clientWidth,255));
        el('hop-character').textContent=(index+1)+' / '+letters.length;
        writer=HanziWriter.create(grid,letters[index],{width:size,height:size,padding:15,showCharacter:false,showOutline:tracing,
          charDataLoader:(char,ok,fail)=>fetch('data/strokes/'+encodeURIComponent(char)+'.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(ok).catch(fail),
          onLoadCharDataError:()=>{if(token===epoch)el('hop-feedback').textContent=local('Tratti non disponibili.','Strichdaten fehlen.');}});
        writer.quiz({showHintAfterMisses:tracing?1:3,onComplete:()=>{
          if(token!==epoch)return;
          if(++index===letters.length){answer(true);return;}
          queueMicrotask(()=>{if(token===epoch)mount();});
        }});
      };
      el('hop-skip').onclick=()=>answer(false,false);
      mount();
    }
  }

  function rewards() {
    document.documentElement.dataset.hanziTheme=progress.theme;
    const names={green:local('Verde mela','Apfelgrün'),jade:local('Giada','Jade'),coral:local('Corallo','Koralle')};
    content().innerHTML=`<section class="hop-home"><h1>${local('Premi','Belohnungen')}</h1><p>${icon('rewards')} ${progress.gems} · ${progress.xp} XP · ${local('Livello','Stufe')} ${1+Math.floor(progress.xp/100)}</p>
     <section class="streak-gallery" aria-labelledby="hop-streak-gallery"><h2 id="hop-streak-gallery" tabindex="-1">${local('Traguardi della streak','Meilensteine der Serie')}</h2><ul>${streakTiers.map(days=>`<li class="${progress.streak>=days?'reached':''}">${streakBadge(days,progress.streak<days)}<strong>${days} ${days===1?local('giorno','Tag'):local('giorni','Tage')}</strong><small>${progress.streak>=days?local('Raggiunto','Erreicht'):local('Da raggiungere','Noch offen')}</small></li>`).join('')}</ul></section>
     ${Object.entries(names).map(([id,name])=>`<button class="hop-choice" data-theme-buy="${id}" ${id===progress.theme||(!progress.owned.includes(id)&&progress.gems<100)?'disabled':''}>${name} · ${id===progress.theme?local('Attivo','Aktiv'):progress.owned.includes(id)?local('Usa','Verwenden'):'100 '+icon('rewards')}</button>`).join('')}
     <button class="hop-choice" id="hop-freeze" ${progress.gems<50||progress.freezes>=2?'disabled':''}>${local('Protezione streak','Serienschutz')} · ${progress.freezes}/2 · 50 ${icon('rewards')}</button></section>`;
    content().querySelectorAll('[data-theme-buy]:enabled').forEach(btn=>btn.onclick=()=>{
      const id=btn.dataset.themeBuy;
      if(!progress.owned.includes(id)){progress.gems-=100;progress.owned.push(id);}
      progress.theme=id;persist();rewards();
    });
    content().querySelector('#hop-freeze').onclick=()=>{progress.gems-=50;progress.freezes++;persist();rewards();};
  }

  function reminderSettings() {
    const panel=document.createElement('article');
    panel.className='panel';
    panel.innerHTML=`<h2>${local('Promemoria streak','Serienerinnerungen')}</h2>${nativeReminders()?'<label><input id="hop-reminder-toggle" type="checkbox"> '+local('Attiva notifiche','Benachrichtigungen aktivieren')+'</label>'+progress.reminders.times.map((time,i)=>`<label class="hop-time">${local('Avviso','Erinnerung')} ${i+1} <input type="time" value="${time}" data-time="${i}"></label>`).join(''):'<p>'+local('Disponibili nell’app Android.','In der Android-App verfügbar.')+'</p>'}<p id="hop-reminder-status" role="status"></p>`;
    content().prepend(panel);
    if(!nativeReminders())return;
    const toggle=panel.querySelector('#hop-reminder-toggle');
    const status=panel.querySelector('#hop-reminder-status');
    toggle.checked=progress.reminders.enabled;
    const report=success=>{status.textContent=success?'':local('Controlla le autorizzazioni e le notifiche nelle impostazioni Android.','Prüfe die Benachrichtigungen und Berechtigungen in den Android-Einstellungen.');};
    toggle.onchange=async()=>{
      toggle.disabled=true;
      try{
        const enabled=toggle.checked;
        progress.reminders.enabled=enabled && await notificationPermission(true);
        toggle.checked=progress.reminders.enabled;
        persist();const scheduled=await refresh();report((!enabled||toggle.checked)&&scheduled);
      }catch{report(false);}finally{toggle.disabled=false;}
    };
    panel.querySelectorAll('[data-time]').forEach(input=>input.onchange=async()=>{
      const index=Number(input.dataset.time);
      if(!/^\d{2}:\d{2}$/.test(input.value)||input.value===progress.reminders.times[1-index]){
        input.value=progress.reminders.times[index];return;
      }
      progress.reminders.times[index]=input.value;persist();report(await refresh());
    });
    if(toggle.checked)notificationPermission().then(report).catch(()=>report(false));
  }

  return {home,exercise,rewards,review,close,sync,reminderSettings};
}
