// Sidebar, schedule, inspector and layer helpers.
import { escapeHtml, formatArea, formatLength } from './format.js';
import { els, state } from './state.js';

/**
     * ============================================================================
     * 7. SIDEBAR UI: ROOM SCHEDULE, INSPECTOR, LAYERS & FORMATTING
     * ============================================================================
     */
    export function renderRoomSchedule() {
      if (state.rooms.length === 0) {
        els.roomList.innerHTML = `
          <div class="text-center py-10 px-4 text-xs text-slate-500">
            No rooms could be extracted from this floor plan.
          </div>`;
        return;
      }

      const q = state.searchQuery.trim().toLowerCase();
      const filtered = state.rooms.filter(r =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.number.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
      );

      if (filtered.length === 0) {
        els.roomList.innerHTML = `<div class="text-center py-8 text-xs text-slate-500">No rooms match "${escapeHtml(state.searchQuery)}"</div>`;
        return;
      }

      els.roomList.innerHTML = filtered.map(room => {
        const selected = room.id === state.selectedRoomId;
        const isAdmin = state.appMode === 'admin';
        const subtitle = isAdmin
          ? `${room.department ? escapeHtml(room.department) + ' · ' : ''}${escapeHtml(room.layer)}`
          : (room.department ? escapeHtml(room.department) : 'Hospital Area');
        const rightBadge = isAdmin
          ? `<div class="text-xs font-mono text-blue-400 shrink-0 px-2">${formatArea(room.area)}</div>`
          : `<button type="button" data-guide-room="${room.id}" aria-label="Route to ${escapeHtml(room.number)} ${escapeHtml(room.name)}" class="text-[11px] font-medium text-blue-400 hover:text-blue-300 shrink-0 px-2.5 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 cursor-pointer">Route <span aria-hidden="true">→</span></button>`;

        return `
          <div role="listitem" class="flex items-stretch gap-1 rounded-xl transition ${
            selected ? 'bg-blue-600/20 border border-blue-500/40' : 'hover:bg-slate-800/70 border border-transparent'
          }">
            <button type="button" data-select-room="${room.id}" aria-pressed="${selected}" class="flex-1 min-w-0 text-left px-3 py-2 rounded-xl transition flex items-center gap-2.5 cursor-pointer">
              <span class="w-3 h-3 rounded-sm shrink-0" aria-hidden="true" style="background:${room.color}"></span>
              <span class="min-w-0">
                <span class="block text-xs font-medium text-slate-100 truncate">
                  <span class="font-mono text-slate-400 mr-1">${escapeHtml(room.number)}</span>${escapeHtml(room.name)}
                </span>
                <span class="block text-[11px] text-slate-400 truncate">
                  ${subtitle}
                </span>
              </span>
            </button>
            ${rightBadge}
          </div>
        `;
      }).join('');
    }

export function renderInspector() {
      const emptyEl = document.getElementById('inspector-empty');
      const contentEl = document.getElementById('inspector-content');
      const room = state.rooms.find(r => r.id === state.selectedRoomId);

      if (!room) {
        emptyEl.classList.remove('hidden');
        contentEl.classList.add('hidden');
        return;
      }

      emptyEl.classList.add('hidden');
      contentEl.classList.remove('hidden');

      document.getElementById('insp-id').textContent = room.id;
      document.getElementById('insp-name').value = room.name;
      document.getElementById('insp-number').value = room.number;
      document.getElementById('insp-dept').value = room.department;
      document.getElementById('insp-color').value = room.color;
      document.getElementById('insp-color-hex').textContent = room.color.toUpperCase();
      document.getElementById('insp-area').textContent = formatArea(room.area);
      document.getElementById('insp-perimeter').textContent = formatLength(room.perimeter);
      document.getElementById('insp-vertices').textContent = `${room.vertices.length} pts`;
      document.getElementById('insp-layer').textContent = room.layer;

      const tagsEl = document.getElementById('insp-raw-tags');
      tagsEl.innerHTML = room.rawTags.length > 0
        ? room.rawTags.map(t => `<div class="px-2 py-1 rounded bg-slate-900 border border-slate-800">${escapeHtml(t)}</div>`).join('')
        : '<div class="text-slate-500 italic">No TEXT/MTEXT entities found inside polygon</div>';
    }

export function renderLayersList() {
      const entries = Object.entries(state.layers).sort((a, b) => a[0].localeCompare(b[0]));
      if (entries.length === 0) {
        els.layersList.innerHTML = `<div class="text-center py-8 text-xs text-slate-500">No DXF layers loaded yet.</div>`;
        return;
      }

      els.layersList.innerHTML = entries.map(([name, info]) => `
        <label class="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-800/70 cursor-pointer text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <input type="checkbox" data-toggle-layer="${escapeHtml(name)}" ${info.visible ? 'checked' : ''} class="rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-0 cursor-pointer" />
            <span class="truncate text-slate-200 font-mono">${escapeHtml(name)}</span>
          </div>
          <span class="text-[11px] font-mono text-slate-400 shrink-0">${info.count} ent · ${info.polyCount} poly</span>
        </label>
      `).join('');
    }

export function activateTab(tabName) {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabName;
        btn.className = `tab-btn flex-1 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer ${
          active ? 'border-blue-500 text-blue-400 bg-slate-800/30' : 'border-transparent text-slate-400 hover:text-slate-200'
        }`;
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      });
      document.querySelectorAll('.tab-panel').forEach(panel => {
        const active = panel.id === `tab-${tabName}`;
        panel.classList.toggle('hidden', !active);
        if (active) {
          panel.removeAttribute('aria-hidden');
        } else {
          panel.setAttribute('aria-hidden', 'true');
        }
      });
    }
