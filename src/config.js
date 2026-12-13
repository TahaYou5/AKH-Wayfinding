// Static configuration constants and palettes.
/**
     * ============================================================================
     * 1. APPLICATION STATE & CONFIGURATION (HOSPITAL WAYFINDING THEME)
     * ============================================================================
     */
    export const HOSPITAL_GREY_PALETTE = [
      '#94a3b8', '#64748b', '#78716c', '#a1a1aa', '#71717a',
      '#6b7280', '#9ca3af', '#8b949e', '#7c8594', '#a8a29e'
    ];

export const CORRIDOR_WHITE = '#ffffff';

export const UNIT_META = {
      m:  { label: 'm',  areaLabel: 'm²',  toMeters: 1 },
      mm: { label: 'mm', areaLabel: 'm²',  toMeters: 0.001 },
      cm: { label: 'cm', areaLabel: 'm²',  toMeters: 0.01 },
      ft: { label: 'ft', areaLabel: 'ft²', toMeters: 0.3048 },
      in: { label: 'in', areaLabel: 'ft²', toMeters: 0.0254 }
    };
