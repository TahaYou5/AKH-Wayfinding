// Cross-view refresh orchestration.
import { renderFloorPlan } from './render.js';
import { state } from './state.js';
import {
  activateTab,
  renderInspector,
  renderLayersList,
  renderRoomSchedule
} from './ui.js';
import { applyRoleVisibility, renderWayfindingUI } from './wayfinding.js';

export function selectRoom(roomId, switchToInspector = false) {
  state.selectedRoomId = roomId;
  renderFloorPlan();
  renderRoomSchedule();
  renderInspector();
  if (switchToInspector && roomId && state.appMode === 'admin') {
    activateTab('inspector');
  }
}

export function refreshAllUI() {
  applyRoleVisibility();
  renderFloorPlan();
  renderRoomSchedule();
  renderWayfindingUI();
  renderInspector();
  renderLayersList();
}
