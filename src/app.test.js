// Unit tests for the AKH wayfinding modules.
//
// The production modules were originally a single browser script. A few of them
// touch the DOM at import time (event wiring and cached element lookups), so we
// install a minimal DOM stub before importing anything. Every module is imported
// here so the whole module graph is exercised.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

function createElement(id = '') {
  const classes = new Set();
  return {
    id,
    value: '',
    checked: false,
    textContent: '',
    innerHTML: '',
    dataset: {},
    style: {},
    options: [],
    files: [],
    children: [],
    childNodes: [],
    firstChild: null,
    lastChild: null,
    parentNode: null,
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        const on = force === undefined ? !classes.has(name) : force;
        if (on) classes.add(name);
        else classes.delete(name);
        return on;
      },
      contains: (name) => classes.has(name),
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    appendChild(child) { this.children.push(child); return child; },
    removeChild() {},
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    querySelector() { return createElement(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; },
    insertAdjacentHTML() {},
    cloneNode() { return createElement(id); },
    closest() { return null; },
    focus() {},
    blur() {},
    click() {},
    getContext() { return null; },
  };
}

function installDomStub() {
  const byId = new Map();
  const documentStub = {
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, createElement(id));
      return byId.get(id);
    },
    querySelector() { return createElement(); },
    querySelectorAll() { return []; },
    createElement() { return createElement(); },
    createElementNS() { return createElement(); },
    addEventListener() {},
    removeEventListener() {},
    body: createElement('body'),
    documentElement: createElement('html'),
    currentScript: null,
  };
  globalThis.document = documentStub;
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  };
  const define = (name, value) => {
    try {
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    } catch {
      /* ignore read-only globals such as navigator */
    }
  };
  define('navigator', { userAgent: 'node-test' });
  define('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
}

installDomStub();

const config = await import('./config.js');
const stateMod = await import('./state.js');
const dxf = await import('./dxf.js');
const geometry = await import('./geometry.js');
const rooms = await import('./rooms.js');
const render = await import('./render.js');
const routing = await import('./routing.js');
const wayfinding = await import('./wayfinding.js');
const viewport = await import('./viewport.js');
const ui = await import('./ui.js');
const format = await import('./format.js');
const refresh = await import('./refresh.js');
const files = await import('./files.js');
const embedded = await import('./embedded.js');
const storage = await import('./storage.js');
await import('./interactions.js');
await import('./controls.js');
await import('./wayfinding-events.js');

const { state, els } = stateMod;

// ---------------------------------------------------------------------------
// config
// ---------------------------------------------------------------------------
test('config exposes unit conversion metadata', () => {
  assert.equal(config.UNIT_META.m.toMeters, 1);
  assert.equal(config.UNIT_META.mm.toMeters, 0.001);
  assert.equal(config.UNIT_META.ft.toMeters, 0.3048);
  assert.ok(config.HOSPITAL_GREY_PALETTE.length >= 5);
  assert.match(config.CORRIDOR_WHITE, /^#[0-9a-f]{6}$/i);
});

// ---------------------------------------------------------------------------
// dxf parser
// ---------------------------------------------------------------------------
const LINE_DXF = [
  '0', 'SECTION', '2', 'ENTITIES',
  '0', 'LINE', '8', 'WALLS', '10', '0', '20', '0', '11', '10', '21', '10',
  '0', 'ENDSEC', '0', 'EOF',
].join('\n');

test('parseDXF extracts LINE entities with endpoints and layer', () => {
  const entities = dxf.parseDXF(LINE_DXF);
  const line = entities.find((e) => e.type === 'LINE');
  assert.ok(line, 'expected a LINE entity');
  assert.equal(line.layer, 'WALLS');
  assert.equal(line.x, 0);
  assert.equal(line.x2, 10);
  assert.equal(line.y2, 10);
});

const POLY_DXF = [
  '0', 'SECTION', '2', 'ENTITIES',
  '0', 'LWPOLYLINE', '8', 'ROOMS', '70', '1',
  '10', '0', '20', '0',
  '10', '10', '20', '0',
  '10', '10', '20', '10',
  '10', '0', '20', '10',
  '0', 'ENDSEC', '0', 'EOF',
].join('\n');

test('parseDXF collects LWPOLYLINE vertices and closed flag', () => {
  const entities = dxf.parseDXF(POLY_DXF);
  const poly = entities.find((e) => e.type === 'LWPOLYLINE');
  assert.ok(poly, 'expected an LWPOLYLINE entity');
  assert.equal(poly.vertices.length, 4);
  assert.deepEqual(poly.vertices[1], { x: 10, y: 0, bulge: 0 });
  assert.equal(poly.closed, true);
});

test('detectDxfUnit reads $INSUNITS and falls back to null', () => {
  const mm = '9\n$INSUNITS\n70\n4\n';
  const m = '9\n$INSUNITS\n70\n6\n';
  assert.equal(dxf.detectDxfUnit(mm), 'mm');
  assert.equal(dxf.detectDxfUnit(m), 'm');
  assert.equal(dxf.detectDxfUnit('nothing here'), null);
});

test('cleanDxfText strips MTEXT formatting codes', () => {
  assert.equal(dxf.cleanDxfText('{\\fArial|b0;101\\POffice}'), '101\nOffice');
  assert.equal(dxf.cleanDxfText(''), '');
});

// ---------------------------------------------------------------------------
// geometry
// ---------------------------------------------------------------------------
const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

test('computePolygonMetrics derives area, perimeter, centroid and bbox', () => {
  const m = geometry.computePolygonMetrics(square);
  assert.equal(m.area, 100);
  assert.equal(m.perimeter, 40);
  assert.deepEqual(m.centroid, { x: 5, y: 5 });
  assert.deepEqual(m.bbox, { minX: 0, minY: 0, maxX: 10, maxY: 10 });
});

test('pointInPolygon classifies interior and exterior points', () => {
  assert.equal(geometry.pointInPolygon({ x: 5, y: 5 }, square), true);
  assert.equal(geometry.pointInPolygon({ x: 15, y: 5 }, square), false);
});

test('isPolygonClosed honours flags and coincident endpoints', () => {
  const open = square.map((p) => ({ ...p }));
  assert.equal(geometry.isPolygonClosed(open, false), false);
  assert.equal(geometry.isPolygonClosed(open, true), true);
  const closed = [...open, { x: 0, y: 0 }];
  assert.equal(geometry.isPolygonClosed(closed, false), true);
});

test('normalizeVertices drops the duplicated closing vertex', () => {
  const closed = [...square, { x: 0, y: 0 }];
  const normalized = geometry.normalizeVertices(closed);
  assert.equal(normalized.length, 4);
  assert.deepEqual(normalized[0], { x: 0, y: 0 });
});

test('computeOverallBounds spans all entities and stores state.bounds', () => {
  const previousEntities = state.entities;
  const previousBounds = state.bounds;
  state.entities = [
    { vertices: [{ x: -2, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 6 }] },
    { type: 'LINE', x: 8, y: -3, x2: 10, y2: 2 },
  ];
  try {
    geometry.computeOverallBounds();
    assert.equal(state.bounds.minX, -2);
    assert.equal(state.bounds.minY, -3);
    assert.equal(state.bounds.maxX, 10);
    assert.equal(state.bounds.maxY, 6);
  } finally {
    state.entities = previousEntities;
    state.bounds = previousBounds;
  }
});

test('arcToSvgPath flips the Y axis and chooses the arc size', () => {
  const path = geometry.arcToSvgPath(0, 0, 10, 0, 90);
  assert.match(path, /^M 10 0 A 10 10 0 0 0 /);
  assert.match(path, / -10$/);
  const large = geometry.arcToSvgPath(0, 0, 10, 0, 270);
  assert.match(large, /A 10 10 0 1 0 /);
});

// ---------------------------------------------------------------------------
// rooms
// ---------------------------------------------------------------------------
test('assignUnifiedRoomColors groups rooms by name and supports corridors', () => {
  state.roomNameColorMap = {};
  const roomsList = [
    { name: 'Office A' },
    { name: 'Office A' },
    { name: 'Corridor 1' },
  ];
  rooms.assignUnifiedRoomColors(roomsList);
  assert.equal(roomsList[0].color, roomsList[1].color);
  assert.ok(roomsList[0].color);
  assert.equal(roomsList[2].color, config.CORRIDOR_WHITE);
  assert.ok('office a' in state.roomNameColorMap);
  assert.equal(roomsList[0].groupKey, 'office a');
});

// ---------------------------------------------------------------------------
// routing
// ---------------------------------------------------------------------------
test('computeRouteDistance sums segment lengths', () => {
  const distance = routing.computeRouteDistance([
    { x: 0, y: 0 },
    { x: 3, y: 4 },
    { x: 3, y: 14 },
  ]);
  assert.equal(distance, 15);
});

test('buildOrthogonalPath returns a four-point elbow', () => {
  const path = routing.buildOrthogonalPath({ x: 0, y: 0 }, { x: 10, y: 20 });
  assert.equal(path.length, 4);
  assert.deepEqual(path[0], { x: 0, y: 0 });
  assert.deepEqual(path[3], { x: 10, y: 20 });
  assert.equal(path[1].y, 10);
});

test('computeTurnDirections describes start and turns', () => {
  const route = {
    startLabel: 'Entrance',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 10, y: 10 },
    ],
  };
  const steps = routing.computeTurnDirections(route);
  assert.match(steps[0].text, /Start at Entrance/);
  assert.ok(steps.length >= 3);
  assert.ok(steps.some((s) => /Turn (left|right)/.test(s.text)));
  const empty = routing.computeTurnDirections({ points: [] });
  assert.match(empty[0].text, /Admin Path Editor/);
});

test('formatWalkTime converts units into a human readable duration', () => {
  state.unit = 'm';
  assert.match(routing.formatWalkTime(110), /min walk/);
  assert.match(routing.formatWalkTime(5), /s walk/);
  state.unit = 'ft';
  assert.match(routing.formatWalkTime(1000), /min walk/);
  state.unit = 'm';
});

// ---------------------------------------------------------------------------
// formatting / rendering helpers
// ---------------------------------------------------------------------------
test('formatArea and formatLength respect the active unit', () => {
  state.unit = 'm';
  assert.equal(format.formatArea(100), '100.00 m²');
  assert.equal(format.formatLength(5), '5.00 m');
  state.unit = 'ft';
  assert.equal(format.formatArea(100), '100.00 ft²');
  assert.equal(format.formatLength(12), '12.00 ft');
  state.unit = 'm';
});

test('escapeHtml neutralises markup characters', () => {
  assert.equal(format.escapeHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  assert.equal(format.escapeHtml('plain'), 'plain');
});

test('detectBestRoomLayer prefers room keyword layers', () => {
  const layers = {
    'A-WALL': { polyCount: 40 },
    'A-AREA': { polyCount: 5 },
    'A-DOOR': { polyCount: 12 }
  };
  assert.equal(rooms.detectBestRoomLayer(layers), 'A-AREA');
  assert.equal(rooms.detectBestRoomLayer({}), '0');
});

test('decodeDxfBytes prefers UTF-8 and falls back to windows-1252', () => {
  const utf8 = new TextEncoder().encode('Ergänzung Büro m²');
  assert.equal(embedded.decodeDxfBytes(utf8), 'Ergänzung Büro m²');
  const cp1252 = Uint8Array.from([0x45, 0x72, 0x67, 0xe4, 0x6e, 0x7a, 0x75, 0x6e, 0x67]);
  assert.equal(embedded.decodeDxfBytes(cp1252), 'Ergänzung');
});

test('embedded floor plan payload decodes labels without mojibake', () => {
  const html = readFileSync(new URL('../AKH Wayfinding-Embedded Floor Plan1.html', import.meta.url), 'utf8');
  const match = html.match(/id="embedded-dxf-data"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(match, 'expected the embedded DXF payload');
  const text = embedded.decodeDxfBytes(new Uint8Array(gunzipSync(Buffer.from(match[1].trim(), 'base64'))));
  assert.match(text, /Ergänzung/);
  assert.match(text, /Büro/);
  assert.match(text, /m²/);
  assert.doesNotMatch(text, /BÃ¼ro|mÂ²|ErgÃ¤nzung/);
});

test('renderRoomSchedule emits native buttons with accessible route labels', () => {
  state.rooms = [{
    id: 'r1',
    number: '101',
    name: 'Test',
    layer: 'A-AREA',
    bbox: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
    centroid: { x: 0.5, y: 0.5 },
    vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
    color: '#ffffff',
    area: 1,
    perimeter: 4,
    department: '',
    rawTags: []
  }];
  state.appMode = 'user';
  state.searchQuery = '';
  state.selectedRoomId = 'r1';
  ui.renderRoomSchedule();
  const html = els.roomList.innerHTML;
  assert.match(html, /<button type="button" data-select-room="r1" aria-pressed="true"/);
  assert.match(html, /aria-label="Route to 101 Test"/);
  assert.equal((html.match(/<button/g) || []).length, 2);
  state.rooms = [];
  state.selectedRoomId = null;
});

test('visitor route stays hidden until a start is confirmed', () => {
  const previous = {
    entities: state.entities,
    routes: state.routes,
    activeRouteId: state.activeRouteId,
    routeStarted: state.routeStarted
  };
  state.entities = [{ type: 'LINE', layer: 'A-WALL', x: 0, y: 0, x2: 1, y2: 1 }];
  state.routes = [{
    id: 'route-test',
    name: 'Entrance → Reception',
    startLabel: 'Entrance',
    targetLabel: 'Reception',
    points: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }]
  }];
  state.activeRouteId = 'route-test';
  state.appMode = 'user';
  try {
    state.routeStarted = false;
    wayfinding.renderWayfindingPath();
    assert.equal(els.layerWayfinding.innerHTML, '');
    assert.equal(document.getElementById('route-status').textContent, '');

    state.routeStarted = true;
    wayfinding.renderWayfindingPath();
    assert.match(els.layerWayfinding.innerHTML, /<polyline/);
    assert.match(document.getElementById('route-status').textContent, /Route ready from Entrance to Reception/);
  } finally {
    state.entities = previous.entities;
    state.routes = previous.routes;
    state.activeRouteId = previous.activeRouteId;
    state.routeStarted = previous.routeStarted;
    els.layerWayfinding.innerHTML = '';
  }
});

test('selectRoom updates selection and refreshAllUI runs', () => {
  state.rooms = [{
    id: 'r1',
    number: '101',
    name: 'Test',
    layer: 'A-AREA',
    bbox: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
    centroid: { x: 0.5, y: 0.5 },
    vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
    color: '#ffffff',
    area: 1,
    perimeter: 4,
    department: '',
    rawTags: []
  }];
  state.layers = { 'A-AREA': { visible: true, count: 1, polyCount: 1 } };
  state.selectedRoomId = null;
  refresh.selectRoom('r1');
  assert.equal(state.selectedRoomId, 'r1');
  assert.doesNotThrow(() => refresh.refreshAllUI());
  state.rooms = [];
  state.selectedRoomId = null;
});

// ---------------------------------------------------------------------------
// rendering
// ---------------------------------------------------------------------------
test('renderFloorPlan draws room polygons and respects layer visibility', () => {
  state.entities = [{ type: 'LINE', layer: 'A-WALL', x: 0, y: 0, x2: 5, y2: 5 }];
  state.layers = {
    'A-WALL': { visible: true, count: 1, polyCount: 0 },
    'A-AREA': { visible: true, count: 1, polyCount: 1 }
  };
  state.rooms = [{
    id: 'r1',
    number: '101',
    name: 'Test',
    layer: 'A-AREA',
    bbox: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
    centroid: { x: 0.5, y: 0.5 },
    vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
    color: '#ffffff'
  }];
  state.bounds = { minX: 0, minY: 0, maxX: 5, maxY: 5 };
  state.selectedRoomId = null;
  render.renderFloorPlan();
  assert.match(els.layerRooms.innerHTML, /data-room-id="r1"/);
  assert.doesNotMatch(els.layerRooms.innerHTML, /<line /);

  state.layers['A-AREA'].visible = false;
  render.renderFloorPlan();
  assert.equal(els.layerRooms.innerHTML, '');

  state.entities = [];
  state.rooms = [];
  state.layers = {};
});

// ---------------------------------------------------------------------------
// module surface smoke checks
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// staff route persistence
// ---------------------------------------------------------------------------
test('normalizeWayfindingData rejects malformed data and keeps valid routes', () => {
  const data = storage.normalizeWayfindingData({
    version: 1,
    fileName: 'AKH12-26 0.dxf',
    activeRouteId: 'route-a',
    locations: [
      { id: 'loc-a', icon: '🚪', label: 'Entrance', role: 'origin', x: 0, y: 0, color: '#10b981' },
      { id: 'bad', label: 'Broken', x: 'nope', y: 0 }
    ],
    routes: [
      { id: 'route-a', name: 'Entrance → Reception', points: [{ x: 0, y: 0 }, { x: 5, y: 5 }] },
      { id: 'route-bad', name: 'No points', points: [] }
    ]
  });
  assert.ok(data);
  assert.equal(data.locations.length, 1);
  assert.equal(data.routes.length, 1);
  assert.equal(data.routes[0].startLabel, 'Entrance');
  assert.equal(data.activeRouteId, 'route-a');
  assert.equal(storage.normalizeWayfindingData({ locations: [], routes: [] }), null);
});

test('applyWayfindingData restores staff edits without preloading a visitor route', () => {
  const previous = {
    locations: state.locations,
    routes: state.routes,
    activeRouteId: state.activeRouteId,
    selectedOriginId: state.selectedOriginId,
    selectedDestinationId: state.selectedDestinationId,
    routeStarted: state.routeStarted
  };
  try {
    const applied = storage.applyWayfindingData({
      locations: [
        { id: 'loc-entrance', icon: '🚪', label: 'Entrance', role: 'origin', x: 0, y: 0, color: '#10b981' },
        { id: 'loc-reception', icon: '🏥', label: 'Reception', role: 'destination', x: 10, y: 10, color: '#ef4444' }
      ],
      routes: [
        { id: 'route-saved', name: 'Entrance → Reception', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }
      ],
      activeRouteId: 'route-saved'
    });
    assert.equal(applied, true);
    assert.equal(state.routes[0].id, 'route-saved');
    assert.equal(state.activeRouteId, 'route-saved');
    assert.equal(state.routeStarted, false);
    assert.equal(state.selectedOriginId, null);
    assert.equal(state.selectedDestinationId, 'loc-reception');
  } finally {
    Object.assign(state, previous);
  }
});

test('public modules export their expected entry points', () => {
  assert.equal(typeof wayfinding.renderWayfindingPath, 'function');
  assert.equal(typeof wayfinding.setAppMode, 'function');
  assert.equal(typeof viewport.fitViewToBounds, 'function');
  assert.equal(typeof files.loadDxfContent, 'function');
  assert.equal(typeof embedded.loadEmbeddedDxf, 'function');
  assert.equal(typeof ui.renderRoomSchedule, 'function');
  assert.equal(typeof rooms.extractAndMatchRooms, 'function');
  assert.equal(typeof storage.saveWayfindingData, 'function');
  assert.equal(typeof storage.exportWayfindingData, 'function');
});
