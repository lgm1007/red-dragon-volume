import { clamp, hash, lerp, rad, smooth } from './util.js';

// 무대 크기. 모든 좌표는 이 크기를 기준으로 한다.
export const STAGE_W = 1600;
export const STAGE_H = 800;

// 불이 나오는 자리(드래곤 입 안)와 부채꼴 크기
const AX = 500;
const AY = 400;
const R0 = 90; // 값 0 일 때 손잡이까지의 거리
const R1 = 1010; // 값 100 일 때 손잡이까지의 거리
const HALF = rad(18); // 부채꼴 반각

const HEAD = { x: AX - 88, y: AY - 40 }; // 머리 중심
const MOUTH = { x: 88, y: 40 }; // 머리 중심에서 본 입 안
const JAW_HINGE = { x: 22, y: 30 };

const C = {
  out: '#3d0a0f',
  red: '#d9342b',
  redLight: '#ee5b45',
  redDark: '#a82026',
  redDeep: '#7d161b',
  belly: '#f4cd92',
  bellyLine: '#d9a468',
  horn: '#f3e6cc',
  amber: '#f2a03d',
  wing: '#b3262c',
  mouth: '#3a070c',
};

export const knobX = (v) => AX + R0 + (clamp(v, 0, 100) / 100) * (R1 - R0);
export const xToValue = (x) => ((x - AX - R0) / (R1 - R0)) * 100;

// 작은 화면에서도 손잡이가 너무 작아지지 않게 한다(무대 좌표 기준 반지름).
export const knobRadius = (scale) => Math.max(30, 10 / Math.max(scale, 0.01));

export function describe(value) {
  if (value <= 0) return '드래곤이 눈을 감고 쉬고 있습니다.';
  if (value < 25) return '드래곤이 눈을 조금 뜨고 작은 불을 뿜습니다.';
  if (value < 65) return '드래곤이 눈을 뜨고 불을 뿜습니다.';
  return '드래곤이 눈을 크게 뜨고 큰 불을 뿜습니다.';
}

/* ---------- 그리기 도구 ---------- */

function paint(ctx, fill, lineWidth = 5) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = C.out;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function quadPoint(p0, p1, p2, u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return { x: a * p0.x + b * p1.x + c * p2.x, y: a * p0.y + b * p1.y + c * p2.y };
}

function cubicPoint(p0, p1, p2, p3, u) {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

// 굵기가 변하는 관(목, 꼬리)을 원을 이어 그린다. 테두리를 먼저 깔고 속을 채운다.
function tube(ctx, pointAt, r0, r1, fill, steps = 44) {
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass === 0 ? C.out : fill;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const p = pointAt(u);
      const r = lerp(r0, r1, u) + (pass === 0 ? 2.5 : 0);
      ctx.moveTo(p.x + r, p.y);
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/* ---------- 부채꼴 길과 불 ---------- */

function sectorPath(ctx, r, half) {
  ctx.beginPath();
  ctx.moveTo(AX, AY);
  ctx.arc(AX, AY, r, -half, half);
  ctx.closePath();
}

// 불이 지나갈 자리를 흐리게 보여 준다.
function drawTrack(ctx) {
  const g = ctx.createLinearGradient(AX, 0, AX + R1, 0);
  g.addColorStop(0, 'rgba(255, 170, 120, 0.02)');
  g.addColorStop(1, 'rgba(255, 170, 120, 0.07)');
  sectorPath(ctx, R1, HALF);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 160, 0.2)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 200, 160, 0.1)';
  ctx.lineWidth = 2;
  for (const v of [25, 50, 75]) {
    ctx.beginPath();
    ctx.arc(AX, AY, knobX(v) - AX, -HALF, HALF);
    ctx.stroke();
  }
}

// 입(origin)에서 나와 부채꼴 끝이 일렁이는 불꽃 한 겹
function flamePath(ctx, origin, r, half, t, seed, wobble) {
  const steps = 64;
  const tongues = Math.max(2, (r * 2 * half) / 76);
  ctx.beginPath();
  ctx.moveTo(origin.x, origin.y);
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const th = -half + 2 * half * u;
    const edge = Math.sin(Math.PI * u);
    const a = 1 - Math.abs(Math.sin(u * tongues * Math.PI + t * 2.6 + seed));
    const b = 0.5 + 0.5 * Math.sin(u * tongues * 4.7 - t * 3.3 + seed * 2.3);
    const rr = r * (1 - wobble * (1 - (0.65 * a + 0.35 * b))) * (0.94 + 0.06 * edge);
    ctx.lineTo(AX + Math.cos(th) * rr, AY + Math.sin(th) * rr);
  }
  ctx.closePath();
}

function drawFire(ctx, origin, shown, t) {
  const grow = Math.min(1, shown / 3);
  // 일렁이며 줄어드는 만큼을 더해 불 끝이 손잡이에 닿게 한다.
  const r = (R0 + (shown / 100) * (R1 - R0)) * grow * 1.07;
  if (r < 6) return;

  const layer = (rScale, halfScale, seed, wobble, stops) => {
    const rr = r * rScale;
    const g = ctx.createRadialGradient(AX, AY, 0, AX, AY, rr);
    for (const [at, color] of stops) g.addColorStop(at, color);
    flamePath(ctx, origin, rr, HALF * halfScale, t, seed, wobble);
    ctx.fillStyle = g;
    ctx.fill();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(255, 90, 20, 0.55)';
  ctx.shadowBlur = 46;
  layer(1, 1, 0.3, 0.15, [
    [0, '#ffe9a6'],
    [0.3, '#ffa52e'],
    [0.62, '#ff5a1c'],
    [0.9, '#cf2014'],
    [1, 'rgba(150, 18, 16, 0.9)'],
  ]);
  ctx.restore();

  layer(0.9, 0.74, 1.9, 0.2, [
    [0, '#fff4cf'],
    [0.5, '#ffc441'],
    [1, 'rgba(255, 122, 28, 0.92)'],
  ]);
  layer(0.74, 0.46, 3.7, 0.22, [
    [0, '#ffffff'],
    [0.6, '#ffe682'],
    [1, 'rgba(255, 196, 70, 0.88)'],
  ]);
  layer(0.52, 0.22, 5.1, 0.2, [
    [0, '#ffffff'],
    [1, 'rgba(255, 246, 208, 0.75)'],
  ]);

  // 불티
  const count = 30;
  for (let i = 0; i < count; i += 1) {
    if (i / count > shown / 100 + 0.12) break;
    const th = (hash(i) * 2 - 1) * HALF * 0.92;
    const speed = 0.22 + 0.3 * hash(i + 40);
    const u = (t * speed + hash(i + 80)) % 1;
    const rr = r * (0.3 + 0.82 * u);
    const x = AX + Math.cos(th) * rr;
    const y = AY + Math.sin(th) * rr - u * u * 22;
    ctx.fillStyle = `rgba(255, 228, 150, ${(0.85 * (1 - u)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + 3 * hash(i + 120), 0, Math.PI * 2);
    ctx.fill();
  }
}

// 불 끝에 있는 불씨 손잡이. 값이 클수록 달아오른다.
function drawKnob(ctx, shown, scale, active, focused) {
  const v = shown / 100;
  const x = knobX(shown);
  const r = knobRadius(scale);
  const hot = smooth(0, 0.5, v);

  ctx.save();
  ctx.shadowColor = `rgba(255, 150, 40, ${0.25 + 0.6 * hot})`;
  ctx.shadowBlur = 18 + 34 * hot;
  const g = ctx.createRadialGradient(x - r * 0.3, AY - r * 0.35, r * 0.1, x, AY, r);
  g.addColorStop(0, hot > 0.5 ? '#fffdf0' : '#8a6f6a');
  g.addColorStop(0.55, `rgb(${Math.round(lerp(74, 255, hot))}, ${Math.round(lerp(52, 208, hot))}, ${Math.round(lerp(56, 96, hot))})`);
  g.addColorStop(1, `rgb(${Math.round(lerp(40, 255, hot))}, ${Math.round(lerp(28, 120, hot))}, ${Math.round(lerp(32, 30, hot))})`);
  ellipse(ctx, x, AY, r, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  ellipse(ctx, x, AY, r, r);
  ctx.strokeStyle = active || focused ? '#ffffff' : 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = Math.max(3, r * (active ? 0.16 : 0.11));
  ctx.stroke();
}

function drawValue(ctx, value, scale) {
  const size = Math.max(40, 13 / Math.max(scale, 0.01));
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255, 214, 180, 0.6)';
  ctx.fillText(String(value), STAGE_W - 40, STAGE_H - 36);
}

/* ---------- 드래곤 ---------- */

function drawWing(ctx, spread, flap) {
  const s = spread;
  const S = { x: 205, y: 520 };
  const a = rad(lerp(-118, -98, s) + flap * 3);
  const arm = lerp(150, 205, s);
  const W = { x: S.x + Math.cos(a) * arm, y: S.y + Math.sin(a) * arm };
  const len = lerp(120, 170, s);
  // 접었을 때는 아래로 모이고 펼치면 위와 왼쪽으로 벌어진다(도).
  const angles = [lerp(150, 232, s), lerp(128, 195, s), lerp(108, 140, s)];
  const tips = angles.map((deg, i) => {
    const th = rad(deg + flap * (3 - i) * 1.5);
    return { x: W.x + Math.cos(th) * len, y: W.y + Math.sin(th) * len };
  });
  const B = { x: 150, y: 585 };
  const pull = (p, q) => ({
    x: lerp((p.x + q.x) / 2, W.x, 0.32),
    y: lerp((p.y + q.y) / 2, W.y, 0.32),
  });

  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.lineTo(W.x, W.y);
  ctx.lineTo(tips[0].x, tips[0].y);
  let c = pull(tips[0], tips[1]);
  ctx.quadraticCurveTo(c.x, c.y, tips[1].x, tips[1].y);
  c = pull(tips[1], tips[2]);
  ctx.quadraticCurveTo(c.x, c.y, tips[2].x, tips[2].y);
  c = pull(tips[2], B);
  ctx.quadraticCurveTo(c.x, c.y, B.x, B.y);
  ctx.closePath();
  paint(ctx, C.wing);

  ctx.strokeStyle = C.redDeep;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const tip of tips.slice(1)) {
    ctx.beginPath();
    ctx.moveTo(W.x, W.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }
  // 팔뼈
  ctx.strokeStyle = C.out;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.lineTo(W.x, W.y);
  ctx.lineTo(tips[0].x, tips[0].y);
  ctx.stroke();
  ctx.strokeStyle = C.redDark;
  ctx.lineWidth = 13;
  ctx.stroke();
  // 날개 갈고리
  ctx.beginPath();
  ctx.moveTo(W.x - 8, W.y - 4);
  ctx.lineTo(W.x + 6, W.y - 30);
  ctx.lineTo(W.x + 12, W.y - 2);
  ctx.closePath();
  paint(ctx, C.horn, 4);
}

function drawTail(ctx) {
  const p0 = { x: 118, y: 688 };
  const p1 = { x: 20, y: 700 };
  const p2 = { x: 40, y: 778 };
  const p3 = { x: 300, y: 768 };
  // 꼬리 끝
  ctx.beginPath();
  ctx.moveTo(292, 768);
  ctx.quadraticCurveTo(322, 738, 376, 766);
  ctx.quadraticCurveTo(322, 796, 292, 768);
  ctx.closePath();
  paint(ctx, C.amber);
  tube(ctx, (u) => cubicPoint(p0, p1, p2, p3, u), 40, 10, C.red, 140);
}

function drawBody(ctx, breathe) {
  ctx.save();
  ctx.translate(220, 720);
  ctx.scale(1 + breathe * 0.6, 1 + breathe);
  ctx.translate(-220, -720);

  // 등 가시
  for (const deg of [196, 218, 240]) {
    const th = rad(deg);
    const bx = 220 + Math.cos(th) * 146;
    const by = 590 + Math.sin(th) * 124;
    ctx.beginPath();
    ctx.moveTo(bx + Math.sin(th) * 22, by - Math.cos(th) * 22);
    ctx.lineTo(bx + Math.cos(th) * 40, by + Math.sin(th) * 40);
    ctx.lineTo(bx - Math.sin(th) * 22, by + Math.cos(th) * 22);
    ctx.closePath();
    paint(ctx, C.amber);
  }

  ellipse(ctx, 220, 590, 150, 128);
  paint(ctx, C.red);

  // 배
  ctx.save();
  ellipse(ctx, 220, 590, 147, 125);
  ctx.clip();
  ellipse(ctx, 300, 618, 84, 100);
  ctx.fillStyle = C.belly;
  ctx.fill();
  ctx.strokeStyle = C.bellyLine;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const y of [560, 598, 636, 674]) {
    ctx.beginPath();
    ctx.moveTo(228, y);
    ctx.quadraticCurveTo(300, y + 18, 372, y);
    ctx.stroke();
  }
  // 등 쪽 그늘
  ellipse(ctx, 120, 560, 90, 150);
  ctx.fillStyle = 'rgba(125, 22, 27, 0.35)';
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function claws(ctx, x, y) {
  for (let i = 0; i < 3; i += 1) {
    const cx = x - i * 17;
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 6);
    ctx.lineTo(cx + 9, y + 4);
    ctx.lineTo(cx - 7, y + 8);
    ctx.closePath();
    paint(ctx, C.horn, 3);
  }
}

function drawLegs(ctx) {
  // 뒷다리
  ellipse(ctx, 166, 664, 72, 58);
  paint(ctx, C.redDark);
  ellipse(ctx, 226, 728, 56, 18);
  paint(ctx, C.redDark);
  claws(ctx, 280, 728);
}

function drawForeleg(ctx) {
  ellipse(ctx, 326, 654, 26, 70, rad(-17));
  paint(ctx, C.red);
  ellipse(ctx, 352, 728, 42, 17);
  paint(ctx, C.red);
  claws(ctx, 392, 728);
}

function drawNeck(ctx, headPos) {
  const p0 = { x: 235, y: 545 };
  const p1 = { x: 255, y: 410 };
  const p2 = { x: headPos.x - 55, y: headPos.y + 25 };
  const at = (u) => quadPoint(p0, p1, p2, u);

  // 목 가시
  for (const u of [0.2, 0.42, 0.64, 0.84]) {
    const p = at(u);
    const q = at(u + 0.02);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = dy / l; // 진행 방향의 왼쪽(등 쪽)
    const ny = -dx / l;
    const r = lerp(78, 50, u);
    const bx = p.x + nx * (r - 6);
    const by = p.y + ny * (r - 6);
    ctx.beginPath();
    ctx.moveTo(bx - (dx / l) * 20, by - (dy / l) * 20);
    ctx.lineTo(bx + nx * 36, by + ny * 36);
    ctx.lineTo(bx + (dx / l) * 20, by + (dy / l) * 20);
    ctx.closePath();
    paint(ctx, C.amber);
  }

  tube(ctx, at, 78, 50, C.red);
  // 목 앞쪽의 밝은 줄
  ctx.fillStyle = C.belly;
  ctx.beginPath();
  for (let i = 4; i <= 36; i += 1) {
    const u = i / 44;
    const p = at(u);
    const r = lerp(78, 50, u) * 0.46;
    ctx.moveTo(p.x + 30 + r, p.y + 22);
    ctx.arc(p.x + 30, p.y + 22, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

function hornPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-20, -72);
  ctx.quadraticCurveTo(-70, -112, -128, -120);
  ctx.quadraticCurveTo(-84, -82, -54, -52);
  ctx.closePath();
}

// 머리 뒤쪽: 귀 지느러미, 뒤쪽 뿔, 입 안
function drawHeadBack(ctx, jaw) {
  // 귀 지느러미
  ctx.beginPath();
  ctx.moveTo(-44, -8);
  ctx.lineTo(-112, -14);
  ctx.lineTo(-84, 12);
  ctx.lineTo(-116, 30);
  ctx.lineTo(-50, 40);
  ctx.closePath();
  paint(ctx, C.amber);

  ctx.save();
  ctx.translate(-16, 14);
  ctx.scale(0.82, 0.82);
  hornPath(ctx);
  paint(ctx, '#d8c8a8');
  ctx.restore();

  // 입 안
  const tipX = JAW_HINGE.x + Math.cos(jaw) * 96;
  const tipY = JAW_HINGE.y + Math.sin(jaw) * 96;
  ctx.beginPath();
  ctx.moveTo(JAW_HINGE.x - 10, JAW_HINGE.y);
  ctx.lineTo(128, 20);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
  ctx.fillStyle = C.mouth;
  ctx.fill();
}

function drawEye(ctx, open, fierce) {
  const cx = 38;
  const cy = -28;
  if (open < 0.12) {
    // 감은 눈
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 2);
    ctx.quadraticCurveTo(cx, cy + 16, cx + 18, cy + 2);
    ctx.strokeStyle = C.out;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    const ry = 16 * open;
    ellipse(ctx, cx, cy, 17, ry);
    paint(ctx, '#ffd84f', 4);
    ctx.save();
    ellipse(ctx, cx, cy, 17, ry);
    ctx.clip();
    ellipse(ctx, cx + 3, cy, lerp(6.5, 4.2, fierce), 14);
    ctx.fillStyle = '#1c0508';
    ctx.fill();
    ellipse(ctx, cx - 3, cy - 6, 3.6, 3.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
  // 눈썹 뼈. 값이 크면 사납게 기운다.
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy - 20 - 6 * fierce);
  ctx.quadraticCurveTo(cx, cy - 26, cx + 26, cy - 16 + 9 * fierce);
  ctx.strokeStyle = C.redDeep;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// 머리 앞쪽: 아래턱, 머리, 앞쪽 뿔, 눈, 이빨
function drawHeadFront(ctx, jaw, open, fierce) {
  // 아래턱
  ctx.save();
  ctx.translate(JAW_HINGE.x, JAW_HINGE.y);
  ctx.rotate(jaw);
  ctx.beginPath();
  ctx.moveTo(-30, 4);
  ctx.quadraticCurveTo(40, 2, 96, -4);
  ctx.bezierCurveTo(110, -2, 110, 14, 96, 18);
  ctx.quadraticCurveTo(40, 34, -22, 30);
  ctx.quadraticCurveTo(-40, 22, -30, 4);
  ctx.closePath();
  paint(ctx, C.redLight);
  // 아래 송곳니
  if (jaw > 0.05) {
    ctx.beginPath();
    ctx.moveTo(74, -2);
    ctx.lineTo(82, -18);
    ctx.lineTo(90, -3);
    ctx.closePath();
    paint(ctx, C.horn, 3);
  }
  ctx.restore();

  // 윗니
  if (jaw > 0.05) {
    for (const x of [112, 92, 72]) {
      ctx.beginPath();
      ctx.moveTo(x - 8, 22);
      ctx.lineTo(x, 40);
      ctx.lineTo(x + 8, 22);
      ctx.closePath();
      paint(ctx, C.horn, 3);
    }
  }

  // 머리
  ctx.beginPath();
  ctx.moveTo(-72, 10);
  ctx.bezierCurveTo(-80, -50, -30, -85, 15, -74);
  ctx.bezierCurveTo(45, -66, 60, -44, 88, -40);
  ctx.bezierCurveTo(105, -44, 128, -40, 136, -18);
  ctx.bezierCurveTo(142, 0, 138, 18, 126, 22);
  ctx.quadraticCurveTo(80, 34, 30, 30);
  ctx.bezierCurveTo(10, 52, -30, 60, -52, 44);
  ctx.bezierCurveTo(-66, 34, -70, 24, -72, 10);
  ctx.closePath();
  paint(ctx, C.red);

  // 볼의 밝은 면과 콧구멍
  ellipse(ctx, -14, 26, 30, 18, rad(-12));
  ctx.fillStyle = 'rgba(238, 91, 69, 0.75)';
  ctx.fill();
  ellipse(ctx, 118, -16, 7, 4.5, rad(-25));
  ctx.fillStyle = C.out;
  ctx.fill();

  hornPath(ctx);
  paint(ctx, C.horn);

  drawEye(ctx, open, fierce);
}

// 자는 동안 떠오르는 z
function drawSleep(ctx, x, y, alpha, t) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i += 1) {
    const u = t === 0 ? (i + 1) / 4 : (t * 0.28 + i / 3) % 1;
    const size = 16 + 26 * u;
    const px = x + 70 * u + Math.sin(u * 6 + i) * 8;
    const py = y - 120 * u;
    ctx.strokeStyle = `rgba(214, 222, 255, ${(alpha * Math.sin(Math.PI * u) * 0.9).toFixed(3)})`;
    ctx.lineWidth = 3 + 3 * u;
    ctx.beginPath();
    ctx.moveTo(px - size / 2, py - size / 2);
    ctx.lineTo(px + size / 2, py - size / 2);
    ctx.lineTo(px - size / 2, py + size / 2);
    ctx.lineTo(px + size / 2, py + size / 2);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- 장면 ---------- */

export function drawScene(ctx, state) {
  const { value, shown, t, breath, scale, active } = state;
  const v = shown / 100;

  const rest = 1 - smooth(0, 14, shown); // 쉬는 정도
  const eyeOpen = smooth(1, 26, shown);
  const jaw = rad(3 + 25 * smooth(2, 45, shown)) * Math.min(1, shown / 2);
  const fierce = smooth(55, 100, shown);
  const spread = smooth(40, 100, shown);
  const breathe = Math.sin(breath) * lerp(0.018, 0.007, v);

  ctx.clearRect(0, 0, STAGE_W, STAGE_H);

  // 불빛이 번진 배경
  if (v > 0) {
    // 무대 가장자리에 닿기 전에 사라지도록 납작한 타원으로 그린다.
    const r = knobX(shown) - AX;
    const rx = Math.min(r * 0.6 + 140, 760);
    const ry = Math.min(r * 0.3 + 120, 390);
    const cx = Math.min(AX + r * 0.5, STAGE_W - rx);
    ctx.save();
    ctx.translate(cx, AY);
    ctx.scale(rx / ry, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, `rgba(255, 110, 40, ${(0.16 * smooth(0, 30, shown)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawTrack(ctx);

  // 바닥 그림자
  ellipse(ctx, 225, 762, 230, 26);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  // 머리 자세. 쉴 때는 고개를 떨군다.
  const headPos = {
    x: HEAD.x - 6 * rest,
    y: HEAD.y + 42 * rest + Math.sin(breath) * lerp(1.5, 4, rest) + Math.sin(t * 31) * 1.2 * fierce * (t === 0 ? 0 : 1),
  };
  const headRot = rad(13) * rest;
  const origin = {
    x: headPos.x + MOUTH.x * Math.cos(headRot) - MOUTH.y * Math.sin(headRot),
    y: headPos.y + MOUTH.x * Math.sin(headRot) + MOUTH.y * Math.cos(headRot),
  };

  drawWing(ctx, spread, t === 0 ? 0 : Math.sin(t * 2.2) * spread);
  drawTail(ctx);
  drawBody(ctx, breathe);
  drawLegs(ctx);
  drawNeck(ctx, headPos);
  drawForeleg(ctx);

  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(headRot);
  drawHeadBack(ctx, jaw);
  ctx.restore();

  drawFire(ctx, origin, shown, t);

  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(headRot);
  drawHeadFront(ctx, jaw, eyeOpen, fierce);
  ctx.restore();

  // 불빛이 주둥이에 비친다.
  if (v > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(AX + 30, AY, 0, AX + 30, AY, 150);
    g.addColorStop(0, `rgba(255, 170, 70, ${(0.3 * smooth(0, 60, shown)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(AX + 30, AY, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSleep(ctx, headPos.x + 10, headPos.y - 100, 1 - smooth(1, 7, shown), t);
  drawKnob(ctx, shown, scale, active, document.activeElement?.id === 'controller');
  drawValue(ctx, value, scale);
}
