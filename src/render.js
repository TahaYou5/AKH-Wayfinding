// Floor plan rendering.
import { els, state } from './state.js';
import { renderWayfindingPath } from './wayfinding.js';

export function renderFloorPlan() {
  const diag = Math.hypot(state.bounds.maxX - state.bounds.minX, state.bounds.maxY - state.bounds.minY) || 100;
  const strokeW = Math.max(0.008, diag * 0.00055);

  let roomsHtml = '';
  for (const room of state.rooms) {
    const layerObj = state.layers[room.layer];
    if (layerObj && !layerObj.visible) continue;

    const ptsStr = room.vertices.map(v => `${v.x},${-v.y}`).join(' ');
    const isSelected = room.id === state.selectedRoomId;
    const isWhiteFlur = room.color.toLowerCase() === '#ffffff' || room.color.toLowerCase() === '#fff';

    const baseOpacity = isWhiteFlur ? 0.88 : 0.42;
    const fillOpacity = isSelected ? 0.85 : baseOpacity;
    const strokeColor = isSelected ? '#f59e0b' : isWhiteFlur ? '#94a3b8' : '#475569';
    const sw = isSelected ? strokeW * 2.1 : strokeW * 1.05;

    roomsHtml += `
          <polygon
            data-room-id="${room.id}"
            class="room-poly ${isSelected ? 'selected' : ''}"
            points="${ptsStr}"
            fill="${room.color}"
            fill-opacity="${fillOpacity}"
            stroke="${strokeColor}"
            stroke-width="${sw}"
            stroke-linejoin="round"
          />
        `;
  }
  els.layerRooms.innerHTML = roomsHtml;
  renderWayfindingPath();
}
