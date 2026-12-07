import './lesson-results.css';

const titles={
  fast:[['Che ritmo!','Was für ein Tempo!'],['Veloce e preciso','Schnell und präzise'],['Una partenza lampo','Ein Blitzstart'],['Scatti da maestro','Meisterhaftes Tempo'],['Hai preso il ritmo','Du hast den Rhythmus']],
  perfect:[['Lezione perfetta','Perfekte Lektion'],['Che precisione!','Was für eine Präzision!'],['Ogni tratto al suo posto','Jeder Strich sitzt'],['Un giro impeccabile','Eine makellose Runde'],['Tutto giusto','Alles richtig']],
  steady:[['Bella lezione','Gut geübt'],['Un passo avanti','Ein Schritt weiter'],['Bao festeggia con te','Bao feiert mit dir'],['Stai prendendo la mano','Du wirst immer sicherer'],['Un altro giro in tasca','Noch eine Runde geschafft']],
  learning:[['Hai tenuto duro','Du bist drangeblieben'],['Gli errori fanno pratica','Aus Fehlern lernst du'],['Continua così','Weiter so'],['Conta ogni passo','Jeder Schritt zählt'],['Buon lavoro, fino in fondo','Gut bis zum Ende durchgehalten']]
};
const poses=[
  ['sprinter','aviator','skater'],
  ['scholar','detective'],
  ['chef','gardener','musician'],
  ['sailor','librarian']
];

export function resultPose(accuracy,elapsedMs,total,sessionNumber) {
  const fast=elapsedMs>0&&elapsedMs<=total*9000;
  const row=accuracy>=90&&fast?0:accuracy===100?1:accuracy>=75?2:3;
  return {row,column:(Math.max(1,sessionNumber)-1)%5};
}

export function lessonResults(earned,local,escape) {
  const {row,column}=resultPose(earned.accuracy,earned.elapsedMs,earned.total,earned.sessionNumber);
  const title=local(...Object.values(titles)[row][column]);
  const variants=poses[row];
  const pose=variants[(Math.max(1,earned.sessionNumber)-1)%variants.length];
  const seconds=Math.round(earned.elapsedMs/1000);
  const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const accuracy=earned.errors?local(`Errori: ${earned.errors}`,`Fehler: ${earned.errors}`):local('Zero errori','Keine Fehler');
  const cards=[
    ['xp','XP','+'+earned.xp],
    ['target',local('Precisione','Genauigkeit'),earned.accuracy+'%'],
    ['clock',local('Tempo','Zeit'),time]
  ];
  return `<div class="hop-result-hero"><img class="hop-result-pose" src="bao-results/${pose}.png" alt=""><h2>${escape(title)}</h2><p class="hop-accuracy">${accuracy}</p></div>
    <dl class="hop-result-cards">${cards.map(([kind,label,value])=>`<div class="hop-result-card hop-result-${kind}" inert data-pending><dt>${label}</dt><dd><i aria-hidden="true"></i>${escape(value)}</dd></div>`).join('')}</dl>`;
}
