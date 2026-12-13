// Polygon and bounds geometry helpers.
import { state } from './state.js';

/**
     * ============================================================================
     * 3. SPATIAL GEOMETRY & REVIT ROOM-TO-TAG MATCHING ENGINE
     * ============================================================================
     */
    export function isPolygonClosed(vertices, explicitClosedFlag) {
      if (!vertices || vertices.length < 3) return false;
      if (explicitClosedFlag) return true;
      const first = vertices[0];
      const last = vertices[vertices.length - 1];
      return Math.hypot(first.x - last.x, first.y - last.y) < 1e-4;
    }

export function normalizeVertices(vertices) {
      if (vertices.length < 2) return vertices;
      const pts = vertices.map(v => ({ x: v.x, y: v.y }));
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-4) {
        pts.pop();
      }
      return pts;
    }

export function computePolygonMetrics(pts) {
      let signedArea2 = 0;
      let perimeter = 0;
      let cx = 0;
      let cy = 0;
      const n = pts.length;

      for (let i = 0; i < n; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % n];
        const cross = p0.x * p1.y - p1.x * p0.y;
        signedArea2 += cross;
        cx += (p0.x + p1.x) * cross;
        cy += (p0.y + p1.y) * cross;
        perimeter += Math.hypot(p1.x - p0.x, p1.y - p0.y);
      }

      const area = Math.abs(signedArea2) / 2;
      let centroid;
      if (Math.abs(signedArea2) > 1e-7) {
        centroid = { x: cx / (3 * signedArea2), y: cy / (3 * signedArea2) };
      } else {
        const avgX = pts.reduce((s, p) => s + p.x, 0) / n;
        const avgY = pts.reduce((s, p) => s + p.y, 0) / n;
        centroid = { x: avgX, y: avgY };
      }

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }

      return { area, perimeter, centroid, bbox: { minX, minY, maxX, maxY } };
    }

export function pointInPolygon(pt, polygon) {
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
          (pt.x < ((xj - xi) * (pt.y - yi)) / ((yj - yi) || 1e-12) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }

/**
     * ============================================================================
     * 4. RENDERING: CAD FLOOR PLAN, UNIFIED COLOR LEGEND, LABELS & WAYFINDING
     * ============================================================================
     */
    export function computeOverallBounds() {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const expand = (x, y) => {
        if (Number.isFinite(x) && Number.isFinite(y)) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      };

      for (const e of state.entities) {
        if (e.vertices && e.vertices.length) {
          for (const v of e.vertices) expand(v.x, v.y);
        } else if (e.type === 'LINE') {
          expand(e.x, e.y);
          expand(e.x2, e.y2);
        } else if (e.type === 'CIRCLE' || e.type === 'ARC') {
          const r = e.radius || 0;
          expand(e.x - r, e.y - r);
          expand(e.x + r, e.y + r);
        } else if (e.x !== undefined && e.y !== undefined) {
          expand(e.x, e.y);
        }
      }

      if (!Number.isFinite(minX)) {
        state.bounds = { minX: 0, minY: 0, maxX: 100, maxY: 100 };
      } else {
        state.bounds = { minX, minY, maxX, maxY };
      }
    }

export function arcToSvgPath(cx, cy, r, startDeg, endDeg) {
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = -(cy + r * Math.sin(startRad));
      const x2 = cx + r * Math.cos(endRad);
      const y2 = -(cy + r * Math.sin(endRad));
      let diff = endDeg - startDeg;
      while (diff < 0) diff += 360;
      const largeArc = diff > 180 ? 1 : 0;
      return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 0 ${x2} ${y2}`;
    }
