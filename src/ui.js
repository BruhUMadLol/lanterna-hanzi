import {BookOpen, Check, Flame, Gem, Heart, House, Lamp, Layers, Lock, Pencil, Play, RotateCcw, Settings, Volume2, X, Zap} from 'lucide';

const icons = {
  home:House, exercises:Pencil, library:BookOpen, collections:Layers,
  game:Lamp, settings:Settings, audio:Volume2, rewards:Gem,
  flame:Flame, xp:Zap, lock:Lock, play:Play, check:Check,
  heart:Heart, close:X, retry:RotateCcw
};

function renderIcon([tag,attributes,children=[]]) {
  const props=Object.entries(attributes).map(([name,value])=>` ${name}="${value}"`).join('');
  return `<${tag}${props}>${children.map(renderIcon).join('')}</${tag}>`;
}

const illustrated = new Set(['xp','rewards','play','lock','home','exercises','collections','settings']);
export function icon(name) {
  if(illustrated.has(name))return '<i class="hop-art hop-art-'+name+'" aria-hidden="true"></i>';
  const [tag,attributes,children]=icons[name];
  return renderIcon([tag,{...attributes,'aria-hidden':'true',focusable:'false'},children]);
}
