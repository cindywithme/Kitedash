import { MedalTier } from '../game/types';

export function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  if (mins > 0) {
    return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
  }
  return `${rem.toFixed(2)}s`;
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function medalLabel(medal: MedalTier): string {
  if (medal === 'GOLD') return 'Gold';
  if (medal === 'SILVER') return 'Silver';
  if (medal === 'BRONZE') return 'Bronze';
  return '—';
}

export function medalColorClass(medal: MedalTier): string {
  if (medal === 'GOLD') return 'text-[#FFD166]';
  if (medal === 'SILVER') return 'text-[#DCE5F0]';
  if (medal === 'BRONZE') return 'text-[#E09B6B]';
  return 'text-[#FBF6EC]/40';
}
