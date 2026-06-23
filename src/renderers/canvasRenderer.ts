/**
 * Canvas rendering engine.
 * Renders all whiteboard elements using HTML5 Canvas + roughjs for sketch style.
 * Also renders selection UI (handles, bounding boxes).
 */
import rough from 'roughjs';
import { RoughCanvas } from 'roughjs/bin/canvas';
import { WhiteboardElement, Camera, Point } from '../types';
import { getElementCenter, rotatePoint, getBoundingBox } from '../utils';
import getStroke from 'perfect-freehand';

/** Main render function – clears and redraws everything */
export function renderScene(
  canvas: HTMLCanvasElement,
  elements: WhiteboardElement[],
  camera: Camera,
  selectedIds: Set<string>,
  selectionRect: { x: number; y: number; w: number; h: number } | null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  // Set canvas resolution
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw grid dots
  drawGrid(ctx, camera, width, height, dpr);

  // Apply camera transform
  ctx.setTransform(dpr * camera.zoom, 0, 0, dpr * camera.zoom, dpr * camera.x, dpr * camera.y);

  const rc = rough.canvas(canvas);

  // Draw elements
  for (const el of elements) {
    drawElement(ctx, rc, el);
  }

  // Draw selection UI
  const selectedElements = elements.filter(el => selectedIds.has(el.id));
  if (selectedElements.length > 0) {
    drawSelectionBoxes(ctx, selectedElements, camera, dpr);
  }

  // Draw selection rectangle (rubber band)
  if (selectionRect) {
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 1 / camera.zoom;
    ctx.fillStyle = 'rgba(74, 144, 217, 0.1)';
    ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
    ctx.strokeRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
  }
}

/** Draw subtle grid dots */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  width: number,
  height: number,
  dpr: number,
): void {
  const gridSize = 20;
  const zoom = camera.zoom;

  if (zoom < 0.3) return; // Don't draw grid at very low zoom

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const offsetX = camera.x % (gridSize * zoom);
  const offsetY = camera.y % (gridSize * zoom);

  ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.15, zoom * 0.15)})`;

  for (let x = offsetX; x < width; x += gridSize * zoom) {
    for (let y = offsetY; y < height; y += gridSize * zoom) {
      ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
    }
  }
}

/** Draw a single element */
function drawElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: WhiteboardElement,
): void {
  ctx.save();
  ctx.globalAlpha = el.style.opacity;

  // Apply rotation
  if (el.angle !== 0) {
    const center = getElementCenter(el);
    ctx.translate(center.x, center.y);
    ctx.rotate(el.angle);
    ctx.translate(-center.x, -center.y);
  }

  const roughOpts = {
    seed: el.seed,
    stroke: el.style.strokeColor,
    strokeWidth: el.style.strokeWidth,
    roughness: el.style.roughness,
    fill: el.style.fillColor === 'transparent' ? undefined : el.style.fillColor,
    fillStyle: el.style.fillStyle === 'none' ? undefined : el.style.fillStyle as any,
    strokeLineDash:
      el.style.strokeStyle === 'dashed'
        ? [12, 8]
        : el.style.strokeStyle === 'dotted'
          ? [3, 6]
          : undefined,
  };

  switch (el.type) {
    case 'rectangle':
      rc.rectangle(el.x, el.y, el.width, el.height, roughOpts);
      break;

    case 'ellipse':
      rc.ellipse(
        el.x + el.width / 2,
        el.y + el.height / 2,
        Math.abs(el.width),
        Math.abs(el.height),
        roughOpts,
      );
      break;

    case 'diamond': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const hw = el.width / 2;
      const hh = el.height / 2;
      rc.polygon(
        [
          [cx, cy - hh],
          [cx + hw, cy],
          [cx, cy + hh],
          [cx - hw, cy],
        ],
        roughOpts,
      );
      break;
    }

    case 'line': {
      if (el.points && el.points.length >= 2) {
        for (let i = 0; i < el.points.length - 1; i++) {
          rc.line(
            el.x + el.points[i].x,
            el.y + el.points[i].y,
            el.x + el.points[i + 1].x,
            el.y + el.points[i + 1].y,
            roughOpts,
          );
        }
      }
      break;
    }

    case 'arrow': {
      if (el.points && el.points.length >= 2) {
        // Draw line segments
        for (let i = 0; i < el.points.length - 1; i++) {
          rc.line(
            el.x + el.points[i].x,
            el.y + el.points[i].y,
            el.x + el.points[i + 1].x,
            el.y + el.points[i + 1].y,
            roughOpts,
          );
        }
        // Draw arrowhead
        const lastIdx = el.points.length - 1;
        const endX = el.x + el.points[lastIdx].x;
        const endY = el.y + el.points[lastIdx].y;
        const prevX = el.x + el.points[lastIdx - 1].x;
        const prevY = el.y + el.points[lastIdx - 1].y;
        const angle = Math.atan2(endY - prevY, endX - prevX);
        const arrowLen = 15;
        const arrowAngle = Math.PI / 6;
        rc.line(
          endX,
          endY,
          endX - arrowLen * Math.cos(angle - arrowAngle),
          endY - arrowLen * Math.sin(angle - arrowAngle),
          roughOpts,
        );
        rc.line(
          endX,
          endY,
          endX - arrowLen * Math.cos(angle + arrowAngle),
          endY - arrowLen * Math.sin(angle + arrowAngle),
          roughOpts,
        );
      }
      break;
    }

    case 'pencil': {
      if (el.points && el.points.length >= 2) {
        const inputPoints = el.points.map(p => [el.x + p.x, el.y + p.y, 0.5]);
        const strokePoints = getStroke(inputPoints, {
          size: el.style.strokeWidth * 2,
          thinning: 0.5,
          smoothing: 0.5,
          streamline: 0.5,
        });

        if (strokePoints.length > 0) {
          ctx.fillStyle = el.style.strokeColor;
          ctx.beginPath();
          ctx.moveTo(strokePoints[0][0], strokePoints[0][1]);
          for (let i = 1; i < strokePoints.length; i++) {
            ctx.lineTo(strokePoints[i][0], strokePoints[i][1]);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }

    case 'text': {
      const fontMap = {
        hand: '"Segoe Print", "Comic Sans MS", cursive',
        normal: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        code: '"Fira Code", "Courier New", monospace',
      };
      ctx.font = `${el.style.fontSize}px ${fontMap[el.style.fontFamily]}`;
      ctx.fillStyle = el.style.strokeColor;
      ctx.textAlign = el.style.textAlign as CanvasTextAlign;
      ctx.textBaseline = 'top';

      const lines = (el.text || '').split('\n');
      const lineHeight = el.style.fontSize * 1.3;
      let textX = el.x;
      if (el.style.textAlign === 'center') textX = el.x + el.width / 2;
      else if (el.style.textAlign === 'right') textX = el.x + el.width;

      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], textX, el.y + i * lineHeight);
      }
      break;
    }
  }

  ctx.restore();
}

/** Draw selection bounding boxes and handles */
function drawSelectionBoxes(
  ctx: CanvasRenderingContext2D,
  elements: WhiteboardElement[],
  camera: Camera,
  dpr: number,
): void {
  const handleSize = 8 / camera.zoom;
  const lineWidth = 1.5 / camera.zoom;

  for (const el of elements) {
    ctx.save();

    if (el.angle !== 0) {
      const center = getElementCenter(el);
      ctx.translate(center.x, center.y);
      ctx.rotate(el.angle);
      ctx.translate(-center.x, -center.y);
    }

    const x = Math.min(el.x, el.x + el.width);
    const y = Math.min(el.y, el.y + el.height);
    const w = Math.abs(el.width);
    const h = Math.abs(el.height);

    // Bounding box
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([]);
    ctx.strokeRect(x, y, w, h);

    // Corner handles
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4a90d9';
    const handles = [
      { x: x, y: y },
      { x: x + w, y: y },
      { x: x, y: y + h },
      { x: x + w, y: y + h },
    ];

    for (const handle of handles) {
      ctx.fillRect(
        handle.x - handleSize / 2,
        handle.y - handleSize / 2,
        handleSize,
        handleSize,
      );
      ctx.strokeRect(
        handle.x - handleSize / 2,
        handle.y - handleSize / 2,
        handleSize,
        handleSize,
      );
    }

    // Rotation handle
    const rotHandleY = y - 25 / camera.zoom;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, rotHandleY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, rotHandleY, handleSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // Multi-selection bounding box
  if (elements.length > 1) {
    const bbox = getBoundingBox(elements);
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([6 / camera.zoom, 4 / camera.zoom]);
    ctx.strokeRect(bbox.x, bbox.y, bbox.width, bbox.height);
    ctx.setLineDash([]);
  }
}

/** Export the canvas to a data URL (for PNG export) */
export function canvasToDataURL(
  elements: WhiteboardElement[],
  padding: number = 20,
): string {
  const bbox = getBoundingBox(elements);
  const exportCanvas = document.createElement('canvas');
  const w = bbox.width + padding * 2;
  const h = bbox.height + padding * 2;
  const dpr = 2;
  exportCanvas.width = w * dpr;
  exportCanvas.height = h * dpr;

  const ctx = exportCanvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const camera: Camera = {
    x: -bbox.x + padding,
    y: -bbox.y + padding,
    zoom: 1,
  };

  ctx.translate(camera.x, camera.y);
  const rc = rough.canvas(exportCanvas);

  for (const el of elements) {
    drawElement(ctx, rc, el);
  }

  return exportCanvas.toDataURL('image/png');
}

/** Export to SVG string */
export function elementsToSVG(elements: WhiteboardElement[], padding: number = 20): string {
  const bbox = getBoundingBox(elements);
  const w = bbox.width + padding * 2;
  const h = bbox.height + padding * 2;
  const ox = -bbox.x + padding;
  const oy = -bbox.y + padding;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  svg += `<rect width="100%" height="100%" fill="white"/>`;
  svg += `<g transform="translate(${ox}, ${oy})">`;

  for (const el of elements) {
    svg += elementToSVGString(el);
  }

  svg += `</g></svg>`;
  return svg;
}

function elementToSVGString(el: WhiteboardElement): string {
  const style = `stroke="${el.style.strokeColor}" stroke-width="${el.style.strokeWidth}" fill="${el.style.fillColor === 'transparent' ? 'none' : el.style.fillColor}" opacity="${el.style.opacity}"`;
  const transform = el.angle !== 0
    ? ` transform="rotate(${(el.angle * 180) / Math.PI}, ${el.x + el.width / 2}, ${el.y + el.height / 2})"`
    : '';

  switch (el.type) {
    case 'rectangle':
      return `<rect x="${el.x}" y="${el.y}" width="${Math.abs(el.width)}" height="${Math.abs(el.height)}" ${style}${transform}/>`;
    case 'ellipse':
      return `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${Math.abs(el.width / 2)}" ry="${Math.abs(el.height / 2)}" ${style}${transform}/>`;
    case 'diamond': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const hw = el.width / 2;
      const hh = el.height / 2;
      return `<polygon points="${cx},${cy - hh} ${cx + hw},${cy} ${cx},${cy + hh} ${cx - hw},${cy}" ${style}${transform}/>`;
    }
    case 'line':
    case 'arrow':
    case 'pencil': {
      if (el.points && el.points.length >= 2) {
        const d = el.points
          .map((p, i) => `${i === 0 ? 'M' : 'L'}${el.x + p.x},${el.y + p.y}`)
          .join(' ');
        return `<path d="${d}" ${style} fill="none"${transform}/>`;
      }
      return '';
    }
    case 'text':
      return `<text x="${el.x}" y="${el.y + el.style.fontSize}" font-size="${el.style.fontSize}" fill="${el.style.strokeColor}" opacity="${el.style.opacity}"${transform}>${el.text || ''}</text>`;
    default:
      return '';
  }
}
