// Toolbar, panel and inspector control listeners.
import { showToast } from './files.js';
import { renderFloorPlan } from './render.js';
import { assignUnifiedRoomColors, setRoomGroupColor } from './rooms.js';
import { selectRoom } from './refresh.js';
import { buildOrthogonalPath, findEntrancePoint, getActiveRoute } from './routing.js';
import { els, state } from './state.js';
import { activateTab, renderLayersList, renderRoomSchedule } from './ui.js';
import { applyViewportTransform, fitViewToBounds, zoomAtPoint } from './viewport.js';
import { renderWayfindingPath, renderWayfindingUI, setAppMode } from './wayfinding.js';

document.getElementById('btn-toggle-hud').addEventListener('click', () => {
      const body = document.getElementById('hud-body');
      setHudCollapsed(!body.classList.contains('hidden'));
    });

function setHudCollapsed(collapsed) {
      const body = document.getElementById('hud-body');
      const btn = document.getElementById('btn-toggle-hud');
      if (!body || !btn) return;
      body.classList.toggle('hidden', collapsed);
      btn.textContent = collapsed ? '+' : '–';
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.setAttribute('aria-label', collapsed ? 'Show turn-by-turn directions' : 'Hide turn-by-turn directions');
    }

// Compact the guidance card on phones while keeping the walk summary visible.
    function syncHudToViewport() {
      if (typeof window.matchMedia !== 'function') return;
      if (window.matchMedia('(max-width: 1023px)').matches) setHudCollapsed(true);
    }

syncHudToViewport();
    if (typeof window.matchMedia === 'function') {
      window.matchMedia('(max-width: 1023px)').addEventListener?.('change', (event) => {
        if (event.matches) setHudCollapsed(true);
      });
    }

// Floating Canvas Controls
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      const r = els.planSvg.getBoundingClientRect();
      zoomAtPoint(1.25, r.left + r.width / 2, r.top + r.height / 2);
    });

document.getElementById('btn-zoom-out').addEventListener('click', () => {
      const r = els.planSvg.getBoundingClientRect();
      zoomAtPoint(0.8, r.left + r.width / 2, r.top + r.height / 2);
    });

document.getElementById('btn-fit-view').addEventListener('click', () => fitViewToBounds());

function fitActiveRoute() {
      const route = getActiveRoute();
      if (!route || route.points.length === 0) return;
      const xs = route.points.map(p => p.x);
      const ys = route.points.map(p => -p.y);
      fitViewToBounds({
        minX: Math.min(...xs) - 2,
        minY: Math.min(...ys) - 2,
        maxX: Math.max(...xs) + 2,
        maxY: Math.max(...ys) + 2
      });
    }

document.getElementById('btn-fit-path').addEventListener('click', fitActiveRoute);
document.getElementById('btn-hud-zoom-route').addEventListener('click', fitActiveRoute);

// Sidebar Controls
    els.roomSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderRoomSchedule();
    });

els.roomList.addEventListener('click', (e) => {
      const guideBtn = e.target.closest('[data-guide-room]');
      if (guideBtn) {
        e.stopPropagation();
        const room = state.rooms.find(r => r.id === guideBtn.dataset.guideRoom);
        const route = getActiveRoute();
        if (room && route) {
          route.targetRoomId = room.id;
          route.targetLabel = `${room.number} - ${room.name}`;
          route.name = `${route.startLabel || 'Entrance'} → ${route.targetLabel}`;
          const startPt = route.points.length > 0 ? route.points[0] : findEntrancePoint();
          route.points = buildOrthogonalPath(startPt, room.centroid);
          renderWayfindingUI();
          renderWayfindingPath();
          activateTab('wayfinding');
          showToast(`Route updated to ${route.targetLabel}`, 'info');
        }
        return;
      }

      const btn = e.target.closest('[data-select-room]');
      if (!btn) return;
      const room = state.rooms.find(r => r.id === btn.dataset.selectRoom);
      if (!room) return;
      selectRoom(room.id, state.appMode === 'admin');
      fitViewToBounds({
        minX: room.bbox.minX - 1.5,
        minY: -room.bbox.maxY - 1.5,
        maxX: room.bbox.maxX + 1.5,
        maxY: -room.bbox.minY + 1.5
      });
    });

// Inspector Inputs
    document.getElementById('insp-name').addEventListener('input', (e) => {
      const room = state.rooms.find(r => r.id === state.selectedRoomId);
      if (!room) return;
      room.name = e.target.value;
      assignUnifiedRoomColors(state.rooms);
      document.getElementById('insp-color').value = room.color;
      document.getElementById('insp-color-hex').textContent = room.color.toUpperCase();
      renderFloorPlan();
      renderRoomSchedule();
    });

document.getElementById('insp-number').addEventListener('input', (e) => {
      const room = state.rooms.find(r => r.id === state.selectedRoomId);
      if (!room) return;
      room.number = e.target.value;
      renderRoomSchedule();
    });

document.getElementById('insp-dept').addEventListener('input', (e) => {
      const room = state.rooms.find(r => r.id === state.selectedRoomId);
      if (!room) return;
      room.department = e.target.value;
      renderRoomSchedule();
    });

document.getElementById('insp-color').addEventListener('input', (e) => {
      const room = state.rooms.find(r => r.id === state.selectedRoomId);
      if (!room) return;
      document.getElementById('insp-color-hex').textContent = e.target.value.toUpperCase();
      setRoomGroupColor(room.groupKey, e.target.value);
    });

document.getElementById('btn-zoom-selected').addEventListener('click', () => {
      const room = state.rooms.find(r => r.id === state.selectedRoomId);
      if (!room) return;
      fitViewToBounds({
        minX: room.bbox.minX - 1.5,
        minY: -room.bbox.maxY - 1.5,
        maxX: room.bbox.maxX + 1.5,
        maxY: -room.bbox.minY + 1.5
      });
    });

// Layers Visibility Controls
    els.layersList.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-toggle-layer]');
      if (!cb) return;
      const layerName = cb.dataset.toggleLayer;
      if (state.layers[layerName]) {
        state.layers[layerName].visible = cb.checked;
        renderFloorPlan();
      }
    });

document.getElementById('btn-layers-all').addEventListener('click', () => {
      Object.values(state.layers).forEach(l => (l.visible = true));
      renderLayersList();
      renderFloorPlan();
    });

document.getElementById('btn-layers-none').addEventListener('click', () => {
      Object.values(state.layers).forEach(l => (l.visible = false));
      renderLayersList();
      renderFloorPlan();
    });

// Tabs Navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    });

const tabList = document.querySelector('[role="tablist"]');
    if (tabList) {
      tabList.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const tabs = Array.from(document.querySelectorAll('.tab-btn:not(.hidden)'));
        if (tabs.length === 0) return;
        const current = tabs.indexOf(document.activeElement);
        let next = current;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else if (current >= 0) next = (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        if (next !== current && tabs[next]) {
          event.preventDefault();
          tabs[next].focus();
          activateTab(tabs[next].dataset.tab);
        }
      });
    }

// Mobile Sidebar Toggle
    document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
      const hidden = els.sidebar.classList.toggle('hidden');
      document.getElementById('btn-toggle-sidebar').setAttribute('aria-expanded', String(!hidden));
      setTimeout(() => applyViewportTransform(), 50);
    });

// Window Resize Handler
    window.addEventListener('resize', () => {
      if (state.entities.length > 0) {
        applyViewportTransform();
      }
    });

// Staff access: the path editor is never exposed in the visitor toolbar.
    const staffDialog = document.getElementById('staff-dialog');
    const staffAccessBtn = document.getElementById('btn-staff-access');
    const staffEnterBtn = document.getElementById('btn-staff-enter');
    const staffCancelBtn = document.getElementById('btn-staff-cancel');
    const exitStaffBtn = document.getElementById('btn-exit-staff');

    function openStaffDialog() {
      if (!staffDialog) return;
      if (typeof staffDialog.showModal === 'function') {
        if (!staffDialog.open) staffDialog.showModal();
      } else {
        staffDialog.setAttribute('open', '');
      }
    }

    function closeStaffDialog() {
      if (!staffDialog) return;
      if (typeof staffDialog.close === 'function' && staffDialog.open) staffDialog.close();
      else staffDialog.removeAttribute('open');
    }

    function enterStaffMode() {
      closeStaffDialog();
      setAppMode('admin');
      applyViewportTransform();
      showToast('Staff path editor open. Changes stay in this browser until saved or exported.', 'info');
    }

    staffAccessBtn?.addEventListener('click', openStaffDialog);
    staffEnterBtn?.addEventListener('click', enterStaffMode);
    staffCancelBtn?.addEventListener('click', closeStaffDialog);
    exitStaffBtn?.addEventListener('click', () => {
      setAppMode('user');
      applyViewportTransform();
      showToast('Staff path editor closed.', 'info');
    });
    staffDialog?.addEventListener('click', (event) => {
      if (event.target === staffDialog) closeStaffDialog();
    });
