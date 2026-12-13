// Pan/zoom viewport transforms and fitting.
import { els, state } from './state.js';
import { renderWayfindingPath } from './wayfinding.js';

/**
     * ============================================================================
     * 6. PAN, ZOOM & VIEWPORT TRANSFORMATIONS
     * ============================================================================
     */
    export function applyViewportTransform() {
      const { x, y, scale } = state.transform;
      els.viewportTransform.setAttribute('transform', `translate(${x}, ${y}) scale(${scale})`);
      els.zoomLevel.textContent = `${Math.round(scale * 100)}%`;
      renderWayfindingPath();
    }

export function fitViewToBounds(customBounds = null) {
      const rect = els.planSvg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const b = customBounds || {
        minX: state.bounds.minX,
        minY: -state.bounds.maxY,
        maxX: state.bounds.maxX,
        maxY: -state.bounds.minY
      };

      const contentW = Math.max(1e-3, b.maxX - b.minX);
      const contentH = Math.max(1e-3, b.maxY - b.minY);
      const pad = 48;
      const availW = Math.max(80, rect.width - pad * 2);
      const availH = Math.max(80, rect.height - pad * 2);

      const scale = Math.min(availW / contentW, availH / contentH);
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;

      state.transform.scale = scale;
      state.transform.x = rect.width / 2 - cx * scale;
      state.transform.y = rect.height / 2 - cy * scale;
      applyViewportTransform();
    }

export function zoomAtPoint(factor, clientX, clientY) {
      const rect = els.planSvg.getBoundingClientRect();
      const mouseX = clientX - rect.left;
      const mouseY = clientY - rect.top;

      const prevScale = state.transform.scale;
      const nextScale = Math.min(Math.max(prevScale * factor, 0.02), 5000);
      const ratio = nextScale / prevScale;

      state.transform.x = mouseX - (mouseX - state.transform.x) * ratio;
      state.transform.y = mouseY - (mouseY - state.transform.y) * ratio;
      state.transform.scale = nextScale;
      applyViewportTransform();
    }
