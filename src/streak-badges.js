export const streakTiers = [1, 7, 30, 100];

export function streakTier(days) {
  return streakTiers.filter(threshold => days >= threshold).length-1;
}

export function streakBadge(days, inactive = days < 1) {
  const tier = streakTier(days);
  return `<span class="streak-badge streak-tier-${Math.max(0,tier)}${inactive?' streak-inactive':''}" aria-hidden="true"></span>`;
}
