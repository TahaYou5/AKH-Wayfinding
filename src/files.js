// DXF loading and toast notifications.
import { UNIT_META } from './config.js';
import { detectDxfUnit, parseDXF } from './dxf.js';
import { computeOverallBounds, isPolygonClosed } from './geometry.js';
import { extractAndMatchRooms } from './rooms.js';
import { buildDemoHospitalRoutes } from './routing.js';
import { refreshAllUI } from './refresh.js';
import { applyWayfindingData, readSavedWayfindingData } from './storage.js';
import { els, state } from './state.js';
import { fitViewToBounds } from './viewport.js';

/**
     * ============================================================================
     * 8. DXF FILE LOADING
     * ============================================================================
     */
    export function loadDxfContent(dxfText, fileName) {
      try {
        const entities = parseDXF(dxfText);
        if (entities.length === 0) {
          showToast('No valid DXF entities found. Ensure the file is an ASCII DXF export.', 'error');
          return;
        }

        const detectedUnit = detectDxfUnit(dxfText);
        if (detectedUnit) {
          state.unit = detectedUnit;
        }

        const layers = {};
        for (const e of entities) {
          if (!layers[e.layer]) {
            layers[e.layer] = { visible: true, count: 0, polyCount: 0 };
          }
          layers[e.layer].count++;
          if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && isPolygonClosed(e.vertices, e.closed)) {
            layers[e.layer].polyCount++;
          }
        }

        state.fileName = fileName;
        state.entities = entities;
        state.layers = layers;
        state.selectedRoomId = null;
        state.roomNameColorMap = {};

        computeOverallBounds();
        extractAndMatchRooms();

        const savedStaffData = readSavedWayfindingData();
        const staffDataMatches = savedStaffData
          && (!savedStaffData.fileName || savedStaffData.fileName === fileName);
        if (staffDataMatches && applyWayfindingData(savedStaffData)) {
          state.routeStarted = false;
          state.staffDataLoaded = true;
        } else {
          const demoRoutes = buildDemoHospitalRoutes();
          state.routes = demoRoutes;
          state.activeRouteId = demoRoutes[0]?.id || null;
          state.routeStarted = false;
          state.staffDataLoaded = false;
          state.selectedOriginId = null;
          state.selectedDestinationId = demoRoutes[0]?.destinationId || null;
        }

        els.activeFileLabel.textContent = fileName;
        els.canvasControls.classList.remove('hidden');

        refreshAllUI();
        fitViewToBounds();
        const unitSummary = detectedUnit ? ` · units: ${UNIT_META[detectedUnit].label}` : '';
        showToast(`Loaded ${fileName} (${state.rooms.length} rooms detected${unitSummary})`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Failed to parse DXF file: ' + err.message, 'error');
      }
    }

export function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const colors = {
        success: 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200',
        error: 'bg-rose-950/95 border-rose-500/50 text-rose-200',
        info: 'bg-slate-900/95 border-blue-500/50 text-slate-100'
      };
      const el = document.createElement('div');
      el.className = `px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-medium backdrop-blur transition-opacity duration-300 ${colors[type] || colors.info}`;
      el.setAttribute('role', type === 'error' ? 'alert' : 'status');
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 300);
      }, 3200);
    }
