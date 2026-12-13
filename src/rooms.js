// Room extraction, naming and colour assignment.
import { CORRIDOR_WHITE, HOSPITAL_GREY_PALETTE } from './config.js';
import { cleanDxfText } from './dxf.js';
import { computePolygonMetrics, isPolygonClosed, normalizeVertices, pointInPolygon } from './geometry.js';
import { renderFloorPlan } from './render.js';
import { state } from './state.js';
import { renderInspector, renderRoomSchedule } from './ui.js';

// Heuristic selection of the DXF layer that holds room polygons.
export function detectBestRoomLayer(layers) {
  const layerNames = Object.keys(layers);
  if (layerNames.length === 0) return '0';

  const roomKeywords = ['AREA', 'ROOM', 'RAUM', 'SPACE', 'ZIMMER', 'PIECE', 'SALA', 'IDEN'];
  let bestLayer = layerNames[0];
  let bestScore = -1;

  for (const name of layerNames) {
    const info = layers[name];
    if (info.polyCount === 0) continue;
    let score = info.polyCount * 2;
    const upper = name.toUpperCase();
    for (const kw of roomKeywords) {
      if (upper.includes(kw)) score += 100;
    }
    if (upper.includes('WALL') || upper.includes('DOOR') || upper.includes('FURN')) {
      score -= 50;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLayer = name;
    }
  }
  return bestLayer;
}

export function parseRoomNumberAndName(lines, fallbackIdx) {
      const fallbackNum = String(100 + fallbackIdx + 1);
      if (!lines || lines.length === 0) {
        return { number: fallbackNum, name: `Room ${fallbackNum}` };
      }

      const tokens = lines
        .flatMap(l => l.split('\n'))
        .map(t => t.trim())
        .filter(Boolean);

      if (tokens.length === 0) {
        return { number: fallbackNum, name: `Room ${fallbackNum}` };
      }

      if (tokens.length >= 2) {
        const numIdx = tokens.findIndex(t => /^[A-Z]?\d{1,5}[A-Z]?$/i.test(t));
        if (numIdx !== -1) {
          const number = tokens[numIdx];
          const remaining = tokens.filter((_, idx) => idx !== numIdx);
          return {
            number,
            name: remaining.join(' ') || `Room ${number}`
          };
        }
      }

      const first = tokens[0];
      const match = first.match(/^([A-Z]?\d{1,5}[A-Z]?)\s*[-–:|]\s*(.+)$/i) ||
                    first.match(/^([A-Z]?\d{1,5}[A-Z]?)\s+(.+)$/i);
      if (match) {
        return { number: match[1].trim(), name: match[2].trim() };
      }

      if (/^[A-Z]?\d{1,5}[A-Z]?$/i.test(first)) {
        return { number: first, name: tokens[1] || `Room ${first}` };
      }

      return { number: fallbackNum, name: tokens.join(' ') };
    }

export function normalizeRoomGroupKey(name) {
      return (name || 'Unnamed Room').trim().toLowerCase().replace(/\s+/g, ' ');
    }

export function isCorridorOrFlur(name) {
      return /\b(flur|corridor|hall|hallway|gang|foyer|lobby|passage|durchgang)\b/i.test(name || '');
    }

export function assignUnifiedRoomColors(rooms) {
      let paletteIdx = 0;
      rooms.forEach(room => {
        const key = normalizeRoomGroupKey(room.name);
        if (!state.roomNameColorMap[key]) {
          if (isCorridorOrFlur(room.name)) {
            state.roomNameColorMap[key] = CORRIDOR_WHITE;
          } else {
            state.roomNameColorMap[key] = HOSPITAL_GREY_PALETTE[paletteIdx % HOSPITAL_GREY_PALETTE.length];
            paletteIdx++;
          }
        }
        room.groupKey = key;
        room.color = state.roomNameColorMap[key];
      });
    }

export function setRoomGroupColor(groupKey, newHexColor) {
      state.roomNameColorMap[groupKey] = newHexColor;
      state.rooms.forEach(room => {
        if (room.groupKey === groupKey) {
          room.color = newHexColor;
        }
      });
      renderFloorPlan();
      renderRoomSchedule();
      renderInspector();
    }

export function extractAndMatchRooms() {
      const targetLayer = detectBestRoomLayer(state.layers);

      const textEntities = state.entities
        .filter(e => (e.type === 'TEXT' || e.type === 'MTEXT') && e.x !== undefined && e.y !== undefined)
        .map(e => ({
          x: e.x,
          y: e.y,
          layer: e.layer,
          text: cleanDxfText(e.text)
        }))
        .filter(t => t.text.length > 0);

      const candidatePolys = state.entities.filter(e =>
        (e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') &&
        e.layer === targetLayer &&
        isPolygonClosed(e.vertices, e.closed)
      );

      const extracted = [];
      candidatePolys.forEach((poly, idx) => {
        const pts = normalizeVertices(poly.vertices);
        if (pts.length < 3) return;
        const metrics = computePolygonMetrics(pts);
        if (metrics.area < 1e-6) return;

        const insideTexts = textEntities.filter(t => pointInPolygon({ x: t.x, y: t.y }, pts));
        insideTexts.sort((a, b) => b.y - a.y);

        const rawLines = insideTexts.map(t => t.text);
        const parsed = parseRoomNumberAndName(rawLines, idx);

        extracted.push({
          id: `ROOM-${String(idx + 1).padStart(2, '0')}`,
          layer: poly.layer,
          vertices: pts,
          area: metrics.area,
          perimeter: metrics.perimeter,
          centroid: metrics.centroid,
          bbox: metrics.bbox,
          number: parsed.number,
          name: parsed.name,
          department: '',
          rawTags: rawLines,
          color: HOSPITAL_GREY_PALETTE[0],
          groupKey: ''
        });
      });

      extracted.sort((a, b) => b.area - a.area);
      assignUnifiedRoomColors(extracted);
      state.rooms = extracted;

      if (state.selectedRoomId && !state.rooms.some(r => r.id === state.selectedRoomId)) {
        state.selectedRoomId = null;
      }
    }
