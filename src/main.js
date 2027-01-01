import './style.css';
import {
  generateSeoulVoxelMap,
  findNearestSubway,
  ZONES,
  DENSITY_PRESETS,
  SUBWAY_LINES,
  METRO_STATION_MARKS,
} from './seoulData.js';
import { SeoulVoxelScene } from './seoulScene.js';

if (!('switch' in HTMLInputElement.prototype)) {
  import('input-switch-polyfill')
    .then(() => syncPolyfillSwitchAccents())
    .catch(() => {});
}

let currentDensity = '2x';
let mapData = generateSeoulVoxelMap(currentDensity);

const canvasMount = document.getElementById('canvas-mount');
const landmarkPinsEl = document.getElementById('landmark-pins');
const metroPinsEl = document.getElementById('metro-pins');
const adminPinsEl = document.getElementById('admin-pins');
const zoneFilterListEl = document.getElementById('zone-filter-list');
const subwayLegendEl = document.getElementById('subway-legend');
const voxelCountChip = document.getElementById('voxel-count-chip');
const densityGridTag = document.getElementById('density-grid-tag');
const bpScaleLabel = document.getElementById('bp-scale-label');
const hudGridFooter = document.getElementById('hud-grid-footer');

const blueprintSwitch = document.getElementById('blueprint-switch');
const metroSwitch = document.getElementById('metro-switch');
const metroModeCard = document.getElementById('metro-mode-card');
const metroModeDesc = document.getElementById('metro-mode-desc');
const metroDrawer = document.getElementById('metro-drawer');
const autoSpinSwitch = document.getElementById('autospin-switch');
const pinsSwitch = document.getElementById('pins-switch');
const stationsSwitch = document.getElementById('stations-switch');
const modeStamp = document.getElementById('mode-stamp');
const hudThemeCode = document.getElementById('hud-theme-code');

const elevScaleSlider = document.getElementById('elev-scale-slider');
const elevScaleVal = document.getElementById('elev-scale-val');
const cutLevelSlider = document.getElementById('cut-level-slider');
const cutLevelVal = document.getElementById('cut-level-val');

const resetZonesBtn = document.getElementById('reset-zones-btn');
const resetSlidersBtn = document.getElementById('reset-sliders-btn');
const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
const densityBtns = Array.from(document.querySelectorAll('[data-density]'));
const adminBtns = Array.from(document.querySelectorAll('[data-admin]'));

const hudPanel = document.getElementById('hud-panel');
const hudToggleBtn = document.getElementById('hud-toggle-btn');

const compassWidget = document.getElementById('compass-widget');
const compassRoseGroup = document.getElementById('compass-rose-group');
const compassNeedleGroup = document.getElementById('compass-needle-group');
const compassSpinArc = document.getElementById('compass-spin-arc');
const compassReadout = document.getElementById('compass-readout');

let needleDisplayDeg = 40;
let needleSpringVel = 0;
let spinArcDeg = 0;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function headingToCardinal(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

const inspZoneBadge = document.getElementById('insp-zone-badge');
const inspCoords = document.getElementById('insp-coords');
const inspDistrict = document.getElementById('insp-district');
const inspDong = document.getElementById('insp-dong');
const inspSubway = document.getElementById('insp-subway');
const inspTotal = document.getElementById('insp-total');
const inspTerrain = document.getElementById('insp-terrain');
const inspStruct = document.getElementById('insp-struct');
const inspBlocks = document.getElementById('insp-blocks');
const inspNote = document.getElementById('insp-note');

function updateDensityReadouts() {
  const p = DENSITY_PRESETS[currentDensity];
  voxelCountChip.textContent = `${mapData.totalBlocks.toLocaleString()} BLKS`;
  if (densityGridTag) densityGridTag.textContent = `${p.tag} · ${p.desc.toUpperCase()}`;
  bpScaleLabel.textContent = `SCALE ${p.label} ${p.tag}`;
  hudGridFooter.textContent = `SEOUL METRO · ${p.tag} (${p.label} ${p.desc.toUpperCase()})`;
}
updateDensityReadouts();

const linePillRefs = new Map();
const allLinesBtn = document.createElement('button');
allLinesBtn.type = 'button';
allLinesBtn.className = 'subway-pill is-active';
allLinesBtn.textContent = 'ALL';
allLinesBtn.title = 'Show all Metro lines';
allLinesBtn.addEventListener('click', () => {
  scene.clearMetroLineFilter();
  syncMetroLinePills();
});
subwayLegendEl.appendChild(allLinesBtn);

for (const line of SUBWAY_LINES) {
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'subway-pill';
  pill.title = `Solo ${line.ko} (${line.name})`;
  pill.innerHTML = `<span class="subway-pill__swatch" style="background:${line.color}"></span>${line.ko}`;
  pill.addEventListener('click', () => {
    scene.toggleSoloMetroLine(line.id);
    syncMetroLinePills();
  });
  subwayLegendEl.appendChild(pill);
  linePillRefs.set(line.id, pill);
}

function syncMetroLinePills() {
  const solo = scene.state.activeMetroLine;
  allLinesBtn.classList.toggle('is-active', solo === null);
  for (const [id, btn] of linePillRefs.entries()) {
    btn.classList.toggle('is-active', solo === id);
    btn.classList.toggle('is-dimmed', solo !== null && solo !== id);
  }
}

function syncSliderCSS(slider) {
  slider.style.setProperty('--attr-min', slider.min || 0);
  slider.style.setProperty('--attr-max', slider.max || 100);
  slider.style.setProperty('--control-value', slider.value);
}

syncSliderCSS(elevScaleSlider);
syncSliderCSS(cutLevelSlider);

const pinElements = new Map();
for (const lm of mapData.landmarks) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'landmark-pin';
  btn.dataset.landmark = lm.id;
  btn.innerHTML = `
    <span class="landmark-pin__name">${lm.label}</span>
    <span class="landmark-pin__tag">${lm.tag}</span>
  `;
  btn.addEventListener('click', () => {
    scene.flyToLandmark(lm.id);
    presetBtns.forEach((b) => b.classList.remove('is-active'));
  });
  landmarkPinsEl.appendChild(btn);
  pinElements.set(lm.id, btn);
}

const metroPinEls = METRO_STATION_MARKS.map((st) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'metro-pin';
  btn.style.display = 'none';

  const badgesHtml = st.lines
    .map((l) => `<span class="metro-roundel" style="background:${l.color}">${l.id}</span>`)
    .join('');
  btn.innerHTML = `
    <span class="metro-pin__badges">${badgesHtml}</span>
    <span class="metro-pin__name">${st.ko}</span>
  `;
  btn.title = `${st.ko} (${st.name}) · ${st.lines.map((l) => l.ko).join(', ')}`;
  btn.addEventListener('click', () => {
    scene.flyToNorm(st.x, st.z, 26, false);
    presetBtns.forEach((b) => b.classList.remove('is-active'));
  });
  metroPinsEl.appendChild(btn);
  return btn;
});

const guPinEls = mapData.districts.map((d, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'admin-pin admin-pin--gu';
  btn.innerHTML = `<span class="admin-pin__ko">${d.ko}</span><span class="admin-pin__en">${d.name.replace('-GU', '')}</span>`;
  btn.title = `Click to focus & highlight ${d.ko} (${d.name}); click again or press Esc to clear`;
  btn.addEventListener('click', () => {
    scene.toggleSelectGu(idx, true);
    presetBtns.forEach((b) => b.classList.remove('is-active'));
  });
  adminPinsEl.appendChild(btn);
  return btn;
});

const dongPinEls = mapData.dongs.map((dn) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'admin-pin admin-pin--dong';
  btn.style.display = 'none';
  btn.innerHTML = `<span class="admin-pin__ko">${dn.ko}</span>`;
  btn.title = `${dn.ko} (${dn.name})`;
  btn.addEventListener('click', () => {
    scene.flyToNorm(dn.x, dn.z, 20);
    presetBtns.forEach((b) => b.classList.remove('is-active'));
  });
  adminPinsEl.appendChild(btn);
  return btn;
});

let lastInspected = { cell: null, landmark: null };

function updateInspector(cell, landmark = null) {
  lastInspected = { cell, landmark };
  const zoneMeta = ZONES[cell.zone];
  const isHologram = document.documentElement.dataset.theme === 'hologram';

  inspZoneBadge.textContent = cell.isWater
    ? 'NONE · HAN RIVER'
    : cell.isAvenue
      ? 'NONE · EXPRESSWAY / ROAD'
      : cell.isInfra
        ? 'NONE · RAIL / AIRPORT'
        : !cell.isInsideSeoul
          ? `${zoneMeta.label} · GYEONGGI`
          : zoneMeta.label;
  inspZoneBadge.style.background = isHologram ? '' : zoneMeta.swatch;

  inspCoords.textContent = `GRID X:${String(cell.gx).padStart(3, '0')} Z:${String(cell.gz).padStart(3, '0')}`;
  inspDistrict.textContent = landmark
    ? `${landmark.label} · ${cell.district.ko}`
    : `${cell.district.ko} ${cell.dong.ko} · ${cell.district.name}`;

  inspDong.textContent = `구/동: ${cell.district.ko} ${cell.dong.ko} (${cell.dong.name})`;

  const nearestMetro = findNearestSubway(cell.nx, cell.nz);
  if (nearestMetro && (metroSwitch.checked || stationsSwitch.checked)) {
    inspSubway.style.display = 'inline-flex';
    inspSubway.innerHTML = `<span class="subway-dot" style="background:${nearestMetro.color}"></span>${nearestMetro.lines.join('/')} · ${nearestMetro.stationKo}`;
  } else {
    inspSubway.style.display = 'none';
  }

  const reliefLabel = cell.isWater
    ? 'RIVER'
    : cell.terrainMeters >= 450
      ? 'PEAK'
      : cell.terrainMeters >= 150
        ? 'MOUNTAIN'
        : cell.terrainMeters >= 65
          ? 'HILL'
          : 'BASIN';

  inspTotal.textContent = `${cell.terrainMeters}m`;
  inspTerrain.textContent = reliefLabel;
  inspStruct.textContent = zoneMeta.label;
  inspBlocks.textContent = `${cell.voxelHeight} BLK`;

  if (landmark) {
    inspNote.textContent = landmark.note;
  } else if (cell.isWater) {
    inspNote.textContent = 'HANGANG / STREAM CHANNEL. CLASSIFIED UNDER NONE / HYDRO DATUM.';
  } else if (cell.isAvenue) {
    inspNote.textContent = `MAJOR EXPRESSWAY OR ARTERIAL ROAD IN ${cell.district.ko} ${cell.dong.ko}.`;
  } else if (cell.isInfra) {
    inspNote.textContent = `RAIL YARD / STADIUM / AIRPORT INFRASTRUCTURE IN ${cell.district.ko}.`;
  } else {
    inspNote.textContent = cell.district.note;
  }
}

let currentFrameOccupiedBoxes = [];

const CORE_METRO_HUBS = new Set([
  '서울역', '강남', '홍대입구', '여의도', '고속터미널', '잠실',
  '성수', '왕십리', '신도림', '사당', '동대문', '명동', '건대입구', '시청',
]);

const PIN_PRIORITY = [
  'namsan',
  'lotte',
  'bukhansan',
  'dobongsan',
  'gwanaksan',
  'gimpo',
  'worldcup',
  'olympic-park',
  'yeouido',
  'seoul-station',
  'gyeongbokgung',
  'national-assembly',
];

function overlaps(a, b) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

let activeGuIndex = null;
const lastLandmarkOffset = new Map();
let visibleMetroIdxs = new Set();
let visibleAdminIdxs = new Set();

const scene = new SeoulVoxelScene(canvasMount, mapData, {
  onHover: (cell) => updateInspector(cell),
  onInspect: (cell, landmark) => updateInspector(cell, landmark),
  onPinTransitionChange: (hidden) => {
    landmarkPinsEl.classList.toggle('is-transitioning', hidden);
    metroPinsEl.classList.toggle('is-transitioning', hidden);
    adminPinsEl.classList.toggle('is-transitioning', hidden);
    if (hidden) {
      lastLandmarkOffset.clear();
      visibleMetroIdxs.clear();
      visibleAdminIdxs.clear();
    }
  },
  onSelectGu: (guIdx) => {
    activeGuIndex = guIdx;
    guPinEls.forEach((el, i) => {
      const sel = i === guIdx;
      el.classList.toggle('is-selected', sel);
      el.setAttribute('aria-pressed', String(sel));
    });
  },
  onCompassUpdate: ({ azimuthRad, angularVel, spinSpeed }) => {
    const targetDeg = (azimuthRad * 180) / Math.PI;
    const isRotating = spinSpeed > 0.045;

    if (prefersReducedMotion) {
      needleDisplayDeg = targetDeg;
    } else {
      let diff = ((targetDeg - needleDisplayDeg + 540) % 360) - 180;
      needleSpringVel += diff * 0.24;
      needleSpringVel *= 0.72;
      needleDisplayDeg += needleSpringVel;
      if (isRotating) {
        spinArcDeg = (spinArcDeg + angularVel * 3.8 + (angularVel >= 0 ? 1.8 : -1.8)) % 360;
      }
    }

    if (compassRoseGroup) {
      compassRoseGroup.style.transform = `rotate(${targetDeg.toFixed(2)}deg)`;
    }
    if (compassNeedleGroup) {
      compassNeedleGroup.style.transform = `rotate(${needleDisplayDeg.toFixed(2)}deg)`;
    }
    if (compassSpinArc && isRotating && !prefersReducedMotion) {
      compassSpinArc.style.transform = `rotate(${spinArcDeg.toFixed(1)}deg)`;
    }
    if (compassWidget) {
      compassWidget.classList.toggle('is-rotating', isRotating);
    }
    if (compassReadout) {
      const normalized = Math.round(((targetDeg % 360) + 360) % 360) % 360;
      const padded = String(normalized).padStart(3, '0');
      const card = headingToCardinal(normalized);
      compassReadout.textContent = isRotating ? `↻ ${padded}° ${card}` : `${padded}° ${card}`;
    }
  },
  onLandmarkScreenUpdate: (items, vw, vh) => {
    const titleSafe = { x1: 0, y1: 0, x2: 390, y2: 128 };
    const compassSafe = { x1: vw - 122, y1: 0, x2: vw, y2: 136 };
    const inspSafe = { x1: 0, y1: vh - 230, x2: 375, y2: vh };
    currentFrameOccupiedBoxes = [titleSafe, compassSafe, inspSafe];

    const showLandmarks = pinsSwitch.checked && !metroSwitch.checked;
    const byId = new Map(items.map((it) => [it.id, it]));
    const ordered = PIN_PRIORITY.map((id) => byId.get(id)).filter(Boolean);

    for (const item of ordered) {
      const el = pinElements.get(item.id);
      if (!el) continue;
      if (!showLandmarks || !item.visible) {
        el.style.display = 'none';
        continue;
      }

      const pinW = 114;
      const pinH = 38;
      const prevDy = lastLandmarkOffset.get(item.id);
      const offsets = prevDy === -24 ? [-24, 0] : [0, -24];
      let chosenY = null;
      let chosenDy = null;

      for (const dy of offsets) {
        const cy = item.y + dy;
        const box = {
          x1: item.x - pinW / 2 - 4,
          y1: cy - pinH - 4,
          x2: item.x + pinW / 2 + 4,
          y2: cy + 4,
        };
        if (box.x1 < 22 || box.x2 > vw - 14 || box.y1 < 18 || box.y2 > vh - 14) {
          continue;
        }
        if (!currentFrameOccupiedBoxes.some((b) => overlaps(box, b))) {
          currentFrameOccupiedBoxes.push(box);
          chosenY = cy;
          chosenDy = dy;
          break;
        }
      }

      if (chosenY === null) {
        el.style.display = 'none';
        lastLandmarkOffset.delete(item.id);
      } else {
        lastLandmarkOffset.set(item.id, chosenDy);
        el.style.display = 'inline-flex';
        el.style.left = `${item.x.toFixed(1)}px`;
        el.style.top = `${chosenY.toFixed(1)}px`;
      }
    }
  },
  onMetroScreenUpdate: (items, vw, vh) => {
    const flatMetro = metroSwitch.checked;
    const sorted = [...items].sort((a, b) => {
      if (flatMetro) {
        const coreDiff = (CORE_METRO_HUBS.has(b.st.ko) ? 1 : 0) - (CORE_METRO_HUBS.has(a.st.ko) ? 1 : 0);
        if (coreDiff !== 0) return coreDiff;
        const transferDiff = (b.st.isTransfer ? 1 : 0) - (a.st.isTransfer ? 1 : 0);
        if (transferDiff !== 0) return transferDiff;
        const lineDiff = b.st.lines.length - a.st.lines.length;
        if (lineDiff !== 0) return lineDiff;
        return a.idx - b.idx;
      }
      const scoreA =
        (CORE_METRO_HUBS.has(a.st.ko) ? -90 : 0) +
        (a.st.isTransfer ? -45 : 0) +
        (visibleMetroIdxs.has(a.idx) ? -16 : 0) +
        a.camDist;
      const scoreB =
        (CORE_METRO_HUBS.has(b.st.ko) ? -90 : 0) +
        (b.st.isTransfer ? -45 : 0) +
        (visibleMetroIdxs.has(b.idx) ? -16 : 0) +
        b.camDist;
      return scoreA - scoreB;
    });

    const nextVisible = new Set();
    for (const entry of sorted) {
      const el = metroPinEls[entry.idx];
      if (!el) continue;
      if (!entry.visible) {
        el.style.display = 'none';
        continue;
      }
      const pinW = 68 + entry.st.lines.length * 15;
      const pinH = 26;
      const box = {
        x1: entry.x - pinW / 2 - 4,
        y1: entry.y - pinH - 4,
        x2: entry.x + pinW / 2 + 4,
        y2: entry.y + 4,
      };
      if (
        box.x1 < 20 ||
        box.x2 > vw - 14 ||
        box.y1 < 18 ||
        box.y2 > vh - 14 ||
        currentFrameOccupiedBoxes.some((b) => overlaps(box, b))
      ) {
        el.style.display = 'none';
      } else {
        currentFrameOccupiedBoxes.push(box);
        nextVisible.add(entry.idx);
        el.style.display = 'inline-flex';
        el.style.left = `${entry.x.toFixed(1)}px`;
        el.style.top = `${entry.y.toFixed(1)}px`;
      }
    }
    visibleMetroIdxs = nextVisible;
  },
  onAdminScreenUpdate: (mode, items, vw, vh) => {
    const activeEls = mode === 'gu' ? guPinEls : dongPinEls;
    const inactiveEls = mode === 'gu' ? dongPinEls : guPinEls;
    for (const el of inactiveEls) el.style.display = 'none';

    if (metroSwitch.checked) {
      for (const el of activeEls) el.style.display = 'none';
      visibleAdminIdxs.clear();
      return;
    }

    const sorted = [...items].sort((a, b) => {
      if (mode === 'gu') {
        if (a.idx === activeGuIndex) return -1;
        if (b.idx === activeGuIndex) return 1;
      }
      const scoreA = a.camDist + (visibleAdminIdxs.has(a.idx) ? -14 : 0);
      const scoreB = b.camDist + (visibleAdminIdxs.has(b.idx) ? -14 : 0);
      return scoreA - scoreB;
    });
    const pinW = mode === 'gu' ? 104 : 64;
    const pinH = 24;
    const nextVisible = new Set();

    for (const entry of sorted) {
      const el = activeEls[entry.idx];
      if (!el) continue;
      if (!entry.visible) {
        el.style.display = 'none';
        continue;
      }
      const isSelectedPin = mode === 'gu' && entry.idx === activeGuIndex;
      const offsets = isSelectedPin ? [0, -24] : [0];
      let chosenY = null;
      for (const dy of offsets) {
        const cy = entry.y + dy;
        const box = {
          x1: entry.x - pinW / 2 - 4,
          y1: cy - pinH / 2 - 3,
          x2: entry.x + pinW / 2 + 4,
          y2: cy + pinH / 2 + 3,
        };
        if (box.x1 < 24 || box.x2 > vw - 14 || box.y1 < 18 || box.y2 > vh - 14) {
          continue;
        }
        if (!currentFrameOccupiedBoxes.some((b) => overlaps(box, b))) {
          currentFrameOccupiedBoxes.push(box);
          chosenY = cy;
          break;
        }
      }
      if (chosenY === null) {
        el.style.display = 'none';
      } else {
        nextVisible.add(entry.idx);
        el.style.display = 'inline-flex';
        el.style.left = `${entry.x.toFixed(1)}px`;
        el.style.top = `${chosenY.toFixed(1)}px`;
      }
    }
    visibleAdminIdxs = nextVisible;
  },
});

const zoneRowRefs = {};

function renderZoneFilters() {
  zoneFilterListEl.innerHTML = '';
  const total = mapData.seoulTotalCells || mapData.totalCells;
  const srcCounts = mapData.seoulCounts || mapData.counts;

  for (const key of ['green', 'commerce', 'housing', 'none']) {
    const z = ZONES[key];
    const pct = Math.round((srcCounts[key] / total) * 100);

    const row = document.createElement('div');
    row.className = 'zone-row';
    row.dataset.zone = key;

    const label = document.createElement('label');
    label.className = 'zone-label';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'checkbox-custom';
    checkbox.checked = scene.state.zones[key];
    checkbox.dataset.zone = key;

    const swatch = document.createElement('span');
    swatch.className = 'zone-swatch';
    swatch.style.background = `var(--zone-${key})`;
    swatch.setAttribute('aria-hidden', 'true');

    const zoneHotkey = ['1', '2', '3', '4'][['green', 'commerce', 'housing', 'none'].indexOf(key)];
    checkbox.setAttribute('aria-keyshortcuts', zoneHotkey);

    const meta = document.createElement('span');
    meta.className = 'zone-meta';
    meta.innerHTML = `
      <span class="zone-name-line">
        <span class="zone-name">${z.label}</span>
        <span class="zone-pct">${pct}%</span>
        <kbd class="keycap keycap--xs" data-key="${zoneHotkey}" title="Hotkey: ${zoneHotkey}">${zoneHotkey}</kbd>
      </span>
      <span class="zone-sub">${z.subtitle}</span>
    `;

    label.append(checkbox, swatch, meta);

    const soloBtn = document.createElement('button');
    soloBtn.type = 'button';
    soloBtn.className = 'solo-btn';
    soloBtn.textContent = 'SOLO';
    soloBtn.setAttribute('aria-label', `Solo highlight ${z.label} zone`);

    checkbox.addEventListener('change', () => {
      scene.setZoneVisibility(key, checkbox.checked);
      syncZoneRowUI();
    });

    soloBtn.addEventListener('click', () => {
      scene.toggleSoloZone(key);
      syncZoneRowUI();
    });

    row.append(label, soloBtn);
    zoneFilterListEl.appendChild(row);
    zoneRowRefs[key] = { row, checkbox, soloBtn };
  }
  syncZoneRowUI();
}

function syncZoneRowUI() {
  const solo = scene.state.soloZone;
  for (const key of ['green', 'commerce', 'housing', 'none']) {
    const ref = zoneRowRefs[key];
    if (!ref) continue;
    const active = solo ? solo === key : scene.state.zones[key];
    ref.checkbox.checked = scene.state.zones[key];
    ref.row.classList.toggle('is-dimmed', !active);
    ref.row.classList.toggle('is-solo', solo === key);
    ref.soloBtn.classList.toggle('is-active', solo === key);
    ref.soloBtn.textContent = solo === key ? 'SOLO*' : 'SOLO';
  }
}

renderZoneFilters();

function updateModeStatusLabels() {
  const holo = scene.state.blueprint;
  const metro = scene.state.metroMode;
  if (holo && metro) {
    modeStamp.textContent = 'HOLOGRAM MATRIX · METRO TRANSIT GRID';
    hudThemeCode.textContent = 'MODE: HOLOGRAM-PROJ // METRO';
  } else if (holo) {
    modeStamp.textContent = 'HOLOGRAM MATRIX · VOLUMETRIC TERRAIN';
    hudThemeCode.textContent = 'MODE: HOLOGRAM-PROJ // GEOGRAPHY';
  } else if (metro) {
    modeStamp.textContent = 'METRO MODE · FLAT TOP-DOWN TRANSIT MAP';
    hudThemeCode.textContent = 'MODE: BEIGE-DIORAMA // METRO';
  } else {
    modeStamp.textContent = 'DIORAMA LAB · 37.5665°N 126.9780°E';
    hudThemeCode.textContent = 'MODE: BEIGE-DIORAMA // GEOGRAPHY';
  }
}

function syncPolyfillSwitchAccents() {
  const accent = getComputedStyle(document.documentElement)
    .getPropertyValue('--accent')
    .trim();
  document.querySelectorAll('input[type="checkbox"][switch]').forEach((sw) => {
    if (accent) sw.style.setProperty('--switch-accent', accent);
  });
}

function applyBlueprintMode(enabled) {
  document.documentElement.dataset.theme = enabled ? 'hologram' : 'diorama';
  blueprintSwitch.checked = enabled;
  scene.setBlueprintMode(enabled);
  syncPolyfillSwitchAccents();
  updateModeStatusLabels();

  if (lastInspected.cell) {
    updateInspector(lastInspected.cell, lastInspected.landmark);
  }
}

blueprintSwitch.addEventListener('change', () => {
  applyBlueprintMode(blueprintSwitch.checked);
});

let savedGeoStationPins = false;

function syncStationPinsVisibility() {
  const visible = stationsSwitch.checked;
  metroPinsEl.classList.toggle('is-hidden', !visible);
  scene.setShowStationPins(visible);
  if (lastInspected.cell) {
    updateInspector(lastInspected.cell, lastInspected.landmark);
  }
}

function applyMetroMode(enabled) {
  metroSwitch.checked = enabled;
  metroModeCard.classList.toggle('is-metro-active', enabled);
  metroDrawer.classList.toggle('is-hidden', !enabled);
  metroModeDesc.textContent = enabled
    ? 'ON · FLAT TOP-DOWN TRANSIT MAP'
    : 'OFF · PURE GEOGRAPHY VIEW';

  if (enabled) {
    savedGeoStationPins = stationsSwitch.checked;
    stationsSwitch.checked = true;
  } else {
    stationsSwitch.checked = savedGeoStationPins;
  }

  presetBtns.forEach((b) =>
    b.classList.toggle('is-active', enabled ? b.dataset.preset === 'topdown' : b.dataset.preset === 'aerial')
  );

  scene.setMetroMode(enabled);
  syncStationPinsVisibility();
  syncMetroLinePills();
  updateModeStatusLabels();
}

metroSwitch.addEventListener('change', () => {
  applyMetroMode(metroSwitch.checked);
});

function setAdminMode(mode) {
  adminBtns.forEach((btn) => {
    const active = btn.dataset.admin === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  adminPinsEl.classList.toggle('is-hidden', mode === 'off');
  scene.setAdminMode(mode);
}

adminBtns.forEach((btn) => {
  btn.addEventListener('click', () => setAdminMode(btn.dataset.admin));
});

densityBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextDensity = btn.dataset.density;
    if (nextDensity === currentDensity) return;
    currentDensity = nextDensity;
    densityBtns.forEach((b) => {
      const active = b.dataset.density === nextDensity;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    mapData = generateSeoulVoxelMap(currentDensity);
    scene.rebuildMap(mapData);
    updateDensityReadouts();
    renderZoneFilters();
  });
});

elevScaleSlider.addEventListener('input', () => {
  const val = parseFloat(elevScaleSlider.value);
  elevScaleVal.textContent = `${val.toFixed(2)}x`;
  elevScaleSlider.setAttribute('aria-valuetext', `${val.toFixed(2)} times elevation height`);
  syncSliderCSS(elevScaleSlider);
  scene.setElevationScale(val);
});

cutLevelSlider.addEventListener('input', () => {
  const pct = parseInt(cutLevelSlider.value, 10);
  cutLevelVal.textContent = pct >= 100 ? 'MAX (100%)' : `${pct}% ELEV`;
  cutLevelSlider.setAttribute(
    'aria-valuetext',
    pct >= 100 ? 'Full height, 100 percent' : `Sliced at ${pct} percent elevation`
  );
  syncSliderCSS(cutLevelSlider);
  scene.setCutRatio(pct / 100);
});

resetZonesBtn.addEventListener('click', () => {
  scene.resetAllZones();
  syncZoneRowUI();
});

resetSlidersBtn.addEventListener('click', () => {
  elevScaleSlider.value = '1.0';
  cutLevelSlider.value = '100';
  elevScaleVal.textContent = '1.00x';
  cutLevelVal.textContent = 'MAX (100%)';
  syncSliderCSS(elevScaleSlider);
  syncSliderCSS(cutLevelSlider);
  scene.setElevationScale(1.0);
  scene.setCutRatio(1.0);
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    presetBtns.forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    if (btn.dataset.preset === 'aerial') {
      scene.setSelectedGu(null);
    }
    scene.flyToPreset(btn.dataset.preset);
  });
});

compassWidget.addEventListener('click', () => {
  scene.snapNorthUp();
  presetBtns.forEach((b) => b.classList.remove('is-active'));
});

autoSpinSwitch.addEventListener('change', () => {
  scene.setAutoSpin(autoSpinSwitch.checked);
});

pinsSwitch.addEventListener('change', () => {
  landmarkPinsEl.classList.toggle('is-hidden', !pinsSwitch.checked);
});

stationsSwitch.addEventListener('change', () => {
  syncStationPinsVisibility();
});

if (window.matchMedia('(max-width: 880px)').matches) {
  hudPanel.classList.add('is-collapsed');
  hudToggleBtn.setAttribute('aria-expanded', 'false');
}

hudToggleBtn.addEventListener('click', () => {
  const collapsed = hudPanel.classList.toggle('is-collapsed');
  hudToggleBtn.setAttribute('aria-expanded', String(!collapsed));
});

function setKeycapPressed(keyChar, pressed) {
  const mappedKey = keyChar === 'b' ? 'h' : keyChar;
  const selector =
    mappedKey === ' '
      ? '.keycap[data-key=" "]'
      : `.keycap[data-key="${CSS.escape(mappedKey)}"]`;
  document.querySelectorAll(selector).forEach((el) => {
    el.classList.toggle('is-pressed', pressed);
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    scene.clearSelection();
    return;
  }
  if (e.target.matches('input, button, textarea, select')) return;
  const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
  if (['h', 'b', 'r', 'm', 'g', 'l', 's', '1', '2', '3', '4', ' '].includes(k)) {
    setKeycapPressed(k, true);
  }
  if (k === 'h' || k === 'b') {
    applyBlueprintMode(!scene.state.blueprint);
  } else if (k === 'm') {
    applyMetroMode(!scene.state.metroMode);
  } else if (k === 'r') {
    autoSpinSwitch.checked = !autoSpinSwitch.checked;
    scene.setAutoSpin(autoSpinSwitch.checked);
  } else if (k === 'g') {
    const order = ['off', 'gu', 'dong'];
    const next = order[(order.indexOf(scene.state.adminMode) + 1) % order.length];
    setAdminMode(next);
  } else if (k === 'l') {
    pinsSwitch.checked = !pinsSwitch.checked;
    landmarkPinsEl.classList.toggle('is-hidden', !pinsSwitch.checked);
  } else if (k === 's') {
    stationsSwitch.checked = !stationsSwitch.checked;
    syncStationPinsVisibility();
  } else if (k === ' ') {
    e.preventDefault();
    scene.setSelectedGu(null);
    presetBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.preset === 'aerial'));
    scene.flyToPreset('aerial');
  } else if (['1', '2', '3', '4'].includes(k)) {
    const zoneKey = ['green', 'commerce', 'housing', 'none'][Number(k) - 1];
    scene.setZoneVisibility(zoneKey, !scene.state.zones[zoneKey]);
    syncZoneRowUI();
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
  if (['h', 'b', 'r', 'm', 'g', 'l', 's', '1', '2', '3', '4', ' '].includes(k)) {
    setKeycapPressed(k, false);
  }
});

window.addEventListener('blur', () => {
  document.querySelectorAll('.keycap.is-pressed').forEach((el) => {
    el.classList.remove('is-pressed');
  });
});

const namsanCell = mapData.grid[Math.floor(mapData.depth * 0.49)][Math.floor(mapData.width * 0.49)];
if (namsanCell) {
  updateInspector(namsanCell, mapData.landmarks.find((l) => l.id === 'namsan'));
}
