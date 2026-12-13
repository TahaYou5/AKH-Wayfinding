// Wayfinding form, location and path-editor listeners.
import { showToast } from './files.js';
import { buildOrthogonalPath, ensureRouteForPair, findEntrancePoint, findRoom691OrReception, getActiveRoute } from './routing.js';
import { els, state } from './state.js';
import { exportWayfindingData, saveWayfindingData } from './storage.js';
import { activateTab } from './ui.js';
import { applyViewportTransform } from './viewport.js';
import { renderWayfindingPath, renderWayfindingUI } from './wayfinding.js';

function applyVisitorRoute() {
  if (!state.selectedOriginId || !state.selectedDestinationId) return false;
  state.routeStarted = true;
  ensureRouteForPair(state.selectedOriginId, state.selectedDestinationId);
  renderWayfindingUI();
  renderWayfindingPath();
  return true;
}

export const handleVisitorLocationChange = () => {
  const originSel = document.getElementById('wf-visitor-origin-select');
  const destSel = document.getElementById('wf-visitor-dest-select');
  state.selectedOriginId = originSel?.value || null;
  state.selectedDestinationId = destSel?.value || null;
  if (state.routeStarted && state.selectedOriginId && state.selectedDestinationId) {
    ensureRouteForPair(state.selectedOriginId, state.selectedDestinationId);
    renderWayfindingPath();
  }
  renderWayfindingUI();
};

document.getElementById('wf-visitor-origin-select').addEventListener('change', handleVisitorLocationChange);
document.getElementById('wf-visitor-dest-select').addEventListener('change', handleVisitorLocationChange);

document.getElementById('btn-start-route').addEventListener('click', () => {
  if (!state.selectedOriginId) {
    showToast('Choose where you are starting from first.', 'info');
    document.getElementById('wf-visitor-origin-select').focus();
    return;
  }
  if (!state.selectedDestinationId) {
    showToast('Choose a destination first.', 'info');
    document.getElementById('wf-visitor-dest-select').focus();
    return;
  }
  if (applyVisitorRoute()) {
    showToast(`Route ready: ${getActiveRoute()?.name || 'your destination'}.`, 'success');
  }
});

document.getElementById('btn-use-entrance').addEventListener('click', () => {
  const entrance = state.locations.find(l => l.id === 'loc-entrance')
    || state.locations.find(l => /windfang|entrance|eingang/i.test(`${l.id} ${l.label}`))
    || state.locations.find(l => l.role === 'origin' || l.role === 'both')
    || state.locations[0];
  if (!entrance) return;
  state.selectedOriginId = entrance.id;
  if (!state.selectedDestinationId) {
    state.selectedDestinationId = state.locations.find(l => l.id !== entrance.id)?.id || null;
  }
  document.getElementById('wf-visitor-origin-select').value = entrance.id;
  applyVisitorRoute();
  showToast(`Starting at ${entrance.label}.`, 'success');
});

document.getElementById('btn-hud-change-route').addEventListener('click', () => {
  els.sidebar.classList.remove('hidden');
  activateTab('wayfinding');
  const originSelect = document.getElementById('wf-visitor-origin-select');
  if (originSelect) originSelect.focus();
  setTimeout(() => applyViewportTransform(), 50);
});

document.getElementById('wf-quick-dest-pills').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-quick-dest]');
  if (!btn) return;
  state.selectedDestinationId = btn.dataset.quickDest;
  if (!state.selectedOriginId) {
    renderWayfindingUI();
    showToast('Choose where you are starting from to see this route.', 'info');
    document.getElementById('wf-visitor-origin-select').focus();
    return;
  }
  if (state.routeStarted) {
    ensureRouteForPair(state.selectedOriginId, state.selectedDestinationId);
    renderWayfindingPath();
    renderWayfindingUI();
  } else {
    applyVisitorRoute();
  }
});

document.getElementById('btn-pick-location-map').addEventListener('click', () => {
      state.isPickingLocation = true;
      state.isDrawingPath = false;
      state.addLocationOnPick = false;
      els.planSvg.style.cursor = 'crosshair';
      renderWayfindingUI();
      showToast('Click anywhere on the floor plan to capture X, Y coordinates.', 'info');
    });

document.getElementById('btn-add-toilet').addEventListener('click', () => {
      const toiletCount = state.locations.filter(loc =>
        loc.icon === '🚻' || /toilet|wc|restroom|sanitär/i.test(loc.label)
      ).length + 1;
      document.getElementById('new-loc-icon').value = '🚻';
      document.getElementById('new-loc-role').value = 'destination';
      document.getElementById('new-loc-name').value = `Toilet ${toiletCount}`;
      state.isPickingLocation = true;
      state.isDrawingPath = false;
      state.addLocationOnPick = true;
      els.planSvg.style.cursor = 'crosshair';
      renderWayfindingUI();
      showToast(`Click the plan to place Toilet ${toiletCount}.`, 'info');
    });

export function addConfiguredLocation(pickedX = null, pickedY = null) {
      const nameInput = document.getElementById('new-loc-name');
      const iconInput = document.getElementById('new-loc-icon');
      const roleInput = document.getElementById('new-loc-role');
      const xInput = document.getElementById('new-loc-x');
      const yInput = document.getElementById('new-loc-y');

      const label = (nameInput.value || '').trim();
      if (!label) {
        showToast('Please enter a location or destination name (e.g. Toilets).', 'error');
        return false;
      }

      const x = pickedX === null ? parseFloat(xInput.value) : pickedX;
      const y = pickedY === null ? parseFloat(yInput.value) : pickedY;
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        showToast('Please enter valid X and Y coordinates.', 'error');
        return false;
      }

      const role = roleInput.value;
      const colorMap = { '🚻': '#06b6d4', '🍽️': '#f59e0b', '🩺': '#8b5cf6', '🏥': '#ef4444', '📍': '#38bdf8' };
      const newLoc = {
        id: `loc-${Date.now()}`,
        icon: iconInput.value || '📍',
        label,
        role,
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        color: colorMap[iconInput.value] || '#38bdf8'
      };

      state.locations.push(newLoc);
      if (role === 'origin' || role === 'both') {
        state.selectedOriginId = newLoc.id;
      }
      if (role === 'destination' || role === 'both') {
        state.selectedDestinationId = newLoc.id;
      }
      ensureRouteForPair(state.selectedOriginId, state.selectedDestinationId);
      nameInput.value = '';
      renderWayfindingUI();
      renderWayfindingPath();
      showToast(`Added "${label}" to location list.`, 'success');
      return true;
    }

document.getElementById('btn-add-location').addEventListener('click', () => {
      addConfiguredLocation();
    });

document.getElementById('wf-locations-list').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-loc]');
      if (!delBtn) return;
      const id = delBtn.dataset.delLoc;
      state.locations = state.locations.filter(l => l.id !== id);
      if (state.selectedOriginId === id) {
        state.selectedOriginId = state.locations[0]?.id || null;
      }
      if (state.selectedDestinationId === id) {
        state.selectedDestinationId = state.locations.find(l => l.id !== state.selectedOriginId)?.id || state.locations[0]?.id || null;
      }
      renderWayfindingUI();
      renderWayfindingPath();
    });

document.getElementById('wf-route-select').addEventListener('change', (e) => {
      state.activeRouteId = e.target.value;
      renderWayfindingUI();
      renderWayfindingPath();
    });

document.getElementById('wf-route-name-input').addEventListener('input', (e) => {
      const route = getActiveRoute();
      if (!route) return;
      route.name = e.target.value;
      const option = document.querySelector(`#wf-route-select option[value="${route.id}"]`);
      if (option) option.textContent = `${route.icon ? route.icon + ' ' : ''}${route.name}`;
    });

document.getElementById('wf-start-label-input').addEventListener('change', (e) => {
      const route = getActiveRoute();
      if (!route) return;
      route.startLabel = e.target.value.trim() || 'Entrance';
      route.name = `${route.startLabel} → ${route.targetLabel || 'Destination'}`;
      renderWayfindingUI();
      renderWayfindingPath();
    });

document.getElementById('wf-target-room-select').addEventListener('change', (e) => {
      const route = getActiveRoute();
      if (!route) return;
      const room = state.rooms.find(r => r.id === e.target.value);
      route.targetRoomId = room ? room.id : '';
      if (!room) return;
      route.targetLabel = `${room.number} - ${room.name}`;
      route.shortTitle = route.targetLabel;
      route.name = `${route.startLabel || 'Entrance'} → ${route.targetLabel}`;
      renderWayfindingUI();
      renderWayfindingPath();
    });

document.getElementById('wf-start-color-input').addEventListener('input', (e) => {
      const route = getActiveRoute();
      if (!route) return;
      route.startColor = e.target.value;
      document.getElementById('wf-start-color-hex').textContent = e.target.value.toUpperCase();
      renderWayfindingPath();
    });

document.getElementById('wf-end-color-input').addEventListener('input', (e) => {
      const route = getActiveRoute();
      if (!route) return;
      route.endColor = e.target.value;
      document.getElementById('wf-end-color-hex').textContent = e.target.value.toUpperCase();
      renderWayfindingPath();
    });

document.getElementById('btn-new-route').addEventListener('click', () => {
      const route = getActiveRoute();
      if (!route) {
        showToast('Select a saved route before adding a new one.', 'info');
        return;
      }
      const id = `route-custom-${Date.now()}`;
      state.routes.push({
        ...route,
        id,
        name: `${route.startLabel || 'Entrance'} → New destination`,
        shortTitle: 'New destination',
        targetLabel: 'New destination',
        targetRoomId: '',
        points: route.points.map(point => ({ x: point.x, y: point.y }))
      });
      state.activeRouteId = id;
      renderWayfindingUI();
      renderWayfindingPath();
      const nameInput = document.getElementById('wf-route-name-input');
      nameInput.focus();
      nameInput.select();
      showToast('New route created. Set its name and destination, then save.', 'success');
    });

document.getElementById('btn-toggle-draw-path').addEventListener('click', () => {
      state.isDrawingPath = !state.isDrawingPath;
      els.planSvg.style.cursor = state.isDrawingPath ? 'crosshair' : 'grab';
      renderWayfindingUI();
    });

document.getElementById('btn-stop-drawing').addEventListener('click', () => {
      state.isDrawingPath = false;
      state.isPickingLocation = false;
      state.addLocationOnPick = false;
      els.planSvg.style.cursor = 'grab';
      renderWayfindingUI();
    });

document.getElementById('btn-auto-route').addEventListener('click', () => {
      const route = getActiveRoute();
      if (!route) return;
      const startPt = findEntrancePoint();
      route.startLabel = 'WINDFANG CE.05.37';
      route.name = `${route.startLabel} → ${route.targetLabel || 'Destination'}`;
      const targetRoom = state.rooms.find(r => r.id === route.targetRoomId) || findRoom691OrReception();
      const endPt = targetRoom
        ? { x: targetRoom.centroid.x, y: targetRoom.centroid.y }
        : { x: (state.bounds.minX + state.bounds.maxX) / 2, y: (state.bounds.minY + state.bounds.maxY) / 2 };
      route.points = buildOrthogonalPath(startPt, endPt);
      renderWayfindingUI();
      renderWayfindingPath();
      showToast('Auto-connected route from WINDFANG CE.05.37 to destination.', 'success');
    });

document.getElementById('btn-undo-point').addEventListener('click', () => {
      const route = getActiveRoute();
      if (!route || route.points.length === 0) return;
      route.points.pop();
      renderWayfindingUI();
      renderWayfindingPath();
    });

document.getElementById('btn-clear-points').addEventListener('click', () => {
      const route = getActiveRoute();
      if (!route) return;
      route.points = [];
      renderWayfindingUI();
      renderWayfindingPath();
    });

function reportSaveStatus(message) {
      const status = document.getElementById('wf-save-status');
      if (status) status.textContent = message;
    }

document.getElementById('btn-save-route-data').addEventListener('click', () => {
      if (saveWayfindingData()) {
        state.staffDataLoaded = false;
        reportSaveStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Restored automatically on reload.`);
        showToast('Route changes saved in this browser.', 'success');
      } else {
        reportSaveStatus('Could not save in this browser. Use Export JSON instead.');
        showToast('Could not save route changes in this browser.', 'error');
      }
    });

document.getElementById('btn-export-route-data').addEventListener('click', () => {
      exportWayfindingData();
      state.staffDataLoaded = false;
      reportSaveStatus(`Exported ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Keep the JSON file as a backup.`);
      showToast('Route data exported as JSON.', 'success');
    });

document.getElementById('wf-waypoints-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-wp]');
      if (!btn) return;
      const route = getActiveRoute();
      if (!route) return;
      route.points.splice(parseInt(btn.dataset.delWp, 10), 1);
      renderWayfindingUI();
      renderWayfindingPath();
    });
