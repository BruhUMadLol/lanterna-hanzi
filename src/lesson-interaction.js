import {icon} from './ui.js';

export function wordHint(word,{escape,local,meaning,revealPinyin=true}) {
  if(!word)return '';
  return `<details class="word-hint"><summary aria-label="${escape(local('Significato di ','Bedeutung von ')+word.hanzi)}"><span lang="zh-CN">${escape(word.hanzi)}</span></summary><span class="word-hint-card">${revealPinyin?`<strong>${escape(word.pinyin)}</strong>`:''}<span>${escape(meaning(word))}</span></span></details>`;
}

export function bao(pose, text) {
  return `<div class="bao-coach"><span class="bao-pose bao-${pose}" aria-hidden="true"></span><span class="bao-speech">${text}</span></div>`;
}

let context;
export function unlockFeedbackAudio() {
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    context??=new Audio();
    if(context.state==='suspended')context.resume().catch(()=>{});
  }catch{}
}

export function playFeedback(complete=false) {
  if(!context||context.state!=='running')return;
  const start=context.currentTime;
  const notes=complete?[523,659,784,1047]:[660,880];
  notes.forEach((frequency,index)=>{
    const tone=context.createOscillator(), envelope=context.createGain();
    const at=start+index*.085;
    tone.type='sine';tone.frequency.value=frequency;
    envelope.gain.setValueAtTime(.001,at);
    envelope.gain.exponentialRampToValueAtTime(.09,at+.013);
    envelope.gain.exponentialRampToValueAtTime(.001,at+.16);
    tone.connect(envelope);envelope.connect(context.destination);
    tone.start(at);tone.stop(at+.17);
  });
}

export function audioButton(label) {
  return `<button id="hop-audio" type="button" aria-label="${label}">${icon('audio')}</button>`;
}
