// Persistence for staff-edited wayfinding routes and locations.
import { state } from './state.js';

const STORAGE_KEY = 'akh-wayfinding-staff-data-v1';
const DATA_VERSION = 1;

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

function isPoint(point) {
  return Boolean(point) && isFiniteNumber(point.x) && isFiniteNumber(point.y);
}

function normalizeLocation(location) {
  if (!location || typeof location.id !== 'string' || typeof location.label !== 'string') return null;
  if (!isFiniteNumber(location.x) || !isFiniteNumber(location.y)) return null;
  return {
    id: location.id,
    icon: typeof location.icon === 'string' ? location.icon : '📍',
    label: location.label,
    role: ['origin', 'destination', 'both'].includes(location.role) ? location.role : 'destination',
    x: location.x,
    y: location.y,
    color: typeof location.color === 'string' ? location.color : '#ef4444'
  };
}

function normalizeRoute(route) {
  if (!route || typeof route.id !== 'string' || typeof route.name !== 'string') return null;
  const points = Array.isArray(route.points) ? route.points.filter(isPoint) : [];
  if (points.length < 2) return null;
  return {
    id: route.id,
    originId: route.originId || null,
    destinationId: route.destinationId || null,
    icon: typeof route.icon === 'string' ? route.icon : '📍',
    shortTitle: route.shortTitle || route.targetLabel || route.name,
    name: route.name,
    startLabel: route.startLabel || 'Entrance',
    startColor: typeof route.startColor === 'string' ? route.startColor : '#10b981',
    targetRoomId: typeof route.targetRoomId === 'string' ? route.targetRoomId : '',
    targetLabel: route.targetLabel || 'Destination',
    endColor: typeof route.endColor === 'string' ? route.endColor : '#ef4444',
    points: points.map(point => ({ x: point.x, y: point.y }))
  };
}

export function collectWayfindingData() {
  return {
    version: DATA_VERSION,
    savedAt: new Date().toISOString(),
    fileName: state.fileName,
    activeRouteId: state.activeRouteId,
    locations: state.locations.map(location => ({ ...location })),
    routes: state.routes.map(route => ({
      ...route,
      points: route.points.map(point => ({ x: point.x, y: point.y }))
    }))
  };
}

export function normalizeWayfindingData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const locations = Array.isArray(raw.locations) ? raw.locations.map(normalizeLocation).filter(Boolean) : [];
  const routes = Array.isArray(raw.routes) ? raw.routes.map(normalizeRoute).filter(Boolean) : [];
  if (locations.length === 0 || routes.length === 0) return null;
  return {
    version: DATA_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
    fileName: typeof raw.fileName === 'string' ? raw.fileName : '',
    activeRouteId: typeof raw.activeRouteId === 'string' ? raw.activeRouteId : null,
    locations,
    routes
  };
}

export function readSavedWayfindingData() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    return normalizeWayfindingData(JSON.parse(stored));
  } catch {
    return null;
  }
}

export function applyWayfindingData(data) {
  if (!data) return false;
  state.locations = data.locations.map(location => ({ ...location }));
  state.routes = data.routes.map(route => ({
    ...route,
    points: route.points.map(point => ({ x: point.x, y: point.y }))
  }));
  state.activeRouteId = state.routes.some(route => route.id === data.activeRouteId)
    ? data.activeRouteId
    : state.routes[0].id;
  const origin = state.locations.find(location => location.role === 'origin' || location.role === 'both');
  const destination = state.locations.find(location => location.role === 'destination' || location.role === 'both');
  state.selectedOriginId = null;
  state.selectedDestinationId = destination?.id || null;
  state.routeStarted = false;
  return Boolean(origin || destination);
}

export function saveWayfindingData() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(collectWayfindingData()));
    return true;
  } catch {
    return false;
  }
}

export function exportWayfindingData() {
  const blob = new Blob([JSON.stringify(collectWayfindingData(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `akh-wayfinding-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
