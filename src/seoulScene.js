import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { WORLD_W, WORLD_D, normToGrid, normToWorld, METRO_STATION_MARKS } from './seoulData.js';
import { createDioramaTexture, createHologramTexture } from './voxelTextures.js';

const ZONE_KEYS = ['green', 'commerce', 'housing', 'none'];
const DIORAMA_BG = 0xebe4d4;
const HOLOGRAM_BG = 0x010308;

function hideInstanceMatrix(arr, o) {
  arr[o] = 0; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
  arr[o + 4] = 0; arr[o + 5] = 0; arr[o + 6] = 0; arr[o + 7] = 0;
  arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 0; arr[o + 11] = 0;
  arr[o + 12] = 0; arr[o + 13] = -999; arr[o + 14] = 0; arr[o + 15] = 1;
}

function pickDioramaBlockColor(cell, layerY, isTop) {
  const v = cell.shadeVariant;
  const col = new THREE.Color();

  if (cell.zone === 'green') {
    if (cell.isGranitePeak && layerY >= cell.voxelHeight - Math.max(3, Math.round(cell.voxelHeight * 0.16))) {
      col.setRGB(0.62 + v * 0.1, 0.61 + v * 0.09, 0.57 + v * 0.08);
    } else if (isTop) {
      const hBoost = Math.min(0.12, (cell.terrainMeters / 836) * 0.12);
      col.setRGB(0.28 + v * 0.1 - hBoost * 0.4, 0.64 + v * 0.12 - hBoost * 0.3, 0.28 + v * 0.08);
    } else if (layerY <= 1) {
      col.setRGB(0.36 + v * 0.06, 0.48 + v * 0.07, 0.25 + v * 0.05);
    } else {
      col.setRGB(0.22 + v * 0.08, 0.51 + v * 0.11, 0.24 + v * 0.06);
    }
    return col;
  }

  if (cell.zone === 'commerce') {
    if (isTop) {
      col.setRGB(0.95 + v * 0.04, 0.56 + v * 0.14, 0.28 + v * 0.1);
    } else if (layerY % 2 === 0) {
      col.setRGB(0.89 + v * 0.07, 0.43 + v * 0.1, 0.22 + v * 0.07);
    } else {
      col.setRGB(0.79 + v * 0.08, 0.35 + v * 0.08, 0.21 + v * 0.07);
    }
    return col;
  }

  if (cell.zone === 'housing') {
    if (isTop) {
      col.setRGB(0.50 + v * 0.08, 0.68 + v * 0.08, 0.94 + v * 0.04);
    } else if (layerY === 0) {
      col.setRGB(0.28 + v * 0.07, 0.43 + v * 0.08, 0.74 + v * 0.07);
    } else {
      col.setRGB(0.37 + v * 0.09, 0.55 + v * 0.09, 0.86 + v * 0.07);
    }
    return col;
  }

  if (cell.isWater) {
    col.setRGB(0.32 + v * 0.07, 0.64 + v * 0.08, 0.76 + v * 0.07);
  } else if (cell.isAvenue) {
    col.setRGB(0.42 + v * 0.04, 0.41 + v * 0.04, 0.39 + v * 0.04);
  } else if (cell.isInfra) {
    col.setRGB(0.58 + v * 0.05, 0.57 + v * 0.05, 0.54 + v * 0.04);
  } else {
    const elevLift = Math.min(0.10, (cell.terrainMeters / 836) * 0.10);
    const faceBoost = isTop ? 0.03 : -0.02;
    col.setRGB(
      0.72 + elevLift + faceBoost + v * 0.04,
      0.68 + elevLift + faceBoost + v * 0.04,
      0.60 + elevLift * 0.9 + faceBoost + v * 0.04
    );
  }
  return col;
}

function applyOuterDioramaFade(col, cell) {
  if (cell.isInsideSeoul) return col;
  const fade = cell.isWater ? 0.62 : 0.72;
  const baseR = 0.81;
  const baseG = 0.78;
  const baseB = 0.71;
  col.r = col.r * (1 - fade) + baseR * fade;
  col.g = col.g * (1 - fade) + baseG * fade;
  col.b = col.b * (1 - fade) + baseB * fade;
  return col;
}

function pickHologramBlockColor(cell, layerY, isTop, maxLayer) {
  const col = new THREE.Color();
  const elevLift = Math.min(0.28, (layerY / Math.max(1, maxLayer)) * 0.28);

  if (cell.zone === 'commerce') {
    col.setRGB(0.38 + elevLift * 0.24, 0.34 + elevLift * 0.24, 0.96 + elevLift * 0.04);
  } else if (cell.zone === 'green') {
    col.setRGB(0.16 + elevLift * 0.34, 0.52 + elevLift * 0.28, 0.94 + elevLift * 0.06);
  } else if (cell.zone === 'housing') {
    col.setRGB(0.12 + elevLift * 0.26, 0.38 + elevLift * 0.26, 0.92 + elevLift * 0.08);
  } else if (cell.isWater) {
    col.setRGB(0.07, 0.28, 0.72);
  } else if (cell.isAvenue) {
    col.setRGB(0.26, 0.50, 0.92);
  } else {
    const elevTint = elevLift * 0.45;
    col.setRGB(
      0.06 + elevTint * 0.45 + (isTop ? 0.04 : 0),
      0.16 + elevTint * 0.75 + (isTop ? 0.05 : 0),
      0.40 + elevTint * 0.95 + (isTop ? 0.08 : 0)
    );
  }

  if (!cell.isInsideSeoul) {
    col.r = col.r * 0.28 + 0.02;
    col.g = col.g * 0.30 + 0.05;
    col.b = col.b * 0.34 + 0.10;
  }
  return col;
}

function pickMutedDioramaBlockColor(cell, layerY, isTop, maxLayer) {
  const v = cell.shadeVariant;
  const col = new THREE.Color();
  const elevLift = Math.min(0.11, (layerY / Math.max(1, maxLayer)) * 0.11);
  if (cell.isWater) {
    col.setRGB(0.55 + v * 0.04, 0.74 + v * 0.04, 0.80 + v * 0.04);
  } else if (isTop) {
    col.setRGB(0.80 + elevLift + v * 0.03, 0.77 + elevLift + v * 0.03, 0.70 + elevLift + v * 0.03);
  } else {
    col.setRGB(0.73 + elevLift * 0.8 + v * 0.03, 0.70 + elevLift * 0.8 + v * 0.03, 0.63 + elevLift * 0.8 + v * 0.03);
  }
  return col;
}

function pickMutedHologramBlockColor(cell, layerY, isTop, maxLayer) {
  const col = new THREE.Color();
  const elevLift = Math.min(0.12, (layerY / Math.max(1, maxLayer)) * 0.12);
  const topBoost = isTop ? 0.03 : 0;
  col.setRGB(0.03 + elevLift * 0.16 + topBoost, 0.09 + elevLift * 0.22 + topBoost, 0.20 + elevLift * 0.32 + topBoost);
  return col;
}

export class SeoulVoxelScene {
  constructor(container, mapData, callbacks = {}) {
    this.container = container;
    this.mapData = mapData;
    this.callbacks = callbacks;

    this.state = {
      blueprint: false,
      elevationScale: 1.0,
      cutRatio: 1.0,
      autoSpin: false,
      zones: { green: true, commerce: true, housing: true, none: true },
      soloZone: null,
      showStationPins: false,
      metroMode: false,
      activeMetroLine: null,
      adminMode: 'gu',
      selectedGuIndex: null,
    };

    this.savedGeoCamera = null;

    this.voxelGroup = new THREE.Group();
    this.zoneMeshes = {};
    this.zoneBlocks = { green: [], commerce: [], housing: [], none: [] };
    this.dioramaTex = createDioramaTexture();
    this.blueprintTex = createHologramTexture();
    this.dioramaMaterials = {};
    this.blueprintMaterials = {};
    this.sharedMaterials = new Set();

    this.landmarksGroup = new THREE.Group();
    this.landmarkAnchors = [];
    this.landmarkPartMeshes = [];

    this.bridgesGroup = new THREE.Group();
    this.bridgeMeshes = [];
    this.bridgePartMeshes = [];
    this.bridgeCableLines = [];

    this.subwayGroup = new THREE.Group();
    this.subwayTrains = [];

    this.stationMarkersGroup = new THREE.Group();
    this.stationMarkerItems = [];
    this.stationDropAnim = { active: false, elapsed: 0, fallDuration: 0.44, totalDuration: 1.05 };

    this.guBorderGroup = new THREE.Group();
    this.guBorderLines = null;

    this.selectedGuGroup = new THREE.Group();
    this.selectedGuRimMat = null;
    this.selectedGuFenceMat = null;
    this.guFadeAnim = { active: false, elapsed: 0, duration: 0.175, fadeOutline: false };
    this.themeFadeAnim = { active: false, elapsed: 0, duration: 0.175 };

    this.animatedObjects = {
      clouds: [],
      boats: [],
      beaconMesh: null,
      flags: [],
    };

    this.cameraTween = null;
    this.pinsTransitionHidden = false;
    this.prevAzimuth = 0;
    this.smoothedAngularSpeed = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.prefersReducedMotion = Boolean(reducedMotion);
    this.holoUniforms = {
      uHoloTime: { value: 0 },
      uHoloScanEnabled: { value: reducedMotion ? 0.0 : 1.0 },
      uHoloMix: { value: 1.0 },
    };
    this.introAnim = {
      active: !reducedMotion,
      elapsed: 0,
      fallDuration: 0.52,
      totalDuration: 1.55,
      dropHeight: 28,
    };
    this.hoveredCell = null;
    this.selectedCell = null;
    this.pointer = new THREE.Vector2(-99, -99);
    this.pointerMoved = false;
    this.pointerDownPos = { x: 0, y: 0 };

    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this._initRenderer();
    this._initLighting();
    this._initControls();
    this._initSharedMaterials();
    this._buildPlinth();
    this._buildDioramaLife();
    this._buildBlueprintRig();
    this._buildRotationHalo();
    this._buildSlicePlaneAndCursor();

    this.scene.add(this.voxelGroup);
    this.scene.add(this.landmarksGroup);
    this.scene.add(this.bridgesGroup);
    this.scene.add(this.subwayGroup);
    this.scene.add(this.stationMarkersGroup);
    this.scene.add(this.guBorderGroup);
    this.scene.add(this.selectedGuGroup);

    this._buildDynamicMapLayers();
    this._bindEvents();

    this.updateGeometryTransforms();
    if (this.introAnim.active) {
      this._applyIntroDropFrame(0);
    }
    this._animate();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(DIORAMA_BG);
    this.scene.fog = new THREE.FogExp2(DIORAMA_BG, 0.003);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 500);
    this.camera.position.set(66, 64, 78);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.container.appendChild(this.renderer.domElement);
  }

  _initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xfff9ec, 0xcabaa0, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 1.45);
    this.sunLight.position.set(58, 92, 46);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xaad2ff, 0.42);
    this.rimLight.position.set(-64, 42, -55);
    this.scene.add(this.rimLight);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.425;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 22;
    this.controls.maxDistance = 195;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = 0.04;
    this.controls.target.set(0, 3, 2);
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.475;
    this.controls.update();
    this.prevAzimuth = Math.atan2(
      this.camera.position.x - this.controls.target.x,
      this.camera.position.z - this.controls.target.z
    );
  }

  _initSharedMaterials() {
    for (const zoneKey of ZONE_KEYS) {
      const dioramaMat = new THREE.MeshStandardMaterial({
        map: this.dioramaTex,
        roughness: zoneKey === 'commerce' ? 0.52 : zoneKey === 'none' ? 0.72 : 0.82,
        metalness: zoneKey === 'commerce' ? 0.08 : 0.02,
      });
      this.dioramaMaterials[zoneKey] = dioramaMat;
      this.sharedMaterials.add(dioramaMat);

      const holoMat = new THREE.MeshBasicMaterial({
        map: this.blueprintTex,
        transparent: true,
        opacity: zoneKey === 'none' ? 0.60 : 0.72,
        depthWrite: true,
      });
      holoMat.customProgramCacheKey = () => 'seoul-holo-voxel-v4';
      holoMat.onBeforeCompile = (shader) => {
        shader.uniforms.uHoloTime = this.holoUniforms.uHoloTime;
        shader.uniforms.uHoloScanEnabled = this.holoUniforms.uHoloScanEnabled;
        shader.uniforms.uHoloMix = this.holoUniforms.uHoloMix;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vHoloWorldPos;
            varying vec3 vHoloWorldNormal;`
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            vec4 holoWorldPos = vec4( transformed, 1.0 );
            vec3 holoWorldNorm = normal;
            #ifdef USE_INSTANCING
              holoWorldPos = instanceMatrix * holoWorldPos;
              holoWorldNorm = mat3( instanceMatrix ) * holoWorldNorm;
            #endif
            holoWorldPos = modelMatrix * holoWorldPos;
            vHoloWorldPos = holoWorldPos.xyz;
            vHoloWorldNormal = normalize( mat3( modelMatrix ) * holoWorldNorm );`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uHoloTime;
            uniform float uHoloScanEnabled;
            uniform float uHoloMix;
            varying vec3 vHoloWorldPos;
            varying vec3 vHoloWorldNormal;`
          )
          .replace(
            '#include <opaque_fragment>',
            `vec3 holoViewDir = normalize( cameraPosition - vHoloWorldPos );
            vec3 holoNorm = normalize( vHoloWorldNormal );
            float holoNdotV = clamp( abs( dot( holoNorm, holoViewDir ) ), 0.0, 1.0 );
            float holoFresnel = pow( 1.0 - holoNdotV, 2.3 );
            float holoScan = 0.93 + 0.07 * sin( vHoloWorldPos.y * 14.0 - uHoloTime * 1.15 * uHoloScanEnabled );
            float holoSweepY = mod( uHoloTime * 2.1 * uHoloScanEnabled, 48.0 ) - 6.0;
            float holoSweep = exp( -pow( ( vHoloWorldPos.y - holoSweepY ) * 0.42, 2.0 ) ) * uHoloScanEnabled;
            float holoElevGlow = clamp( vHoloWorldPos.y / 20.0, 0.0, 1.0 ) * 0.18;
            vec3 holoRimColor = mix( vec3( 0.22, 0.56, 1.0 ), vec3( 0.50, 0.42, 1.0 ), holoFresnel * 0.55 );
            float holoFaceShade = 0.68 + clamp( holoNorm.y, 0.0, 1.0 ) * 0.24 + abs( holoNorm.x ) * 0.09;

            outgoingLight = mix( outgoingLight, outgoingLight * holoFaceShade * holoScan, uHoloMix );
            outgoingLight += holoRimColor * ( holoFresnel * 0.42 + holoElevGlow * 0.15 ) * uHoloMix;
            outgoingLight += vec3( 0.32, 0.60, 1.0 ) * holoSweep * 0.11 * uHoloMix;
            diffuseColor.a = mix( 1.0, clamp( opacity + holoFresnel * 0.22 + holoSweep * 0.05, 0.50, 0.92 ), uHoloMix );

            #include <opaque_fragment>`
          );
      };

      this.blueprintMaterials[zoneKey] = holoMat;
      this.sharedMaterials.add(holoMat);
    }
  }

  _buildPlinth() {
    this.plinthGroup = new THREE.Group();
    const w = WORLD_W + 2.2;
    const d = WORLD_D + 2.2;

    const strataSpecs = [
      { h: 1.4, y: -0.7, diorama: 0x9b8f7a, blueprint: 0x031328 },
      { h: 2.2, y: -2.5, diorama: 0x766756, blueprint: 0x020b1b },
      { h: 2.6, y: -4.9, diorama: 0x45413d, blueprint: 0x010610 },
    ];

    this.plinthMeshes = strataSpecs.map((spec, idx) => {
      const shrink = idx * 0.3;
      const geo = new THREE.BoxGeometry(w - shrink, spec.h, d - shrink);
      const dioramaMat = new THREE.MeshStandardMaterial({
        color: spec.diorama,
        roughness: 0.92,
        metalness: 0.02,
      });
      const blueprintMat = new THREE.MeshBasicMaterial({
        color: spec.blueprint,
        transparent: true,
        opacity: 0.20 - idx * 0.04,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, dioramaMat);
      mesh.position.y = spec.y;
      mesh.receiveShadow = true;
      mesh.userData = { dioramaMat, blueprintMat };
      this.plinthGroup.add(mesh);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0x2b7fe0, transparent: true, opacity: 0.48 - idx * 0.10 })
      );
      edges.position.copy(mesh.position);
      edges.visible = false;
      mesh.userData.blueprintEdges = edges;
      this.plinthGroup.add(edges);

      return mesh;
    });

    this.scene.add(this.plinthGroup);
  }

  _buildBridges() {
    const DECK = 0xe8dfd0;
    const PIER = 0xd2c8b6;
    const IVORY = 0xf4eee2;
    const STEEL = 0xb9c5cc;
    const TORCH = 0xd98a54;

    const matCache = new Map();
    const getMats = (dioramaHex, blueprintHex = 0x2272d4) => {
      const key = `${dioramaHex}_${blueprintHex}`;
      if (!matCache.has(key)) {
        matCache.set(key, {
          dioramaMat: new THREE.MeshStandardMaterial({ color: dioramaHex, roughness: 0.62 }),
          blueprintMat: new THREE.MeshBasicMaterial({
            color: blueprintHex,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        });
      }
      return matCache.get(key);
    };
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x6cb4ff, transparent: true, opacity: 0.72 });

    const addPart = (parent, w, h, d, x, y, z, dioramaHex = DECK, blueprintHex = 0x2272d4) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const { dioramaMat, blueprintMat } = getMats(dioramaHex, blueprintHex);
      const mesh = new THREE.Mesh(geo, dioramaMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { dioramaMat, blueprintMat };

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.visible = false;
      mesh.add(edges);
      mesh.userData.blueprintEdges = edges;

      parent.add(mesh);
      this.bridgePartMeshes.push(mesh);
      return mesh;
    };

    const addPier = (parent, piers, w, d, x, z, topOffset, hex = PIER, bpHex = 0x3a8ee6) => {
      const mesh = addPart(parent, w, 1.0, d, x, topOffset - 0.5, z, hex, bpHex);
      piers.push({ mesh, topOffset });
      return mesh;
    };

    const addArchSpan = (parent, zCenter, spanLen, archH, segments, halfX, deckTopY, ribHex, bpHex, hangers) => {
      const segLen = (spanLen / segments) * 1.14;
      const ribW = 0.11;
      for (let i = 0; i < segments; i++) {
        const u0 = (i / segments) * 2 - 1;
        const u1 = ((i + 1) / segments) * 2 - 1;
        const y0 = deckTopY + archH * (1 - u0 * u0);
        const y1 = deckTopY + archH * (1 - u1 * u1);
        const segH = Math.max(0.13, Math.abs(y1 - y0) + 0.08);
        const segY = (y0 + y1) * 0.5;
        const segZ = zCenter + ((u0 + u1) * 0.5) * (spanLen * 0.5);
        addPart(parent, ribW, segH, segLen, -halfX, segY, segZ, ribHex, bpHex);
        addPart(parent, ribW, segH, segLen, halfX, segY, segZ, ribHex, bpHex);
      }

      addPart(parent, halfX * 2 + ribW, 0.09, 0.12, 0, deckTopY + archH, zCenter, IVORY, 0xa8dcff);

      for (let h = 1; h <= hangers; h++) {
        const u = (h / (hangers + 1)) * 2 - 1;
        const hy = deckTopY + archH * (1 - u * u);
        const postH = hy - deckTopY;
        const hz = zCenter + u * (spanLen * 0.5);
        if (postH > 0.16) {
          addPart(parent, 0.06, postH, 0.06, -halfX, deckTopY + postH * 0.5, hz, PIER, 0x5aa8ff);
          addPart(parent, 0.06, postH, 0.06, halfX, deckTopY + postH * 0.5, hz, PIER, 0x5aa8ff);
        }
      }
    };

    const sampleCell = (nx, nz) => {
      const { gx, gz } = normToGrid(nx, nz, this.mapData.width, this.mapData.depth);
      return this.mapData.grid[gz][gx];
    };

    for (const br of this.mapData.bridges) {
      const bdx = br.x2 - br.x1;
      const bdz = br.z2 - br.z1;
      let t1 = 0;
      let c1 = sampleCell(br.x1, br.z1);
      while (c1.isWater && t1 > -0.45) {
        t1 -= 0.05;
        c1 = sampleCell(br.x1 + bdx * t1, br.z1 + bdz * t1);
      }
      let t2 = 1;
      let c2 = sampleCell(br.x2, br.z2);
      while (c2.isWater && t2 < 1.45) {
        t2 += 0.05;
        c2 = sampleCell(br.x1 + bdx * t2, br.z1 + bdz * t2);
      }

      const w1 = normToWorld(br.x1 + bdx * (t1 - 0.04), br.z1 + bdz * (t1 - 0.04));
      const w2 = normToWorld(br.x1 + bdx * (t2 + 0.04), br.z1 + bdz * (t2 + 0.04));
      const dx = w2.wx - w1.wx;
      const dz = w2.wz - w1.wz;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const bankLayers = Math.max(c1.isWater ? 2 : c1.voxelHeight, c2.isWater ? 2 : c2.voxelHeight);
      const piers = [];

      const group = new THREE.Group();
      group.position.set((w1.wx + w2.wx) / 2, 2.5, (w1.wz + w2.wz) / 2);
      group.rotation.y = angle;
      group.userData = { restY: 2.5, id: br.id, bankLayers, piers, banpoLower: null };

      if (br.id === 'olympic') {
        addPart(group, 0.82, 0.28, len, 0, 0, 0, DECK, 0x2272d4);
        addPier(group, piers, 0.56, 0.24, 0, -len * 0.34, -0.13);
        addPier(group, piers, 0.56, 0.24, 0, len * 0.34, -0.13);
        addPier(group, piers, 0.96, 0.72, 0, 0, -0.13);

        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addPart(group, 0.16, 0.74, 0.16, sx * 0.28, 0.45, sz * 0.22, IVORY, 0x6cb8ff);
            addPart(group, 0.14, 0.68, 0.14, sx * 0.20, 1.10, sz * 0.15, IVORY, 0x8ad0ff);
            addPart(group, 0.12, 0.54, 0.12, sx * 0.13, 1.66, sz * 0.10, IVORY, 0xa8dcff);
          }
        }
        addPart(group, 0.44, 0.20, 0.38, 0, 2.02, 0, PIER, 0x7cc8ff);
        addPart(group, 0.56, 0.22, 0.48, 0, 2.22, 0, IVORY, 0xc8ebff);
        addPart(group, 0.24, 0.30, 0.24, 0, 2.46, 0, TORCH, 0xffffff);

        const cablePts = [];
        for (const dir of [-1, 1]) {
          for (let c = 1; c <= 6; c++) {
            const frac = 0.09 + c * 0.062;
            const zDeck = dir * len * frac;
            const yTop = 1.42 + c * 0.08;
            for (const sx of [-1, 1]) {
              cablePts.push(
                new THREE.Vector3(sx * 0.14, yTop, dir * 0.10),
                new THREE.Vector3(sx * 0.36, 0.14, zDeck)
              );
            }
          }
        }
        const cableMat = new THREE.LineBasicMaterial({
          color: 0x9c9486,
          transparent: true,
          opacity: 0.82,
        });
        const cables = new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints(cablePts),
          cableMat
        );
        group.add(cables);
        this.bridgeCableLines.push(cables);
      } else if (br.id === 'cheongdam') {
        addPart(group, 0.86, 0.22, len, 0, 0, 0, DECK, 0x3a8ee6);
        addPart(group, 0.66, 0.20, len, 0, -0.58, 0, PIER, 0x2272d4);
        for (let i = -3; i <= 3; i++) {
          const z = (i / 3.4) * (len * 0.44);
          addPart(group, 0.09, 0.42, 0.11, -0.34, -0.29, z, STEEL, 0x7cc8ff);
          addPart(group, 0.09, 0.42, 0.11, 0.34, -0.29, z, STEEL, 0x7cc8ff);
        }
        for (const frac of [-0.36, -0.13, 0.13, 0.36]) {
          addPier(group, piers, 0.56, 0.24, 0, len * frac, -0.67);
        }
      } else if (br.id === 'seongsu') {
        addPart(group, 0.80, 0.22, len, 0, 0, 0, DECK, 0x2272d4);
        for (const dir of [-1, 1]) {
          const pz = dir * len * 0.24;
          addPier(group, piers, 0.58, 0.28, 0, pz, -0.56);
          addPart(group, 0.66, 0.46, len * 0.14, 0, -0.34, pz, STEEL, 0x6cb8ff);
          addPart(group, 0.64, 0.30, len * 0.12, 0, -0.26, dir * len * 0.12, STEEL, 0x5aa8ff);
          addPart(group, 0.64, 0.30, len * 0.12, 0, -0.26, dir * len * 0.35, STEEL, 0x5aa8ff);
        }
        addPart(group, 0.62, 0.16, len * 0.16, 0, -0.19, 0, STEEL, 0x8ad0ff);
      } else if (br.id === 'hannam') {
        addPart(group, 0.42, 0.26, len, -0.24, 0, 0, DECK, 0x2272d4);
        addPart(group, 0.42, 0.26, len, 0.24, 0, 0, DECK, 0x2272d4);
        for (const frac of [-0.34, -0.12, 0.12, 0.34]) {
          addPier(group, piers, 0.80, 0.22, 0, len * frac, -0.12);
        }
      } else if (br.id === 'banpo') {
        addPart(group, 0.80, 0.22, len, 0, 0, 0, DECK, 0x3a8ee6);
        const sideDecks = [
          addPart(group, 0.88, 0.16, len * 0.34, 0, -1.2, -len * 0.31, PIER, 0x5aa8ff),
          addPart(group, 0.88, 0.16, len * 0.34, 0, -1.2, len * 0.31, PIER, 0x5aa8ff),
        ];
        const midRamps = [
          addPart(group, 0.88, 0.16, len * 0.10, 0, -1.0, -len * 0.10, PIER, 0x6cb8ff),
          addPart(group, 0.88, 0.16, len * 0.10, 0, -1.0, len * 0.10, PIER, 0x6cb8ff),
        ];
        const centerArch = addPart(group, 0.88, 0.16, len * 0.14, 0, -0.84, 0, PIER, 0x8ad0ff);
        const sideCols = [];
        const waterPiers = [];
        for (const frac of [-0.36, -0.21, 0.21, 0.36]) {
          sideCols.push(
            addPart(group, 0.12, 1.0, 0.14, -0.26, -0.6, len * frac, PIER, 0x4ca6ff),
            addPart(group, 0.12, 1.0, 0.14, 0.26, -0.6, len * frac, PIER, 0x4ca6ff)
          );
          waterPiers.push(addPart(group, 0.64, 1.0, 0.18, 0, -1.5, len * frac, PIER, 0x3a8ee6));
        }
        const centerCols = [];
        for (const dir of [-1, 1]) {
          centerCols.push(
            addPart(group, 0.12, 1.0, 0.14, -0.26, -0.5, dir * len * 0.09, PIER, 0x4ca6ff),
            addPart(group, 0.12, 1.0, 0.14, 0.26, -0.5, dir * len * 0.09, PIER, 0x4ca6ff)
          );
        }
        group.userData.banpoLower = { sideDecks, midRamps, centerArch, sideCols, centerCols, waterPiers };
      } else if (br.id === 'hangang') {
        addPart(group, 0.84, 0.26, len, 0, 0, 0, DECK, 0x2272d4);
        const span = len * 0.18;
        for (const centerFrac of [-0.32, -0.13, 0.13, 0.32]) {
          addArchSpan(group, len * centerFrac, span, 0.70, 5, 0.35, 0.13, IVORY, 0x8ad0ff, 1);
        }
        for (const frac of [-0.41, -0.225, -0.04, 0.04, 0.225, 0.41]) {
          addPier(group, piers, 0.62, 0.20, 0, len * frac, -0.12);
        }
      } else if (br.id === 'yanghwa') {
        addPart(group, 0.82, 0.26, len, 0, 0, 0, DECK, 0x2272d4);
        const archSpan = len * 0.52;
        addArchSpan(group, 0, archSpan, 1.24, 9, 0.35, 0.13, IVORY, 0xa8dcff, 5);
        addPart(group, 0.80, 0.09, 0.12, 0, 1.18, -archSpan * 0.15, IVORY, 0x8ad0ff);
        addPart(group, 0.80, 0.09, 0.12, 0, 1.18, archSpan * 0.15, IVORY, 0x8ad0ff);
        for (const frac of [-0.26, 0.26]) {
          addPier(group, piers, 0.66, 0.28, 0, len * frac, -0.12);
        }
      } else if (br.id === 'gayang') {
        addPart(group, 0.78, 0.24, len, 0, 0, 0, DECK, 0x2272d4);
        for (const frac of [-0.26, 0.26]) {
          addPart(group, 0.66, 0.22, 0.64, 0, -0.20, len * frac, PIER, 0x5aa8ff);
          addPier(group, piers, 0.50, 0.24, 0, len * frac, -0.30);
        }
      } else {
        addPart(group, 0.80, 0.28, len, 0, 0, 0, DECK, 0x2272d4);
        addPart(group, 0.08, 0.11, len, -0.37, 0.18, 0, IVORY, 0x6cb8ff);
        addPart(group, 0.08, 0.11, len, 0.37, 0.18, 0, IVORY, 0x6cb8ff);
        for (const frac of [-0.28, 0, 0.28]) {
          addPier(group, piers, 0.58, 0.22, 0, len * frac, -0.13);
        }
      }

      this.bridgesGroup.add(group);
      this.bridgeMeshes.push(group);
    }
  }

  _updateBridgeHeights(cs, scaleY, cutLayer, flatMetro) {
    if (!this.bridgesGroup) return;
    this.bridgesGroup.visible = !flatMetro && cutLayer >= 2;
    if (!this.bridgesGroup.visible) return;

    const pierBottomWorldY = 0.25;
    for (const group of this.bridgeMeshes) {
      const visBank = Math.min(group.userData.bankLayers, cutLayer);
      const restY = Math.max(1.35, visBank * cs * scaleY + 0.06);
      group.userData.restY = restY;
      if (!this.introAnim.active) {
        group.position.y = restY;
      }

      for (const p of group.userData.piers) {
        const topWorldY = restY + p.topOffset;
        const h = Math.max(0.15, topWorldY - pierBottomWorldY);
        p.mesh.scale.y = h;
        p.mesh.position.y = p.topOffset - h * 0.5;
      }

      const bl = group.userData.banpoLower;
      if (bl) {
        const jamsuY = Math.min(restY - 0.52, 0.78);
        const midY = Math.min(restY - 0.36, 0.96);
        const archY = Math.min(restY - 0.24, 1.12);
        const localJamsu = jamsuY - restY;
        const localMid = midY - restY;
        const localArch = archY - restY;

        for (const m of bl.sideDecks) m.position.y = localJamsu;
        for (const m of bl.midRamps) m.position.y = localMid;
        bl.centerArch.position.y = localArch;

        const sideColH = Math.max(0.15, -0.10 - (localJamsu + 0.07));
        const sideColY = -0.10 - sideColH * 0.5;
        for (const m of bl.sideCols) {
          m.scale.y = sideColH;
          m.position.y = sideColY;
        }

        const centerColH = Math.max(0.15, -0.10 - (localMid + 0.07));
        const centerColY = -0.10 - centerColH * 0.5;
        for (const m of bl.centerCols) {
          m.scale.y = centerColH;
          m.position.y = centerColY;
        }

        const wpTopLocal = localJamsu - 0.07;
        const wpH = Math.max(0.15, (jamsuY - 0.07) - pierBottomWorldY);
        const wpY = wpTopLocal - wpH * 0.5;
        for (const m of bl.waterPiers) {
          m.scale.y = wpH;
          m.position.y = wpY;
        }
      }
    }
  }

  _disposeGroupChildren(group) {
    const materialsToDispose = new Set();
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        const addMat = (m) => {
          if (m && !this.sharedMaterials.has(m)) materialsToDispose.add(m);
        };
        if (Array.isArray(obj.material)) obj.material.forEach(addMat);
        else addMat(obj.material);
        addMat(obj.userData?.dioramaMat);
        addMat(obj.userData?.blueprintMat);
      });
    }
    materialsToDispose.forEach((m) => m.dispose());
  }

  _buildDynamicMapLayers(buildOverlays = false) {
    this._disposeGroupChildren(this.voxelGroup);
    this._disposeGroupChildren(this.landmarksGroup);
    this._disposeGroupChildren(this.bridgesGroup);
    this._disposeGroupChildren(this.subwayGroup);
    this._disposeGroupChildren(this.guBorderGroup);
    this._disposeGroupChildren(this.selectedGuGroup);

    this.zoneMeshes = {};
    this.zoneBlocks = { green: [], commerce: [], housing: [], none: [] };
    this.landmarkAnchors = [];
    this.landmarkPartMeshes = [];
    this.bridgeMeshes = [];
    this.bridgePartMeshes = [];
    this.bridgeCableLines = [];
    this.subwayTrains = [];
    this.guBorderLines = null;
    this.selectedGuRimMat = null;
    this.selectedGuFenceMat = null;
    this.guFadeAnim.active = false;
    this.guFadeAnim.elapsed = 0;
    if (this.themeFadeAnim.active) {
      this._applyThemeFadeFrame(1);
      this.themeFadeAnim.active = false;
    }
    this.animatedObjects.beaconMesh = null;
    this.animatedObjects.flags = [];

    this._buildVoxelZones();
    this._buildLandmarks();
    this._buildBridges();
    if (buildOverlays) {
      this._buildSubwayLines();
      this._buildStationMarkers();
      this._buildGuBoundaries();
      this._buildSelectedGuOutline();
    }

    if (this.state.blueprint) {
      this.syncZoneColorStates();
      for (const m of this.landmarkPartMeshes) {
        m.material = m.userData.blueprintMat;
        m.userData.blueprintEdges.visible = true;
      }
      for (const m of this.bridgePartMeshes) {
        m.material = m.userData.blueprintMat;
        m.userData.blueprintEdges.visible = true;
      }
      for (const line of this.bridgeCableLines) {
        line.material.color.setHex(0x8ad0ff);
        line.material.opacity = 0.88;
      }
    }
  }

  rebuildMap(newMapData) {
    this.introAnim.active = false;
    this.mapData = newMapData;
    this.hoveredCell = null;
    this.selectedCell = null;
    this.hoverReticle.visible = false;
    this._buildDynamicMapLayers(false);
    this.updateGeometryTransforms(true);
  }

  _buildVoxelZones() {
    const cs = this.mapData.cellSize;
    const maxH = this.mapData.maxVoxelHeight;
    const w = this.mapData.width;
    const d = this.mapData.depth;
    const grid = this.mapData.grid;

    for (let i = 0; i < this.mapData.cells.length; i++) {
      const cell = this.mapData.cells[i];
      const gx = cell.gx;
      const gz = cell.gz;
      let minNeighborH = 0;
      if (gx > 0 && gx < w - 1 && gz > 0 && gz < d - 1) {
        minNeighborH = Math.min(
          grid[gz][gx - 1].voxelHeight,
          grid[gz][gx + 1].voxelHeight,
          grid[gz - 1][gx].voxelHeight,
          grid[gz + 1][gx].voxelHeight
        );
      }
      const startLayer = Math.min(cell.voxelHeight - 1, minNeighborH);
      const distNorm = Math.min(1, Math.hypot(cell.nx, cell.nz) / 1.35);
      const baseDelay = distNorm * 0.58 + cell.shadeVariant * 0.16;
      const bucket = this.zoneBlocks[cell.zone];
      for (let ly = startLayer; ly < cell.voxelHeight; ly++) {
        bucket.push({
          cell,
          layerY: ly,
          cullFloor: minNeighborH,
          isTop: ly === cell.voxelHeight - 1,
          dropDelay: baseDelay + ly * 0.016,
        });
      }
    }

    const boxGeo = new THREE.BoxGeometry(cs * 0.992, cs * 0.992, cs * 0.992);

    for (const zoneKey of ZONE_KEYS) {
      const blocks = this.zoneBlocks[zoneKey];
      const mat = this.state.blueprint
        ? this.blueprintMaterials[zoneKey]
        : this.dioramaMaterials[zoneKey];

      const mesh = new THREE.InstancedMesh(boxGeo, mat, blocks.length);
      mesh.castShadow = !this.state.blueprint;
      mesh.receiveShadow = !this.state.blueprint;
      mesh.userData.zone = zoneKey;

      const dioramaColors = new Float32Array(blocks.length * 3);
      const blueprintColors = new Float32Array(blocks.length * 3);
      const dioramaMutedColors = new Float32Array(blocks.length * 3);
      const blueprintMutedColors = new Float32Array(blocks.length * 3);

      for (let idx = 0; idx < blocks.length; idx++) {
        const b = blocks[idx];
        const dc = applyOuterDioramaFade(pickDioramaBlockColor(b.cell, b.layerY, b.isTop), b.cell);
        const bc = pickHologramBlockColor(b.cell, b.layerY, b.isTop, maxH);
        const dm = pickMutedDioramaBlockColor(b.cell, b.layerY, b.isTop, maxH);
        const bm = pickMutedHologramBlockColor(b.cell, b.layerY, b.isTop, maxH);
        dc.toArray(dioramaColors, idx * 3);
        bc.toArray(blueprintColors, idx * 3);
        dm.toArray(dioramaMutedColors, idx * 3);
        bm.toArray(blueprintMutedColors, idx * 3);
        mesh.setColorAt(idx, this.state.blueprint ? bc : dc);
      }

      mesh.userData.dioramaColors = dioramaColors;
      mesh.userData.blueprintColors = blueprintColors;
      mesh.userData.dioramaMutedColors = dioramaMutedColors;
      mesh.userData.blueprintMutedColors = blueprintMutedColors;
      mesh.userData.fadeFromColors = new Float32Array(blocks.length * 3);
      mesh.userData.fadeTargetColors = new Float32Array(blocks.length * 3);
      mesh.instanceColor.needsUpdate = true;

      this.zoneMeshes[zoneKey] = mesh;
      this.voxelGroup.add(mesh);
    }

    this.syncZoneColorStates();

    this.hoverReticle.geometry.dispose();
    this.hoverReticle.geometry = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(cs * 1.18, 1.0, cs * 1.18)
    );
  }

  _addVoxelPart(parent, w, h, d, x, y, z, dioramaHex, blueprintHex = 0x9ee0ff) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const dioramaMat = new THREE.MeshStandardMaterial({
      color: dioramaHex,
      roughness: 0.55,
      metalness: 0.08,
    });
    const blueprintMat = new THREE.MeshBasicMaterial({
      color: blueprintHex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, dioramaMat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { dioramaMat, blueprintMat };

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x5caeff, transparent: true, opacity: 0.74 })
    );
    edges.visible = false;
    mesh.add(edges);
    mesh.userData.blueprintEdges = edges;

    parent.add(mesh);
    return mesh;
  }

  _buildLandmarks() {
    const LANDMARK_SCALE = 0.36;

    const makeAnchor = (landmark) => {
      const { gx, gz } = normToGrid(
        landmark.nx,
        landmark.nz,
        this.mapData.width,
        this.mapData.depth
      );
      const cell = this.mapData.grid[gz][gx];
      const group = new THREE.Group();
      group.position.set(cell.wx, 0, cell.wz);
      group.scale.setScalar(LANDMARK_SCALE);
      this.landmarksGroup.add(group);
      const anchor = { landmark, cell, group, extraTopOffset: 1.4 };
      this.landmarkAnchors.push(anchor);
      return anchor;
    };

    for (const lm of this.mapData.landmarks) {
      const anchor = makeAnchor(lm);
      const g = anchor.group;

      if (lm.id === 'namsan') {
        this._addVoxelPart(g, 2.2, 1.0, 2.2, 0, 0.5, 0, 0xd8cec0, 0x2677ba);
        this._addVoxelPart(g, 0.9, 5.2, 0.9, 0, 3.6, 0, 0xf7f2e8, 0x4ca6e8);
        this._addVoxelPart(g, 2.3, 1.3, 2.3, 0, 6.4, 0, 0xe86f3a, 0xbcebff);
        this._addVoxelPart(g, 1.4, 0.9, 1.4, 0, 7.5, 0, 0xf4ece0, 0x8cd6ff);
        this._addVoxelPart(g, 0.35, 3.2, 0.35, 0, 9.4, 0, 0xe2543d, 0xffffff);
        const beacon = this._addVoxelPart(g, 0.75, 0.75, 0.75, 0, 11.1, 0, 0xff5a36, 0xffffff);
        this.animatedObjects.beaconMesh = beacon;
        anchor.extraTopOffset = 12.2 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'lotte') {
        this._addVoxelPart(g, 2.6, 3.6, 2.6, 0, 1.8, 0, 0xdce4ee, 0x358cd1);
        this._addVoxelPart(g, 2.1, 4.2, 2.1, 0, 5.7, 0, 0xe8eff7, 0x5ab3f2);
        this._addVoxelPart(g, 1.6, 4.2, 1.6, 0, 9.9, 0, 0xf4f7fb, 0x8fd6ff);
        this._addVoxelPart(g, 1.1, 3.8, 1.1, 0, 13.9, 0, 0xf7c96d, 0xc7eeff);
        this._addVoxelPart(g, 0.65, 2.4, 0.65, 0, 17.0, 0, 0xffffff, 0xffffff);
        anchor.extraTopOffset = 18.8 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'yeouido') {
        this._addVoxelPart(g, 2.4, 1.8, 1.4, 0, 0.9, 0, 0xd8a12e, 0x3a91d4);
        this._addVoxelPart(g, 2.0, 4.6, 1.1, 0, 4.1, 0, 0xf2bf49, 0x8fd6ff);
        this._addVoxelPart(g, 1.5, 2.2, 0.9, 0, 7.5, 0, 0xffd76e, 0xd6f2ff);
        anchor.extraTopOffset = 9.6 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'gyeongbokgung') {
        this._addVoxelPart(g, 3.8, 0.7, 3.2, 0, 0.35, 0, 0xd8d0c2, 0x2677ba);
        this._addVoxelPart(g, 2.8, 1.1, 2.2, 0, 1.25, 0, 0xc94b38, 0x62b7f2);
        this._addVoxelPart(g, 3.8, 0.65, 3.0, 0, 2.1, 0, 0x3b4856, 0xbcebff);
        this._addVoxelPart(g, 2.6, 0.55, 1.9, 0, 2.7, 0, 0x2c3642, 0xe8f7ff);
        anchor.extraTopOffset = 4.2 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'bukhansan' || lm.id === 'dobongsan' || lm.id === 'gwanaksan') {
        this._addVoxelPart(g, 1.2, 0.55, 1.2, 0, 0.28, 0, 0xb5b0a5, 0x4d92e0);
        this._addVoxelPart(g, 0.24, 2.8, 0.24, 0, 1.95, 0, 0xf2ebe0, 0xffffff);
        const flag = this._addVoxelPart(g, 1.35, 0.82, 0.22, 0.78, 2.95, 0, 0xe85d3a, 0x8ad0ff);
        this.animatedObjects.flags.push(flag);
        anchor.extraTopOffset = 4.2 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'worldcup') {
        this._addVoxelPart(g, 4.2, 1.0, 3.2, 0, 0.5, 0, 0xe7e1d5, 0x3582d6);
        this._addVoxelPart(g, 2.6, 0.2, 1.8, 0, 1.05, 0, 0x4ea84f, 0x6cb8ff);
        this._addVoxelPart(g, 4.6, 0.34, 0.95, 0, 1.35, -1.15, 0xfbf8f0, 0xb8e0ff);
        this._addVoxelPart(g, 4.6, 0.34, 0.95, 0, 1.35, 1.15, 0xfbf8f0, 0xb8e0ff);
        this._addVoxelPart(g, 0.22, 2.8, 0.22, -2.0, 1.4, -1.45, 0xd4dce6, 0xffffff);
        this._addVoxelPart(g, 0.22, 2.8, 0.22, 2.0, 1.4, -1.45, 0xd4dce6, 0xffffff);
        this._addVoxelPart(g, 0.22, 2.8, 0.22, -2.0, 1.4, 1.45, 0xd4dce6, 0xffffff);
        this._addVoxelPart(g, 0.22, 2.8, 0.22, 2.0, 1.4, 1.45, 0xd4dce6, 0xffffff);
        anchor.extraTopOffset = 3.8 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'gimpo') {
        this._addVoxelPart(g, 3.0, 0.7, 1.6, 0, 0.35, 0, 0xd8d4ca, 0x2c6eb8);
        this._addVoxelPart(g, 0.9, 4.2, 0.9, 0, 2.8, 0, 0xebe6dc, 0x5aa4f0);
        this._addVoxelPart(g, 1.9, 1.0, 1.9, 0, 5.4, 0, 0x4f8fc9, 0xa8d8ff);
        this._addVoxelPart(g, 2.1, 0.3, 2.1, 0, 6.05, 0, 0xf5f1e8, 0xd8f0ff);
        this._addVoxelPart(g, 0.75, 0.65, 0.75, 0, 6.55, 0, 0xffffff, 0xffffff);
        anchor.extraTopOffset = 7.6 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'olympic-park') {
        this._addVoxelPart(g, 4.4, 0.45, 2.4, 0, 0.22, 0, 0xddd5c6, 0x2c6eb8);
        this._addVoxelPart(g, 0.75, 2.4, 1.4, -1.2, 1.6, 0, 0xece6da, 0x62b0ff);
        this._addVoxelPart(g, 0.75, 2.4, 1.4, 1.2, 1.6, 0, 0xece6da, 0x62b0ff);
        this._addVoxelPart(g, 0.45, 0.5, 0.45, 0, 0.7, 0, 0xff6e36, 0xffffff);
        this._addVoxelPart(g, 4.8, 0.55, 1.8, 0, 3.05, 0, 0x2e7f74, 0x8cc8ff);
        this._addVoxelPart(g, 5.6, 0.45, 2.0, 0, 3.55, 0, 0xd9a441, 0xc8e8ff);
        this._addVoxelPart(g, 3.4, 0.45, 1.5, 0, 4.0, 0, 0xc94b38, 0xffffff);
        anchor.extraTopOffset = 5.0 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'national-assembly') {
        this._addVoxelPart(g, 4.2, 0.45, 3.0, 0, 0.22, 0, 0xd7cebe, 0x2c6eb8);
        this._addVoxelPart(g, 3.8, 1.4, 2.6, 0, 1.15, 0, 0xece5d6, 0x62b0ff);
        this._addVoxelPart(g, 2.2, 0.75, 2.2, 0, 2.22, 0, 0x4eb8a3, 0x9cd6ff);
        this._addVoxelPart(g, 1.5, 0.65, 1.5, 0, 2.92, 0, 0x64cdb7, 0xc8ebff);
        this._addVoxelPart(g, 0.85, 0.45, 0.85, 0, 3.45, 0, 0x7be0cb, 0xffffff);
        anchor.extraTopOffset = 4.6 * LANDMARK_SCALE + 1.0;
      } else if (lm.id === 'seoul-station') {
        this._addVoxelPart(g, 3.8, 0.45, 2.2, 0, 0.22, 0, 0xe2d8c7, 0x2c6eb8);
        this._addVoxelPart(g, 3.6, 1.35, 2.0, 0, 1.12, 0, 0xb8523d, 0x68b0ff);
        this._addVoxelPart(g, 0.85, 0.7, 0.85, -1.25, 2.1, 0, 0xc6614a, 0x9cd0ff);
        this._addVoxelPart(g, 0.85, 0.7, 0.85, 1.25, 2.1, 0, 0xc6614a, 0x9cd0ff);
        this._addVoxelPart(g, 1.55, 0.7, 1.55, 0, 2.15, 0, 0x4b9e8a, 0xa8dcff);
        this._addVoxelPart(g, 1.0, 0.6, 1.0, 0, 2.8, 0, 0x64b8a4, 0xd6f0ff);
        this._addVoxelPart(g, 0.45, 0.5, 0.45, 0, 3.35, 0, 0xf2ebe0, 0xffffff);
        anchor.extraTopOffset = 4.6 * LANDMARK_SCALE + 1.0;
      } else {
        anchor.extraTopOffset = 1.6;
      }

      g.traverse((child) => {
        if (child.isMesh && child.userData.dioramaMat) {
          this.landmarkPartMeshes.push(child);
        }
      });
    }
  }

  _getSurfaceYAtNorm(nx, nz) {
    const { gx, gz } = normToGrid(nx, nz, this.mapData.width, this.mapData.depth);
    const cell = this.mapData.grid[gz][gx];
    if (this.state.metroMode) {
      return cell.isWater ? 0.45 : this.mapData.cellSize;
    }
    const cutLayer = Math.max(1, Math.round(this.state.cutRatio * this.mapData.maxVoxelHeight));
    const visLayers = Math.min(cell.voxelHeight, cutLayer);
    return cell.isWater ? 0.65 : visLayers * this.mapData.cellSize * this.state.elevationScale;
  }

  _buildOctilinearSegments(stations, isLoop) {
    const raw = stations.map((st) => {
      const { wx, wz } = normToWorld(st.x, st.z);
      return { wx, wz, st };
    });
    const segments = [];
    const totalSegs = isLoop ? raw.length : raw.length - 1;
    for (let i = 0; i < totalSegs; i++) {
      const a = raw[i];
      const b = raw[(i + 1) % raw.length];
      const dx = b.wx - a.wx;
      const dz = b.wz - a.wz;
      const adx = Math.abs(dx);
      const adz = Math.abs(dz);
      const diag = Math.min(adx, adz);

      if (diag > 0.6 && Math.abs(adx - adz) > 0.6) {
        const elbowX = a.wx + Math.sign(dx) * diag;
        const elbowZ = a.wz + Math.sign(dz) * diag;
        segments.push({ ax: a.wx, az: a.wz, bx: elbowX, bz: elbowZ });
        segments.push({ ax: elbowX, az: elbowZ, bx: b.wx, bz: b.wz });
      } else {
        segments.push({ ax: a.wx, az: a.wz, bx: b.wx, bz: b.wz });
      }
    }
    return segments;
  }

  _updatePlinthAppearance() {
    const bp = this.state.blueprint;
    this.plinthMeshes.forEach((m, idx) => {
      const mat = bp ? m.userData.blueprintMat : m.userData.dioramaMat;
      m.material = mat;
      if (bp) {
        mat.transparent = true;
        mat.opacity = 0.20 - idx * 0.04;
        mat.depthWrite = false;
      } else {
        mat.transparent = false;
        mat.opacity = 1.0;
        mat.depthWrite = true;
      }
      mat.needsUpdate = true;
      m.userData.blueprintEdges.visible = bp;
      m.userData.blueprintEdges.material.color.setHex(0x2b7fe0);
      m.userData.blueprintEdges.material.opacity = 0.48 - idx * 0.10;
    });
  }

  _createMiniTrain(colorHex, scale = 1) {
    const group = new THREE.Group();
    const bp = this.state.blueprint;
    const bodyMat = bp
      ? new THREE.MeshBasicMaterial({ color: colorHex })
      : new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: new THREE.Color(colorHex),
          emissiveIntensity: 0.35,
          roughness: 0.3,
        });
    const roofMat = bp
      ? new THREE.MeshBasicMaterial({ color: 0xffffff })
      : new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.45 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6b8 });

    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scale, 0.34 * scale, 0.72 * scale), bodyMat);
      car.position.set(0, 0.2 * scale, c * 0.84 * scale);
      group.add(car);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.08 * scale, 0.66 * scale), roofMat);
      roof.position.set(0, 0.39 * scale, c * 0.84 * scale);
      group.add(roof);
    }
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.14 * scale, 0.1 * scale), headMat);
    headlight.position.set(0, 0.2 * scale, 1.24 * scale);
    group.add(headlight);

    return group;
  }

  _buildSubwayLines() {
    this._disposeGroupChildren(this.subwayGroup);
    this.subwayTrains = [];
    this._updatePlinthAppearance();

    if (!this.state.metroMode) {
      this.subwayGroup.visible = false;
      return;
    }

    const bp = this.state.blueprint;
    const soloLine = this.state.activeMetroLine;
    const baseY = this.mapData.cellSize + 0.18;

    const stationCounts = new Map();
    for (const line of this.mapData.subwayLines) {
      for (const st of line.stations) {
        stationCounts.set(st.ko, (stationCounts.get(st.ko) || 0) + 1);
      }
    }

    const stationRingInstances = [];
    const stationCoreInstances = [];

    for (let li = 0; li < this.mapData.subwayLines.length; li++) {
      const line = this.mapData.subwayLines[li];
      if (soloLine && soloLine !== line.id) continue;

      const hex = bp ? line.blueprintColor : line.color;
      const col = new THREE.Color(hex);
      const trackY = baseY + li * 0.08;
      const segs = this._buildOctilinearSegments(line.stations, line.isLoop);

      const railMat = bp
        ? new THREE.MeshBasicMaterial({ color: hex })
        : new THREE.MeshStandardMaterial({
            color: hex,
            emissive: new THREE.Color(hex),
            emissiveIntensity: 0.24,
            roughness: 0.38,
          });

      const borderMat = new THREE.MeshBasicMaterial({
        color: bp ? 0x041224 : 0x2b251e,
      });

      const trainPath = [];

      for (let s = 0; s < segs.length; s++) {
        const seg = segs[s];
        const dx = seg.bx - seg.ax;
        const dz = seg.bz - seg.az;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;

        const cx = (seg.ax + seg.bx) * 0.5;
        const cz = (seg.az + seg.bz) * 0.5;
        const rotY = Math.atan2(dx, dz);

        const bedMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.14, len + 0.72),
          borderMat
        );
        bedMesh.position.set(cx, trackY - 0.04, cz);
        bedMesh.rotation.y = rotY;
        this.subwayGroup.add(bedMesh);

        const railMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.2, len + 0.58),
          railMat
        );
        railMesh.position.set(cx, trackY + 0.04, cz);
        railMesh.rotation.y = rotY;
        this.subwayGroup.add(railMesh);

        const steps = Math.max(2, Math.round(len / 0.85));
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          trainPath.push(
            new THREE.Vector3(seg.ax + dx * t, trackY + 0.16, seg.az + dz * t)
          );
        }
      }

      for (const st of line.stations) {
        const { wx, wz } = normToWorld(st.x, st.z);
        const isTransfer = (stationCounts.get(st.ko) || 1) > 1;
        stationRingInstances.push({
          x: wx,
          y: trackY + 0.14,
          z: wz,
          scale: isTransfer ? 1.45 : 0.92,
          col: new THREE.Color(bp ? 0x8cfaff : 0x2b251e),
        });
        stationCoreInstances.push({
          x: wx,
          y: trackY + 0.21,
          z: wz,
          scale: isTransfer ? 1.05 : 0.62,
          col: isTransfer ? new THREE.Color(bp ? 0x041224 : 0xfbf7ee) : col,
        });
      }

      const trainCount = line.isLoop ? 2 : 1;
      for (let ti = 0; ti < trainCount; ti++) {
        const trainMesh = this._createMiniTrain(hex, 0.95);
        this.subwayGroup.add(trainMesh);
        this.subwayTrains.push({
          mesh: trainMesh,
          path: trainPath,
          isLoop: line.isLoop,
          t: (li * 0.17 + ti * 0.5) % 1,
          dir: ti % 2 === 0 ? 1 : -1,
          speed: line.isLoop ? 0.032 : 0.044,
        });
      }
    }

    const dummy = new THREE.Object3D();

    if (stationRingInstances.length > 0) {
      const ringMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.05, 0.22, 1.05),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        stationRingInstances.length
      );
      stationRingInstances.forEach((n, i) => {
        dummy.position.set(n.x, n.y, n.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(n.scale, 1, n.scale);
        dummy.updateMatrix();
        ringMesh.setMatrixAt(i, dummy.matrix);
        ringMesh.setColorAt(i, n.col);
      });
      ringMesh.instanceMatrix.needsUpdate = true;
      ringMesh.instanceColor.needsUpdate = true;
      this.subwayGroup.add(ringMesh);
    }

    if (stationCoreInstances.length > 0) {
      const coreMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.95, 0.22, 0.95),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        stationCoreInstances.length
      );
      stationCoreInstances.forEach((n, i) => {
        dummy.position.set(n.x, n.y, n.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(n.scale, 1, n.scale);
        dummy.updateMatrix();
        coreMesh.setMatrixAt(i, dummy.matrix);
        coreMesh.setColorAt(i, n.col);
      });
      coreMesh.instanceMatrix.needsUpdate = true;
      coreMesh.instanceColor.needsUpdate = true;
      this.subwayGroup.add(coreMesh);
    }

    this.subwayGroup.visible = true;
  }

  _buildStationMarkers() {
    this._disposeGroupChildren(this.stationMarkersGroup);
    this.stationMarkerItems = [];

    const showStandalone = this.state.showStationPins && !this.state.metroMode;
    this.stationMarkersGroup.visible = showStandalone;
    if (!showStandalone) return;

    const bp = this.state.blueprint;
    const stemMat = new THREE.MeshBasicMaterial({ color: bp ? 0x6ef6ff : 0x2b251e });
    const collarMat = new THREE.MeshBasicMaterial({ color: bp ? 0xe8fdff : 0xfbf7ee });

    for (const st of METRO_STATION_MARKS) {
      const { wx, wz } = normToWorld(st.x, st.z);
      const restY = this._getSurfaceYAtNorm(st.x, st.z);
      const primary = st.lines[0];
      const hex = bp ? primary.blueprintColor : primary.color;

      const pinGroup = new THREE.Group();
      const stemH = st.isTransfer ? 1.45 : 1.05;
      const headSize = st.isTransfer ? 0.92 : 0.68;

      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.2, stemH, 0.2), stemMat);
      stem.position.y = stemH * 0.5;
      pinGroup.add(stem);

      if (st.isTransfer) {
        const collar = new THREE.Mesh(
          new THREE.BoxGeometry(headSize + 0.24, 0.24, headSize + 0.24),
          collarMat
        );
        collar.position.y = stemH + 0.08;
        pinGroup.add(collar);
      }

      const headMat = bp
        ? new THREE.MeshBasicMaterial({ color: hex })
        : new THREE.MeshStandardMaterial({
            color: hex,
            emissive: new THREE.Color(hex),
            emissiveIntensity: 0.28,
            roughness: 0.32,
          });
      const head = new THREE.Mesh(new THREE.BoxGeometry(headSize, headSize, headSize), headMat);
      head.position.y = stemH + headSize * 0.5 + (st.isTransfer ? 0.14 : 0);
      head.castShadow = !bp;
      pinGroup.add(head);

      const distNorm = Math.min(1, Math.hypot(st.x, st.z) / 1.3);
      const dropDelay = distNorm * 0.45 + (st.isTransfer ? 0 : 0.08);
      pinGroup.position.set(wx, restY, wz);
      this.stationMarkersGroup.add(pinGroup);

      this.stationMarkerItems.push({ group: pinGroup, restY, dropDelay });
    }

    if (this.stationDropAnim.active) {
      this._applyStationDropFrame(this.stationDropAnim.elapsed);
    }
  }

  _applyStationDropFrame(elapsed) {
    const { fallDuration } = this.stationDropAnim;
    for (const item of this.stationMarkerItems) {
      const u = (elapsed - item.dropDelay) / fallDuration;
      if (u <= 0) {
        item.group.visible = false;
      } else if (u >= 1) {
        item.group.visible = true;
        item.group.position.y = item.restY;
        item.group.scale.setScalar(1);
      } else {
        item.group.visible = true;
        let dropFrac;
        if (u < 0.8) {
          dropFrac = Math.pow(1 - u / 0.8, 2.5);
        } else {
          dropFrac = Math.sin(((u - 0.8) / 0.2) * Math.PI) * 0.05;
        }
        const pop = Math.min(1, 0.35 + (u / 0.22) * 0.65);
        item.group.position.y = item.restY + dropFrac * 22;
        item.group.scale.setScalar(pop);
      }
    }
  }

  _updateSubwayTrains(dt) {
    if (!this.state.metroMode || this.subwayTrains.length === 0) return;

    for (const tr of this.subwayTrains) {
      const path = tr.path;
      const n = path.length;
      if (n < 2) continue;

      if (tr.isLoop) {
        tr.t = (tr.t + dt * tr.speed) % 1;
      } else {
        tr.t += dt * tr.speed * tr.dir;
        if (tr.t >= 1) {
          tr.t = 1;
          tr.dir = -1;
        } else if (tr.t <= 0) {
          tr.t = 0;
          tr.dir = 1;
        }
      }

      const maxIdx = tr.isLoop ? n : n - 1;
      const f = tr.t * maxIdx;
      const i0 = Math.floor(f) % n;
      const i1 = tr.isLoop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
      const frac = f - Math.floor(f);

      const p0 = path[i0];
      const p1 = path[i1];
      tr.mesh.position.set(
        p0.x + (p1.x - p0.x) * frac,
        p0.y + (p1.y - p0.y) * frac,
        p0.z + (p1.z - p0.z) * frac
      );

      const dx = (p1.x - p0.x) * (tr.isLoop ? 1 : tr.dir);
      const dz = (p1.z - p0.z) * (tr.isLoop ? 1 : tr.dir);
      if (Math.abs(dx) + Math.abs(dz) > 0.001) {
        tr.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }
  }

  _buildGuBoundaries() {
    this._disposeGroupChildren(this.guBorderGroup);

    const w = this.mapData.width;
    const d = this.mapData.depth;
    const cs = this.mapData.cellSize;
    const half = cs * 0.5;
    const scaleY = this.state.elevationScale;
    const cutLayer = Math.max(1, Math.round(this.state.cutRatio * this.mapData.maxVoxelHeight));

    const segs = [];

    const cellTopY = (cell) => {
      if (this.state.metroMode) {
        return cell.isWater ? 0.55 : cs + 0.14;
      }
      if (cell.isWater) return 0.72;
      return Math.min(cell.voxelHeight, cutLayer) * cs * scaleY + 0.22;
    };

    for (let gz = 0; gz < d; gz++) {
      for (let gx = 0; gx < w; gx++) {
        const a = this.mapData.grid[gz][gx];
        if (gx + 1 < w) {
          const b = this.mapData.grid[gz][gx + 1];
          if (a.guIndex !== b.guIndex && (a.guIndex >= 0 || b.guIndex >= 0)) {
            const x = (a.wx + b.wx) * 0.5;
            const y = Math.max(cellTopY(a), cellTopY(b));
            segs.push(x, y, a.wz - half, x, y, a.wz + half);
          }
        }
        if (gz + 1 < d) {
          const b = this.mapData.grid[gz + 1][gx];
          if (a.guIndex !== b.guIndex && (a.guIndex >= 0 || b.guIndex >= 0)) {
            const z = (a.wz + b.wz) * 0.5;
            const y = Math.max(cellTopY(a), cellTopY(b));
            segs.push(a.wx - half, y, z, a.wx + half, y, z);
          }
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    const mat = new THREE.LineBasicMaterial({
      color: this.state.blueprint ? 0x5ca4f2 : 0x2b251e,
      transparent: true,
      opacity: this.state.blueprint ? 0.56 : 0.72,
    });

    this.guBorderLines = new THREE.LineSegments(geo, mat);
    this.guBorderGroup.add(this.guBorderLines);
    this.guBorderGroup.visible = this.state.adminMode !== 'off';
  }

  _buildSelectedGuOutline() {
    this._disposeGroupChildren(this.selectedGuGroup);
    this.selectedGuRimMat = null;
    this.selectedGuFenceMat = null;

    const selGu = this.state.selectedGuIndex;
    if (selGu === null || selGu < 0) {
      this.selectedGuGroup.visible = false;
      return;
    }

    const w = this.mapData.width;
    const d = this.mapData.depth;
    const cs = this.mapData.cellSize;
    const half = cs * 0.5;
    const bp = this.state.blueprint;
    const flatMetro = this.state.metroMode;
    const scaleY = this.state.elevationScale;
    const cutLayer = Math.max(1, Math.round(this.state.cutRatio * this.mapData.maxVoxelHeight));

    const cellTopY = (cell) => {
      if (flatMetro) return cell.isWater ? 0.56 : cs + 0.16;
      if (cell.isWater) return 0.72;
      return Math.min(cell.voxelHeight, cutLayer) * cs * scaleY + 0.16;
    };

    const rimHalfW = Math.max(0.14, cs * 0.24);
    const fenceH = bp ? (flatMetro ? 0.85 : 1.35) : (flatMetro ? 0.55 : 0.78);
    const rimPos = [];
    const fencePos = [];

    const pushQuad = (arr, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3) => {
      arr.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x0, y0, z0, x2, y2, z2, x3, y3, z3);
    };

    const addEdge = (ax, az, bx, bz, yTop, nx, nz) => {
      const ox = nx * rimHalfW;
      const oz = nz * rimHalfW;
      const yR = yTop + 0.08;
      pushQuad(
        rimPos,
        ax - ox, yR, az - oz,
        bx - ox, yR, bz - oz,
        bx + ox, yR, bz + oz,
        ax + ox, yR, az + oz
      );
      pushQuad(
        fencePos,
        ax, yTop - 0.05, az,
        bx, yTop - 0.05, bz,
        bx, yTop + fenceH, bz,
        ax, yTop + fenceH, az
      );
    };

    const grid = this.mapData.grid;
    for (let gz = 0; gz < d; gz++) {
      for (let gx = 0; gx < w; gx++) {
        const cell = grid[gz][gx];
        if (cell.guIndex !== selGu) continue;
        const yTop = cellTopY(cell);
        const cx = cell.wx;
        const cz = cell.wz;

        if (gx === 0 || grid[gz][gx - 1].guIndex !== selGu) {
          addEdge(cx - half, cz - half, cx - half, cz + half, yTop, -1, 0);
        }
        if (gx === w - 1 || grid[gz][gx + 1].guIndex !== selGu) {
          addEdge(cx + half, cz - half, cx + half, cz + half, yTop, 1, 0);
        }
        if (gz === 0 || grid[gz - 1][gx].guIndex !== selGu) {
          addEdge(cx - half, cz - half, cx + half, cz - half, yTop, 0, -1);
        }
        if (gz === d - 1 || grid[gz + 1][gx].guIndex !== selGu) {
          addEdge(cx - half, cz + half, cx + half, cz + half, yTop, 0, 1);
        }
      }
    }

    if (rimPos.length === 0) {
      this.selectedGuGroup.visible = false;
      return;
    }

    const fadeScale =
      this.guFadeAnim.active && this.guFadeAnim.fadeOutline
        ? Math.min(1, this.guFadeAnim.elapsed / this.guFadeAnim.duration)
        : 1;

    const rimGeo = new THREE.BufferGeometry();
    rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
    this.selectedGuRimMat = new THREE.MeshBasicMaterial({
      color: bp ? 0x74baff : 0xe85a2a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: (bp ? 0.92 : 0.94) * fadeScale,
    });
    this.selectedGuGroup.add(new THREE.Mesh(rimGeo, this.selectedGuRimMat));

    const fenceGeo = new THREE.BufferGeometry();
    fenceGeo.setAttribute('position', new THREE.Float32BufferAttribute(fencePos, 3));
    this.selectedGuFenceMat = new THREE.MeshBasicMaterial({
      color: bp ? 0x4f9aff : 0xe86f3a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: (bp ? 0.30 : 0.22) * fadeScale,
      depthWrite: false,
      blending: bp ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.selectedGuGroup.add(new THREE.Mesh(fenceGeo, this.selectedGuFenceMat));

    this.selectedGuGroup.visible = !this.introAnim.active;
  }

  _buildDioramaLife() {
    this.lifeGroup = new THREE.Group();

    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf7,
      roughness: 0.95,
      transparent: true,
      opacity: 0.92,
    });

    const cloudSpecs = [
      { x: -24, y: 31, z: -22, scale: 1.25, speed: 0.55 },
      { x: 18, y: 34, z: -12, scale: 1.05, speed: 0.42 },
      { x: -8, y: 32, z: 24, scale: 1.15, speed: 0.48 },
      { x: 30, y: 30, z: 16, scale: 0.95, speed: 0.62 },
    ];

    for (const c of cloudSpecs) {
      const cg = new THREE.Group();
      const blocks = [
        [0, 0, 0, 5, 1.4, 3],
        [2.2, 0.7, 0.3, 3.2, 1.4, 2.4],
        [-2.1, 0.4, -0.4, 2.8, 1.2, 2.2],
      ];
      for (const [bx, by, bz, bw, bh, bd] of blocks) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cloudMat);
        m.position.set(bx, by, bz);
        cg.add(m);
      }
      cg.position.set(c.x, c.y, c.z);
      cg.scale.setScalar(c.scale);
      this.lifeGroup.add(cg);
      this.animatedObjects.clouds.push({ group: cg, speed: c.speed, baseY: c.y });
    }

    const boatColors = [0xf26444, 0xf2c94c, 0xfaf6ec];
    for (let i = 0; i < 3; i++) {
      const bg = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.35, 0.7),
        new THREE.MeshStandardMaterial({ color: boatColors[i], roughness: 0.6 })
      );
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.4, 0.5),
        new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.6 })
      );
      cabin.position.set(-0.1, 0.32, 0);
      bg.add(hull, cabin);
      this.lifeGroup.add(bg);
      this.animatedObjects.boats.push({
        group: bg,
        t: i * 0.33,
        speed: 0.022 + i * 0.005,
      });
    }

    this.scene.add(this.lifeGroup);
  }

  _buildBlueprintRig() {
    this.blueprintRig = new THREE.Group();
    this.blueprintRig.visible = false;

    const lineCyan = new THREE.LineBasicMaterial({
      color: 0x3888eb,
      transparent: true,
      opacity: 0.56,
    });
    const lineSoft = new THREE.LineBasicMaterial({
      color: 0x164a8c,
      transparent: true,
      opacity: 0.26,
    });
    const linePrism = new THREE.LineBasicMaterial({
      color: 0x4b5ec7,
      transparent: true,
      opacity: 0.40,
    });

    const grid = new THREE.GridHelper(142, 48, 0x1e66bd, 0x06162d);
    grid.position.y = -6.25;
    this.blueprintRig.add(grid);

    const discGeo = new THREE.RingGeometry(14, 58, 64);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x1458b8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const emitterDisc = new THREE.Mesh(discGeo, discMat);
    emitterDisc.rotation.x = -Math.PI / 2;
    emitterDisc.position.y = -6.2;
    this.blueprintRig.add(emitterDisc);

    const boxW = WORLD_W + 4;
    const boxD = WORLD_D + 4;
    const boxH = 26;
    const cageGeo = new THREE.BoxGeometry(boxW, boxH, boxD);
    const cageEdges = new THREE.LineSegments(new THREE.EdgesGeometry(cageGeo), lineSoft);
    cageEdges.position.y = boxH / 2 - 0.5;
    this.blueprintRig.add(cageEdges);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x1e6fd6,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamGeo = new THREE.CylinderGeometry(0.18, 0.72, boxH + 5.8, 8, 1, true);
    const corners = [
      [-boxW / 2, -boxD / 2],
      [boxW / 2, -boxD / 2],
      [-boxW / 2, boxD / 2],
      [boxW / 2, boxD / 2],
    ];
    for (const [cx, cz] of corners) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(cx, (boxH - 6.2) / 2, cz);
      this.blueprintRig.add(beam);
    }

    const scanGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(WORLD_W + 2.4, 0.12, WORLD_D + 2.4));
    this.holoScanMat = new THREE.LineBasicMaterial({
      color: 0x4d8eff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
    });
    this.holoScanFrame = new THREE.LineSegments(scanGeo, this.holoScanMat);
    this.holoScanFrame.position.y = 4;
    this.blueprintRig.add(this.holoScanFrame);

    const rulerPts = [];
    const rx = -boxW / 2 - 2.2;
    const rz = -boxD / 2 - 2.2;
    rulerPts.push(new THREE.Vector3(rx, 0, rz), new THREE.Vector3(rx, 24, rz));
    for (let y = 0; y <= 24; y += 3) {
      const tickLen = y % 6 === 0 ? 3.0 : 1.4;
      rulerPts.push(new THREE.Vector3(rx, y, rz), new THREE.Vector3(rx - tickLen, y, rz));
      rulerPts.push(new THREE.Vector3(rx, y, rz), new THREE.Vector3(rx, y, rz - tickLen));
    }
    this.blueprintRig.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rulerPts), lineCyan)
    );

    this.holoRingOuter = new THREE.Group();
    const radius = 64;
    const outerPts = [];
    const segs = 96;
    for (let i = 0; i < segs; i++) {
      if (i % 4 === 3) continue;
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      outerPts.push(
        new THREE.Vector3(Math.cos(a0) * radius, -6.14, Math.sin(a0) * radius),
        new THREE.Vector3(Math.cos(a1) * radius, -6.14, Math.sin(a1) * radius)
      );
    }
    this.holoRingOuter.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(outerPts), lineCyan)
    );

    const tickPts = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const isCardinal = deg % 90 === 0;
      const rIn = isCardinal ? radius - 5.2 : radius - 2.0;
      const rOut = isCardinal ? radius + 5.2 : radius + 2.0;
      tickPts.push(
        new THREE.Vector3(Math.cos(a) * rIn, -6.12, Math.sin(a) * rIn),
        new THREE.Vector3(Math.cos(a) * rOut, -6.12, Math.sin(a) * rOut)
      );
    }
    this.holoRingOuter.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), lineSoft)
    );
    this.blueprintRig.add(this.holoRingOuter);

    this.holoRingInner = new THREE.Group();
    const innerR = 54;
    const innerPts = [];
    for (let i = 0; i < 72; i += 2) {
      const a0 = (i / 72) * Math.PI * 2;
      const a1 = ((i + 1.2) / 72) * Math.PI * 2;
      innerPts.push(
        new THREE.Vector3(Math.cos(a0) * innerR, -6.1, Math.sin(a0) * innerR),
        new THREE.Vector3(Math.cos(a1) * innerR, -6.1, Math.sin(a1) * innerR)
      );
    }
    this.holoRingInner.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(innerPts), linePrism)
    );
    this.blueprintRig.add(this.holoRingInner);

    const northPts = [
      new THREE.Vector3(0, -6.08, -radius - 9),
      new THREE.Vector3(-2.8, -6.08, -radius - 4.2),
      new THREE.Vector3(0, -6.08, -radius - 9),
      new THREE.Vector3(2.8, -6.08, -radius - 4.2),
    ];
    this.blueprintRig.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(northPts), lineCyan)
    );

    this.scene.add(this.blueprintRig);
  }

  _buildRotationHalo() {
    this.rotationHalo = new THREE.Group();
    const radius = 61.5;
    const y = -0.35;

    const ringPts = [];
    const segs = 96;
    for (let i = 0; i < segs; i += 2) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1.15) / segs) * Math.PI * 2;
      ringPts.push(
        new THREE.Vector3(Math.cos(a0) * radius, y, Math.sin(a0) * radius),
        new THREE.Vector3(Math.cos(a1) * radius, y, Math.sin(a1) * radius)
      );
    }
    this.haloRingMat = new THREE.LineBasicMaterial({
      color: 0x2b251e,
      transparent: true,
      opacity: 0.08,
    });
    this.haloRing = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      this.haloRingMat
    );
    this.rotationHalo.add(this.haloRing);

    const tickPts = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const isCard = deg % 90 === 0;
      const r0 = radius + 0.8;
      const r1 = radius + (isCard ? 4.4 : 2.1);
      tickPts.push(
        new THREE.Vector3(Math.cos(a) * r0, y, Math.sin(a) * r0),
        new THREE.Vector3(Math.cos(a) * r1, y, Math.sin(a) * r1)
      );
    }
    this.haloTicksMat = new THREE.LineBasicMaterial({
      color: 0xd96432,
      transparent: true,
      opacity: 0.14,
    });
    this.haloTicks = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(tickPts),
      this.haloTicksMat
    );
    this.rotationHalo.add(this.haloTicks);

    const northGroup = new THREE.Group();
    northGroup.position.set(0, y + 0.35, -radius - 4.8);
    this.northMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xe2543d,
      transparent: true,
      opacity: 0.45,
    });
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), this.northMarkerMat);
    tip.position.set(0, 0, -1.1);
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), this.northMarkerMat);
    leftWing.position.set(-1.0, 0, 0);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), this.northMarkerMat);
    rightWing.position.set(1.0, 0, 0);
    northGroup.add(tip, leftWing, rightWing);
    this.northChevron = northGroup;
    this.rotationHalo.add(northGroup);

    this.scene.add(this.rotationHalo);
  }

  _buildSlicePlaneAndCursor() {
    const sliceGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(WORLD_W + 1.5, 0.15, WORLD_D + 1.5));
    this.sliceFrame = new THREE.LineSegments(
      sliceGeo,
      new THREE.LineBasicMaterial({ color: 0xe86f3a, transparent: true, opacity: 0.9 })
    );
    this.sliceFrame.visible = false;
    this.scene.add(this.sliceFrame);

    const cursorGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.18, 1.0, 1.18));
    this.hoverReticle = new THREE.LineSegments(
      cursorGeo,
      new THREE.LineBasicMaterial({ color: 0x2b2620 })
    );
    this.hoverReticle.visible = false;
    this.scene.add(this.hoverReticle);
  }

  _applyIntroDropFrame(elapsed) {
    const { fallDuration, dropHeight } = this.introAnim;
    const cs = this.mapData.cellSize;
    const scaleY = this.state.elevationScale;
    const waterScaleY = 0.55 / cs;

    for (const zoneKey of ZONE_KEYS) {
      const mesh = this.zoneMeshes[zoneKey];
      const blocks = this.zoneBlocks[zoneKey];
      const arr = mesh.instanceMatrix.array;

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const o = i * 16;
        const u = (elapsed - b.dropDelay) / fallDuration;

        if (u <= 0) {
          hideInstanceMatrix(arr, o);
          continue;
        }

        const isWater = b.cell.isWater;
        const restSy = isWater ? waterScaleY : scaleY;
        const restY = isWater ? 0.25 : (b.layerY + 0.5) * cs * scaleY;

        if (u >= 1) {
          arr[o] = 1; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
          arr[o + 4] = 0; arr[o + 5] = restSy; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
          arr[o + 12] = b.cell.wx; arr[o + 13] = restY; arr[o + 14] = b.cell.wz; arr[o + 15] = 1;
        } else {
          let dropFrac;
          if (u < 0.82) {
            const t = u / 0.82;
            dropFrac = Math.pow(1 - t, 2.6);
          } else {
            const bt = (u - 0.82) / 0.18;
            dropFrac = Math.sin(bt * Math.PI) * 0.035;
          }
          const pop = Math.min(1, 0.35 + (u / 0.22) * 0.65);
          const y = restY + dropFrac * dropHeight;

          arr[o] = pop; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
          arr[o + 4] = 0; arr[o + 5] = restSy * pop; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = pop; arr[o + 11] = 0;
          arr[o + 12] = b.cell.wx; arr[o + 13] = y; arr[o + 14] = b.cell.wz; arr[o + 15] = 1;
        }
      }

      mesh.instanceMatrix.needsUpdate = true;
    }

    for (const anchor of this.landmarkAnchors) {
      const distNorm = Math.min(1, Math.hypot(anchor.cell.nx, anchor.cell.nz) / 1.35);
      const lmDelay = distNorm * 0.58 + 0.32;
      const u = (elapsed - lmDelay) / 0.45;
      const restY = anchor.cell.isWater ? 0.55 : anchor.cell.voxelHeight * cs * scaleY;
      if (u <= 0) {
        anchor.group.visible = false;
      } else {
        anchor.group.visible = true;
        const clamped = Math.min(1, u);
        const dropFrac = Math.pow(1 - clamped, 2.6);
        anchor.group.position.y = restY + dropFrac * 22;
      }
    }

    for (let bi = 0; bi < this.bridgeMeshes.length; bi++) {
      const br = this.bridgeMeshes[bi];
      const u = Math.min(1, Math.max(0, (elapsed - (0.28 + bi * 0.04)) / 0.42));
      br.visible = u > 0;
      br.position.y = (br.userData.restY ?? 1.45) + Math.pow(1 - u, 2.6) * 18;
    }

    this.guBorderGroup.visible = this.state.adminMode !== 'off' && elapsed > 1.08;
  }

  _finishIntroIfActive() {
    if (!this.introAnim.active) return;
    this.introAnim.active = false;
    for (const br of this.bridgeMeshes) {
      br.visible = true;
      br.position.y = br.userData.restY ?? 1.45;
    }
    this.guBorderGroup.visible = this.state.adminMode !== 'off';
    if (this.state.selectedGuIndex !== null) {
      this.selectedGuGroup.visible = true;
    }
  }

  updateGeometryTransforms(rebuildOverlays = true) {
    const flatMetro = this.state.metroMode;
    const scaleY = flatMetro ? 1.0 : this.state.elevationScale;
    const cs = this.mapData.cellSize;
    const maxH = this.mapData.maxVoxelHeight;
    const cutLayer = flatMetro ? 1 : Math.max(1, Math.round(this.state.cutRatio * maxH));

    for (const zoneKey of ZONE_KEYS) {
      const mesh = this.zoneMeshes[zoneKey];
      const blocks = this.zoneBlocks[zoneKey];
      const arr = mesh.instanceMatrix.array;
      const waterScaleY = 0.55 / cs;

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const o = i * 16;

        if (flatMetro) {
          if (!b.isTop) {
            hideInstanceMatrix(arr, o);
          } else {
            const isWater = b.cell.isWater;
            const sy = isWater ? waterScaleY : 1.0;
            const y = isWater ? 0.22 : 0.5 * cs;
            arr[o] = 1; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
            arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
            arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
            arr[o + 12] = b.cell.wx; arr[o + 13] = y; arr[o + 14] = b.cell.wz; arr[o + 15] = 1;
          }
          continue;
        }

        const capShift = b.isTop && cutLayer < b.cell.voxelHeight && b.cullFloor >= cutLayer;
        const effectiveLayerY = capShift ? cutLayer - 1 : b.layerY;

        if (!capShift && b.layerY >= cutLayer) {
          hideInstanceMatrix(arr, o);
        } else {
          const isWater = b.cell.isWater;
          const sy = isWater ? waterScaleY : scaleY;
          const y = isWater ? 0.25 : (effectiveLayerY + 0.5) * cs * scaleY;

          arr[o] = 1; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
          arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
          arr[o + 12] = b.cell.wx; arr[o + 13] = y; arr[o + 14] = b.cell.wz; arr[o + 15] = 1;
        }
      }

      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }

    for (const anchor of this.landmarkAnchors) {
      const visLayers = Math.min(anchor.cell.voxelHeight, cutLayer);
      const topY = anchor.cell.isWater ? 0.55 : visLayers * cs * scaleY;
      anchor.group.position.y = topY;
      anchor.group.visible = !flatMetro && cutLayer >= anchor.cell.voxelHeight;
      anchor.worldTopY = topY + anchor.extraTopOffset;
    }

    if (this.lifeGroup) {
      this.lifeGroup.visible = !this.state.blueprint && !flatMetro;
    }

    this._updateBridgeHeights(cs, scaleY, cutLayer, flatMetro);

    if (!flatMetro && this.state.cutRatio < 0.999) {
      this.sliceFrame.visible = true;
      this.sliceFrame.position.y = cutLayer * cs * scaleY + 0.05;
      this.sliceFrame.material.color.setHex(this.state.blueprint ? 0x4ca6ff : 0xe86f3a);
    } else {
      this.sliceFrame.visible = false;
    }

    if (rebuildOverlays) {
      this._buildSubwayLines();
      this._buildStationMarkers();
      this._buildGuBoundaries();
      this._buildSelectedGuOutline();
    }

    if (this.hoveredCell) {
      this._positionReticle(this.hoveredCell);
    }
  }

  _applyGuFadeFrame(t) {
    const bp = this.state.blueprint;
    for (const zoneKey of ZONE_KEYS) {
      const mesh = this.zoneMeshes[zoneKey];
      if (!mesh) continue;
      const from = mesh.userData.fadeFromColors;
      const target = mesh.userData.fadeTargetColors;
      const dst = mesh.instanceColor.array;
      if (t >= 1) {
        dst.set(target);
      } else {
        for (let i = 0; i < dst.length; i++) {
          dst[i] = from[i] + (target[i] - from[i]) * t;
        }
      }
      mesh.instanceColor.needsUpdate = true;

      const mf = mesh.userData.matFade;
      if (mf) {
        if (bp) {
          mesh.material.opacity = mf.opacityFrom + (mf.opacityTo - mf.opacityFrom) * t;
        } else {
          mesh.material.roughness = mf.roughnessFrom + (mf.roughnessTo - mf.roughnessFrom) * t;
          mesh.material.metalness = mf.metalnessFrom + (mf.metalnessTo - mf.metalnessFrom) * t;
        }
      }
    }

    if (this.guFadeAnim.fadeOutline) {
      if (this.selectedGuRimMat) {
        this.selectedGuRimMat.opacity = (bp ? 0.92 : 0.94) * t;
      }
      if (this.selectedGuFenceMat && !bp) {
        this.selectedGuFenceMat.opacity = 0.22 * t;
      }
    }
  }

  syncZoneColorStates(animate = false, fadeOutline = false) {
    const bp = this.state.blueprint;
    const solo = this.state.soloZone;
    const selGu = this.state.selectedGuIndex;
    const shouldAnimate = animate;

    for (const zoneKey of ZONE_KEYS) {
      const mesh = this.zoneMeshes[zoneKey];
      if (!mesh) continue;
      const blocks = this.zoneBlocks[zoneKey];
      const colorActive = solo ? solo === zoneKey : this.state.zones[zoneKey];

      let srcColors;
      if (bp) {
        const mat = this.blueprintMaterials[zoneKey];
        mesh.material = mat;
        const targetOpacity = colorActive ? (zoneKey === 'none' ? 0.60 : 0.72) : 0.60;
        if (shouldAnimate) {
          mesh.userData.matFade = {
            opacityFrom: mat.opacity,
            opacityTo: targetOpacity,
            roughnessFrom: 0.72,
            roughnessTo: 0.72,
            metalnessFrom: 0.02,
            metalnessTo: 0.02,
          };
        } else {
          mat.opacity = targetOpacity;
          mesh.userData.matFade = null;
        }
        srcColors = colorActive
          ? mesh.userData.blueprintColors
          : mesh.userData.blueprintMutedColors;
      } else {
        const mat = this.dioramaMaterials[zoneKey];
        mesh.material = mat;
        const targetRoughness = colorActive
          ? (zoneKey === 'commerce' ? 0.52 : zoneKey === 'none' ? 0.72 : 0.82)
          : 0.72;
        const targetMetalness = colorActive ? (zoneKey === 'commerce' ? 0.08 : 0.02) : 0.02;
        if (shouldAnimate) {
          mesh.userData.matFade = {
            opacityFrom: 1,
            opacityTo: 1,
            roughnessFrom: mat.roughness,
            roughnessTo: targetRoughness,
            metalnessFrom: mat.metalness,
            metalnessTo: targetMetalness,
          };
        } else {
          mat.roughness = targetRoughness;
          mat.metalness = targetMetalness;
          mesh.userData.matFade = null;
        }
        srcColors = colorActive
          ? mesh.userData.dioramaColors
          : mesh.userData.dioramaMutedColors;
      }

      const dst = mesh.instanceColor.array;
      const out = shouldAnimate ? mesh.userData.fadeTargetColors : dst;
      if (shouldAnimate) {
        mesh.userData.fadeFromColors.set(dst);
      }

      if (selGu === null) {
        out.set(srcColors);
      } else if (bp) {
        for (let i = 0; i < blocks.length; i++) {
          const o = i * 3;
          const r = srcColors[o];
          const g = srcColors[o + 1];
          const b = srcColors[o + 2];
          if (blocks[i].cell.guIndex === selGu) {
            out[o] = Math.min(1, r * 1.24 + 0.10);
            out[o + 1] = Math.min(1, g * 1.28 + 0.14);
            out[o + 2] = Math.min(1, b * 1.18 + 0.16);
          } else {
            out[o] = r * 0.28;
            out[o + 1] = g * 0.30;
            out[o + 2] = b * 0.36;
          }
        }
      } else {
        for (let i = 0; i < blocks.length; i++) {
          const o = i * 3;
          const r = srcColors[o];
          const g = srcColors[o + 1];
          const b = srcColors[o + 2];
          if (blocks[i].cell.guIndex === selGu) {
            out[o] = Math.min(1, r * 1.09 + 0.03);
            out[o + 1] = Math.min(1, g * 1.09 + 0.03);
            out[o + 2] = Math.min(1, b * 1.08 + 0.02);
          } else {
            const lum = r * 0.299 + g * 0.587 + b * 0.114;
            out[o] = (r * 0.30 + (lum * 0.72 + 0.20) * 0.70) * 0.86;
            out[o + 1] = (g * 0.30 + (lum * 0.69 + 0.19) * 0.70) * 0.86;
            out[o + 2] = (b * 0.30 + (lum * 0.63 + 0.17) * 0.70) * 0.86;
          }
        }
      }

      if (!shouldAnimate) {
        mesh.instanceColor.needsUpdate = true;
      }
      mesh.castShadow = !bp;
      mesh.receiveShadow = !bp;
    }

    if (shouldAnimate) {
      this.guFadeAnim.active = true;
      this.guFadeAnim.elapsed = 0;
      this.guFadeAnim.fadeOutline = fadeOutline;
    } else {
      this.guFadeAnim.active = false;
      this.guFadeAnim.elapsed = 0;
      this.guFadeAnim.fadeOutline = false;
      if (this.selectedGuRimMat) {
        this.selectedGuRimMat.opacity = bp ? 0.92 : 0.94;
      }
      if (this.selectedGuFenceMat) {
        this.selectedGuFenceMat.opacity = bp ? 0.30 : 0.22;
      }
    }
  }

  _applyThemeFadeFrame(t) {
    const a = this.themeFadeAnim;
    this.scene.background.lerpColors(a.bgFrom, a.bgTo, t);
    this.scene.fog.color.copy(this.scene.background);
    this.scene.fog.density = a.fogFrom + (a.fogTo - a.fogFrom) * t;

    this.sunLight.intensity = a.sunFrom + (a.sunTo - a.sunFrom) * t;
    this.hemiLight.intensity = a.hemiFrom + (a.hemiTo - a.hemiFrom) * t;
    this.holoUniforms.uHoloMix.value = a.holoMixFrom + (a.holoMixTo - a.holoMixFrom) * t;

    if (this.guBorderLines) {
      this.guBorderLines.material.color.lerpColors(a.guBorderFrom, a.guBorderTo, t);
      this.guBorderLines.material.opacity =
        a.guBorderOpacityFrom + (a.guBorderOpacityTo - a.guBorderOpacityFrom) * t;
    }

    this.hoverReticle.material.color.lerpColors(a.reticleFrom, a.reticleTo, t);
    if (this.haloRingMat && this.haloTicksMat && this.northMarkerMat) {
      this.haloRingMat.color.lerpColors(a.haloRingFrom, a.haloRingTo, t);
      this.haloTicksMat.color.lerpColors(a.haloTicksFrom, a.haloTicksTo, t);
      this.northMarkerMat.color.lerpColors(a.northMarkerFrom, a.northMarkerTo, t);
    }
    this.sliceFrame.material.color.lerpColors(a.sliceFrom, a.sliceTo, t);

    const cableOpacity = a.cableOpacityFrom + (a.cableOpacityTo - a.cableOpacityFrom) * t;
    for (const line of this.bridgeCableLines) {
      line.material.color.lerpColors(a.cableFrom, a.cableTo, t);
      line.material.opacity = cableOpacity;
    }
  }

  _applyThemeToDynamicLayers(enabled, animate = false) {
    this.syncZoneColorStates(animate, animate);

    for (const m of this.landmarkPartMeshes) {
      m.material = enabled ? m.userData.blueprintMat : m.userData.dioramaMat;
      m.userData.blueprintEdges.visible = enabled;
    }

    this._buildSubwayLines();
    this._buildStationMarkers();
    this._buildSelectedGuOutline();

    if (!animate && this.guBorderLines) {
      this.guBorderLines.material.color.setHex(enabled ? 0x5ca4f2 : 0x2b251e);
      this.guBorderLines.material.opacity = enabled ? 0.56 : 0.72;
    }
  }

  setBlueprintMode(enabled) {
    this.state.blueprint = enabled;
    const bgHex = enabled ? HOLOGRAM_BG : DIORAMA_BG;

    this.themeFadeAnim = {
      active: true,
      elapsed: 0,
      duration: 0.175,
      bgFrom: this.scene.background.clone(),
      bgTo: new THREE.Color(bgHex),
      fogFrom: this.scene.fog.density,
      fogTo: enabled ? 0.0028 : 0.003,
      sunFrom: this.sunLight.intensity,
      sunTo: enabled ? 0.85 : 1.45,
      hemiFrom: this.hemiLight.intensity,
      hemiTo: enabled ? 1.1 : 0.95,
      holoMixFrom: enabled ? 0 : this.holoUniforms.uHoloMix.value,
      holoMixTo: 1,
      guBorderFrom: this.guBorderLines
        ? this.guBorderLines.material.color.clone()
        : new THREE.Color(enabled ? 0x2b251e : 0x5ca4f2),
      guBorderTo: new THREE.Color(enabled ? 0x5ca4f2 : 0x2b251e),
      guBorderOpacityFrom: this.guBorderLines
        ? this.guBorderLines.material.opacity
        : enabled ? 0.72 : 0.56,
      guBorderOpacityTo: enabled ? 0.56 : 0.72,
      reticleFrom: this.hoverReticle.material.color.clone(),
      reticleTo: new THREE.Color(enabled ? 0x5caeff : 0x2b2620),
      haloRingFrom: this.haloRingMat
        ? this.haloRingMat.color.clone()
        : new THREE.Color(0x2b251e),
      haloRingTo: new THREE.Color(enabled ? 0x2878d8 : 0x2b251e),
      haloTicksFrom: this.haloTicksMat
        ? this.haloTicksMat.color.clone()
        : new THREE.Color(0xd96432),
      haloTicksTo: new THREE.Color(enabled ? 0x548ce0 : 0xd96432),
      northMarkerFrom: this.northMarkerMat
        ? this.northMarkerMat.color.clone()
        : new THREE.Color(0xe2543d),
      northMarkerTo: new THREE.Color(enabled ? 0x4094f5 : 0xe2543d),
      sliceFrom: this.sliceFrame.material.color.clone(),
      sliceTo: new THREE.Color(enabled ? 0x4ca6ff : 0xe86f3a),
      cableFrom: this.bridgeCableLines[0]
        ? this.bridgeCableLines[0].material.color.clone()
        : new THREE.Color(enabled ? 0x9c9486 : 0x8ad0ff),
      cableTo: new THREE.Color(enabled ? 0x8ad0ff : 0x9c9486),
      cableOpacityFrom: this.bridgeCableLines[0]
        ? this.bridgeCableLines[0].material.opacity
        : enabled ? 0.82 : 0.88,
      cableOpacityTo: enabled ? 0.88 : 0.82,
    };

    this.holoUniforms.uHoloMix.value = this.themeFadeAnim.holoMixFrom;
    this.sunLight.castShadow = !enabled;

    this._applyThemeToDynamicLayers(enabled, true);
    this._updatePlinthAppearance();

    for (const m of this.bridgePartMeshes) {
      m.material = enabled ? m.userData.blueprintMat : m.userData.dioramaMat;
      m.userData.blueprintEdges.visible = enabled;
    }

    this.blueprintRig.visible = enabled;
    this.lifeGroup.visible = !enabled && !this.state.metroMode;
  }

  setZoneVisibility(zoneKey, visible) {
    this.state.soloZone = null;
    this.state.zones[zoneKey] = visible;
    this.syncZoneColorStates(true);
  }

  toggleSoloZone(zoneKey) {
    if (this.state.soloZone === zoneKey) {
      this.state.soloZone = null;
    } else {
      this.state.soloZone = zoneKey;
      this.state.zones[zoneKey] = true;
    }
    this.syncZoneColorStates(true);
    return this.state.soloZone;
  }

  resetAllZones() {
    this.state.soloZone = null;
    for (const k of ZONE_KEYS) {
      this.state.zones[k] = true;
    }
    this.syncZoneColorStates(true);
  }

  setElevationScale(val) {
    this._finishIntroIfActive();
    this.state.elevationScale = val;
    this.updateGeometryTransforms(true);
  }

  setCutRatio(ratio) {
    this._finishIntroIfActive();
    this.state.cutRatio = ratio;
    this.updateGeometryTransforms(true);
  }

  setAutoSpin(enabled) {
    this.state.autoSpin = enabled;
    this.controls.autoRotate = enabled;
  }

  setShowStationPins(enabled) {
    const wasEnabled = this.state.showStationPins;
    this.state.showStationPins = enabled;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (enabled && !wasEnabled && !this.state.metroMode && !reducedMotion) {
      this.stationDropAnim.active = true;
      this.stationDropAnim.elapsed = 0;
    } else if (!enabled) {
      this.stationDropAnim.active = false;
    }
    this._buildStationMarkers();
  }

  setMetroMode(enabled) {
    this._finishIntroIfActive();
    const wasMetro = this.state.metroMode;
    this.state.metroMode = enabled;
    if (!enabled) this.state.activeMetroLine = null;

    if (enabled && !wasMetro) {
      this.savedGeoCamera = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
      };
      this._startCameraTween(new THREE.Vector3(0, 122, 6), new THREE.Vector3(0, 0, 0), 0.65, true);
    } else if (!enabled && wasMetro && this.savedGeoCamera) {
      this._startCameraTween(
        this.savedGeoCamera.pos.clone(),
        this.savedGeoCamera.target.clone(),
        0.65,
        true
      );
      this.savedGeoCamera = null;
    }

    this.syncZoneColorStates(true);
    this.updateGeometryTransforms(true);
  }

  toggleSoloMetroLine(lineId) {
    this.state.activeMetroLine = this.state.activeMetroLine === lineId ? null : lineId;
    if (!this.state.metroMode) {
      this.setMetroMode(true);
    } else {
      this._buildSubwayLines();
    }
    return this.state.activeMetroLine;
  }

  clearMetroLineFilter() {
    this.state.activeMetroLine = null;
    this._buildSubwayLines();
  }

  clearSelection() {
    this.setSelectedGu(null);
    this.selectedCell = null;
    this.hoverReticle.visible = false;
  }

  setAdminMode(mode) {
    this.state.adminMode = mode;
    this.guBorderGroup.visible = mode !== 'off';
  }

  flyToPreset(preset) {
    const presets = {
      aerial: { pos: [66, 64, 78], target: [0, 3, 2] },
      namsan: { pos: [20, 26, 26], target: [-1, 8, -1] },
      gangnam: { pos: [38, 28, 42], target: [16, 5, 14] },
      han: { pos: [-38, 22, 34], target: [-4, 2, 5] },
      topdown: { pos: [0, 128, 12], target: [0, 0, 0] },
    };
    const p = presets[preset] || presets.aerial;
    this._startCameraTween(new THREE.Vector3(...p.pos), new THREE.Vector3(...p.target));
  }

  snapNorthUp() {
    const t = this.controls.target;
    const dx = this.camera.position.x - t.x;
    const dy = this.camera.position.y - t.y;
    const dz = this.camera.position.z - t.z;
    const horizDist = Math.max(8, Math.hypot(dx, dz));
    this._startCameraTween(
      new THREE.Vector3(t.x, t.y + dy, t.z + horizDist),
      t.clone(),
      0.6
    );
  }

  setSelectedGu(guIndex) {
    const next = typeof guIndex === 'number' && guIndex >= 0 ? guIndex : null;
    if (this.state.selectedGuIndex === next) return;
    this.state.selectedGuIndex = next;
    this.syncZoneColorStates(true, true);
    this._buildSelectedGuOutline();
    this.callbacks.onSelectGu?.(next);
  }

  toggleSelectGu(guIndex, fly = true) {
    if (this.state.selectedGuIndex === guIndex) {
      this.setSelectedGu(null);
      this.selectedCell = null;
      this.hoverReticle.visible = false;
      return null;
    }
    const dist = this.mapData.districts[guIndex];
    if (!dist) return null;
    this.setSelectedGu(guIndex);
    if (fly) {
      this.flyToNorm(dist.x, dist.z, 26, false);
    }
    return guIndex;
  }

  flyToNorm(nx, nz, zoomDist = 26, highlightGu = true) {
    const { gx, gz } = normToGrid(nx, nz, this.mapData.width, this.mapData.depth);
    const cell = this.mapData.grid[gz][gx];
    const ty = Math.max(2, this._getSurfaceYAtNorm(nx, nz) + 1.5);
    this._startCameraTween(
      new THREE.Vector3(cell.wx + zoomDist * 0.72, ty + zoomDist * 0.85, cell.wz + zoomDist * 0.88),
      new THREE.Vector3(cell.wx, ty, cell.wz)
    );
    this.selectedCell = cell;
    this._positionReticle(cell);
    if (highlightGu) {
      this.setSelectedGu(cell.guIndex);
    }
    this.callbacks.onInspect?.(cell, null);
  }

  flyToLandmark(landmarkId) {
    const anchor = this.landmarkAnchors.find((a) => a.landmark.id === landmarkId);
    if (!anchor) return;
    const tx = anchor.group.position.x;
    const tz = anchor.group.position.z;
    const ty = Math.max(3, anchor.group.position.y + 2);
    this._startCameraTween(
      new THREE.Vector3(tx + 24, ty + 24, tz + 28),
      new THREE.Vector3(tx, ty, tz)
    );
    this.selectedCell = anchor.cell;
    this._positionReticle(anchor.cell);
    this.setSelectedGu(anchor.cell.guIndex);
    this.callbacks.onInspect?.(anchor.cell, anchor.landmark);
  }

  _setPinsTransitionHidden(hidden) {
    if (this.pinsTransitionHidden === hidden) return;
    this.pinsTransitionHidden = hidden;
    this.callbacks.onPinTransitionChange?.(hidden);
  }

  _startCameraTween(toPos, toTarget, duration = 0.72, isModeTransition = false) {
    this.cameraTween = {
      fromPos: this.camera.position.clone(),
      toPos,
      fromTarget: this.controls.target.clone(),
      toTarget,
      elapsed: 0,
      duration,
      isModeTransition,
    };
    this._setPinsTransitionHidden(isModeTransition);
  }

  _positionReticle(cell) {
    const cs = this.mapData.cellSize;
    if (this.state.metroMode) {
      const h = cell.isWater ? 0.5 : cs;
      this.hoverReticle.scale.set(1, h, 1);
      this.hoverReticle.position.set(cell.wx, h / 2, cell.wz);
      this.hoverReticle.visible = true;
      return;
    }
    const scaleY = this.state.elevationScale;
    const cutLayer = Math.max(1, Math.round(this.state.cutRatio * this.mapData.maxVoxelHeight));
    const visH = Math.min(cell.voxelHeight, cutLayer);
    if (visH <= 0) {
      this.hoverReticle.visible = false;
      return;
    }
    const h = cell.isWater ? 0.65 : visH * cs * scaleY;
    this.hoverReticle.scale.set(1, Math.max(0.65, h), 1);
    this.hoverReticle.position.set(cell.wx, h / 2, cell.wz);
    this.hoverReticle.visible = true;
  }

  _pickCellAtPointer() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const activeMeshes = ZONE_KEYS.map((k) => this.zoneMeshes[k]).filter((m) => m && m.visible);
    const hits = this.raycaster.intersectObjects(activeMeshes, false);
    if (hits.length === 0) return null;
    const hit = hits[0];
    const zone = hit.object.userData.zone;
    const block = this.zoneBlocks[zone]?.[hit.instanceId];
    return block ? block.cell : null;
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerMove = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerMoved = true;
    };

    this._onPointerDown = (e) => {
      this.cameraTween = null;
      this._setPinsTransitionHidden(false);
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = (e) => {
      const dist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (dist < 6) {
        const rect = dom.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        const cell = this._pickCellAtPointer();
        if (cell) {
          this.selectedCell = cell;
          this._positionReticle(cell);
          this.setSelectedGu(cell.guIndex);
          this.callbacks.onInspect?.(cell, null);
        } else if (this.state.selectedGuIndex !== null) {
          this.setSelectedGu(null);
          this.selectedCell = null;
          this.hoverReticle.visible = false;
        }
      }
    };

    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
  }

  _updateRiverBoats(dt) {
    const riverCurve = [
      [39, -1],
      [25, 6],
      [11, 5],
      [1, 7],
      [-11, 4],
      [-24, -1],
      [-37, -8],
    ];
    for (const boat of this.animatedObjects.boats) {
      boat.t = (boat.t + dt * boat.speed) % 1;
      const segs = riverCurve.length - 1;
      const f = boat.t * segs;
      const i = Math.min(segs - 1, Math.floor(f));
      const lt = f - i;
      const a = riverCurve[i];
      const b = riverCurve[i + 1];
      const x = a[0] + (b[0] - a[0]) * lt;
      const z = a[1] + (b[1] - a[1]) * lt;
      boat.group.position.set(x, 0.72, z);
      boat.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
    }
  }

  _projectScreenOverlays() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const v = new THREE.Vector3();

    if (this.callbacks.onLandmarkScreenUpdate) {
      const out = [];
      for (const anchor of this.landmarkAnchors) {
        if (!anchor.group.visible) {
          out.push({ id: anchor.landmark.id, visible: false, x: 0, y: 0 });
          continue;
        }
        v.set(anchor.group.position.x, anchor.worldTopY, anchor.group.position.z);
        v.project(this.camera);
        const inFront = v.z < 1 && v.z > -1;
        const sx = (v.x * 0.5 + 0.5) * width;
        const sy = (-v.y * 0.5 + 0.5) * height;
        out.push({
          id: anchor.landmark.id,
          visible: inFront && sx > 24 && sx < width - 24 && sy > 24 && sy < height - 24,
          x: sx,
          y: sy,
        });
      }
      this.callbacks.onLandmarkScreenUpdate(out, width, height);
    }

    if (this.callbacks.onMetroScreenUpdate && (this.state.metroMode || this.state.showStationPins)) {
      const camPos = this.camera.position;
      const soloLine = this.state.metroMode ? this.state.activeMetroLine : null;
      const out = [];
      for (let i = 0; i < METRO_STATION_MARKS.length; i++) {
        const st = METRO_STATION_MARKS[i];
        const matchesLine = !soloLine || st.lines.some((l) => l.id === soloLine);
        if (!matchesLine) {
          out.push({ idx: i, st, camDist: 9999, visible: false, x: 0, y: 0 });
          continue;
        }
        const { wx, wz } = normToWorld(st.x, st.z);
        const wy = this.state.metroMode
          ? this.mapData.cellSize + 1.05
          : this._getSurfaceYAtNorm(st.x, st.z) + 1.15;
        v.set(wx, wy, wz);
        const camDist = v.distanceTo(camPos);
        v.project(this.camera);
        const inFront = v.z < 1 && v.z > -1;
        const sx = (v.x * 0.5 + 0.5) * width;
        const sy = (-v.y * 0.5 + 0.5) * height;
        out.push({
          idx: i,
          st,
          camDist,
          visible: inFront && sx > 24 && sx < width - 24 && sy > 24 && sy < height - 24,
          x: sx,
          y: sy,
        });
      }
      this.callbacks.onMetroScreenUpdate(out, width, height);
    }

    if (this.callbacks.onAdminScreenUpdate && this.state.adminMode !== 'off') {
      const list = this.state.adminMode === 'gu' ? this.mapData.districts : this.mapData.dongs;
      const camPos = this.camera.position;
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const { wx, wz } = normToWorld(item.x, item.z);
        const wy = this._getSurfaceYAtNorm(item.x, item.z) + 1.1;
        v.set(wx, wy, wz);
        const camDist = v.distanceTo(camPos);
        v.project(this.camera);
        const inFront = v.z < 1 && v.z > -1;
        const sx = (v.x * 0.5 + 0.5) * width;
        const sy = (-v.y * 0.5 + 0.5) * height;
        out.push({
          idx: i,
          item,
          camDist,
          visible: inFront && sx > 24 && sx < width - 24 && sy > 24 && sy < height - 24,
          x: sx,
          y: sy,
        });
      }
      this.callbacks.onAdminScreenUpdate(this.state.adminMode, out, width, height);
    }
  }

  _animate = () => {
    this._rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.introAnim.active) {
      this.introAnim.elapsed += dt;
      if (this.introAnim.elapsed >= this.introAnim.totalDuration) {
        this._finishIntroIfActive();
        this.updateGeometryTransforms(false);
      } else {
        this._applyIntroDropFrame(this.introAnim.elapsed);
      }
    }

    if (this.stationDropAnim.active) {
      this.stationDropAnim.elapsed += dt;
      if (this.stationDropAnim.elapsed >= this.stationDropAnim.totalDuration) {
        this.stationDropAnim.active = false;
        this._applyStationDropFrame(this.stationDropAnim.totalDuration);
      } else {
        this._applyStationDropFrame(this.stationDropAnim.elapsed);
      }
    }

    if (this.guFadeAnim.active) {
      this.guFadeAnim.elapsed += dt;
      const t = Math.min(1, this.guFadeAnim.elapsed / this.guFadeAnim.duration);
      this._applyGuFadeFrame(t);
      if (t >= 1) {
        this.guFadeAnim.active = false;
      }
    }

    if (this.themeFadeAnim.active) {
      this.themeFadeAnim.elapsed += dt;
      const t = Math.min(1, this.themeFadeAnim.elapsed / this.themeFadeAnim.duration);
      this._applyThemeFadeFrame(t);
      if (t >= 1) {
        this.themeFadeAnim.active = false;
      }
    }

    if (this.cameraTween) {
      const tw = this.cameraTween;
      tw.elapsed += dt;
      const t = Math.min(1, tw.elapsed / tw.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(tw.fromPos, tw.toPos, ease);
      this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, ease);
      if (tw.isModeTransition && t >= 0.78) {
        this._setPinsTransitionHidden(false);
      }
      if (t >= 1) {
        this.cameraTween = null;
        this._setPinsTransitionHidden(false);
      }
    }

    this.controls.update();

    const camDx = this.camera.position.x - this.controls.target.x;
    const camDz = this.camera.position.z - this.controls.target.z;
    const azimuth = Math.atan2(camDx, camDz);
    let dAz = azimuth - this.prevAzimuth;
    if (dAz > Math.PI) dAz -= Math.PI * 2;
    if (dAz < -Math.PI) dAz += Math.PI * 2;
    this.prevAzimuth = azimuth;

    const rawAngularVel = dt > 0.0001 ? dAz / dt : 0;
    const absVel = Math.abs(rawAngularVel);
    this.smoothedAngularSpeed += (Math.min(3.5, absVel) - this.smoothedAngularSpeed) * Math.min(1, dt * 10);

    if (this.haloRing && this.haloTicks && this.northChevron) {
      const spinEnergy = Math.min(1, this.smoothedAngularSpeed * 1.4);
      const bp = this.state.blueprint;
      this.haloRing.rotation.y -= dAz * 0.45;
      this.haloRingMat.opacity = (bp ? 0.16 : 0.07) + spinEnergy * (bp ? 0.42 : 0.34);
      this.haloTicksMat.opacity = (bp ? 0.22 : 0.14) + spinEnergy * 0.62;
      this.northMarkerMat.opacity = 0.42 + spinEnergy * 0.56;
      const chevronScale = 1 + spinEnergy * 0.24 + (spinEnergy > 0.08 ? Math.sin(elapsed * 12) * 0.06 * spinEnergy : 0);
      this.northChevron.scale.setScalar(chevronScale);
    }

    if (this.callbacks.onCompassUpdate) {
      this.callbacks.onCompassUpdate({
        azimuthRad: azimuth,
        angularVel: rawAngularVel,
        spinSpeed: this.smoothedAngularSpeed,
      });
    }

    if (!this.state.blueprint) {
      for (const cloud of this.animatedObjects.clouds) {
        cloud.group.position.x += dt * cloud.speed;
        cloud.group.position.y = cloud.baseY + Math.sin(elapsed * 0.8 + cloud.baseY) * 0.35;
        if (cloud.group.position.x > 58) cloud.group.position.x = -58;
      }
      this._updateRiverBoats(dt);
    } else {
      this.holoUniforms.uHoloTime.value = elapsed;
      if (!this.prefersReducedMotion) {
        if (this.holoRingOuter) this.holoRingOuter.rotation.y += dt * 0.09;
        if (this.holoRingInner) this.holoRingInner.rotation.y -= dt * 0.14;
      }
      if (this.holoScanFrame) {
        if (this.prefersReducedMotion || this.state.metroMode) {
          this.holoScanFrame.visible = false;
        } else {
          const sweepY = ((elapsed * 2.1) % 48) - 6;
          const active = sweepY >= -0.5 && sweepY <= 23.5;
          this.holoScanFrame.visible = active;
          if (active) {
            this.holoScanFrame.position.y = sweepY;
            const fade = Math.sin(Math.min(1, Math.max(0, (sweepY + 0.5) / 24)) * Math.PI);
            this.holoScanMat.opacity = 0.03 + fade * 0.09;
          }
        }
      }
      if (this.selectedGuFenceMat && !this.prefersReducedMotion) {
        const fadeT =
          this.guFadeAnim.active && this.guFadeAnim.fadeOutline
            ? Math.min(1, this.guFadeAnim.elapsed / this.guFadeAnim.duration)
            : 1;
        this.selectedGuFenceMat.opacity = (0.27 + Math.sin(elapsed * 1.6) * 0.04) * fadeT;
      }
    }

    this._updateSubwayTrains(dt);

    if (this.animatedObjects.beaconMesh) {
      const pulse = 0.88 + Math.sin(elapsed * 4.2) * 0.22;
      this.animatedObjects.beaconMesh.scale.setScalar(pulse);
    }
    for (let i = 0; i < this.animatedObjects.flags.length; i++) {
      this.animatedObjects.flags[i].rotation.y = Math.sin(elapsed * 3.2 + i * 1.1) * 0.22;
    }

    if (this.pointerMoved) {
      this.pointerMoved = false;
      const hitCell = this._pickCellAtPointer();
      if (hitCell && hitCell !== this.hoveredCell) {
        this.hoveredCell = hitCell;
        this._positionReticle(hitCell);
        if (!this.selectedCell) {
          this.callbacks.onHover?.(hitCell);
        }
      } else if (!hitCell && this.hoveredCell && !this.selectedCell) {
        this.hoveredCell = null;
        this.hoverReticle.visible = false;
      }
    }

    this._projectScreenOverlays();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this._rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
