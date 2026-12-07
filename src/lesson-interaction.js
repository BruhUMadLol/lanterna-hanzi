import {icon} from './ui.js';

export function wordHint(word,{escape,local,meaning,revealPinyin=true}) {
  if(!word)return '';
  return `<details class="word-hint"><summary aria-label="${escape(local('Significato di ','Bedeutung von ')+word.hanzi)}"><span lang="zh-CN">${escape(word.hanzi)}</span></summary><span class="word-hint-card">${revealPinyin?`<strong>${escape(word.pinyin)}</strong>`:''}<span>${escape(meaning(word))}</span></span></details>`;
}

export function bao(pose, text) {
  return `<div class="bao-coach"><span class="bao-pose bao-${pose}" aria-hidden="true"></span><span class="bao-speech">${text}</span></div>`;
}

const clips={
  correct:'toggle_001.ogg',complete:'confirmation_001.ogg',
  wrong:'error_003.ogg',wrongAlt:'error_004.ogg',
  combo5:'confirmation_002.ogg',combo10:'confirmation_003.ogg',reveal:'confirmation_004.ogg',
  lantern:'confirmation_004.ogg'
};
let feedbackSounds;
let lastWrong;
export function unlockFeedbackAudio() {
  feedbackSounds??=Object.fromEntries(Object.entries(clips).map(([event,file])=>{
    const sound=new Audio('audio/'+file);
    sound.preload='auto';
    sound.volume=event.startsWith('wrong')?.26:.45;
    return [event,sound];
  }));
}

export function playFeedback(event='correct') {
  unlockFeedbackAudio();
  for(const sound of Object.values(feedbackSounds)){sound.pause();sound.currentTime=0;}
  let selected=typeof event==='boolean'?(event?'lantern':'correct'):event;
  if(selected==='wrong'){
    const alternate=Math.random()<(lastWrong==='wrong'?.8:lastWrong==='wrongAlt'?.2:.5);
    selected=lastWrong=alternate?'wrongAlt':'wrong';
  }
  feedbackSounds[selected].play().catch(()=>{});
}

export function playResultReveals(cards) {
  playFeedback('complete');
  const sound=feedbackSounds.reveal;
  const rates=[.82,1,1.22];
  const timers=Array.from(cards,(card,index)=>setTimeout(()=>{
    delete card.dataset.pending;
    card.inert=false;
    if(document.hidden)return;
    sound.pause();
    sound.currentTime=0;
    sound.preservesPitch=false;
    sound.playbackRate=rates[index];
    sound.play().catch(()=>{});
  },800+390*index));
  return ()=>{
    timers.forEach(clearTimeout);
    sound.pause();
    sound.currentTime=0;
    sound.playbackRate=1;
    sound.preservesPitch=true;
    feedbackSounds.complete.pause();
  };
}

export function dismissWordHints(screen) {
  const hints=[...screen.querySelectorAll('.word-hint')];
  if(!hints.length)return ()=>{};
  let timeout;
  const close=()=>{clearTimeout(timeout);hints.forEach(hint=>{hint.open=false;});};
  const outside=event=>{if(!hints.some(hint=>hint.contains(event.target)))close();};
  const escape=event=>{if(event.key==='Escape')close();};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  hints.forEach(hint=>hint.addEventListener('toggle',()=>{
    if(!hint.open)return;
    clearTimeout(timeout);
    hints.forEach(other=>{if(other!==hint)other.open=false;});
    timeout=setTimeout(()=>{hint.open=false;},4200);
  }));
  return ()=>{
    close();
    document.removeEventListener('pointerdown',outside);
    document.removeEventListener('keydown',escape);
  };
}

export function audioButton(label) {
  return `<button id="hop-audio" type="button" aria-label="${label}">${icon('audio')}</button>`;
}
