// Mutable application state and cached DOM element references.
export const state = {
      fileName: '',
      entities: [],
      layers: {},            // { layerName: { visible: true, count: 0, polyCount: 0, color: '#...' } }
      rooms: [],             // Extracted & matched room objects
      unit: 'm',
      selectedRoomId: null,
      roomNameColorMap: {},  // { normalizedRoomName: '#hex' }
      searchQuery: '',
      appMode: 'user',       // 'user' | 'admin'
      isDrawingPath: false,
      isPickingLocation: false,
      addLocationOnPick: false,
      draggingWaypointIdx: null,
      locations: [],
      selectedOriginId: null,
      selectedDestinationId: null,
      routeStarted: false,
      staffDataLoaded: false,
      routes: [],
      activeRouteId: null,
      bounds: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
      transform: { x: 0, y: 0, scale: 1 },
      isPanning: false,
      didDrag: false,
      panStart: { x: 0, y: 0 }
    };

// Cached DOM references
    export const els = {
      activeFileLabel: document.getElementById('active-file-label'),
      planSvg: document.getElementById('plan-svg'),
      viewportTransform: document.getElementById('viewport-transform'),
      layerRooms: document.getElementById('layer-rooms'),
      layerWayfinding: document.getElementById('layer-wayfinding'),
      canvasControls: document.getElementById('canvas-controls'),
      roomSearch: document.getElementById('room-search'),
      roomList: document.getElementById('room-list'),
      layersList: document.getElementById('layers-list'),
      tooltip: document.getElementById('room-tooltip'),
      tooltipSwatch: document.getElementById('tooltip-swatch'),
      tooltipNumber: document.getElementById('tooltip-number'),
      tooltipTitle: document.getElementById('tooltip-title'),
      tooltipMeta: document.getElementById('tooltip-meta'),
      cursorCoords: document.getElementById('cursor-coords'),
      zoomLevel: document.getElementById('zoom-level'),
      sidebar: document.getElementById('sidebar')
    };
