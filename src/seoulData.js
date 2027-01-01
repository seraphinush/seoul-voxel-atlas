export const WORLD_W = 96;
export const WORLD_D = 84;

export const DENSITY_PRESETS = {
  '1x': {
    id: '1x',
    label: '1x',
    tag: '128x112',
    desc: 'Classic',
    width: 128,
    depth: 112,
    detailLevel: 2,
  },
  '2x': {
    id: '2x',
    label: '2x',
    tag: '160x140',
    desc: 'Hi-Res',
    width: 160,
    depth: 140,
    detailLevel: 3,
  },
  '3x': {
    id: '3x',
    label: '3x',
    tag: '192x168',
    desc: 'Ultra',
    width: 192,
    depth: 168,
    detailLevel: 4,
  },
  '4x': {
    id: '4x',
    label: '4x',
    tag: '222x194',
    desc: 'Mega',
    width: 222,
    depth: 194,
    detailLevel: 5,
  },
  '5x': {
    id: '5x',
    label: '5x',
    tag: '252x220',
    desc: 'Hyper',
    width: 252,
    depth: 220,
    detailLevel: 6,
  },
};

export const ZONES = {
  green: {
    id: 'green',
    label: 'GREEN',
    subtitle: 'Mountains, Forests & Parks',
    swatch: '#4ea84f',
  },
  commerce: {
    id: 'commerce',
    label: 'COMMERCE',
    subtitle: 'CBD, Retail & Landmarks',
    swatch: '#e86f3a',
  },
  housing: {
    id: 'housing',
    label: 'HOUSING',
    subtitle: 'Apartment Danji & Homes',
    swatch: '#5e88dc',
  },
  none: {
    id: 'none',
    label: 'NONE',
    subtitle: 'Rivers, Roads, Rail & Fringe',
    swatch: '#a89f8e',
  },
};

function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

const SEOUL_BOUNDARY = [
  [-0.90, -0.06],
  [-0.82, -0.22],
  [-0.64, -0.26],
  [-0.44, -0.44],
  [-0.24, -0.68],
  [-0.06, -0.84],
  [0.14, -0.92],
  [0.34, -0.84],
  [0.52, -0.64],
  [0.54, -0.34],
  [0.64, -0.14],
  [0.86, -0.12],
  [0.92, 0.08],
  [0.80, 0.30],
  [0.68, 0.52],
  [0.44, 0.66],
  [0.24, 0.84],
  [0.02, 0.78],
  [-0.22, 0.78],
  [-0.44, 0.72],
  [-0.58, 0.44],
  [-0.76, 0.24],
];

function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function distToPolyline(x, z, pts) {
  let best = Infinity;
  let bestT = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) {
      best = d;
      bestT = i / (pts.length - 1);
    }
  }
  return { dist: best, t: bestT };
}

const HAN_RIVER_POINTS = [
  [1.04, -0.04],
  [0.82, -0.02],
  [0.64, 0.08],
  [0.48, 0.16],
  [0.32, 0.14],
  [0.18, 0.13],
  [0.04, 0.18],
  [-0.08, 0.16],
  [-0.22, 0.11],
  [-0.36, 0.07],
  [-0.50, -0.02],
  [-0.66, -0.11],
  [-0.84, -0.20],
  [-1.04, -0.27],
];

const SAETGANG_POINTS = [
  [-0.18, 0.14],
  [-0.25, 0.21],
  [-0.34, 0.18],
  [-0.41, 0.09],
];

const JUNGNANGCHEON_POINTS = [
  [0.24, -0.96],
  [0.26, -0.64],
  [0.30, -0.34],
  [0.26, -0.10],
  [0.21, 0.12],
];

const ANYANGCHEON_POINTS = [
  [-0.52, 0.88],
  [-0.54, 0.56],
  [-0.51, 0.28],
  [-0.50, 0.02],
];

const TANCHEON_POINTS = [
  [0.54, 0.86],
  [0.48, 0.58],
  [0.45, 0.34],
  [0.44, 0.16],
];

const CHEONGGYECHEON_POINTS = [
  [-0.06, -0.13],
  [0.03, -0.13],
  [0.14, -0.12],
  [0.24, -0.09],
];

const YANGJAECHEON_POINTS = [
  [0.06, 0.50],
  [0.22, 0.45],
  [0.36, 0.43],
  [0.46, 0.40],
];

const MAJOR_AVENUES = [
  { name: 'Gangbyeonbuk-ro', points: [[-0.84, -0.17], [-0.52, -0.01], [-0.20, 0.10], [0.06, 0.14], [0.34, 0.10], [0.68, 0.02], [0.90, -0.04]] },
  { name: 'Olympic-daero', points: [[-0.86, -0.11], [-0.46, 0.08], [-0.12, 0.21], [0.16, 0.18], [0.48, 0.21], [0.76, 0.09], [0.92, 0.05]] },
  { name: 'Naebu Expressway', points: [[-0.50, -0.14], [-0.30, -0.24], [-0.04, -0.32], [0.18, -0.26], [0.27, -0.05], [0.29, 0.08]] },
  { name: 'Gyeongbu Expressway', points: [[0.12, 0.14], [0.15, 0.26], [0.18, 0.42], [0.23, 0.62], [0.26, 0.80]] },
  { name: 'Nambu Beltway', points: [[-0.78, 0.05], [-0.62, 0.28], [-0.44, 0.44], [-0.14, 0.45], [0.16, 0.46], [0.46, 0.46], [0.64, 0.46]] },
  { name: 'Dongbu Expressway', points: [[0.22, -0.84], [0.26, -0.52], [0.31, -0.22], [0.25, 0.05]] },
  { name: 'Sejong-daero & Hangang-daero', points: [[-0.05, -0.22], [-0.06, -0.04], [-0.10, 0.10]] },
  { name: 'Sinchon-Jongno-Cheonho Corridor', points: [[-0.36, -0.08], [-0.18, -0.10], [-0.05, -0.13], [0.24, -0.14], [0.56, -0.05]] },
  { name: 'Teheran-ro', points: [[0.14, 0.35], [0.44, 0.28]] },
  { name: 'Gangnam-daero', points: [[0.19, 0.18], [0.22, 0.54]] },
  { name: 'Olympic-ro', points: [[0.46, 0.25], [0.76, 0.25]] },
  { name: 'Yeouidaero', points: [[-0.36, 0.14], [-0.20, 0.14]] },
  { name: 'Mapo-daero', points: [[-0.24, 0.03], [-0.15, -0.06]] },
];

const INFRA_ZONES = [
  { name: 'Yongsan Rail Yard', x: -0.13, z: 0.06, rX: 0.045, rZ: 0.028 },
  { name: 'Susaek Rail Depot', x: -0.45, z: -0.23, rX: 0.055, rZ: 0.022 },
  { name: 'Cheongnyangni / Imun Rail Yard', x: 0.28, z: -0.25, rX: 0.026, rZ: 0.052 },
  { name: 'Guro Rail Yard', x: -0.52, z: 0.32, rX: 0.042, rZ: 0.026 },
  { name: 'Jamsil Sports Complex', x: 0.45, z: 0.23, rX: 0.034, rZ: 0.028 },
  { name: 'Gimpo Airport Runways', x: -0.82, z: -0.02, rX: 0.078, rZ: 0.068 },
];

const MOUNTAINS = [
  { name: 'Bukhansan', x: -0.12, z: -0.60, rX: 0.24, rZ: 0.20, elev: 836, sharp: 1.4 },
  { name: 'Insubong Crag', x: -0.08, z: -0.64, rX: 0.09, rZ: 0.08, elev: 810, sharp: 1.7 },
  { name: 'Bukhansan Ridge', x: -0.22, z: -0.46, rX: 0.17, rZ: 0.15, elev: 610, sharp: 1.25 },
  { name: 'Dobongsan', x: 0.09, z: -0.80, rX: 0.18, rZ: 0.15, elev: 740, sharp: 1.5 },
  { name: 'Suraksan', x: 0.38, z: -0.76, rX: 0.15, rZ: 0.15, elev: 638, sharp: 1.35 },
  { name: 'Bulamsan', x: 0.49, z: -0.54, rX: 0.14, rZ: 0.13, elev: 508, sharp: 1.28 },
  { name: 'Bugaksan', x: -0.04, z: -0.29, rX: 0.11, rZ: 0.09, elev: 342, sharp: 1.3 },
  { name: 'Inwangsan', x: -0.15, z: -0.23, rX: 0.10, rZ: 0.09, elev: 338, sharp: 1.38 },
  { name: 'Ansan', x: -0.23, z: -0.18, rX: 0.09, rZ: 0.08, elev: 296, sharp: 1.22 },
  { name: 'Baengnyeonsan', x: -0.32, z: -0.26, rX: 0.10, rZ: 0.09, elev: 216, sharp: 1.2 },
  { name: 'Bongsan', x: -0.41, z: -0.34, rX: 0.10, rZ: 0.10, elev: 209, sharp: 1.15 },
  { name: 'Namsan', x: -0.01, z: -0.02, rX: 0.11, rZ: 0.08, elev: 262, sharp: 1.32 },
  { name: 'Naksan', x: 0.07, z: -0.18, rX: 0.06, rZ: 0.06, elev: 125, sharp: 1.15 },
  { name: 'Hannam Maebongsan', x: 0.11, z: 0.01, rX: 0.075, rZ: 0.065, elev: 175, sharp: 1.18 },
  { name: 'Eungbongsan', x: 0.19, z: 0.03, rX: 0.055, rZ: 0.05, elev: 81, sharp: 1.15 },
  { name: 'Gaeunsan', x: 0.10, z: -0.34, rX: 0.09, rZ: 0.08, elev: 134, sharp: 1.1 },
  { name: 'Opaesan', x: 0.16, z: -0.49, rX: 0.09, rZ: 0.08, elev: 123, sharp: 1.15 },
  { name: 'Byeogosan (Dream Forest)', x: 0.19, z: -0.56, rX: 0.08, rZ: 0.07, elev: 135, sharp: 1.15 },
  { name: 'Choansan', x: 0.27, z: -0.64, rX: 0.07, rZ: 0.07, elev: 114, sharp: 1.15 },
  { name: 'Cheonjangsan', x: 0.25, z: -0.30, rX: 0.075, rZ: 0.07, elev: 140, sharp: 1.15 },
  { name: 'Baebongsan', x: 0.30, z: -0.16, rX: 0.07, rZ: 0.065, elev: 106, sharp: 1.15 },
  { name: 'Bonghwasan', x: 0.46, z: -0.34, rX: 0.085, rZ: 0.08, elev: 160, sharp: 1.18 },
  { name: 'Yongmasan', x: 0.56, z: -0.22, rX: 0.11, rZ: 0.11, elev: 348, sharp: 1.28 },
  { name: 'Achasan', x: 0.58, z: -0.09, rX: 0.11, rZ: 0.12, elev: 295, sharp: 1.2 },
  { name: 'Nogosan', x: -0.23, z: -0.08, rX: 0.06, rZ: 0.055, elev: 106, sharp: 1.15 },
  { name: 'Wausan', x: -0.32, z: -0.05, rX: 0.055, rZ: 0.05, elev: 79, sharp: 1.15 },
  { name: 'Seongmisan', x: -0.39, z: -0.13, rX: 0.055, rZ: 0.05, elev: 66, sharp: 1.15 },
  { name: 'Sangam Maebongsan', x: -0.50, z: -0.15, rX: 0.06, rZ: 0.055, elev: 93, sharp: 1.15 },
  { name: 'Haneul Park Hill', x: -0.57, z: -0.11, rX: 0.058, rZ: 0.048, elev: 98, sharp: 1.05 },
  { name: 'Noeul Park Hill', x: -0.63, z: -0.15, rX: 0.055, rZ: 0.045, elev: 94, sharp: 1.05 },
  { name: 'Gaehwasan', x: -0.84, z: -0.15, rX: 0.085, rZ: 0.075, elev: 128, sharp: 1.2 },
  { name: 'Ujangsan', x: -0.71, z: 0.06, rX: 0.075, rZ: 0.065, elev: 99, sharp: 1.15 },
  { name: 'Bongjesan', x: -0.65, z: 0.14, rX: 0.08, rZ: 0.07, elev: 117, sharp: 1.18 },
  { name: 'Jiyangsan', x: -0.68, z: 0.27, rX: 0.085, rZ: 0.075, elev: 137, sharp: 1.18 },
  { name: 'Seodalsan (Dongjak)', x: -0.12, z: 0.27, rX: 0.095, rZ: 0.08, elev: 179, sharp: 1.18 },
  { name: 'Guksabong', x: -0.22, z: 0.35, rX: 0.095, rZ: 0.085, elev: 179, sharp: 1.18 },
  { name: 'Kkachisan (Sadang)', x: -0.05, z: 0.43, rX: 0.08, rZ: 0.075, elev: 127, sharp: 1.15 },
  { name: 'Seoripul Hill', x: 0.04, z: 0.35, rX: 0.075, rZ: 0.07, elev: 112, sharp: 1.15 },
  { name: 'Hoamsan', x: -0.37, z: 0.65, rX: 0.13, rZ: 0.12, elev: 393, sharp: 1.28 },
  { name: 'Samseongsan', x: -0.28, z: 0.67, rX: 0.14, rZ: 0.13, elev: 481, sharp: 1.25 },
  { name: 'Gwanaksan', x: -0.14, z: 0.70, rX: 0.26, rZ: 0.22, elev: 632, sharp: 1.35 },
  { name: 'Umyeonsan', x: 0.09, z: 0.54, rX: 0.13, rZ: 0.10, elev: 293, sharp: 1.22 },
  { name: 'Cheonggyesan', x: 0.25, z: 0.78, rX: 0.21, rZ: 0.19, elev: 618, sharp: 1.3 },
  { name: 'Dogok Maebongsan', x: 0.27, z: 0.44, rX: 0.06, rZ: 0.055, elev: 96, sharp: 1.15 },
  { name: 'Guryongsan', x: 0.32, z: 0.58, rX: 0.12, rZ: 0.10, elev: 306, sharp: 1.24 },
  { name: 'Daemosan', x: 0.43, z: 0.57, rX: 0.13, rZ: 0.11, elev: 293, sharp: 1.2 },
  { name: 'Cheonmasan (Songpa)', x: 0.69, z: 0.44, rX: 0.10, rZ: 0.09, elev: 144, sharp: 1.18 },
  { name: 'Iljasan', x: 0.78, z: 0.18, rX: 0.09, rZ: 0.12, elev: 155, sharp: 1.15 },
  { name: 'Godeoksan', x: 0.80, z: -0.02, rX: 0.08, rZ: 0.075, elev: 85, sharp: 1.15 },
  { name: 'Cheonggyesan South (Gwacheon)', x: 0.28, z: 0.92, rX: 0.22, rZ: 0.18, elev: 545, sharp: 1.28 },
  { name: 'Surisan / Anyang Ridge', x: -0.44, z: 0.94, rX: 0.22, rZ: 0.18, elev: 410, sharp: 1.25 },
  { name: 'Gureumsan (Gwangmyeong)', x: -0.68, z: 0.58, rX: 0.15, rZ: 0.16, elev: 237, sharp: 1.2 },
  { name: 'Wonmisan / Seongjusan (Bucheon)', x: -0.84, z: 0.42, rX: 0.15, rZ: 0.16, elev: 217, sharp: 1.2 },
  { name: 'Gyeyangsan (Incheon)', x: -0.98, z: 0.12, rX: 0.16, rZ: 0.16, elev: 395, sharp: 1.3 },
  { name: 'Namhansan (Namhansanseong)', x: 0.84, z: 0.68, rX: 0.24, rZ: 0.24, elev: 522, sharp: 1.26 },
  { name: 'Geomdansan (Hanam)', x: 0.98, z: 0.22, rX: 0.20, rZ: 0.20, elev: 657, sharp: 1.32 },
  { name: 'Guri / Mangwusan East', x: 0.72, z: -0.32, rX: 0.16, rZ: 0.16, elev: 282, sharp: 1.2 },
  { name: 'Namyangju Foothills', x: 0.92, z: -0.42, rX: 0.22, rZ: 0.24, elev: 420, sharp: 1.24 },
  { name: 'Suraksan North (Uijeongbu)', x: 0.56, z: -0.88, rX: 0.20, rZ: 0.18, elev: 540, sharp: 1.28 },
  { name: 'Sapaesan (North Dobong)', x: 0.04, z: -0.95, rX: 0.20, rZ: 0.16, elev: 552, sharp: 1.32 },
  { name: 'Nogosan (Goyang)', x: -0.38, z: -0.82, rX: 0.20, rZ: 0.18, elev: 496, sharp: 1.26 },
  { name: 'Deogyang / Haengjusan (Goyang)', x: -0.78, z: -0.40, rX: 0.14, rZ: 0.12, elev: 125, sharp: 1.15 },
];

const URBAN_PARKS = [
  { x: 0.25, z: 0.05, rX: 0.065, rZ: 0.05 },
  { x: 0.66, z: 0.26, rX: 0.08, rZ: 0.065 },
  { x: -0.54, z: -0.14, rX: 0.085, rZ: 0.065 },
  { x: -0.05, z: 0.09, rX: 0.075, rZ: 0.055 },
  { x: 0.44, z: -0.04, rX: 0.055, rZ: 0.05 },
  { x: 0.05, z: -0.18, rX: 0.045, rZ: 0.04 },
  { x: 0.16, z: -0.54, rX: 0.065, rZ: 0.06 },
  { x: -0.32, z: 0.36, rX: 0.05, rZ: 0.045 },
  { x: -0.70, z: -0.08, rX: 0.055, rZ: 0.045 },
  { x: 0.50, z: 0.21, rX: 0.032, rZ: 0.025 },
];

const COMMERCE_HUBS = [
  { name: 'Jongno-Myeongdong CBD', x: -0.04, z: -0.13, rX: 0.14, rZ: 0.095 },
  { name: 'Euljiro-Dongdaemun', x: 0.12, z: -0.11, rX: 0.10, rZ: 0.075 },
  { name: 'Gangnam-Teheran-ro', x: 0.27, z: 0.34, rX: 0.17, rZ: 0.09 },
  { name: 'Samseong COEX', x: 0.40, z: 0.28, rX: 0.105, rZ: 0.08 },
  { name: 'Yeouido Finance', x: -0.29, z: 0.14, rX: 0.095, rZ: 0.058 },
  { name: 'Jamsil-Lotte', x: 0.53, z: 0.24, rX: 0.095, rZ: 0.075 },
  { name: 'Hongdae-Sinchon', x: -0.33, z: -0.07, rX: 0.11, rZ: 0.075 },
  { name: 'Yongsan-Itaewon', x: -0.11, z: 0.06, rX: 0.095, rZ: 0.065 },
  { name: 'Seongsu Creative', x: 0.33, z: 0.04, rX: 0.085, rZ: 0.07 },
  { name: 'Sangam DMC', x: -0.50, z: -0.21, rX: 0.085, rZ: 0.065 },
  { name: 'Gasan-Guro Digital', x: -0.54, z: 0.42, rX: 0.10, rZ: 0.095 },
  { name: 'Yeongdeungpo Station', x: -0.38, z: 0.22, rX: 0.085, rZ: 0.065 },
  { name: 'Magok R&D', x: -0.76, z: -0.05, rX: 0.095, rZ: 0.07 },
  { name: 'Cheongnyangni Hub', x: 0.25, z: -0.17, rX: 0.085, rZ: 0.065 },
  { name: 'Sinsa-Garosugil', x: 0.16, z: 0.23, rX: 0.085, rZ: 0.06 },
  { name: 'Seocho Legal', x: 0.10, z: 0.38, rX: 0.095, rZ: 0.07 },
  { name: 'Pangyo-Seongnam', x: 0.44, z: 0.88, rX: 0.14, rZ: 0.10 },
  { name: 'Anyang-Pyeongchon', x: -0.26, z: 0.92, rX: 0.12, rZ: 0.08 },
  { name: 'Bucheon Jung-dong', x: -0.82, z: 0.26, rX: 0.12, rZ: 0.08 },
  { name: 'Goyang-Hwajeong', x: -0.66, z: -0.58, rX: 0.14, rZ: 0.10 },
  { name: 'Uijeongbu Central', x: 0.24, z: -0.94, rX: 0.11, rZ: 0.07 },
  { name: 'Guri-Dasan', x: 0.72, z: -0.18, rX: 0.10, rZ: 0.07 },
  { name: 'Hanam Misa', x: 0.86, z: 0.05, rX: 0.09, rZ: 0.07 },
  { name: 'Gwangmyeong Cheolsan', x: -0.62, z: 0.46, rX: 0.09, rZ: 0.07 },
];

const APARTMENT_CORES = [
  { x: 0.08, z: 0.25, r: 0.11 },
  { x: 0.22, z: 0.20, r: 0.09 },
  { x: 0.34, z: 0.42, r: 0.11 },
  { x: 0.56, z: 0.35, r: 0.14 },
  { x: -0.56, z: 0.17, r: 0.10 },
  { x: 0.34, z: -0.52, r: 0.14 },
  { x: 0.74, z: 0.05, r: 0.13 },
  { x: -0.22, z: -0.02, r: 0.09 },
  { x: -0.70, z: 0.11, r: 0.12 },
  { x: 0.38, z: -0.26, r: 0.11 },
  { x: -0.22, z: 0.42, r: 0.13 },
  { x: 0.16, z: -0.44, r: 0.11 },
  { x: -0.34, z: -0.42, r: 0.11 },
];

const SEOUL_DISTRICTS = [
  { id: 'jongno', name: 'JONGNO-GU', ko: '종로구', x: -0.05, z: -0.21, note: '600 YEARS OF PALACES + 1,400 COFFEE SHOPS.' },
  { id: 'jung', name: 'JUNG-GU', ko: '중구', x: -0.01, z: -0.08, note: 'MYEONGDONG NEON + NAMSAN CABLE CAR HQ.' },
  { id: 'yongsan', name: 'YONGSAN-GU', ko: '용산구', x: -0.04, z: 0.06, note: 'GEOGRAPHIC BULLSEYE. WATCH FOR NAMSAN WIND.' },
  { id: 'seongdong', name: 'SEONGDONG-GU', ko: '성동구', x: 0.25, z: -0.01, note: 'SEONGSU BRICK FACTORIES TURNED POP-UP LABS.' },
  { id: 'gwangjin', name: 'GWANGJIN-GU', ko: '광진구', x: 0.48, z: -0.04, note: 'ACHASAN SUNRISES + KONKUK MIDNIGHT SNACKS.' },
  { id: 'dongdaemun', name: 'DONGDAEMUN-GU', ko: '동대문구', x: 0.23, z: -0.19, note: 'HERBAL MEDICINE + HIGH-SPEED RAIL HUB.' },
  { id: 'jungnang', name: 'JUNGNANG-GU', ko: '중랑구', x: 0.43, z: -0.28, note: 'JUNGNANGCHEON BIKE LANES & ROSE TUNNELS.' },
  { id: 'seongbuk', name: 'SEONGBUK-GU', ko: '성북구', x: 0.09, z: -0.34, note: 'STEEP HILLSIDE STREETS. CALVES OF STEEL.' },
  { id: 'gangbuk', name: 'GANGBUK-GU', ko: '강북구', x: 0.08, z: -0.54, note: 'BUKHANSAN GATEWAY. NEON HIKING VEST ZONE.' },
  { id: 'dobong', name: 'DOBONG-GU', ko: '도봉구', x: 0.14, z: -0.76, note: 'GRANITE SPIRES OF DOBONGSAN. MAX ALTITUDE.' },
  { id: 'nowon', name: 'NOWON-GU', ko: '노원구', x: 0.35, z: -0.60, note: 'MEGA APARTMENT DANJI PRECISION GRID.' },
  { id: 'eunpyeong', name: 'EUNPYEONG-GU', ko: '은평구', x: -0.30, z: -0.44, note: 'HANOK VILLAGE TUCKED UNDER BUKHANSAN.' },
  { id: 'seodaemun', name: 'SEODAEMUN-GU', ko: '서대문구', x: -0.24, z: -0.18, note: 'SINCHON CAMPUS ENERGY + ANSAN WOODLANDS.' },
  { id: 'mapo', name: 'MAPO-GU', ko: '마포구', x: -0.35, z: -0.07, note: 'HONGDAE BUSKERS + WORLD CUP STADIUM.' },
  { id: 'yangcheon', name: 'YANGCHEON-GU', ko: '양천구', x: -0.57, z: 0.18, note: 'MOKDONG HYPER-ORGANIZED APARTMENT BLOCKS.' },
  { id: 'gangseo', name: 'GANGSEO-GU', ko: '강서구', x: -0.74, z: 0.01, note: 'GIMPO RUNWAYS + BOTANIC GREENHOUSE DOME.' },
  { id: 'guro', name: 'GURO-GU', ko: '구로구', x: -0.57, z: 0.34, note: 'G-VALLEY TECH TOWERS & 24/7 KEYBOARD CLACKS.' },
  { id: 'geumcheon', name: 'GEUMCHEON-GU', ko: '금천구', x: -0.48, z: 0.56, note: 'GASAN DIGITAL COMPLEX & FACTORY OUTLETS.' },
  { id: 'yeongdeungpo', name: 'YEONGDEUNGPO-GU', ko: '영등포구', x: -0.34, z: 0.19, note: 'YEOUIDO ISLAND FINANCE + SPRING CHERRY TREES.' },
  { id: 'dongjak', name: 'DONGJAK-GU', ko: '동작구', x: -0.19, z: 0.29, note: 'NORYANGJIN FISH MARKET + HAN RIVER VIEWS.' },
  { id: 'gwanak', name: 'GWANAK-GU', ko: '관악구', x: -0.18, z: 0.56, note: 'GWANAKSAN BOULDERS + SNU MOUNTAIN CAMPUS.' },
  { id: 'seocho', name: 'SEOCHO-GU', ko: '서초구', x: 0.10, z: 0.42, note: 'BANPO RAINBOW FOUNTAIN + UMYEONSAN GREEN.' },
  { id: 'gangnam', name: 'GANGNAM-GU', ko: '강남구', x: 0.28, z: 0.33, note: 'TEHERAN-RO TOWERS. 100% ICED AMERICANO.' },
  { id: 'songpa', name: 'SONGPA-GU', ko: '송파구', x: 0.55, z: 0.31, note: 'LOTTE WORLD TOWER (555M) + OLYMPIC RINGS.' },
  { id: 'gangdong', name: 'GANGDONG-GU', ko: '강동구', x: 0.76, z: 0.06, note: 'PREHISTORIC AMSA-DONG MEETS SKYLINE DANJI.' },
];

const SEOUL_DONGS = [
  { gu: 'jongno', ko: '삼청동', name: 'SAMCHEONG-DONG', x: -0.02, z: -0.22 },
  { gu: 'jongno', ko: '부암동', name: 'BUAM-DONG', x: -0.10, z: -0.27 },
  { gu: 'jongno', ko: '평창동', name: 'PYEONGCHANG-DONG', x: -0.09, z: -0.39 },
  { gu: 'jongno', ko: '혜화동', name: 'HYEHWA-DONG', x: 0.06, z: -0.21 },
  { gu: 'jongno', ko: '종로1가동', name: 'JONGNO 1-GA', x: -0.04, z: -0.15 },
  { gu: 'jung', ko: '명동', name: 'MYEONG-DONG', x: -0.03, z: -0.10 },
  { gu: 'jung', ko: '을지로동', name: 'EULJIRO-DONG', x: 0.04, z: -0.10 },
  { gu: 'jung', ko: '신당동', name: 'SINDANG-DONG', x: 0.11, z: -0.08 },
  { gu: 'jung', ko: '회현동', name: 'HOEHYEON-DONG', x: -0.06, z: -0.06 },
  { gu: 'yongsan', ko: '이태원동', name: 'ITAEWON-DONG', x: 0.02, z: 0.02 },
  { gu: 'yongsan', ko: '한남동', name: 'HANNAM-DONG', x: 0.08, z: 0.04 },
  { gu: 'yongsan', ko: '이촌동', name: 'ICHON-DONG', x: -0.07, z: 0.12 },
  { gu: 'yongsan', ko: '한강로동', name: 'HANGANGNO-DONG', x: -0.11, z: 0.05 },
  { gu: 'seongdong', ko: '성수동', name: 'SEONGSU-DONG', x: 0.31, z: 0.03 },
  { gu: 'seongdong', ko: '왕십리동', name: 'WANGSIMNI-DONG', x: 0.21, z: -0.05 },
  { gu: 'seongdong', ko: '옥수동', name: 'OKSU-DONG', x: 0.15, z: 0.06 },
  { gu: 'gwangjin', ko: '화양동', name: 'HWAYANG-DONG', x: 0.41, z: 0.02 },
  { gu: 'gwangjin', ko: '구의동', name: 'GUI-DONG', x: 0.52, z: -0.02 },
  { gu: 'gwangjin', ko: '광장동', name: 'GWANGJANG-DONG', x: 0.60, z: -0.04 },
  { gu: 'dongdaemun', ko: '청량리동', name: 'CHEONGNYANGNI', x: 0.25, z: -0.19 },
  { gu: 'dongdaemun', ko: '회기동', name: 'HOEGI-DONG', x: 0.27, z: -0.26 },
  { gu: 'dongdaemun', ko: '답십리동', name: 'DAPSIMNI-DONG', x: 0.28, z: -0.11 },
  { gu: 'jungnang', ko: '상봉동', name: 'SANGBONG-DONG', x: 0.44, z: -0.26 },
  { gu: 'jungnang', ko: '면목동', name: 'MYEONMOK-DONG', x: 0.44, z: -0.17 },
  { gu: 'jungnang', ko: '신내동', name: 'SINNAE-DONG', x: 0.49, z: -0.37 },
  { gu: 'seongbuk', ko: '성북동', name: 'SEONGBUK-DONG', x: 0.04, z: -0.30 },
  { gu: 'seongbuk', ko: '길음동', name: 'GIREUM-DONG', x: 0.11, z: -0.40 },
  { gu: 'seongbuk', ko: '안암동', name: 'ANAM-DONG', x: 0.15, z: -0.25 },
  { gu: 'gangbuk', ko: '수유동', name: 'SUYU-DONG', x: 0.09, z: -0.58 },
  { gu: 'gangbuk', ko: '미아동', name: 'MIA-DONG', x: 0.13, z: -0.49 },
  { gu: 'gangbuk', ko: '우이동', name: 'UI-DONG', x: -0.01, z: -0.66 },
  { gu: 'dobong', ko: '창동', name: 'CHANG-DONG', x: 0.20, z: -0.68 },
  { gu: 'dobong', ko: '도봉동', name: 'DOBONG-DONG', x: 0.14, z: -0.84 },
  { gu: 'nowon', ko: '상계동', name: 'SANGGYE-DONG', x: 0.36, z: -0.70 },
  { gu: 'nowon', ko: '중계동', name: 'JUNGGYE-DONG', x: 0.38, z: -0.56 },
  { gu: 'nowon', ko: '공릉동', name: 'GONGNEUNG-DONG', x: 0.42, z: -0.44 },
  { gu: 'eunpyeong', ko: '진관동', name: 'JINGWAN-DONG', x: -0.26, z: -0.57 },
  { gu: 'eunpyeong', ko: '불광동', name: 'BULGWANG-DONG', x: -0.26, z: -0.42 },
  { gu: 'eunpyeong', ko: '응암동', name: 'EUNGAM-DONG', x: -0.35, z: -0.32 },
  { gu: 'seodaemun', ko: '신촌동', name: 'SINCHON-DONG', x: -0.26, z: -0.10 },
  { gu: 'seodaemun', ko: '연희동', name: 'YEONHUI-DONG', x: -0.29, z: -0.19 },
  { gu: 'seodaemun', ko: '홍은동', name: 'HONGEUN-DONG', x: -0.22, z: -0.29 },
  { gu: 'mapo', ko: '서교동', name: 'SEOGYO-DONG', x: -0.35, z: -0.07 },
  { gu: 'mapo', ko: '연남동', name: 'YEONNAM-DONG', x: -0.36, z: -0.13 },
  { gu: 'mapo', ko: '상암동', name: 'SANGAM-DONG', x: -0.52, z: -0.20 },
  { gu: 'mapo', ko: '공덕동', name: 'GONGDEOK-DONG', x: -0.21, z: -0.03 },
  { gu: 'yangcheon', ko: '목동', name: 'MOK-DONG', x: -0.54, z: 0.14 },
  { gu: 'yangcheon', ko: '신정동', name: 'SINJEONG-DONG', x: -0.60, z: 0.22 },
  { gu: 'gangseo', ko: '마곡동', name: 'MAGOK-DONG', x: -0.75, z: -0.06 },
  { gu: 'gangseo', ko: '화곡동', name: 'HWAGOK-DONG', x: -0.70, z: 0.10 },
  { gu: 'gangseo', ko: '방화동', name: 'BANGHWA-DONG', x: -0.84, z: -0.10 },
  { gu: 'guro', ko: '신도림동', name: 'SINDORIM-DONG', x: -0.49, z: 0.27 },
  { gu: 'guro', ko: '구로동', name: 'GURO-DONG', x: -0.53, z: 0.37 },
  { gu: 'guro', ko: '개봉동', name: 'GAEBONG-DONG', x: -0.64, z: 0.34 },
  { gu: 'geumcheon', ko: '가산동', name: 'GASAN-DONG', x: -0.53, z: 0.47 },
  { gu: 'geumcheon', ko: '독산동', name: 'DOKSAN-DONG', x: -0.47, z: 0.56 },
  { gu: 'geumcheon', ko: '시흥동', name: 'SIHEUNG-DONG', x: -0.44, z: 0.67 },
  { gu: 'yeongdeungpo', ko: '여의도동', name: 'YEOUIDO-DONG', x: -0.28, z: 0.14 },
  { gu: 'yeongdeungpo', ko: '영등포동', name: 'YEONGDEUNGPO', x: -0.39, z: 0.22 },
  { gu: 'yeongdeungpo', ko: '당산동', name: 'DANGSAN-DONG', x: -0.42, z: 0.11 },
  { gu: 'dongjak', ko: '노량진동', name: 'NORYANGJIN', x: -0.22, z: 0.24 },
  { gu: 'dongjak', ko: '흑석동', name: 'HEUKSEOK-DONG', x: -0.12, z: 0.26 },
  { gu: 'dongjak', ko: '사당동', name: 'SADANG-DONG', x: -0.07, z: 0.41 },
  { gu: 'gwanak', ko: '신림동', name: 'SILLIM-DONG', x: -0.27, z: 0.49 },
  { gu: 'gwanak', ko: '봉천동', name: 'BONGCHEON-DONG', x: -0.16, z: 0.47 },
  { gu: 'seocho', ko: '반포동', name: 'BANPO-DONG', x: 0.06, z: 0.25 },
  { gu: 'seocho', ko: '서초동', name: 'SEOCHO-DONG', x: 0.10, z: 0.38 },
  { gu: 'seocho', ko: '양재동', name: 'YANGJAE-DONG', x: 0.20, z: 0.54 },
  { gu: 'seocho', ko: '방배동', name: 'BANGBAE-DONG', x: -0.01, z: 0.37 },
  { gu: 'gangnam', ko: '압구정동', name: 'APGUJEONG-DONG', x: 0.20, z: 0.20 },
  { gu: 'gangnam', ko: '청담동', name: 'CHEONGDAM-DONG', x: 0.32, z: 0.22 },
  { gu: 'gangnam', ko: '역삼동', name: 'YEOKSAM-DONG', x: 0.24, z: 0.34 },
  { gu: 'gangnam', ko: '삼성동', name: 'SAMSEONG-DONG', x: 0.38, z: 0.28 },
  { gu: 'gangnam', ko: '대치동', name: 'DAECHI-DONG', x: 0.36, z: 0.40 },
  { gu: 'gangnam', ko: '도곡동', name: 'DOGOK-DONG', x: 0.27, z: 0.46 },
  { gu: 'songpa', ko: '잠실동', name: 'JAMSIL-DONG', x: 0.52, z: 0.24 },
  { gu: 'songpa', ko: '방이동', name: 'BANGI-DONG', x: 0.65, z: 0.26 },
  { gu: 'songpa', ko: '가락동', name: 'GARAK-DONG', x: 0.61, z: 0.40 },
  { gu: 'gangdong', ko: '천호동', name: 'CHEONHO-DONG', x: 0.68, z: 0.08 },
  { gu: 'gangdong', ko: '암사동', name: 'AMSA-DONG', x: 0.72, z: -0.01 },
  { gu: 'gangdong', ko: '고덕동', name: 'GODEOK-DONG', x: 0.84, z: 0.03 },
];

export const SUBWAY_LINES = [
  {
    id: '1',
    name: 'LINE 1',
    ko: '1호선',
    color: '#0052A4',
    blueprintColor: '#52bfff',
    isLoop: false,
    stations: [
      { ko: '도봉산', name: 'Dobongsan', x: 0.17, z: -0.85 },
      { ko: '창동', name: 'Changdong', x: 0.21, z: -0.68 },
      { ko: '청량리', name: 'Cheongnyangni', x: 0.25, z: -0.18 },
      { ko: '동대문', name: 'Dongdaemun', x: 0.09, z: -0.13 },
      { ko: '종각', name: 'Jonggak', x: -0.04, z: -0.14 },
      { ko: '서울역', name: 'Seoul Stn', x: -0.11, z: -0.04 },
      { ko: '용산', name: 'Yongsan', x: -0.13, z: 0.06 },
      { ko: '노량진', name: 'Noryangjin', x: -0.22, z: 0.22 },
      { ko: '영등포', name: 'Yeongdeungpo', x: -0.39, z: 0.21 },
      { ko: '신도림', name: 'Sindorim', x: -0.49, z: 0.28 },
      { ko: '구로', name: 'Guro', x: -0.54, z: 0.34 },
      { ko: '가산디지털', name: 'Gasan Digital', x: -0.53, z: 0.47 },
      { ko: '금천구청', name: 'Geumcheon', x: -0.48, z: 0.66 },
    ],
  },
  {
    id: '2',
    name: 'LINE 2 (LOOP)',
    ko: '2호선',
    color: '#00A84D',
    blueprintColor: '#3bffa8',
    isLoop: true,
    stations: [
      { ko: '시청', name: 'City Hall', x: -0.07, z: -0.10 },
      { ko: '을지로3가', name: 'Euljiro 3-ga', x: 0.02, z: -0.10 },
      { ko: '동대문역사', name: 'DDP', x: 0.09, z: -0.09 },
      { ko: '왕십리', name: 'Wangsimni', x: 0.22, z: -0.05 },
      { ko: '성수', name: 'Seongsu', x: 0.32, z: 0.02 },
      { ko: '건대입구', name: 'Konkuk Univ', x: 0.42, z: 0.02 },
      { ko: '잠실', name: 'Jamsil', x: 0.53, z: 0.25 },
      { ko: '삼성', name: 'Samseong', x: 0.40, z: 0.28 },
      { ko: '강남', name: 'Gangnam', x: 0.21, z: 0.35 },
      { ko: '교대', name: 'Gyodae', x: 0.12, z: 0.37 },
      { ko: '사당', name: 'Sadang', x: -0.06, z: 0.42 },
      { ko: '신림', name: 'Sillim', x: -0.26, z: 0.46 },
      { ko: '구로디지털', name: 'Guro Digital', x: -0.44, z: 0.41 },
      { ko: '신도림', name: 'Sindorim', x: -0.49, z: 0.28 },
      { ko: '당산', name: 'Dangsan', x: -0.43, z: 0.10 },
      { ko: '합정', name: 'Hapjeong', x: -0.39, z: -0.04 },
      { ko: '홍대입구', name: 'Hongdae', x: -0.34, z: -0.08 },
      { ko: '신촌', name: 'Sinchon', x: -0.25, z: -0.09 },
      { ko: '충정로', name: 'Chungjeongno', x: -0.14, z: -0.10 },
    ],
  },
  {
    id: '3',
    name: 'LINE 3',
    ko: '3호선',
    color: '#EF7C1C',
    blueprintColor: '#ffa447',
    isLoop: false,
    stations: [
      { ko: '구파발', name: 'Gupabal', x: -0.30, z: -0.58 },
      { ko: '불광', name: 'Bulgwang', x: -0.26, z: -0.42 },
      { ko: '경복궁', name: 'Gyeongbokgung', x: -0.07, z: -0.18 },
      { ko: '종로3가', name: 'Jongno 3-ga', x: 0.01, z: -0.13 },
      { ko: '충무로', name: 'Chungmuro', x: 0.03, z: -0.07 },
      { ko: '옥수', name: 'Oksu', x: 0.14, z: 0.07 },
      { ko: '압구정', name: 'Apgujeong', x: 0.19, z: 0.20 },
      { ko: '고속터미널', name: 'Express Bus', x: 0.06, z: 0.26 },
      { ko: '교대', name: 'Gyodae', x: 0.12, z: 0.37 },
      { ko: '양재', name: 'Yangjae', x: 0.22, z: 0.48 },
      { ko: '도곡', name: 'Dogok', x: 0.33, z: 0.44 },
      { ko: '수서', name: 'Suseo', x: 0.54, z: 0.52 },
    ],
  },
  {
    id: '4',
    name: 'LINE 4',
    ko: '4호선',
    color: '#00A5DE',
    blueprintColor: '#52f0ff',
    isLoop: false,
    stations: [
      { ko: '당고개', name: 'Danggogae', x: 0.42, z: -0.78 },
      { ko: '노원', name: 'Nowon', x: 0.34, z: -0.66 },
      { ko: '창동', name: 'Changdong', x: 0.21, z: -0.68 },
      { ko: '미아사거리', name: 'Miasageori', x: 0.14, z: -0.46 },
      { ko: '혜화', name: 'Hyehwa', x: 0.06, z: -0.20 },
      { ko: '동대문', name: 'Dongdaemun', x: 0.09, z: -0.13 },
      { ko: '명동', name: 'Myeongdong', x: -0.02, z: -0.08 },
      { ko: '서울역', name: 'Seoul Stn', x: -0.11, z: -0.04 },
      { ko: '삼각지', name: 'Samgakji', x: -0.08, z: 0.05 },
      { ko: '이촌', name: 'Ichon', x: -0.07, z: 0.12 },
      { ko: '동작', name: 'Dongjak', x: -0.07, z: 0.24 },
      { ko: '사당', name: 'Sadang', x: -0.06, z: 0.42 },
    ],
  },
  {
    id: '5',
    name: 'LINE 5',
    ko: '5호선',
    color: '#996CAC',
    blueprintColor: '#da85ff',
    isLoop: false,
    stations: [
      { ko: '방화', name: 'Banghwa', x: -0.84, z: -0.11 },
      { ko: '김포공항', name: 'Gimpo Airport', x: -0.83, z: 0.01 },
      { ko: '화곡', name: 'Hwagok', x: -0.69, z: 0.11 },
      { ko: '목동', name: 'Mokdong', x: -0.55, z: 0.16 },
      { ko: '여의도', name: 'Yeouido', x: -0.29, z: 0.14 },
      { ko: '공덕', name: 'Gongdeok', x: -0.20, z: -0.03 },
      { ko: '광화문', name: 'Gwanghwamun', x: -0.06, z: -0.14 },
      { ko: '종로3가', name: 'Jongno 3-ga', x: 0.01, z: -0.13 },
      { ko: '왕십리', name: 'Wangsimni', x: 0.22, z: -0.05 },
      { ko: '군자', name: 'Gunja', x: 0.45, z: -0.07 },
      { ko: '천호', name: 'Cheonho', x: 0.67, z: 0.08 },
      { ko: '올림픽공원', name: 'Olympic Park', x: 0.68, z: 0.27 },
    ],
  },
  {
    id: '7',
    name: 'LINE 7',
    ko: '7호선',
    color: '#747F00',
    blueprintColor: '#cbff4d',
    isLoop: false,
    stations: [
      { ko: '도봉산', name: 'Dobongsan', x: 0.17, z: -0.85 },
      { ko: '노원', name: 'Nowon', x: 0.34, z: -0.66 },
      { ko: '태릉입구', name: 'Taereung', x: 0.41, z: -0.42 },
      { ko: '상봉', name: 'Sangbong', x: 0.44, z: -0.26 },
      { ko: '군자', name: 'Gunja', x: 0.45, z: -0.07 },
      { ko: '건대입구', name: 'Konkuk Univ', x: 0.42, z: 0.02 },
      { ko: '청담', name: 'Cheongdam', x: 0.34, z: 0.21 },
      { ko: '강남구청', name: 'Gangnam-gu Off.', x: 0.26, z: 0.25 },
      { ko: '고속터미널', name: 'Express Bus', x: 0.06, z: 0.26 },
      { ko: '이수', name: 'Isu', x: -0.07, z: 0.36 },
      { ko: '대림', name: 'Daerim', x: -0.45, z: 0.36 },
      { ko: '가산디지털', name: 'Gasan Digital', x: -0.53, z: 0.47 },
    ],
  },
  {
    id: '9',
    name: 'LINE 9',
    ko: '9호선',
    color: '#C6A44B',
    blueprintColor: '#ffe666',
    isLoop: false,
    stations: [
      { ko: '김포공항', name: 'Gimpo Airport', x: -0.83, z: 0.01 },
      { ko: '마곡나루', name: 'Magongnaru', x: -0.75, z: -0.06 },
      { ko: '가양', name: 'Gayang', x: -0.63, z: -0.07 },
      { ko: '당산', name: 'Dangsan', x: -0.43, z: 0.10 },
      { ko: '여의도', name: 'Yeouido', x: -0.29, z: 0.14 },
      { ko: '노량진', name: 'Noryangjin', x: -0.22, z: 0.22 },
      { ko: '동작', name: 'Dongjak', x: -0.07, z: 0.24 },
      { ko: '고속터미널', name: 'Express Bus', x: 0.06, z: 0.26 },
      { ko: '신논현', name: 'Sinnonhyeon', x: 0.19, z: 0.31 },
      { ko: '봉은사', name: 'Bongeunsa', x: 0.40, z: 0.24 },
      { ko: '종합운동장', name: 'Sports Complex', x: 0.45, z: 0.25 },
      { ko: '석촌', name: 'Seokchon', x: 0.56, z: 0.29 },
      { ko: '올림픽공원', name: 'Olympic Park', x: 0.68, z: 0.27 },
    ],
  },
];

const stationMarkMap = new Map();
for (const line of SUBWAY_LINES) {
  for (const st of line.stations) {
    if (!stationMarkMap.has(st.ko)) {
      stationMarkMap.set(st.ko, {
        ko: st.ko,
        name: st.name,
        x: st.x,
        z: st.z,
        lines: [],
      });
    }
    const rec = stationMarkMap.get(st.ko);
    if (!rec.lines.some((l) => l.id === line.id)) {
      rec.lines.push({ id: line.id, ko: line.ko, color: line.color, blueprintColor: line.blueprintColor });
    }
  }
}

export const METRO_STATION_MARKS = Array.from(stationMarkMap.values()).map((rec) => ({
  ko: rec.ko,
  name: rec.name,
  x: rec.x,
  z: rec.z,
  lines: rec.lines,
  isTransfer: rec.lines.length > 1,
}));

const LANDMARKS = [
  {
    id: 'bukhansan',
    label: 'BUKHANSAN',
    tag: '836m · PEAK',
    zone: 'green',
    nx: -0.12,
    nz: -0.60,
    note: 'HIGHEST GRANITE SUMMIT IN SEOUL. MANDATORY WIND-BREAKER.',
  },
  {
    id: 'namsan',
    label: 'N SEOUL TOWER',
    tag: '262m + 236m',
    zone: 'green',
    nx: -0.01,
    nz: -0.02,
    note: 'HEART OF SEOUL. APPROXIMATELY 4 MILLION PADLOCKS.',
  },
  {
    id: 'lotte',
    label: 'LOTTE TOWER',
    tag: '555m · SPIRE',
    zone: 'commerce',
    nx: 0.53,
    nz: 0.25,
    note: 'TALLEST VOXEL NEEDLE IN KOREA. PIERCES LOW CLOUDS.',
  },
  {
    id: 'yeouido',
    label: 'YEOUIDO / 63',
    tag: '249m · ISLAND',
    zone: 'commerce',
    nx: -0.28,
    nz: 0.14,
    note: 'GOLDEN SKYSCRAPER ON SEOUL’S MANHATTAN ISLAND.',
  },
  {
    id: 'gyeongbokgung',
    label: 'GYEONGBOKGUNG',
    tag: '1395 · PALACE',
    zone: 'commerce',
    nx: -0.05,
    nz: -0.18,
    note: 'ROYAL COURTYARD FRAMED BY BUGAKSAN PEAK.',
  },
  {
    id: 'gwanaksan',
    label: 'GWANAKSAN',
    tag: '632m · PEAK',
    zone: 'green',
    nx: -0.14,
    nz: 0.70,
    note: 'RUGGED SOUTHERN MOUNTAIN SHIELDING GANGNAM & GWANAK.',
  },
  {
    id: 'worldcup',
    label: 'WORLD CUP STADIUM',
    tag: '2002 · SANGAM',
    zone: 'green',
    nx: -0.54,
    nz: -0.14,
    note: 'KITE-ROOF 2002 STADIUM BESIDE HANEUL PARK IN SANGAM.',
  },
  {
    id: 'gimpo',
    label: 'GIMPO AIRPORT',
    tag: 'GMP · TOWER',
    zone: 'none',
    nx: -0.82,
    nz: -0.02,
    note: 'WEST SEOUL AVIATION HUB & DOMESTIC GATEWAY RUNWAYS.',
  },
  {
    id: 'dobongsan',
    label: 'DOBONGSAN',
    tag: '740m · PEAK',
    zone: 'green',
    nx: 0.09,
    nz: -0.80,
    note: 'SHEER GRANITE SPIRES BALANCING BUKHANSAN ON THE NORTHEAST SKYLINE.',
  },
  {
    id: 'olympic-park',
    label: 'OLYMPIC PARK',
    tag: '1988 · PEACE GATE',
    zone: 'green',
    nx: 0.67,
    nz: 0.26,
    note: 'TWIN-WING WORLD PEACE GATE & SCULPTURE LAWN IN SONGPA.',
  },
  {
    id: 'national-assembly',
    label: 'NATIONAL ASSEMBLY',
    tag: 'YEOUIDO · DOME',
    zone: 'commerce',
    nx: -0.34,
    nz: 0.13,
    note: 'MINT-TURQUOISE COPPER DOME ANCHORING WEST YEOUIDO.',
  },
  {
    id: 'seoul-station',
    label: 'SEOUL STATION',
    tag: '1925 · RAIL HUB',
    zone: 'commerce',
    nx: -0.11,
    nz: -0.04,
    note: 'HISTORIC RED-BRICK DOME (CULTURE STATION 284) & KTX TERMINUS.',
  },
];

const BRIDGES = [
  { id: 'olympic', name: 'Olympic Br.', x1: 0.58, z1: 0.05, x2: 0.55, z2: 0.17 },
  { id: 'cheongdam', name: 'Cheongdam Br.', x1: 0.42, z1: 0.10, x2: 0.40, z2: 0.21 },
  { id: 'seongsu', name: 'Seongsu Br.', x1: 0.27, z1: 0.09, x2: 0.27, z2: 0.19 },
  { id: 'hannam', name: 'Hannam Br.', x1: 0.13, z1: 0.09, x2: 0.14, z2: 0.20 },
  { id: 'banpo', name: 'Banpo Br.', x1: 0.04, z1: 0.13, x2: 0.05, z2: 0.23 },
  { id: 'hangang', name: 'Hangang Br.', x1: -0.09, z1: 0.11, x2: -0.09, z2: 0.22 },
  { id: 'mapo', name: 'Mapo Br.', x1: -0.25, z1: 0.06, x2: -0.26, z2: 0.14 },
  { id: 'yanghwa', name: 'Yanghwa Br.', x1: -0.42, z1: -0.03, x2: -0.45, z2: 0.06 },
  { id: 'gayang', name: 'Gayang Br.', x1: -0.62, z1: -0.14, x2: -0.65, z2: -0.04 },
];

export function normToWorld(nx, nz) {
  return {
    wx: nx * (WORLD_W * 0.5),
    wz: nz * (WORLD_D * 0.5),
  };
}

function gridToNorm(gx, gz, width, depth) {
  return {
    nx: (gx / (width - 1)) * 2 - 1,
    nz: (gz / (depth - 1)) * 2 - 1,
  };
}

export function normToGrid(nx, nz, width, depth) {
  return {
    gx: Math.max(0, Math.min(width - 1, Math.round(((nx + 1) * 0.5) * (width - 1)))),
    gz: Math.max(0, Math.min(depth - 1, Math.round(((nz + 1) * 0.5) * (depth - 1)))),
  };
}

function findNearestDistrict(nx, nz, insideSeoul) {
  if (!insideSeoul) {
    return {
      guIndex: -1,
      district: {
        id: 'gyeonggi',
        name: 'GYEONGGI FRINGE',
        ko: '경기도 경계',
        note: 'OUTSIDE SEOUL MUNICIPAL BORDER. UNZONED BUFFER TERRAIN.',
      },
      dong: {
        ko: '외곽',
        name: 'METRO BUFFER',
      },
    };
  }

  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < SEOUL_DISTRICTS.length; i++) {
    const d = SEOUL_DISTRICTS[i];
    const dist = Math.hypot(nx - d.x, nz - d.z);
    if (dist < bestD) {
      bestD = dist;
      bestIdx = i;
    }
  }
  const district = SEOUL_DISTRICTS[bestIdx];

  let bestDong = null;
  let bestDongDist = Infinity;
  for (const dn of SEOUL_DONGS) {
    if (dn.gu !== district.id) continue;
    const dist = Math.hypot(nx - dn.x, nz - dn.z);
    if (dist < bestDongDist) {
      bestDongDist = dist;
      bestDong = dn;
    }
  }

  return {
    guIndex: bestIdx,
    district,
    dong: bestDong || { ko: district.ko, name: district.name },
  };
}

export function findNearestSubway(nx, nz) {
  let best = null;
  let bestD = Infinity;
  for (const st of METRO_STATION_MARKS) {
    const d = Math.hypot(nx - st.x, nz - st.z);
    if (d < bestD) {
      bestD = d;
      best = st;
    }
  }
  if (!best || bestD > 0.16) return null;
  return {
    stationKo: best.ko,
    lines: best.lines.map((l) => l.ko),
    color: best.lines[0].color,
  };
}

export function generateSeoulVoxelMap(densityId = '2x') {
  const preset = DENSITY_PRESETS[densityId] || DENSITY_PRESETS['2x'];
  const width = preset.width;
  const depth = preset.depth;
  const detail = preset.detailLevel;
  const cellSize = WORLD_W / width;
  const verticalResScale = 1 / cellSize;

  const cells = [];
  const grid = Array.from({ length: depth }, () => new Array(width));
  const counts = { green: 0, commerce: 0, housing: 0, none: 0 };
  const seoulCounts = { green: 0, commerce: 0, housing: 0, none: 0 };
  let seoulTotalCells = 0;
  let totalBlocks = 0;
  let maxVoxelHeight = 1;

  for (let gz = 0; gz < depth; gz++) {
    for (let gx = 0; gx < width; gx++) {
      const { nx, nz } = gridToNorm(gx, gz, width, depth);
      const insideSeoul = pointInPolygon(nx, nz, SEOUL_BOUNDARY);

      const han = distToPolyline(nx, nz, HAN_RIVER_POINTS);
      const saet = distToPolyline(nx, nz, SAETGANG_POINTS);
      const jungnang = distToPolyline(nx, nz, JUNGNANGCHEON_POINTS);
      const anyang = distToPolyline(nx, nz, ANYANGCHEON_POINTS);
      const tancheon = distToPolyline(nx, nz, TANCHEON_POINTS);
      const cheonggye = detail >= 2 ? distToPolyline(nx, nz, CHEONGGYECHEON_POINTS) : { dist: 9 };
      const yangjae = detail >= 2 ? distToPolyline(nx, nz, YANGJAECHEON_POINTS) : { dist: 9 };

      const yeouidoDist = Math.hypot((nx + 0.285) / 0.088, (nz - 0.142) / 0.046);
      const isYeouido = yeouidoDist < 1.0;

      const hanWidth =
        0.043 + han.t * 0.012 + (smoothNoise(nx * 7 + 4, nz * 7) - 0.5) * 0.008;
      const isHanWater = !isYeouido && han.dist < hanWidth;
      const isSaetgang = !isYeouido && saet.dist < 0.016;
      const streamW = detail >= 2 ? 0.011 : 0.014;
      const isStream =
        (jungnang.dist < streamW && nz < 0.13) ||
        (anyang.dist < streamW && nz > -0.02) ||
        (tancheon.dist < streamW && nz > 0.15) ||
        (cheonggye.dist < 0.0085 && insideSeoul) ||
        (yangjae.dist < 0.0085 && insideSeoul);

      const isWater = isHanWater || isSaetgang || isStream;

      let isAvenue = false;
      if (insideSeoul && !isWater) {
        const aveWidth = Math.max(0.0052, Math.min(0.011, 1.05 / width));
        for (const ave of MAJOR_AVENUES) {
          if (distToPolyline(nx, nz, ave.points).dist < aveWidth) {
            isAvenue = true;
            break;
          }
        }
      }

      let isInfra = false;
      if (insideSeoul && !isWater) {
        for (const inf of INFRA_ZONES) {
          if (Math.hypot((nx - inf.x) / inf.rX, (nz - inf.z) / inf.rZ) < 1.0) {
            isInfra = true;
            break;
          }
        }
      }

      const baseNoise = fbm(nx * 3.8 + 11.2, nz * 3.8 + 5.7, 4);
      const rollHills = fbm(nx * 8.2 + 19.4, nz * 8.2 + 2.3, 3);
      const ridgeNoise = Math.abs(fbm(nx * 10.5 + 3.1, nz * 10.5 + 8.4, detail >= 2 ? 4 : 3) - 0.5) * 2;
      const microCrag = detail >= 2 ? fbm(nx * 24 + 2.1, nz * 24 + 9.3, 2) * 24 : 0;

      const awayFromRiver = Math.min(1, Math.max(0, (han.dist - 0.08) / 0.55));
      let terrainMeters = 16 + baseNoise * 36 + awayFromRiver * (24 + rollHills * 46);

      let peakInfluence = 0;
      for (const m of MOUNTAINS) {
        const dx = (nx - m.x) / m.rX;
        const dz = (nz - m.z) / m.rZ;
        const d = Math.hypot(dx, dz);
        if (d < 1.45) {
          const falloff = Math.max(0, 1 - d / 1.45);
          const shaped = Math.pow(falloff, m.sharp);
          const crag = 0.84 + 0.16 * (1 - ridgeNoise * 0.62);
          const contrib =
            Math.max(0, m.elev - 20) * shaped * crag +
            microCrag * 0.55 * shaped * (1 - shaped);
          terrainMeters = Math.max(terrainMeters, 20 + contrib);
          if (m.elev >= 140) {
            peakInfluence = Math.max(peakInfluence, shaped);
          } else {
            peakInfluence = Math.max(peakInfluence, shaped * 0.72);
          }
        }
      }

      if (han.dist < 0.085 && !isYeouido) {
        const bank = Math.min(1, Math.max(0, (han.dist - hanWidth) / 0.055));
        terrainMeters = Math.min(terrainMeters, 18 + bank * 58);
      }
      if (isYeouido) {
        terrainMeters = 14 + baseNoise * 10;
      }
      if (isWater) {
        terrainMeters = 6;
      }

      let inPark = false;
      for (const p of URBAN_PARKS) {
        const d = Math.hypot((nx - p.x) / p.rX, (nz - p.z) / p.rZ);
        if (d < 1.0 + (hash2(gx, gz) - 0.5) * 0.18) {
          inPark = true;
          break;
        }
      }

      const isRiverPark =
        insideSeoul &&
        !isWater &&
        !isYeouido &&
        han.dist >= hanWidth &&
        han.dist < hanWidth + 0.02 &&
        hash2(gx * 3, gz * 3) > 0.25;

      let commerceScore = 0;
      for (const c of COMMERCE_HUBS) {
        const d = Math.hypot((nx - c.x) / c.rX, (nz - c.z) / c.rZ);
        if (d < 1.15) {
          const s = Math.pow(Math.max(0, 1 - d / 1.15), 1.15);
          if (s > commerceScore) {
            commerceScore = s;
          }
        }
      }

      let aptScore = 0;
      for (const a of APARTMENT_CORES) {
        const d = Math.hypot(nx - a.x, nz - a.z) / a.r;
        if (d < 1.2) {
          const s = Math.max(0, 1 - d / 1.2);
          if (s > aptScore) {
            aptScore = s;
          }
        }
      }

      let zone = 'housing';
      const cellRand = hash2(gx + 17, gz + 53);
      const blockCluster = smoothNoise(nx * 14.5 + 3.2, nz * 14.5 + 7.1);

      if (isWater || isInfra || isAvenue) {
        zone = 'none';
      } else if (terrainMeters >= 152 || peakInfluence > 0.42 || inPark || isRiverPark) {
        zone = 'green';
      } else if (
        commerceScore > 0.22 &&
        (commerceScore > 0.34 || blockCluster > 0.34)
      ) {
        zone = 'commerce';
      } else if (!insideSeoul && blockCluster < 0.36 && aptScore < 0.15) {
        zone = 'none';
      } else {
        const isCourtyardPocket =
          insideSeoul && detail >= 2 && aptScore > 0.35 && gx % 4 === 1 && gz % 4 === 1 && cellRand > 0.48;
        zone = isCourtyardPocket ? 'green' : 'housing';
      }

      const baseHeight1x = isWater
        ? 1
        : Math.max(
            1.4,
            Math.min(13.5, 1.15 + Math.pow(terrainMeters / 836, 0.62) * 12.35)
          );

      const voxelHeight = isWater
        ? 1
        : Math.max(1, Math.round(baseHeight1x * verticalResScale));

      if (voxelHeight > maxVoxelHeight) maxVoxelHeight = voxelHeight;

      const admin = findNearestDistrict(nx, nz, insideSeoul);

      const cell = {
        gx,
        gz,
        nx,
        nz,
        wx: nx * (WORLD_W * 0.5),
        wz: nz * (WORLD_D * 0.5),
        zone,
        isWater,
        isAvenue,
        isInfra,
        isInsideSeoul: insideSeoul,
        terrainMeters: Math.round(terrainMeters),
        voxelHeight,
        shadeVariant: cellRand,
        isGranitePeak: zone === 'green' && terrainMeters > 470,
        guIndex: admin.guIndex,
        district: admin.district,
        dong: admin.dong,
      };

      cells.push(cell);
      grid[gz][gx] = cell;
      counts[zone] += 1;
      if (insideSeoul) {
        seoulCounts[zone] += 1;
        seoulTotalCells += 1;
      }
      totalBlocks += voxelHeight;
    }
  }

  return {
    densityId: preset.id,
    preset,
    width,
    depth,
    cellSize,
    maxVoxelHeight,
    cells,
    grid,
    counts,
    seoulCounts,
    seoulTotalCells,
    totalCells: cells.length,
    totalBlocks,
    landmarks: LANDMARKS,
    bridges: BRIDGES,
    districts: SEOUL_DISTRICTS,
    dongs: SEOUL_DONGS,
    subwayLines: SUBWAY_LINES,
  };
}
