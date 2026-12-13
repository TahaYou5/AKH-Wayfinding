// Decoding and loading the embedded gzip DXF payload.
import { loadDxfContent, showToast } from './files.js';

// DXF exports are not consistent: modern Revit output is UTF-8 while older
// files still use the Windows code page. Probe strictly for UTF-8 first so
// umlauts and m² survive, then fall back to windows-1252.
export function decodeDxfBytes(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function loadEmbeddedDxf() {
      const payload = document.getElementById('embedded-dxf-data').textContent.trim();
      if (!payload) {
        showToast('The embedded floor plan is missing.', 'error');
        return;
      }
      if (typeof DecompressionStream !== 'function') {
        showToast('This browser cannot open the compressed embedded floor plan.', 'error');
        return;
      }
      try {
        const compressedBytes = Uint8Array.from(atob(payload), character => character.charCodeAt(0));
        const decompressedStream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        const decompressedBytes = await new Response(decompressedStream).arrayBuffer();
        const dxfText = decodeDxfBytes(new Uint8Array(decompressedBytes));
        loadDxfContent(dxfText, 'AKH12-26 0.dxf');
      } catch (error) {
        console.error(error);
        showToast(`Could not load embedded floor plan: ${error.message}`, 'error');
      }
    }
