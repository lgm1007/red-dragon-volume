import { clamp, hash, lerp, rad, smooth } from './util.js';

// 무대 크기. 모든 좌표는 이 크기를 기준으로 한다.
export const STAGE_W = 1600;
export const STAGE_H = 800;

// 불이 나오는 자리(드래곤 입 안)와 부채꼴 크기
const AX = 500;
const AY = 400;
const R0 = 132; // 값 0 일 때 손잡이까지의 거리(주둥이 바로 앞)
const R1 = 1010; // 값 100 일 때 손잡이까지의 거리
const HALF = rad(18); // 부채꼴 반각

const HEAD_SCALE = 1.8; // 머리 그림을 키우는 배율
const MOUTH = { x: 88, y: 40 }; // 머리 중심에서 본 입 안(키우기 전 좌표)
const HEAD = { x: AX - MOUTH.x * HEAD_SCALE, y: AY - MOUTH.y * HEAD_SCALE }; // 머리 중심
const JAW_HINGE = { x: 22, y: 30 };

const C = {
  out: '#3d0a0f',
  red: '#d9342b',
  redLight: '#ee5b45',
  redDeep: '#7d161b',
  horn: '#f3e6cc',
  amber: '#f2a03d',
  gold: '#f6c453',
  goldDark: '#b97a17',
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

// 뒤로 길게 휘어 넘어가는 큰 뿔. 위쪽 곡선과 아래쪽 곡선으로 이루어진다.
const HORN_TOP = [
  { x: 8, y: -82 },
  { x: -28, y: -132 },
  { x: -104, y: -168 },
  { x: -178, y: -150 },
];
const HORN_BOTTOM = [
  { x: -178, y: -150 },
  { x: -112, y: -140 },
  { x: -64, y: -112 },
  { x: -36, y: -66 },
];

function hornPath(ctx) {
  const [a, b, c, d] = HORN_TOP;
  const [, f, g, h] = HORN_BOTTOM;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.bezierCurveTo(b.x, b.y, c.x, c.y, d.x, d.y);
  ctx.bezierCurveTo(f.x, f.y, g.x, g.y, h.x, h.y);
  ctx.closePath();
}

function drawHorn(ctx, far) {
  const g = ctx.createLinearGradient(-10, -70, -175, -150);
  if (far) {
    g.addColorStop(0, '#8d7a5c');
    g.addColorStop(1, '#cdbb97');
  } else {
    g.addColorStop(0, '#a98d62');
    g.addColorStop(0.35, '#e9d9b4');
    g.addColorStop(1, '#fff8e6');
  }
  hornPath(ctx);
  paint(ctx, g);

  // 마디와 금테
  ctx.save();
  hornPath(ctx);
  ctx.clip();
  ctx.lineCap = 'butt';
  for (let i = 0; i < 9; i += 1) {
    const u = 0.1 + i * 0.085;
    const p = cubicPoint(...HORN_TOP, u);
    const q = cubicPoint(...HORN_BOTTOM, 1 - u);
    const gold = !far && (i === 0 || i === 2);
    ctx.strokeStyle = gold ? C.gold : 'rgba(110, 78, 40, 0.4)';
    ctx.lineWidth = gold ? 7 : 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo((p.x + q.x) / 2 - 5, (p.y + q.y) / 2 - 3, q.x, q.y);
    ctx.stroke();
    if (gold) {
      ctx.strokeStyle = C.goldDark;
      ctx.lineWidth = 1.6;
      for (const off of [-4.2, 4.2]) {
        ctx.beginPath();
        ctx.moveTo(p.x + off, p.y);
        ctx.quadraticCurveTo((p.x + q.x) / 2 - 5 + off, (p.y + q.y) / 2 - 3, q.x + off, q.y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// 머리 뒤에 부채처럼 펼쳐지는 볏 지느러미. flare 가 클수록 넓게 선다.
function drawCrest(ctx, flare, t) {
  const P = { x: -46, y: -6 };
  const spines = [
    { a: [200, 222], l: [74, 116] },
    { a: [190, 202], l: [86, 128] },
    { a: [180, 182], l: [90, 126] },
    { a: [170, 162], l: [84, 114] },
    { a: [160, 142], l: [70, 94] },
  ];
  const tips = spines.map((s, i) => {
    const sway = t === 0 ? 0 : Math.sin(t * 2.4 + i * 0.9) * (1.2 + 2.2 * flare);
    const th = rad(lerp(s.a[0], s.a[1], flare) + sway);
    const len = lerp(s.l[0], s.l[1], flare);
    return { x: P.x + Math.cos(th) * len, y: P.y + Math.sin(th) * len };
  });

  const g = ctx.createRadialGradient(P.x, P.y, 20, P.x, P.y, 150);
  g.addColorStop(0, '#ffc45a');
  g.addColorStop(0.45, '#f0692e');
  g.addColorStop(1, '#8e1820');
  ctx.beginPath();
  ctx.moveTo(P.x, P.y - 30);
  ctx.lineTo(tips[0].x, tips[0].y);
  for (let i = 1; i < tips.length; i += 1) {
    const a = tips[i - 1];
    const b = tips[i];
    ctx.quadraticCurveTo(
      lerp((a.x + b.x) / 2, P.x, 0.3),
      lerp((a.y + b.y) / 2, P.y, 0.3),
      b.x,
      b.y,
    );
  }
  ctx.lineTo(P.x, P.y + 36);
  ctx.closePath();
  paint(ctx, g);

  // 가시와 금빛 끝
  ctx.lineCap = 'round';
  for (const tip of tips) {
    ctx.strokeStyle = C.out;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(P.x, P.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = C.redDeep;
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(lerp(P.x, tip.x, 0.8), lerp(P.y, tip.y, 0.8));
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }
}

function spike(ctx, x1, y1, tx, ty, x2, y2, fill, lineWidth = 4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(tx, ty);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  paint(ctx, fill, lineWidth);
}

// 머리 뒤쪽: 볏, 뒤쪽 뿔, 입 안
function drawHeadBack(ctx, jaw, flare, t) {
  drawCrest(ctx, flare, t);

  ctx.save();
  ctx.translate(-18, 18);
  ctx.scale(0.84, 0.84);
  drawHorn(ctx, true);
  ctx.restore();

  // 입 안과 혀
  const tipX = JAW_HINGE.x + Math.cos(jaw) * 100;
  const tipY = JAW_HINGE.y + Math.sin(jaw) * 100;
  ctx.beginPath();
  ctx.moveTo(JAW_HINGE.x - 12, JAW_HINGE.y);
  ctx.lineTo(130, 20);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
  ctx.fillStyle = C.mouth;
  ctx.fill();
}

function headPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-70, 6);
  ctx.bezierCurveTo(-82, -32, -64, -66, -30, -78); // 뒤통수
  ctx.lineTo(8, -86); // 정수리
  ctx.bezierCurveTo(32, -84, 48, -66, 64, -54); // 이마에서 눈두덩으로
  ctx.bezierCurveTo(82, -48, 100, -48, 116, -40); // 콧등
  ctx.bezierCurveTo(134, -36, 146, -14, 140, 8); // 코끝
  ctx.quadraticCurveTo(138, 18, 130, 21); // 윗입술 앞
  ctx.bezierCurveTo(104, 26, 86, 36, 62, 33); // 입술선
  ctx.quadraticCurveTo(44, 30, 30, 31);
  ctx.bezierCurveTo(16, 50, -12, 60, -38, 56); // 볼 아래
  ctx.lineTo(-96, 74); // 뒤로 뻗은 턱뼈 돌기
  ctx.lineTo(-66, 36);
  ctx.quadraticCurveTo(-70, 22, -70, 6);
  ctx.closePath();
}

function drawEye(ctx, open, fierce) {
  const cx = 42;
  const cy = -33;

  // 눈구멍
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy + 3);
  ctx.quadraticCurveTo(cx - 4, cy - 20, cx + 26, cy - 3);
  ctx.quadraticCurveTo(cx + 6, cy + 17, cx - 28, cy + 3);
  ctx.closePath();
  ctx.fillStyle = '#4a0a10';
  ctx.fill();

  if (open < 0.12) {
    // 감은 눈
    ctx.beginPath();
    ctx.moveTo(cx - 19, cy);
    ctx.quadraticCurveTo(cx, cy + 14, cx + 19, cy - 1);
    ctx.strokeStyle = '#1c0508';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  }

  const eyeShape = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 21, cy + 3);
    ctx.quadraticCurveTo(cx - 2, cy - 19 * open, cx + 20, cy - 3);
    ctx.quadraticCurveTo(cx + 3, cy + 15 * open, cx - 21, cy + 3);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = `rgba(255, 190, 60, ${(0.35 + 0.6 * fierce).toFixed(3)})`;
  ctx.shadowBlur = 8 + 26 * fierce;
  const g = ctx.createRadialGradient(cx + 2, cy, 1, cx + 2, cy, 20);
  g.addColorStop(0, '#fff6b0');
  g.addColorStop(0.5, '#ffc933');
  g.addColorStop(1, '#f07a14');
  eyeShape();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  ctx.save();
  eyeShape();
  ctx.clip();
  ellipse(ctx, cx + 2, cy, lerp(5.6, 3.2, fierce), 14);
  ctx.fillStyle = '#1c0508';
  ctx.fill();
  ellipse(ctx, cx - 4, cy - 5, 3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  eyeShape();
  ctx.strokeStyle = C.out;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// 머리 앞쪽: 아래턱, 이빨, 머리, 비늘, 눈, 큰 뿔
function drawHeadFront(ctx, jaw, open, fierce) {
  /* 아래턱 */
  ctx.save();
  ctx.translate(JAW_HINGE.x, JAW_HINGE.y);
  ctx.rotate(jaw);
  // 아랫니
  for (const [x, len] of [
    [92, 17],
    [76, 12],
    [60, 10],
    [44, 8],
  ]) {
    spike(ctx, x - 6, 2, x + 1, -len, x + 7, 2, C.horn, 3);
  }
  const jg = ctx.createLinearGradient(0, -6, 0, 36);
  jg.addColorStop(0, '#f0604a');
  jg.addColorStop(1, '#b3242a');
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.quadraticCurveTo(30, 6, 100, -7);
  ctx.lineTo(108, 2);
  ctx.bezierCurveTo(110, 14, 100, 20, 86, 21);
  ctx.lineTo(80, 37); // 턱 가시
  ctx.lineTo(66, 24);
  ctx.lineTo(54, 38);
  ctx.lineTo(42, 27);
  ctx.quadraticCurveTo(20, 32, 0, 31);
  ctx.lineTo(-12, 46);
  ctx.lineTo(-24, 30);
  ctx.quadraticCurveTo(-46, 24, -36, 0);
  ctx.closePath();
  paint(ctx, jg);
  // 아래턱의 금빛 줄
  ctx.beginPath();
  ctx.moveTo(-14, 16);
  ctx.quadraticCurveTo(40, 20, 96, 9);
  ctx.strokeStyle = 'rgba(246, 196, 83, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  /* 윗니와 코뿔 */
  for (const [x, y, len] of [
    [120, 22, 24],
    [104, 26, 15],
    [90, 30, 13],
    [76, 32, 12],
    [62, 32, 10],
    [48, 31, 8],
  ]) {
    spike(ctx, x - 7, y - 6, x - 1, y + len, x + 7, y - 6, C.horn, 3);
  }
  spike(ctx, 108, -38, 127, -70, 136, -24, C.horn);

  /* 뒤통수 가시 */
  spike(ctx, -44, -70, -78, -100, -62, -54, C.amber);
  spike(ctx, -66, -46, -104, -62, -74, -24, C.amber);

  /* 머리 */
  const hg = ctx.createLinearGradient(0, -86, 0, 66);
  hg.addColorStop(0, '#f4553c');
  hg.addColorStop(0.5, '#d62f2a');
  hg.addColorStop(1, '#9d1a21');
  headPath(ctx);
  paint(ctx, hg);

  ctx.save();
  headPath(ctx);
  ctx.clip();
  // 비늘
  ctx.strokeStyle = 'rgba(110, 16, 22, 0.42)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = -92 + col * 17 + (row % 2) * 8.5;
      const y = -70 + row * 14;
      if (x > 16 - row * 1.5) continue;
      ctx.beginPath();
      ctx.arc(x, y, 8.5, rad(20), rad(160));
      ctx.stroke();
    }
  }
  // 볼판
  ctx.beginPath();
  ctx.moveTo(-58, 8);
  ctx.bezierCurveTo(-36, -10, 4, -2, 18, 26);
  ctx.bezierCurveTo(4, 48, -24, 56, -46, 50);
  ctx.lineTo(-88, 66);
  ctx.closePath();
  ctx.fillStyle = 'rgba(244, 108, 80, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 16, 22, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // 콧등의 밝은 면
  ctx.beginPath();
  ctx.moveTo(66, -46);
  ctx.bezierCurveTo(84, -41, 100, -41, 116, -33);
  ctx.quadraticCurveTo(130, -26, 134, -10);
  ctx.strokeStyle = 'rgba(255, 170, 140, 0.6)';
  ctx.lineWidth = 6;
  ctx.stroke();
  // 주둥이 아래 그늘
  ctx.beginPath();
  ctx.moveTo(30, 24);
  ctx.quadraticCurveTo(86, 30, 136, 12);
  ctx.strokeStyle = 'rgba(90, 10, 18, 0.5)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.restore();

  // 콧구멍
  ellipse(ctx, 124, -12, 7.5, 4.2, rad(-28));
  ctx.fillStyle = C.out;
  ctx.fill();

  drawEye(ctx, open, fierce);

  /* 눈썹 뼈. 값이 크면 사납게 내려온다. */
  const drop = 7 * fierce;
  ctx.beginPath();
  ctx.moveTo(-26, -74);
  ctx.lineTo(34, -70);
  ctx.lineTo(80, -44 + drop);
  ctx.lineTo(68, -40 + drop);
  ctx.lineTo(36, -53 + drop * 0.4);
  ctx.lineTo(4, -50);
  ctx.closePath();
  paint(ctx, '#8c1a20', 4);
  ctx.beginPath();
  ctx.moveTo(-14, -68);
  ctx.lineTo(32, -65);
  ctx.lineTo(70, -44 + drop);
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  drawHorn(ctx, false);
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
  const flare = smooth(8, 90, shown); // 볏이 서는 정도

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

  // 머리 자세. 쉴 때는 고개를 떨군다.
  const headPos = {
    x: HEAD.x - 8 * rest,
    y: HEAD.y + 56 * rest + Math.sin(breath) * lerp(2, 6, rest) + Math.sin(t * 31) * 1.2 * fierce * (t === 0 ? 0 : 1),
  };
  const headRot = rad(13) * rest;
  const origin = {
    x: headPos.x + (MOUTH.x * Math.cos(headRot) - MOUTH.y * Math.sin(headRot)) * HEAD_SCALE,
    y: headPos.y + (MOUTH.x * Math.sin(headRot) + MOUTH.y * Math.cos(headRot)) * HEAD_SCALE,
  };

  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(headRot);
  ctx.scale(HEAD_SCALE, HEAD_SCALE);
  drawHeadBack(ctx, jaw, flare, t);
  ctx.restore();

  drawFire(ctx, origin, shown, t);

  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(headRot);
  ctx.scale(HEAD_SCALE, HEAD_SCALE);
  drawHeadFront(ctx, jaw, eyeOpen, fierce);
  ctx.restore();

  // 불빛이 주둥이에 비친다.
  if (v > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(AX + 50, AY, 0, AX + 50, AY, 240);
    g.addColorStop(0, `rgba(255, 170, 70, ${(0.3 * smooth(0, 60, shown)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(AX + 50, AY, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSleep(ctx, headPos.x + 120, headPos.y - 130, 1 - smooth(1, 7, shown), t);
  drawKnob(ctx, shown, scale, active, document.activeElement?.id === 'controller');
  drawValue(ctx, value, scale);
}
