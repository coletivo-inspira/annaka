/**
 * Câmera do mapa SVG: pan (arrastar), zoom (scroll, botões, pinça no celular,
 * teclado) e centralização em barracas/regiões.
 *
 * As coordenadas "de mundo" são as do viewBox do SVG (1200 × 780), as mesmas
 * usadas em data/expositores.json. A câmera é um transform no grupo #map-camera.
 */
import { clamp } from '../utils.js';

const MOVE_THRESHOLD_PX = 6;

/**
 * @param {object} opts
 * @param {{x:number,y:number,w:number,h:number}} [opts.worldBounds] Região sempre preenchida do desenho:
 *   a câmera nunca mostra nada fora dela (limita zoom mínimo e pan), então a borda do mapa nunca aparece.
 */
export function createMapEngine({ svg, camera, viewport, homeBounds, worldBounds = null, minScale = 0.6, maxScale = 5 }) {
  const cam = { x: 0, y: 0, scale: 1 };
  const pointers = new Map();
  const listeners = new Set();
  let pan = null;
  let pinch = null;
  let moved = false;
  let fitted = false;
  let userMoved = false;

  function clampToWorld() {
    if (!worldBounds) return;
    const v = visibleRect();
    if (!v) return;
    const minFill = Math.max(minScale, v.w / worldBounds.w, v.h / worldBounds.h);
    if (cam.scale < minFill) {
      const cx = v.x + v.w / 2;
      const cy = v.y + v.h / 2;
      const k = minFill / cam.scale;
      cam.x = cx - (cx - cam.x) * k;
      cam.y = cy - (cy - cam.y) * k;
      cam.scale = minFill;
    }
    cam.x = clamp(cam.x, v.x + v.w - (worldBounds.x + worldBounds.w) * cam.scale, v.x - worldBounds.x * cam.scale);
    cam.y = clamp(cam.y, v.y + v.h - (worldBounds.y + worldBounds.h) * cam.scale, v.y - worldBounds.y * cam.scale);
  }

  function apply() {
    clampToWorld();
    camera.setAttribute('transform', `translate(${cam.x.toFixed(2)} ${cam.y.toFixed(2)}) scale(${cam.scale.toFixed(4)})`);
    listeners.forEach((fn) => fn(cam));
  }

  function clientToSvg(clientX, clientY) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  function clientToWorld(clientX, clientY) {
    const p = clientToSvg(clientX, clientY);
    return { x: (p.x - cam.x) / cam.scale, y: (p.y - cam.y) / cam.scale };
  }

  function worldToClient(x, y) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(x * cam.scale + cam.x, y * cam.scale + cam.y).matrixTransform(ctm);
    return { x: p.x, y: p.y };
  }

  /** Retângulo visível em unidades do SVG (considera o letterbox do preserveAspectRatio). */
  function visibleRect() {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const a = clientToSvg(r.left, r.top);
    const b = clientToSvg(r.right, r.bottom);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  }

  function zoomAt(factor, point) {
    const next = clamp(cam.scale * factor, minScale, maxScale);
    const k = next / cam.scale;
    cam.x = point.x - (point.x - cam.x) * k;
    cam.y = point.y - (point.y - cam.y) * k;
    cam.scale = next;
    apply();
  }

  function zoomBy(factor) {
    const v = visibleRect();
    if (!v) return;
    userMoved = true;
    zoomAt(factor, { x: v.x + v.w / 2, y: v.y + v.h / 2 });
  }

  function fitBounds(bounds, { padding = 28, maxFitScale = maxScale } = {}) {
    const v = visibleRect();
    if (!v) return false;
    const scale = clamp(Math.min((v.w - padding * 2) / bounds.w, (v.h - padding * 2) / bounds.h), minScale, maxFitScale);
    cam.scale = scale;
    cam.x = v.x + v.w / 2 - (bounds.x + bounds.w / 2) * scale;
    cam.y = v.y + v.h / 2 - (bounds.y + bounds.h / 2) * scale;
    apply();
    return true;
  }

  function centerOn(x, y, scale = cam.scale) {
    const v = visibleRect();
    if (!v) return;
    cam.scale = clamp(scale, minScale, maxScale);
    cam.x = v.x + v.w / 2 - x * cam.scale;
    cam.y = v.y + v.h / 2 - y * cam.scale;
    userMoved = true;
    apply();
  }

  function reset() {
    fitted = fitBounds(homeBounds, { padding: 12 });
    userMoved = false;
  }

  /** Chamado quando a aba do mapa fica visível (o SVG oculto não tem tamanho). */
  function ensureFitted() {
    if (!fitted) reset();
  }

  function panBy(dxSvg, dySvg) {
    cam.x += dxSvg;
    cam.y += dySvg;
    userMoved = true;
    apply();
  }

  /* ----- Ponteiro: mouse, caneta e toque (1 dedo = pan, 2 dedos = pinça) ----- */
  function pxToSvg() {
    const ctm = svg.getScreenCTM();
    return ctm ? 1 / ctm.a : 1;
  }

  function startPinch() {
    const [a, b] = Array.from(pointers.values());
    pinch = {
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      scale: cam.scale,
      world: clientToWorld((a.x + b.x) / 2, (a.y + b.y) / 2),
    };
    pan = null;
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      moved = false;
      pan = { x: event.clientX, y: event.clientY, camX: cam.x, camY: cam.y };
      viewport.classList.add('is-panning');
    } else if (pointers.size === 2) {
      startPinch();
      moved = true;
    }
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pinch && pointers.size >= 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = clientToSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
      cam.scale = clamp(pinch.scale * (dist / pinch.dist), minScale, maxScale);
      cam.x = mid.x - pinch.world.x * cam.scale;
      cam.y = mid.y - pinch.world.y * cam.scale;
      userMoved = true;
      apply();
      return;
    }

    if (!pan) return;
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!moved && Math.hypot(dx, dy) < MOVE_THRESHOLD_PX) return;
    moved = true;
    const k = pxToSvg();
    cam.x = pan.camX + dx * k;
    cam.y = pan.camY + dy * k;
    userMoved = true;
    apply();
  }

  function onPointerUp(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [p] = Array.from(pointers.values());
      pan = { x: p.x, y: p.y, camX: cam.x, camY: cam.y };
    } else if (pointers.size === 0) {
      pan = null;
      viewport.classList.remove('is-panning');
    }
  }

  function onWheel(event) {
    event.preventDefault();
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    const factor = Math.exp(clamp(-delta, -120, 120) * 0.0022);
    userMoved = true;
    zoomAt(factor, clientToSvg(event.clientX, event.clientY));
  }

  function onKeydown(event) {
    if (event.target !== viewport) return;
    const step = 60 * pxToSvg();
    const keys = {
      ArrowLeft: () => panBy(step, 0),
      ArrowRight: () => panBy(-step, 0),
      ArrowUp: () => panBy(0, step),
      ArrowDown: () => panBy(0, -step),
      '+': () => zoomBy(1.2),
      '=': () => zoomBy(1.2),
      '-': () => zoomBy(1 / 1.2),
      '0': () => reset(),
    };
    const action = keys[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  viewport.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  viewport.addEventListener('wheel', onWheel, { passive: false });
  viewport.addEventListener('keydown', onKeydown);

  let lastSize = '';
  new ResizeObserver(() => {
    const r = svg.getBoundingClientRect();
    const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (!r.width || size === lastSize) return;
    lastSize = size;
    if (!fitted || !userMoved) reset();
  }).observe(viewport);

  return {
    get camera() { return { ...cam }; },
    /** true se o último gesto foi um arrasto/pinça (para não abrir a gaveta sem querer). */
    didMove: () => moved,
    onChange: (fn) => listeners.add(fn),
    clientToWorld,
    worldToClient,
    zoomBy,
    fitBounds: (bounds, opts) => {
      userMoved = true;
      return fitBounds(bounds, opts);
    },
    centerOn,
    reset,
    ensureFitted,
  };
}
