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

export function icon(name) {
  const [tag,attributes,children]=icons[name];
  return renderIcon([tag,{...attributes,'aria-hidden':'true',focusable:'false'},children]);
}
