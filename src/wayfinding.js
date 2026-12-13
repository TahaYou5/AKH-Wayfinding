// Wayfinding path/UI rendering and role visibility.
import { escapeHtml, formatLength } from './format.js';
import { computeRouteDistance, computeTurnDirections, formatWalkTime, getActiveRoute } from './routing.js';
import { els, state } from './state.js';
import { activateTab, renderRoomSchedule } from './ui.js';

let lastRouteAnnouncement = '';

export function renderWayfindingPath() {
      const route = getActiveRoute();
      const hud = document.getElementById('visitor-nav-hud');
      const routeVisible = state.appMode === 'admin' || state.routeStarted;
      if (!route || route.points.length === 0 || !routeVisible) {
        els.layerWayfinding.innerHTML = '';
        if (hud) hud.classList.add('hidden');
        const statusEl = document.getElementById('route-status');
        if (statusEl) statusEl.textContent = '';
        lastRouteAnnouncement = '';
        return;
      }

      const startColor = route.startColor || '#10b981';
      const endColor = route.endColor || '#ef4444';
      const diag = Math.hypot(state.bounds.maxX - state.bounds.minX, state.bounds.maxY - state.bounds.minY) || 100;
      const scale = state.transform.scale || 1;
      const strokeW = Math.max(4 / scale, diag * 0.0022);
      const casingW = strokeW * 1.95;
      const nodeR = 6 / scale;

      const svgPts = route.points.map(p => ({ x: p.x, y: -p.y }));
      const polylineStr = svgPts.map(p => `${p.x},${p.y}`).join(' ');
      const pathD = svgPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

      let html = '';
      if (svgPts.length >= 2) {
        const totalSvgLen = computeRouteDistance(svgPts);
        const arrowCount = Math.max(3, Math.min(18, Math.round(totalSvgLen / (strokeW * 8))));
        const durSec = Math.max(2.2, Math.min(7, totalSvgLen / (strokeW * 16)));
        const arrowSz = strokeW * 2.1;

        html += `
          <polyline points="${polylineStr}" fill="none" stroke="#0f172a" stroke-width="${casingW}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" />
          <polyline points="${polylineStr}" fill="none" stroke="#0284c7" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" />
          <polyline points="${polylineStr}" fill="none" stroke="#bae6fd" stroke-width="${strokeW * 0.45}" stroke-dasharray="${strokeW * 2.4} ${strokeW * 2.4}" stroke-linecap="round" class="wayfinding-flow" />
        `;

        // Animated forward-moving directional chevron arrows along the route
        for (let a = 0; a < arrowCount; a++) {
          const beginOffset = -(durSec / arrowCount) * a;
          html += `
            <g>
              <polygon
                points="${arrowSz},0 ${-arrowSz * 0.65},${-arrowSz * 0.65} ${-arrowSz * 0.25},0 ${-arrowSz * 0.65},${arrowSz * 0.65}"
                fill="#38bdf8"
                stroke="#0f172a"
                stroke-width="${strokeW * 0.35}"
              />
              <animateMotion
                dur="${durSec.toFixed(2)}s"
                begin="${beginOffset.toFixed(2)}s"
                repeatCount="indefinite"
                rotate="auto"
                path="${pathD}"
              />
            </g>
          `;
        }
      }

      // Start Marker (Admin-defined color)
      const start = svgPts[0];
      html += `
        <g transform="translate(${start.x}, ${start.y})">
          <circle r="${nodeR * 1.9}" fill="${startColor}" opacity="0.28" />
          <circle r="${nodeR * 1.4}" fill="${startColor}" stroke="#0f172a" stroke-width="${1.6 / scale}" />
          <circle r="${nodeR * 0.5}" fill="#ffffff" />
        </g>
      `;

      // Destination Marker (Admin-defined color)
      if (svgPts.length >= 2) {
        const end = svgPts[svgPts.length - 1];
        html += `
          <g transform="translate(${end.x}, ${end.y})">
            <circle r="${nodeR * 2.1}" fill="${endColor}" opacity="0.28" />
            <circle r="${nodeR * 1.55}" fill="${endColor}" stroke="#0f172a" stroke-width="${1.6 / scale}" />
            <circle r="${nodeR * 0.55}" fill="#ffffff" />
          </g>
        `;
      }

      if (state.appMode === 'admin') {
        svgPts.forEach((pt, idx) => {
          const handleColor = idx === 0 ? startColor : idx === svgPts.length - 1 ? endColor : '#38bdf8';
          html += `
            <circle
              data-waypoint-idx="${idx}"
              class="waypoint-handle"
              cx="${pt.x}"
              cy="${pt.y}"
              r="${nodeR * 1.15}"
              fill="${handleColor}"
              stroke="#ffffff"
              stroke-width="${1.5 / scale}"
            />
          `;
        });
      }

      els.layerWayfinding.innerHTML = html;

      if (hud && state.entities.length > 0 && state.appMode !== 'admin') {
        hud.classList.remove('hidden');
        const routeTitleEl = document.getElementById('hud-route-title');
        if (routeTitleEl) routeTitleEl.textContent = route.name;

        const dist = computeRouteDistance(route.points);
        const distEl = document.getElementById('hud-distance');
        const walkTimeEl = document.getElementById('hud-walk-time');
        const stepsCountEl = document.getElementById('hud-steps-count');
        const dirsListEl = document.getElementById('hud-directions-list');

        if (distEl) distEl.textContent = formatLength(dist);
        if (walkTimeEl) walkTimeEl.textContent = formatWalkTime(dist);
        const dirs = computeTurnDirections(route);
        const turns = Math.max(0, route.points.length - 2);
        if (stepsCountEl) stepsCountEl.textContent = `${turns} ${turns === 1 ? 'turn' : 'turns'}`;
        if (dirsListEl) {
          dirsListEl.innerHTML = dirs
            .map(d => `<div class="flex items-center gap-1.5 py-0.5"><span class="shrink-0" aria-hidden="true">${d.icon}</span><span class="truncate">${escapeHtml(d.text)}</span></div>`)
            .join('');
        }

        const statusEl = document.getElementById('route-status');
        if (statusEl) {
          const message = `Route ready from ${route.startLabel || 'your starting point'} to ${route.targetLabel || 'your destination'}. ${formatWalkTime(dist)}, ${formatLength(dist)}, ${turns} ${turns === 1 ? 'turn' : 'turns'}.`;
          if (message !== lastRouteAnnouncement) {
            statusEl.textContent = message;
            lastRouteAnnouncement = message;
          }
        }
      } else if (hud) {
        hud.classList.add('hidden');
      }
    }

export function renderWayfindingUI() {
      const route = getActiveRoute();
      const routeSelect = document.getElementById('wf-route-select');
      const targetSelect = document.getElementById('wf-target-room-select');
      const pillsContainer = document.getElementById('wf-quick-dest-pills');
      const visitorOriginSelect = document.getElementById('wf-visitor-origin-select');
      const visitorDestSelect = document.getElementById('wf-visitor-dest-select');
      const locationsListEl = document.getElementById('wf-locations-list');
      if (!routeSelect || !targetSelect) return;

      const isAdmin = state.appMode === 'admin';
      document.getElementById('admin-wayfinding-panel').classList.toggle('hidden', !isAdmin);
      const saveStatus = document.getElementById('wf-save-status');
      if (saveStatus && state.staffDataLoaded) {
        saveStatus.textContent = 'Saved route data loaded in this browser. Save or export after editing.';
      }
      const origins = state.locations.filter(l => l.role === 'origin' || l.role === 'both');
      const destinations = state.locations.filter(l => l.role === 'destination' || l.role === 'both');

      const originPlaceholder = state.selectedOriginId ? '' : '<option value="">Choose your starting point…</option>';
      const originOptionsHtml = originPlaceholder + (origins.length ? origins : state.locations)
        .map(l => `<option value="${l.id}" ${l.id === state.selectedOriginId ? 'selected' : ''}>${l.icon} ${escapeHtml(l.label)}</option>`)
        .join('');
      const destOptionsHtml = (destinations.length ? destinations : state.locations)
        .map(l => `<option value="${l.id}" ${l.id === state.selectedDestinationId ? 'selected' : ''}>${l.icon} ${escapeHtml(l.label)}</option>`)
        .join('');

      if (visitorOriginSelect) visitorOriginSelect.innerHTML = originOptionsHtml;
      if (visitorDestSelect) visitorDestSelect.innerHTML = destOptionsHtml;

      document.getElementById('visitor-location-pickers').classList.toggle('hidden', isAdmin);
      const roleBadge = document.getElementById('wf-role-badge');
      if (roleBadge) roleBadge.classList.toggle('hidden', isAdmin);
      document.getElementById('route-onboarding').classList.toggle('hidden', isAdmin || state.routeStarted);
      document.getElementById('admin-route-select-wrap').classList.toggle('hidden', !isAdmin);

      if (pillsContainer) {
        pillsContainer.classList.toggle('hidden', isAdmin);
        pillsContainer.innerHTML = (destinations.length ? destinations : state.locations).map(loc => {
          const isActive = loc.id === state.selectedDestinationId;
          return `
            <button
              type="button"
              data-quick-dest="${loc.id}"
              aria-pressed="${isActive}"
              class="px-2 py-1.5 rounded-lg text-left text-[11px] font-medium flex items-center gap-1.5 truncate border transition cursor-pointer ${
                isActive
                  ? 'bg-blue-600/25 border-blue-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }"
              title="${escapeHtml(loc.label)}"
            >
              <span class="shrink-0" aria-hidden="true">${loc.icon}</span>
              <span class="truncate">${escapeHtml(loc.label)}</span>
            </button>
          `;
        }).join('');
      }

      if (locationsListEl) {
        document.getElementById('wf-locations-count').textContent = String(state.locations.length);
        locationsListEl.innerHTML = state.locations.map(loc => `
          <div class="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-slate-900 border border-slate-800">
            <div class="min-w-0 flex items-center gap-1.5">
              <span aria-hidden="true">${loc.icon}</span>
              <span class="text-slate-200 truncate font-medium">${escapeHtml(loc.label)}</span>
              <span class="text-[11px] font-mono text-slate-400">(${loc.x.toFixed(1)}, ${loc.y.toFixed(1)})</span>
            </div>
            <button type="button" data-del-loc="${loc.id}" aria-label="Remove ${escapeHtml(loc.label)}" class="text-rose-400 hover:text-rose-300 text-[11px] shrink-0 cursor-pointer">✕</button>
          </div>
        `).join('');
      }

      routeSelect.innerHTML = state.routes
        .map(r => `<option value="${r.id}" ${r.id === state.activeRouteId ? 'selected' : ''}>${r.icon ? r.icon + ' ' : ''}${escapeHtml(r.name)}</option>`)
        .join('');

      targetSelect.innerHTML = `<option value="">-- Custom Endpoint --</option>` +
        state.rooms
          .map(r => `<option value="${r.id}" ${route && r.id === route.targetRoomId ? 'selected' : ''}>${escapeHtml(r.number)} - ${escapeHtml(r.name)}</option>`)
          .join('');
      document.getElementById('admin-draw-banner').classList.toggle('hidden', !(isAdmin && (state.isDrawingPath || state.isPickingLocation)));
      if (state.isPickingLocation) {
        document.getElementById('admin-draw-banner').querySelector('span.truncate').textContent =
          'Admin Location Picker: Click anywhere on the floor plan to set X, Y coordinates';
        document.getElementById('btn-stop-drawing').textContent = 'Cancel';
      } else {
        document.getElementById('admin-draw-banner').querySelector('span.truncate').textContent =
          'Admin Draw Mode: Click floor plan to add points · Drag nodes to adjust';
        document.getElementById('btn-stop-drawing').textContent = 'Done';
      }
      document.getElementById('btn-draw-label').textContent = state.isDrawingPath ? 'Stop Drawing' : 'Draw on Plan';

      if (!route) return;

      const startColor = route.startColor || '#10b981';
      const endColor = route.endColor || '#ef4444';

      document.getElementById('wf-route-name-input').value = route.name;
      document.getElementById('wf-start-label-input').value = route.startLabel || 'Entrance';
      document.getElementById('wf-start-color-input').value = startColor;
      document.getElementById('wf-start-color-hex').textContent = startColor.toUpperCase();
      document.getElementById('wf-end-color-input').value = endColor;
      document.getElementById('wf-end-color-hex').textContent = endColor.toUpperCase();

      document.getElementById('wf-point-count').textContent = `${route.points.length} pts`;
      document.getElementById('wf-waypoints-list').innerHTML = route.points
        .map((p, idx) => `
          <div class="flex items-center justify-between px-2 py-1 rounded bg-slate-900 border border-slate-800">
            <span class="text-slate-300">#${idx + 1} (${p.x.toFixed(2)}, ${p.y.toFixed(2)})</span>
            <button type="button" data-del-wp="${idx}" aria-label="Remove waypoint ${idx + 1}" class="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer">✕</button>
          </div>
        `).join('');
    }

export function applyRoleVisibility() {
      const isAdmin = state.appMode === 'admin';
      const coordReadout = document.getElementById('coord-readout');
      if (coordReadout) {
        coordReadout.classList.toggle('hidden', !isAdmin);
        coordReadout.classList.toggle('sm:flex', isAdmin);
      }

      document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
        el.classList.toggle('hidden', !isAdmin);
      });

      const activeTabBtn = document.querySelector('.tab-btn.border-blue-500');
      if (!isAdmin && activeTabBtn && activeTabBtn.dataset.adminOnly === 'true') {
        activateTab('wayfinding');
      }
    }

export function setAppMode(mode) {
      state.appMode = mode;
      if (mode !== 'admin') {
        state.isDrawingPath = false;
        state.isPickingLocation = false;
        state.addLocationOnPick = false;
      }
      const isAdmin = mode === 'admin';
      const staffBadge = document.getElementById('staff-mode-badge');
      const staffAccess = document.getElementById('btn-staff-access');
      const exitStaff = document.getElementById('btn-exit-staff');
      if (staffBadge) {
        staffBadge.classList.toggle('hidden', !isAdmin);
        staffBadge.classList.toggle('inline-flex', isAdmin);
      }
      if (staffAccess) staffAccess.classList.toggle('hidden', isAdmin);
      if (exitStaff) exitStaff.classList.toggle('hidden', !isAdmin);
      els.planSvg.style.cursor = state.isDrawingPath || state.isPickingLocation ? 'crosshair' : 'grab';
      applyRoleVisibility();
      renderRoomSchedule();
      renderWayfindingUI();
      renderWayfindingPath();
      if (isAdmin) activateTab('wayfinding');
    }
