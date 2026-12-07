import {icon} from './ui.js';

export function wordHint(word,{escape,local,meaning,revealPinyin=true}) {
  if(!word)return '';
  return `<details class="word-hint"><summary aria-label="${escape(local('Significato di ','Bedeutung von ')+word.hanzi)}"><span lang="zh-CN">${escape(word.hanzi)}</span></summary><span class="word-hint-card">${revealPinyin?`<strong>${escape(word.pinyin)}</strong>`:''}<span>${escape(meaning(word))}</span></span></details>`;
}

export function bao(pose, text) {
  return `<div class="bao-coach"><span class="bao-pose bao-${pose}" aria-hidden="true"></span><span class="bao-speech">${text}</span></div>`;
}

const clips=['confirmation_001.ogg','confirmation_004.ogg'];
let feedbackSounds;
export function unlockFeedbackAudio() {
  feedbackSounds??=clips.map(file=>{
    const sound=new Audio('audio/'+file);
    sound.preload='auto';
    sound.volume=.45;
    return sound;
  });
}

export function playFeedback(complete=false) {
  unlockFeedbackAudio();
  for(const sound of feedbackSounds){sound.pause();sound.currentTime=0;}
  feedbackSounds[complete?1:0].play().catch(()=>{});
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
