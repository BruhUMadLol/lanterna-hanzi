import {homeMarkup} from './home-view.js';
import {icon} from './ui.js';
import {streakBadge,streakTiers} from './streak-badges.js';
import HanziWriter from 'hanzi-writer';
import {meaningFor} from './collections.js';
import {buildPath,countStrokeMistake,day,finish,freshProgress,lessonStats,makeRun,markAnswer,reconcileDay,requireTracing,shuffle} from './progression.js';
import {lessonResults} from './lesson-results.js';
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
  let writer, epoch=0, result=null, clearHints=()=>{}, clearResultAudio=()=>{}, activeSince=null;
  const refresh = ()=>refreshReminders(()=>progress,language);
  let observedDay=today();
  function recordElapsed() {
    if(activeSince===null)return;
    const elapsed=Math.max(0,performance.now()-activeSince);
    activeSince=null;
    if(progress.run){progress.run.elapsedMs=(progress.run.elapsedMs??0)+elapsed;persist();}
  }
  function close() {
    recordElapsed();clearHints();clearResultAudio();clearResultAudio=()=>{};
    epoch++;writer?.cancelQuiz();writer=null;content()?.closest('#app')?.classList.remove('course-open');
  }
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
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){recordElapsed();clearResultAudio();return;}
    if(progress.run&&content()?.closest('#app')?.classList.contains('course-open'))activeSince=performance.now();
    sync();
  });
  window.addEventListener('pagehide',recordElapsed);
  setInterval(()=>{if(!document.hidden&&observedDay!==today())sync();},30000);

  function localized(record) {return escape(record[language()]);}
  function dailyLabel() {
    return progress.last===today()?local('Obiettivo di oggi completato','Tagesziel erreicht'):local('Una sessione per la streak di oggi','Eine Übung für deine heutige Serie');
  }
  function home() {
    reconcileDay(progress,today());
    const next = current();
    document.documentElement.dataset.hanziTheme=progress.theme;
    content().innerHTML=homeMarkup({path,next,progress,local,localized,escape,dailyLabel});
    content().querySelector('#hop-rewards').onclick=()=>navigate('rewards');
    content().querySelector('#hop-streak').onclick=()=>{navigate('rewards');document.querySelector('#hop-streak-gallery').focus();};
    content().querySelector('#hop-xp').onclick=()=>{navigate('rewards');document.querySelector('#hop-level-title').focus();};
    content().querySelector('#hop-infinite').onclick=()=>progress.run?navigate('course'):startInfinite();
    content().querySelectorAll('[data-lesson]:enabled').forEach(button=>button.onclick=()=>{
      if(button.classList.contains('current')&&progress.run){navigate('course');return;}
      start(lessons.find(x=>x.id===button.dataset.lesson));
    });
    const activeNode=content().querySelector('[aria-current="step"]');
    requestAnimationFrame(()=>{
      if(activeNode?.isConnected&&activeNode.getBoundingClientRect().bottom>window.innerHeight-64){
        activeNode.scrollIntoView({block:'center'});
      }
    });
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
      ? Array.from({length:8},(_,i)=>wordExercise(items[i%items.length],['trace','meaning','trace','meaning','write','pinyin','write','pinyin'][i],pool))
      : lesson.examples.flatMap(ex=>['blank','compose','trace','sentence'].map(kind=>sentenceExercise(ex,kind,pool)));
    progress.run=makeRun(lesson.id,'path',exercises);
    persist();navigate('course');
  }
  function startInfinite() {
    if(current())return;
    if(progress.run?.kind==='infinite'){navigate('course');return;}
    if(progress.run&&!window.confirm(local('Sostituire la sessione in corso?','Laufende Übung ersetzen?')))return;
    const allWords=units.flatMap(unit=>unit.words);
    const examples=units.flatMap(unit=>unit.examples);
    const example=examples[Math.floor(Math.random()*examples.length)];
    const prompts=shuffle(allWords).slice(0,2).flatMap(h=>['trace','write'].map(kind=>wordExercise(h,kind,allWords)));
    const sentences=['blank','compose','trace','sentence'].map(kind=>sentenceExercise(example,kind,allWords));
    progress.run=makeRun('infinite','infinite',[...prompts,...sentences]);
    persist();navigate('course');
  }
  function review(deck) {
    if(progress.run?.kind==='review'&&progress.run.deckId===deck.id){navigate('course');return;}
    const reviewWords=shuffle(words.filter(w=>deck.ids.includes(w.id)&&w.writable).map(w=>w.hanzi));
    if(!reviewWords.length) return false;
    if(progress.run&&!window.confirm(local('Sostituire la sessione in corso?','Laufende Übung ersetzen?')))return true;
    const pool=reviewWords.length>=3?reviewWords:[...reviewWords,...units[0].words];
    const exercises=[0,1,2,2,3].map((position,i)=>wordExercise(reviewWords[position%reviewWords.length],['meaning','pinyin','trace','write','meaning'][i],pool));
    progress.run=makeRun('review','review',exercises,deck.id);
    persist();navigate('course');return true;
  }
  function exercise() {
    document.documentElement.dataset.hanziTheme=progress.theme;
    close();
    content().closest('#app').classList.add('course-open');
    if(result){
      const earned=result;result=null;
      content().innerHTML=`<section class="hop-exercise hop-success"><div class="hop-summary"><h1>${local('Sessione completata!','Übung abgeschlossen!')}</h1>${lessonResults(earned,local,escape)}<p class="hop-result-gems">+${earned.gems} ${icon('rewards')}</p>${earned.daily?streakCelebration(progress,today(),language()):''}</div><div class="hop-lesson-footer">${earned.infinite?`<button id="hop-again" class="hop-primary">${local('Nuovo giro','Neue Runde')}</button>`:''}<button id="hop-done" class="${earned.infinite?'hop-back':'hop-primary'}">${local('Vai al percorso','Zum Lernpfad')}</button></div></section>`;
      clearResultAudio=playResultReveals(content().querySelectorAll('.hop-result-card'));
      const again=content().querySelector('#hop-again');
      if(again)again.onclick=startInfinite;
      content().querySelector('#hop-done').onclick=()=>navigate('home');return;
    }
    const run=progress.run;
    if(!run){navigate('home');return;}
    run.combo??=progress.answerCombo??0;
    if(!document.hidden)activeSince=performance.now();
    requireTracing(run);
    persist();
    const item=run.exercises[run.queue[0]];
    const {kind,hanzi}=item;
    const tracing=kind==='trace';
    const writing=tracing||kind==='write'||kind==='sentence';
    const word=dictionary.get(hanzi);
    const title={pinyin:local('Scegli il pinyin','Wähle das Pinyin'),meaning:local('Scegli il significato','Wähle die Bedeutung'),trace:local('Ricalca la parola','Spure das Wort nach'),write:local('Scrivi la parola','Schreibe das Wort'),blank:local('Completa la frase','Ergänze den Satz'),compose:local('Componi la frase','Bilde den Satz'),sentence:local('Scrivi la frase','Schreibe den Satz')}[kind];
    const help={
      trace:local('Segui i tratti. Tocca la parola per un aiuto.','Folge den Strichen. Tippe auf das Wort für einen Hinweis.'),
      write:local('Un carattere alla volta.','Ein Zeichen nach dem anderen.'),
      sentence:local('Un carattere alla volta.','Ein Zeichen nach dem anderen.'),
      blank:local('Tocca le parole per capirle.','Tippe auf Wörter, um sie nachzuschlagen.'),
      compose:local('Metti le tessere in ordine.','Bringe die Wörter in die richtige Reihenfolge.'),
      pinyin:local('Tocca il segno per il significato.','Tippe auf das Wort für die Bedeutung.'),
      meaning:local('Quale traduzione corrisponde?','Welche Übersetzung passt?')
    };
    const hint=h=>wordHint(dictionary.get(h),{escape,local,meaning:w=>meaningFor(w,language()),revealPinyin:kind!=='pinyin'});
    const prompt=kind==='blank'?item.example.tokens.map((token,i)=>i===item.blank?'____':hint(token)).join(' '):
      item.example?escape(item.example[language()]):kind==='write'?escape(meaningFor(word,language())+' · '+word.pinyin):hint(hanzi);
    const completed=run.total-run.queue.length;
    const choices=item.choices;
    const choiceLabel=choice=>kind==='meaning'?meaningFor(dictionary.get(choice),language()):kind==='pinyin'?dictionary.get(choice).pinyin:choice;
    content().innerHTML=`<section class="hop-exercise"><div class="hop-exercise-head"><button id="hop-exit" aria-label="${local('Torna al percorso','Zurück zum Lernpfad')}">${icon('close')}</button><div class="hop-progress" style="--progress:${completed/run.total*100}%"><span></span><progress max="${run.total}" value="${completed}" aria-label="${local('Avanzamento','Fortschritt')}"></progress></div><span id="hop-progress-count">${completed}/${run.total}</span></div>
      <h1>${title}</h1>${bao(writing?'talk':'think',escape(help[kind]))}
      <div class="hop-prompt-row"><div class="hop-prompt">${prompt}</div>${kind==='blank'?'':audioButton(local('Ascolta','Anhören'))}</div>
      <div id="hop-interaction">${writing?'<div id="hop-writing"></div><p id="hop-character"></p>':choices?choices.map((choice,i)=>`<button class="hop-choice" data-answer="${i}">${escape(choiceLabel(choice))}</button>`).join(''):'<div id="hop-selected" class="hop-tiles"></div><div id="hop-tiles" class="hop-tiles"></div>'}</div>
      <div class="hop-lesson-footer"><div id="hop-feedback" aria-live="polite"></div>
      ${writing?`<button id="hop-skip">${local('Salta per ora','Vorerst überspringen')}</button>`:kind==='compose'?`<button id="hop-check" class="hop-primary" disabled>${local('Controlla','Prüfen')}</button>`:''}
      <button id="hop-next" class="hop-primary" hidden>${local('Continua','Weiter')}</button></div></section>`;
    const el=id=>content().querySelector('#'+id);
    const screen=content().querySelector('.hop-exercise');
    screen.addEventListener('pointerdown',unlockFeedbackAudio,{once:true});
    screen.addEventListener('keydown',unlockFeedbackAudio,{once:true});
    clearHints=dismissWordHints(screen);
    el('hop-exit').onclick=()=>navigate(run.kind==='review'?'exercises':'home');
    if(el('hop-audio'))el('hop-audio').onclick=()=>speak({hanzi});
    let answered=false;
    function answer(correct,showSolution=true,demonstrated=false) {
      if(answered)return;
      answered=true;
      clearHints();
      epoch++;writer?.cancelQuiz();writer=null;
      if(correct){
        const value=completed+1;
        screen.querySelector('.hop-progress').style.setProperty('--progress',value/run.total*100+'%');
        screen.querySelector('progress').value=value;
        el('hop-progress-count').textContent=value+'/'+run.total;
        const combo=(run.combo??0)+1;
        if(combo%5===0){
          const label=screen.querySelector('#hop-progress-count');
          label.classList.add('hop-combo');
          label.textContent=combo+'×';
          label.setAttribute('aria-label',local(`${combo} risposte giuste di fila`,`${combo} richtige Antworten in Folge`));
          playFeedback(combo%10===0?'combo10':'combo5');
        }else playFeedback('correct');
      }else if(showSolution||demonstrated)playFeedback('wrong');
      screen.querySelector('.bao-pose').className='bao-pose bao-'+(correct?'happy':'retry');
      if(el('hop-skip'))el('hop-skip').hidden=true;
      if(el('hop-check'))el('hop-check').hidden=true;
      el('hop-interaction').querySelectorAll('button').forEach(btn=>btn.disabled=true);
      const feedback=el('hop-feedback');
      feedback.className=correct?'correct':'incorrect';
      feedback.textContent=correct?local('Esatto!','Richtig!'):demonstrated?local('Guarda tutti i tratti. Lo riproverai a fine sessione.','Schau dir alle Striche an. Du versuchst es am Ende erneut.'):local('Lo riproverai a fine sessione.','Du versuchst es am Ende erneut.')+(showSolution?' '+(item.answer?choiceLabel(item.answer):hanzi):'');
      el('hop-next').hidden=false;
      el('hop-next').onclick=()=>{
        markAnswer(run,correct,demonstrated);
        progress.answerCombo=run.combo;
        if(!run.queue.length){
          recordElapsed();
          progress.sessionsFinished=(progress.sessionsFinished??0)+1;
          result={...finish(progress,today()),...lessonStats(run),errors:run.errors??0,infinite:run.kind==='infinite',sessionNumber:progress.sessionsFinished};
          refresh();
        }
        persist();exercise();window.scrollTo(0,0);
      };
      el('hop-next').focus({preventScroll:true});
    }
    if(choices)screen.querySelectorAll('[data-answer]').forEach(btn=>btn.onclick=()=>{
      const correct=choices[Number(btn.dataset.answer)]===item.answer;
      btn.dataset.chosen=correct?'correct':'wrong';
      answer(correct);
    });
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
        let demonstrating=false;
        writer.quiz({showHintAfterMisses:tracing?1:false,onMistake:()=>{
          if(token!==epoch||demonstrating)return;
          const mistakes=countStrokeMistake(run);
          persist();
          if(mistakes<5)return;
          demonstrating=true;
          const demo=writer;
          demo.cancelQuiz();
          const feedback=el('hop-feedback');
          feedback.className='incorrect';
          feedback.textContent=local('Guarda come si scrive.','Schau dir die Strichfolge an.');
          el('hop-skip').disabled=true;
          demo.animateCharacter()
            .then(()=>{if(token===epoch)answer(false,false,true);})
            .catch(()=>{if(token===epoch)answer(false,false,true);});
        },onComplete:()=>{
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
    const level=1+Math.floor(progress.xp/100);
    const levelProgress=progress.xp%100;
    content().innerHTML=`<section class="hop-home"><h1>${local('Premi','Belohnungen')}</h1><p>${icon('rewards')} ${progress.gems}</p>
     <section class="hop-level"><h2 id="hop-level-title" tabindex="-1">${icon('xp')} ${local('Livello','Stufe')} ${level}</h2><progress max="100" value="${levelProgress}" aria-label="${local('XP verso il prossimo livello','EP bis zur nächsten Stufe')}"></progress><p>${levelProgress}/100 XP · ${local('Totale','Gesamt')} ${progress.xp} XP</p></section>
     <section class="streak-gallery" aria-labelledby="hop-streak-gallery"><h2 id="hop-streak-gallery" tabindex="-1">${local('Traguardi della streak','Meilensteine der Serie')}</h2>${streakWeekMarkup(progress,today(),language())}<ul>${streakTiers.map(days=>`<li class="${progress.streak>=days?'reached':''}">${streakBadge(days,progress.streak<days)}<strong>${days} ${days===1?local('giorno','Tag'):local('giorni','Tage')}</strong><small>${progress.streak>=days?local('Raggiunto','Erreicht'):local('Da raggiungere','Noch offen')}</small></li>`).join('')}</ul></section>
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
    const native=nativeReminders();
    panel.classList.add('hop-reminder-panel');
    panel.innerHTML=`<h2>${local('Promemoria streak','Serienerinnerungen')}</h2><button class="hop-reminder-switch" id="hop-reminder-toggle" type="button" role="switch" aria-checked="${native&&progress.reminders.enabled}" ${native?'':'disabled'}><span>${local('Notifiche','Benachrichtigungen')}</span><i class="hop-switch-track" aria-hidden="true"></i></button>${native?progress.reminders.times.map((time,i)=>`<label class="hop-time"><span>${local('Avviso','Erinnerung')} ${i+1}</span><input type="time" value="${time}" data-time="${i}"></label>`).join(''):'<p>'+local('Disponibili nell’app Android.','In der Android-App verfügbar.')+'</p>'}<p id="hop-reminder-status" role="status"></p>`;
    content().querySelector('.intro').after(panel);
    if(!native)return;
    const toggle=panel.querySelector('#hop-reminder-toggle');
    const status=panel.querySelector('#hop-reminder-status');
    const report=success=>{status.textContent=success?'':local('Controlla le autorizzazioni e le notifiche nelle impostazioni Android.','Prüfe die Benachrichtigungen und Berechtigungen in den Android-Einstellungen.');};
    toggle.onclick=async()=>{
      toggle.disabled=true;
      try{
        const enabled=!progress.reminders.enabled;
        progress.reminders.enabled=enabled && await notificationPermission(true);
        toggle.setAttribute('aria-checked',String(progress.reminders.enabled));
        persist();const scheduled=await refresh();report((!enabled||progress.reminders.enabled)&&scheduled);
      }catch{report(false);}finally{toggle.disabled=false;}
    };
    panel.querySelectorAll('[data-time]').forEach(input=>input.onchange=async()=>{
      const index=Number(input.dataset.time);
      if(!/^\d{2}:\d{2}$/.test(input.value)||input.value===progress.reminders.times[1-index]){
        input.value=progress.reminders.times[index];return;
      }
      progress.reminders.times[index]=input.value;persist();report(await refresh());
    });
    if(progress.reminders.enabled)notificationPermission().then(report).catch(()=>report(false));
  }

  return {home,exercise,rewards,review,close,sync,reminderSettings};
}
import {audioButton,bao,dismissWordHints,playFeedback,playResultReveals,unlockFeedbackAudio,wordHint} from './lesson-interaction.js';
import {streakCelebration,streakWeekMarkup} from './streak-celebration.js';
import './lesson-interaction.css';
