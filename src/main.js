import { clamp } from './util.js';
import { STAGE_H, STAGE_W, describe, drawScene, knobRadius, knobX, xToValue } from './scene.js';

const MESSAGE_CHANGE = 'red-dragon-volume:change';
const MESSAGE_READY = 'red-dragon-volume:ready';
const MESSAGE_SET = 'red-dragon-volume:set';

const GRAB_RADIUS = 36; // 불씨 손잡이를 잡았다고 보는 거리(CSS 픽셀)

const app = document.getElementById('app');
const controller = document.getElementById('controller');
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const toValue = (x) => Math.round(clamp(Number(x), 0, 100));

function initialValue() {
  const raw = new URLSearchParams(window.location.search).get('value');
  if (raw === null || raw === '' || Number.isNaN(Number(raw))) return 20;
  return toValue(raw);
}

let value = initialValue(); // 실제 볼륨 값(정수)
let shown = value; // 그림이 따라가는 값(부드럽게 따라온다)
let dragging = false;
let dirty = true;
let scale = 1; // 무대 1픽셀이 차지하는 CSS 픽셀

/* ---------- 값 ---------- */

function syncAria() {
  controller.setAttribute('aria-valuenow', String(value));
  controller.setAttribute('aria-valuetext', `볼륨 ${value}. ${describe(value)}`);
}

function notify(type) {
  if (window.parent === window) return;
  window.parent.postMessage({ type, value }, '*');
}

function setValue(next) {
  const v = toValue(next);
  if (Number.isNaN(v) || v === value) return;
  value = v;
  dirty = true;
  syncAria();
  // 같은 페이지에서는 이벤트로, iframe 안에서는 메시지로 알린다.
  controller.dispatchEvent(new CustomEvent(MESSAGE_CHANGE, { bubbles: true, detail: { value } }));
  notify(MESSAGE_CHANGE);
}

/* ---------- 크기 ---------- */

function fit() {
  const dpr = window.devicePixelRatio || 1;
  const cs = getComputedStyle(app);
  const availW = app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = app.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (availW <= 0 || availH <= 0) return;

  scale = Math.min(availW / STAGE_W, availH / STAGE_H);
  const w = Math.floor(STAGE_W * scale);
  const h = Math.floor(STAGE_H * scale);
  controller.style.setProperty('--w', `${w}px`);
  controller.style.setProperty('--h', `${h}px`);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  dirty = true;
}

new ResizeObserver(fit).observe(app);
window.addEventListener('resize', fit);
fit();

/* ---------- 그리기 ---------- */

let lastTime = performance.now();
let breath = 0; // 숨쉬기 위상. 값에 따라 빠르기가 달라져서 따로 쌓는다.

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const still = reduceMotion.matches;

  if (still) {
    shown = value;
  } else {
    shown += (value - shown) * Math.min(1, dt * 10);
    if (Math.abs(value - shown) < 0.05) shown = value;
    breath += dt * (1.5 + (shown / 100) * 2.5);
  }

  if (!still || dirty) {
    const k = canvas.width / STAGE_W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    drawScene(ctx, {
      value,
      shown,
      t: still ? 0 : now / 1000,
      breath: still ? 0 : breath,
      scale,
      active: dragging,
    });
    dirty = false;
  }
  requestAnimationFrame(frame);
}

reduceMotion.addEventListener('change', () => {
  dirty = true;
});

/* ---------- 조작 ---------- */

// 포인터의 가로 위치를 무대 좌표로 바꾼다.
function stageX(e) {
  const rect = canvas.getBoundingClientRect();
  return ((e.clientX - rect.left) / rect.width) * STAGE_W;
}

function stageY(e) {
  const rect = canvas.getBoundingClientRect();
  return ((e.clientY - rect.top) / rect.height) * STAGE_H;
}

let grabOffset = 0;

controller.addEventListener('pointerdown', (e) => {
  if (e.button !== undefined && e.button !== 0) return;
  const x = stageX(e);
  const kx = knobX(value);
  const dist = Math.hypot(x - kx, stageY(e) - STAGE_H / 2) * scale;
  const onKnob = dist <= Math.max(GRAB_RADIUS, knobRadius(scale) * scale * 1.4);
  const onTrack = x >= knobX(0) - knobRadius(scale);

  if (!onKnob && onTrack) {
    // 불길이 지나는 자리를 누르면 그 자리로 바로 옮긴다.
    grabOffset = 0;
    setValue(xToValue(x));
  } else {
    // 손잡이나 드래곤을 잡으면 값이 튀지 않고 움직인 만큼만 바뀐다.
    grabOffset = x - kx;
  }

  dragging = true;
  dirty = true;
  controller.classList.add('is-dragging');
  controller.setPointerCapture(e.pointerId);
  controller.focus({ preventScroll: true });
  e.preventDefault();
});

controller.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  setValue(xToValue(stageX(e) - grabOffset));
});

function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  dirty = true;
  controller.classList.remove('is-dragging');
  if (controller.hasPointerCapture(e.pointerId)) controller.releasePointerCapture(e.pointerId);
}
controller.addEventListener('pointerup', endDrag);
controller.addEventListener('pointercancel', endDrag);

let wheelRest = 0;
controller.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
    // 위로 굴리거나 오른쪽으로 밀면 커진다.
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;
    wheelRest += delta * unit * 0.06;
    const step = Math.trunc(wheelRest);
    if (step !== 0) {
      wheelRest -= step;
      setValue(value + step);
    }
  },
  { passive: false },
);

controller.addEventListener('keydown', (e) => {
  const big = e.shiftKey ? 10 : 1;
  let next = null;
  switch (e.key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = value + big;
      break;
    case 'ArrowLeft':
    case 'ArrowDown':
      next = value - big;
      break;
    case 'PageUp':
      next = value + 10;
      break;
    case 'PageDown':
      next = value - 10;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = 100;
      break;
    default:
      return;
  }
  e.preventDefault();
  setValue(next);
});

controller.addEventListener('contextmenu', (e) => e.preventDefault());
controller.addEventListener('focus', () => {
  dirty = true;
});
controller.addEventListener('blur', () => {
  dirty = true;
});

/* ---------- 바깥 화면과 주고받기 ---------- */

window.addEventListener('message', (e) => {
  const data = e.data;
  if (!data || typeof data !== 'object' || data.type !== MESSAGE_SET) return;
  if (typeof data.value !== 'number' || Number.isNaN(data.value)) return;
  setValue(data.value);
});

// 콘솔이나 같은 출처의 바깥 화면에서 쓸 수 있는 작은 API
window.redDragonVolume = {
  get value() {
    return value;
  },
  set(next) {
    setValue(next);
  },
};

syncAria();
notify(MESSAGE_READY);
requestAnimationFrame(frame);
