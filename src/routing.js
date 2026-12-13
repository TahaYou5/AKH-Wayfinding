// Route construction, distance and turn-by-turn math.
import { UNIT_META } from './config.js';
import { formatLength } from './format.js';
import { state } from './state.js';

/**
     * ============================================================================
     * 5. WAYFINDING ENGINE (ADMIN PATH EDITOR & VISITOR NAVIGATION)
     * ============================================================================
     */
    export function findRoom691OrReception() {
      if (state.rooms.length === 0) return null;
      return (
        state.rooms.find(r => r.number.includes('691') || /empfang/i.test(r.name)) ||
        state.rooms.find(r => /reception|lobby/i.test(r.name)) ||
        state.rooms[state.rooms.length - 1]
      );
    }

export function findEntrancePoint() {
      if (state.rooms.length === 0) {
        return {
          x: (state.bounds.minX + state.bounds.maxX) / 2,
          y: state.bounds.minY
        };
      }
      const windfangRoom = state.rooms.find(r =>
        /windfang.*ce[\s.\-]*05[\s.\-]*37|ce[\s.\-]*05[\s.\-]*37.*windfang/i.test(`${r.number || ''} ${r.name || ''}`)
      );
      if (windfangRoom) {
        return { x: windfangRoom.centroid.x, y: windfangRoom.centroid.y };
      }
      const entranceRoom = state.rooms.find(r => /entrance|eingang|lobby|foyer/i.test(r.name));
      if (entranceRoom) {
        return { x: entranceRoom.centroid.x, y: entranceRoom.centroid.y };
      }
      const midX = (state.bounds.minX + state.bounds.maxX) / 2;
      return { x: midX, y: state.bounds.minY };
    }

export function buildOrthogonalPath(startPt, endPt) {
      const midY = (startPt.y + endPt.y) / 2;
      return [
        { x: Number(startPt.x.toFixed(3)), y: Number(startPt.y.toFixed(3)) },
        { x: Number(startPt.x.toFixed(3)), y: Number(midY.toFixed(3)) },
        { x: Number(endPt.x.toFixed(3)), y: Number(midY.toFixed(3)) },
        { x: Number(endPt.x.toFixed(3)), y: Number(endPt.y.toFixed(3)) }
      ];
    }

export function buildDemoHospitalRoutes() {
      const startPt = findEntrancePoint();
      const receptionRoom = findRoom691OrReception();
      const cafRoom = state.rooms.find(r => /cafeteria|kantine|mensa/i.test(r.name));
      const wcRoom = state.rooms.find(r => /toilet|wc|sanitär| restroom/i.test(r.name));
      const eaz1Room = state.rooms.find(r => /\beaz\s*1\b/i.test(`${r.number} ${r.name}`));
      const eaz2Room = state.rooms.find(r => /\beaz\s*2\b/i.test(`${r.number} ${r.name}`));
      const windfangRoom = state.rooms.find(r =>
        /windfang.*ce[\s.\-]*05[\s.\-]*37|ce[\s.\-]*05[\s.\-]*37.*windfang/i.test(`${r.number || ''} ${r.name || ''}`)
      );
      const entranceRoom = windfangRoom || state.rooms.find(r => /entrance|eingang|lobby|foyer/i.test(r.name));

      const fallbackPt = (idx) => {
        const spanX = Math.max(4, state.bounds.maxX - state.bounds.minX);
        const spanY = Math.max(4, state.bounds.maxY - state.bounds.minY);
        return {
          x: Number((state.bounds.minX + spanX * (0.15 + idx * 0.18)).toFixed(3)),
          y: Number((state.bounds.minY + spanY * (0.25 + (idx % 3) * 0.25)).toFixed(3))
        };
      };

      const makeLoc = (id, icon, label, room, fallbackIdx, role = 'destination', color = '#ef4444') => {
        const pt = room
          ? { x: Number(room.centroid.x.toFixed(3)), y: Number(room.centroid.y.toFixed(3)) }
          : fallbackPt(fallbackIdx);
        return {
          id,
          icon,
          label,
          role,
          x: pt.x,
          y: pt.y,
          color
        };
      };

      const locations = [
        makeLoc('loc-entrance', '🚪', 'WINDFANG CE.05.37', entranceRoom, 0, 'origin', '#10b981'),
        makeLoc('loc-691', '🏥', '691 - Empfang 1', receptionRoom, 1, 'both', '#ef4444'),
        makeLoc('loc-cafeteria', '🍽️', 'Cafeteria', cafRoom, 2, 'destination', '#f59e0b'),
        makeLoc('loc-toilets', '🚻', 'Toilets', wcRoom, 3, 'both', '#06b6d4'),
        makeLoc('loc-eaz-1', '🩺', 'EAZ 1', eaz1Room, 4, 'destination', '#8b5cf6'),
        makeLoc('loc-eaz-2', '🩺', 'EAZ 2', eaz2Room, 5, 'destination', '#ec4899')
      ];

      state.locations = locations;
      state.selectedOriginId = 'loc-entrance';
      state.selectedDestinationId = 'loc-691';

      const makeRouteFromLocations = (originLoc, destLoc, customId = null) => {
        const oPt = originLoc ? { x: originLoc.x, y: originLoc.y } : startPt;
        const dPt = destLoc ? { x: destLoc.x, y: destLoc.y } : fallbackPt(1);
        const oName = originLoc ? originLoc.label : 'Entrance';
        const dName = destLoc ? destLoc.label : '691 - Empfang 1';
        return {
          id: customId || `route-${originLoc.id}-to-${destLoc.id}`,
          originId: originLoc ? originLoc.id : null,
          destinationId: destLoc ? destLoc.id : null,
          icon: destLoc ? destLoc.icon : '📍',
          shortTitle: dName,
          name: `${oName} → ${dName}`,
          startLabel: oName,
          startColor: originLoc ? originLoc.color : '#10b981',
          targetRoomId: '',
          targetLabel: dName,
          endColor: destLoc ? destLoc.color : '#ef4444',
          points: buildOrthogonalPath(oPt, dPt)
        };
      };

      const dests = locations.filter(l => l.role === 'destination' || l.role === 'both');
      const routes = dests.map((d, i) => makeRouteFromLocations(locations[0], d, i === 0 ? 'route-691' : `route-${d.id}`));
      return routes;
    }

export function ensureRouteForPair(originId, destId) {
      const originLoc = state.locations.find(l => l.id === originId) || state.locations[0];
      const destLoc = state.locations.find(l => l.id === destId) || state.locations.find(l => l.id !== originLoc?.id) || state.locations[0];
      if (!originLoc || !destLoc) return null;

      let existing = state.routes.find(r => r.originId === originLoc.id && r.destinationId === destLoc.id);
      if (!existing && destLoc.id === 'loc-691' && originLoc.id === 'loc-entrance') {
        existing = state.routes.find(r => r.id === 'route-691');
      }
      if (existing) {
        state.activeRouteId = existing.id;
        return existing;
      }

      const created = {
        id: `route-${originLoc.id}-${destLoc.id}-${Date.now()}`,
        originId: originLoc.id,
        destinationId: destLoc.id,
        icon: destLoc.icon || '📍',
        shortTitle: destLoc.label,
        name: `${originLoc.label} → ${destLoc.label}`,
        startLabel: originLoc.label,
        startColor: originLoc.color || '#10b981',
        targetRoomId: '',
        targetLabel: destLoc.label,
        endColor: destLoc.color || '#ef4444',
        points: buildOrthogonalPath({ x: originLoc.x, y: originLoc.y }, { x: destLoc.x, y: destLoc.y })
      };
      state.routes.push(created);
      state.activeRouteId = created.id;
      return created;
    }

export function buildDefaultRouteTo691() {
      return buildDemoHospitalRoutes()[0];
    }

export function getActiveRoute() {
      return state.routes.find(r => r.id === state.activeRouteId) || null;
    }

export function computeRouteDistance(points) {
      let total = 0;
      for (let i = 1; i < points.length; i++) {
        total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      }
      return total;
    }

export function formatWalkTime(rawDist) {
      const u = UNIT_META[state.unit] || UNIT_META.m;
      const meters = state.unit === 'ft'
        ? rawDist * 0.3048
        : state.unit === 'in'
          ? rawDist * 0.0254
          : rawDist * u.toMeters;
      // Average hospital walking pace ~1.1 m/s (~66 m/min)
      const seconds = Math.max(15, Math.round(meters / 1.1));
      if (seconds < 60) return `~${seconds}s walk`;
      const mins = Math.max(1, Math.round(seconds / 60));
      return `~${mins} min walk`;
    }

export function computeTurnDirections(route) {
      if (!route || route.points.length < 2) {
        return [{ icon: '•', text: 'Switch to Admin Path Editor and click "Draw on Plan".' }];
      }
      const pts = route.points;
      const steps = [];
      steps.push({ icon: '🟢', text: `Start at ${route.startLabel || 'WINDFANG CE.05.37'}` });

      for (let i = 1; i < pts.length; i++) {
        const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        if (segLen < 1e-4) continue;
        let turnLabel = 'Continue straight';
        let icon = '⬆️';
        if (i >= 2) {
          const v1x = pts[i - 1].x - pts[i - 2].x;
          const v1y = pts[i - 1].y - pts[i - 2].y;
          const v2x = pts[i].x - pts[i - 1].x;
          const v2y = pts[i].y - pts[i - 1].y;
          const cross = v1x * v2y - v1y * v2x;
          const dot = v1x * v2x + v1y * v2y;
          const angle = Math.atan2(cross, dot) * (180 / Math.PI);
          if (angle > 25) {
            turnLabel = 'Turn left';
            icon = '↰';
          } else if (angle < -25) {
            turnLabel = 'Turn right';
            icon = '↱';
          }
        }
        steps.push({
          icon,
          text: `${turnLabel} (${formatLength(segLen)})`
        });
      }

      steps.push({ icon: '🏁', text: `Arrive at ${route.targetLabel || '691 - Empfang 1'}` });
      return steps;
    }
