/** 几何、时间估算与通用格式化（纯函数） */
import { L } from './i18n.js';
export const SPEED = { walk: 4.5, bike: 13, transit: 19 };
export const DETOUR = { walk: 1.26, bike: 1.18, transit: 1.28 };
export const BIKE_UNLOCK = 1.5;
// AMap's riding duration assumes a steady ~15 km/h; add a 15% urban buffer so it
// matches the demo model's 13 km/h cruising speed (signals, crossings, crowds).
export const BIKE_URBAN_FACTOR = 1.15;
export const TRANSIT_FIXED = 7.5;
export const MODES = ['walk', 'bike', 'transit'];
const DEG = Math.PI / 180;

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function straightKm(a, b) {
  const dLat = (b.lat - a.lat) * DEG;
  const dLng = (b.lng - a.lng) * DEG;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function legKm(straight, mode) {
  return straight * DETOUR[mode];
}

/** 纯移动估算：直线距离 × 绕行系数 ÷ 均速 + 固定接驳（不含停留） */
export function legMinutes(straight, mode) {
  const d = legKm(straight, mode);
  if (mode === 'walk') return Math.round(d / SPEED.walk * 60);
  if (mode === 'bike') return Math.max(1, Math.round(d / SPEED.bike * 60 + BIKE_UNLOCK));
  return Math.round(d / SPEED.transit * 60 + TRANSIT_FIXED);
}

export function modeReason(straight, mode) {
  if (mode === 'walk') return '';
  if (mode === 'bike') return straight < 0.30 ? L('太近了，走路就好', 'Too close — walking is best') : '';
  if (mode === 'transit') return straight < 1.20 ? L('距离太短，没有合适的公交', 'Too short for a sensible bus ride') : '';
  return '';
}

export function modeAllowed(straight, mode) {
  return !modeReason(straight, mode);
}

export function fmtKm(km) {
  if (km < 1) return Math.round(km * 1000 / 10) * 10 + ' m';
  return km.toFixed(1) + ' km';
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function lngLat(p) {
  return `${Number(p.lng).toFixed(6)},${Number(p.lat).toFixed(6)}`;
}
