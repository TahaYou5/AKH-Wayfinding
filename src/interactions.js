// Pointer, touch, drag/drop and canvas interactions.
import { showToast } from './files.js';
import { formatArea, formatLength } from './format.js';
import { selectRoom } from './refresh.js';
import { getActiveRoute } from './routing.js';
import { els, state } from './state.js';
import { applyViewportTransform, fitViewToBounds, zoomAtPoint } from './viewport.js';
import { addConfiguredLocation } from './wayfinding-events.js';
import { renderWayfindingPath, renderWayfindingUI } from './wayfinding.js';

/**
     * ============================================================================
     * 10. EVENT LISTENERS (MOUSE, TOUCH, DRAG-AND-DROP, WAYFINDING, CONTROLS)
     * ============================================================================
     */
    export const viewport = document.getElementById('viewport-container');

// Pan & Zoom + Admin Waypoint Dragging on SVG Canvas
    els.planSvg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (state.entities.length === 0) return;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomAtPoint(factor, e.clientX, e.clientY);
    }, { passive: false });

// Keyboard map navigation (arrow keys pan, +/- zoom, F fits)
    els.planSvg.addEventListener('keydown', (e) => {
      if (state.entities.length === 0) return;
      const panStep = 48;
      const rect = els.planSvg.getBoundingClientRect();
      switch (e.key) {
        case 'ArrowLeft':
          state.transform.x += panStep;
          break;
        case 'ArrowRight':
          state.transform.x -= panStep;
          break;
        case 'ArrowUp':
          state.transform.y += panStep;
          break;
        case 'ArrowDown':
          state.transform.y -= panStep;
          break;
        case '+':
        case '=':
          zoomAtPoint(1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
          e.preventDefault();
          return;
        case '-':
        case '_':
          zoomAtPoint(1 / 1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
          e.preventDefault();
          return;
        case 'f':
        case 'F':
          fitViewToBounds();
          e.preventDefault();
          return;
        default:
          return;
      }
      e.preventDefault();
      applyViewportTransform();
    });

els.planSvg.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const wpHandle = e.target.closest('[data-waypoint-idx]');
      if (wpHandle && state.appMode === 'admin') {
        e.stopPropagation();
        state.draggingWaypointIdx = parseInt(wpHandle.dataset.waypointIdx, 10);
        return;
      }
      state.isPanning = true;
      state.didDrag = false;
      state.panStart = { x: e.clientX - state.transform.x, y: e.clientY - state.transform.y };
    });

window.addEventListener('mousemove', (e) => {
      const rect = els.planSvg.getBoundingClientRect();
      if (rect.width > 0 && state.entities.length > 0) {
        const cadX = (e.clientX - rect.left - state.transform.x) / state.transform.scale;
        const cadY = -((e.clientY - rect.top - state.transform.y) / state.transform.scale);
        els.cursorCoords.textContent = `X: ${cadX.toFixed(2)}  Y: ${cadY.toFixed(2)}`;

        if (state.draggingWaypointIdx !== null) {
          const route = getActiveRoute();
          if (route && route.points[state.draggingWaypointIdx]) {
            route.points[state.draggingWaypointIdx] = {
              x: Number(cadX.toFixed(3)),
              y: Number(cadY.toFixed(3))
            };
            renderWayfindingPath();
            renderWayfindingUI();
          }
          return;
        }
      }

      if (!state.isPanning) return;
      const dx = (e.clientX - state.panStart.x) - state.transform.x;
      const dy = (e.clientY - state.panStart.y) - state.transform.y;
      if (Math.hypot(dx, dy) > 3) state.didDrag = true;
      state.transform.x = e.clientX - state.panStart.x;
      state.transform.y = e.clientY - state.panStart.y;
      applyViewportTransform();
    });

window.addEventListener('mouseup', () => {
      state.isPanning = false;
      state.draggingWaypointIdx = null;
    });

// Click on Canvas in Admin Drawing Mode to Append Waypoint
    els.planSvg.addEventListener('click', (e) => {
      if (state.didDrag || state.draggingWaypointIdx !== null) return;
      const rect = els.planSvg.getBoundingClientRect();
      let cadX = (e.clientX - rect.left - state.transform.x) / state.transform.scale;
      let cadY = -((e.clientY - rect.top - state.transform.y) / state.transform.scale);

      if (state.appMode === 'admin' && state.isPickingLocation) {
        document.getElementById('new-loc-x').value = cadX.toFixed(2);
        document.getElementById('new-loc-y').value = cadY.toFixed(2);
        state.isPickingLocation = false;
        state.isDrawingPath = false;
        els.planSvg.style.cursor = 'grab';
        if (state.addLocationOnPick) {
          state.addLocationOnPick = false;
          addConfiguredLocation(cadX, cadY);
          return;
        }
        renderWayfindingUI();
        showToast(`Picked location (${cadX.toFixed(2)}, ${cadY.toFixed(2)})`, 'info');
        return;
      }

      if (state.appMode === 'admin' && state.isDrawingPath) {
        const route = getActiveRoute();
        if (!route) return;

        const poly = e.target.closest('.room-poly');
        if (poly) {
          const room = state.rooms.find(r => r.id === poly.dataset.roomId);
          if (room) {
            cadX = room.centroid.x;
            cadY = room.centroid.y;
            if (route.points.length === 0) {
              route.startLabel = `${room.number} - ${room.name}`;
            } else {
              route.targetRoomId = room.id;
              route.targetLabel = `${room.number} - ${room.name}`;
            }
          }
        }

        route.points.push({ x: Number(cadX.toFixed(3)), y: Number(cadY.toFixed(3)) });
        renderWayfindingPath();
        renderWayfindingUI();
      }
    });

// Touch Pan & Pinch Zoom
    export let lastTouchDist = null;

els.planSvg.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        state.isPanning = true;
        state.didDrag = false;
        state.panStart = {
          x: e.touches[0].clientX - state.transform.x,
          y: e.touches[0].clientY - state.transform.y
        };
      } else if (e.touches.length === 2) {
        state.isPanning = false;
        lastTouchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });

els.planSvg.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && state.isPanning) {
        state.didDrag = true;
        state.transform.x = e.touches[0].clientX - state.panStart.x;
        state.transform.y = e.touches[0].clientY - state.panStart.y;
        applyViewportTransform();
      } else if (e.touches.length === 2 && lastTouchDist) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        zoomAtPoint(dist / lastTouchDist, midX, midY);
        lastTouchDist = dist;
      }
    }, { passive: false });

els.planSvg.addEventListener('touchend', () => {
      state.isPanning = false;
      lastTouchDist = null;
    });

// Room Hover & Click Delegation
    els.layerRooms.addEventListener('mousemove', (e) => {
      const poly = e.target.closest('.room-poly');
      if (!poly) {
        els.tooltip.classList.add('hidden');
        return;
      }
      const room = state.rooms.find(r => r.id === poly.dataset.roomId);
      if (!room) return;

      const isAdmin = state.appMode === 'admin';
      els.tooltipSwatch.style.backgroundColor = room.color;
      els.tooltipNumber.textContent = room.number;
      els.tooltipTitle.textContent = room.name;
      els.tooltipMeta.textContent = isAdmin
        ? `Area: ${formatArea(room.area)}  |  Perim: ${formatLength(room.perimeter)}`
        : (room.department || 'Hospital Area');
      els.tooltip.style.left = `${Math.min(window.innerWidth - 230, e.clientX + 14)}px`;
      els.tooltip.style.top = `${Math.min(window.innerHeight - 70, e.clientY + 14)}px`;
      els.tooltip.classList.remove('hidden');
    });

els.layerRooms.addEventListener('mouseleave', () => {
      els.tooltip.classList.add('hidden');
    });

els.layerRooms.addEventListener('click', (e) => {
      if (state.didDrag) return;
      if (state.appMode === 'admin' && state.isDrawingPath) return;
      const poly = e.target.closest('.room-poly');
      if (!poly) return;
      selectRoom(poly.dataset.roomId, true);
    });
