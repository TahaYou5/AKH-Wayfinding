// Unit-aware formatting and HTML escaping helpers.
import { UNIT_META } from './config.js';
import { state } from './state.js';

export function formatArea(rawArea) {
  const u = UNIT_META[state.unit] || UNIT_META.m;
  if (state.unit === 'ft' || state.unit === 'in') {
    const sqFt = state.unit === 'in' ? rawArea / 144 : rawArea;
    return `${sqFt.toFixed(2)} ${u.areaLabel}`;
  }
  const sqMeters = rawArea * (u.toMeters * u.toMeters);
  return `${sqMeters.toFixed(2)} ${u.areaLabel}`;
}

export function formatLength(rawLen) {
  const u = UNIT_META[state.unit] || UNIT_META.m;
  if (state.unit === 'ft' || state.unit === 'in') {
    const ft = state.unit === 'in' ? rawLen / 12 : rawLen;
    return `${ft.toFixed(2)} ft`;
  }
  const meters = rawLen * u.toMeters;
  return `${meters.toFixed(2)} m`;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
