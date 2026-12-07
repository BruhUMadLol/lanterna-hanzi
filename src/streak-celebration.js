import {streakWeek} from './progression.js';
import {streakBadge, streakTier} from './streak-badges.js';
import './streak-celebration.css';

const dayLabels = {
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
};
const fullDay = new Map();

export function streakWeekMarkup(progress, today, language) {
  const german = language === 'de';
  const locale = german ? 'de' : 'it';
  if (!fullDay.has(locale)) {
    fullDay.set(locale, new Intl.DateTimeFormat(locale, {weekday:'long', timeZone:'UTC'}));
  }
  const formatter = fullDay.get(locale);
  const days = streakWeek(progress, today).map((entry, index) => {
    const status = entry.active ? (german ? 'Erledigt' : 'Completato') : (german ? 'Offen' : 'Da fare');
    const label = formatter.format(entry.date * 86400000);
    return `<li class="hop-week-day${entry.active?' is-active':''}" ${entry.today?'aria-current="date"':''}>
      <span class="hop-week-label" aria-hidden="true">${dayLabels[locale][index]}</span>
      <span class="hop-week-dot" aria-hidden="true"></span>
      <span class="hop-week-sr">${label}. ${status}.</span>
    </li>`;
  }).join('');
  return `<ul class="hop-week" role="list" aria-label="${german?'Deine Lernwoche':'La tua settimana'}">${days}</ul>`;
}

export function streakCelebration(progress, today, language) {
  const count = progress.streak;
  const german = language === 'de';
  const heading = german ? 'Serie verlängert' : 'Streak aggiornata';
  const days = german ? (count===1?'Tag in Serie':'Tage in Serie') : (count===1?'giorno di streak':'giorni di streak');
  return `<div class="streak-celebration hop-streak-renewal hop-streak-color-${Math.max(0,streakTier(count))}">
    ${streakBadge(count)}
    <div class="hop-streak-renewal-copy"><strong>${heading}</strong><span><b>${count}</b> ${days}</span></div>
    ${streakWeekMarkup(progress,today,language)}
  </div>`;
}
