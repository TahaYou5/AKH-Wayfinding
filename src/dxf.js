// ASCII DXF parsing and unit detection.
/**
     * ============================================================================
     * 2. ASCII DXF PARSER (HANDLES REVIT LWPOLYLINE, POLYLINE, LINE, ARC, CIRCLE, TEXT, MTEXT)
     * ============================================================================
     */
    export function parseDXF(dxfText) {
      const rawLines = dxfText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
      const pairs = [];
      for (let i = 0; i + 1 < rawLines.length; i += 2) {
        const code = parseInt(rawLines[i].trim(), 10);
        const value = rawLines[i + 1].trim();
        if (!Number.isNaN(code)) {
          pairs.push({ code, value });
        }
      }

      const entities = [];
      let inEntities = false;
      let current = null;
      let activePolyline = null;
      let tempVertex = null;

      const finalizeEntity = () => {
        if (!current) return;
        if (current.type === 'LWPOLYLINE' && tempVertex && tempVertex.x !== undefined && tempVertex.y !== undefined) {
          current.vertices.push(tempVertex);
          tempVertex = null;
        }
        if (current.type === 'POLYLINE') {
          activePolyline = current;
          entities.push(current);
        } else if (current.type === 'VERTEX' && activePolyline) {
          if (current.x !== undefined && current.y !== undefined) {
            activePolyline.vertices.push({ x: current.x, y: current.y, bulge: current.bulge || 0 });
          }
        } else if (current.type === 'SEQEND') {
          activePolyline = null;
        } else {
          entities.push(current);
        }
        current = null;
      };

      for (let i = 0; i < pairs.length; i++) {
        const { code, value } = pairs[i];

        if (code === 0 && value === 'SECTION') {
          const next = pairs[i + 1];
          if (next && next.code === 2 && next.value === 'ENTITIES') {
            inEntities = true;
            i++;
            continue;
          }
        }

        if (inEntities && code === 0 && value === 'ENDSEC') {
          finalizeEntity();
          inEntities = false;
          break;
        }

        if (!inEntities) continue;

        if (code === 0) {
          finalizeEntity();
          current = {
            type: value,
            layer: '0',
            colorNumber: 256,
            vertices: [],
            closed: false
          };
          continue;
        }

        if (!current) continue;

        switch (code) {
          case 8:
            current.layer = value || '0';
            break;
          case 62:
            current.colorNumber = parseInt(value, 10);
            break;
          case 70: {
            const flag = parseInt(value, 10);
            current.flags = flag;
            if ((flag & 1) === 1) current.closed = true;
            break;
          }
          case 10:
            if (current.type === 'LWPOLYLINE') {
              if (tempVertex && tempVertex.x !== undefined && tempVertex.y !== undefined) {
                current.vertices.push(tempVertex);
              }
              tempVertex = { x: parseFloat(value), y: 0, bulge: 0 };
            } else {
              current.x = parseFloat(value);
            }
            break;
          case 20:
            if (current.type === 'LWPOLYLINE' && tempVertex) {
              tempVertex.y = parseFloat(value);
            } else {
              current.y = parseFloat(value);
            }
            break;
          case 42:
            if (current.type === 'LWPOLYLINE' && tempVertex) {
              tempVertex.bulge = parseFloat(value);
            } else {
              current.bulge = parseFloat(value);
            }
            break;
          case 11:
            current.x2 = parseFloat(value);
            break;
          case 21:
            current.y2 = parseFloat(value);
            break;
          case 40:
            current.radius = parseFloat(value);
            current.height = parseFloat(value);
            break;
          case 50:
            current.startAngle = parseFloat(value);
            break;
          case 51:
            current.endAngle = parseFloat(value);
            break;
          case 1:
            current.text = (current.text || '') + value;
            break;
          case 3:
            current.text = (current.text || '') + value;
            break;
        }
      }

      return entities;
    }

/**
     * Clean Revit MTEXT formatting codes (e.g., {\fArial|b0|i0;101\POffice})
     */
    export function cleanDxfText(raw) {
      if (!raw) return '';
      return raw
        .replace(/\\P/gi, '\n')
        .replace(/\\[A-Za-z][^;]*;/g, '')
        .replace(/[{}]/g, '')
        .trim();
    }

export function detectDxfUnit(dxfText) {
      const lines = dxfText.split(/\r\n|\n|\r/);
      for (let i = 0; i + 3 < lines.length; i++) {
        if (
          parseInt(lines[i].trim(), 10) === 9 &&
          lines[i + 1].trim().toUpperCase() === '$INSUNITS' &&
          parseInt(lines[i + 2].trim(), 10) === 70
        ) {
          const unitCode = parseInt(lines[i + 3].trim(), 10);
          const unitsByCode = { 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm' };
          return unitsByCode[unitCode] || null;
        }
      }
      return null;
    }
