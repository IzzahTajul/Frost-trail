import * as THREE from 'three';
import { GRID_SIZE, TILE_ICE, TILE_TRAIL } from './gameLogic.js';

const STAGE_PALETTES = {
  arctic: {
    cssClass: 'stage-theme-arctic',
    fog: 0x040b18,
    water: 0x071a33,
    ice: 0x38bdf8,
    trail: 0xe0f2fe,
    grid: 0x38bdf8,
    gridOpacity: 0.42,
    light: 0x38bdf8,
    frame: 0x0d2847,
    crystalEmissive: 0x0284c7,
    crystalCore: 0x7dd3fc,
  },
  cobalt: {
    cssClass: 'stage-theme-cobalt',
    fog: 0x06091f,
    water: 0x0d153a,
    ice: 0x38bdf8,
    trail: 0xddd6fe,
    grid: 0x60a5fa,
    gridOpacity: 0.48,
    light: 0x818cf8,
    frame: 0x171b4a,
    crystalEmissive: 0x4f46e5,
    crystalCore: 0xa5b4fc,
  },
  aurora: {
    cssClass: 'stage-theme-aurora',
    fog: 0x041418,
    water: 0x062426,
    ice: 0x38bdf8,
    trail: 0xccfbf1,
    grid: 0x2dd4bf,
    gridOpacity: 0.52,
    light: 0x2dd4bf,
    frame: 0x0b3338,
    crystalEmissive: 0x0d9488,
    crystalCore: 0x5eead4,
  },
  crimson: {
    cssClass: 'stage-theme-crimson',
    fog: 0x120308,
    water: 0x2e0713,
    ice: 0x38bdf8,
    trail: 0xfde047,
    grid: 0xef4444,
    gridOpacity: 0.55,
    light: 0xf43f5e,
    frame: 0x3b0b1a,
    crystalEmissive: 0xdc2626,
    crystalCore: 0xfca5a5,
  },
};

const ALL_STAGE_THEME_CLASSES = Object.values(STAGE_PALETTES).map((p) => p.cssClass);

function getStagePaletteKey(stageNum) {
  if (stageNum >= 6) return 'crimson';
  if (stageNum === 5) return 'aurora';
  if (stageNum >= 3) return 'cobalt';
  return 'arctic';
}

// Touch devices pull the camera back slightly so the whole board, including the front border
// where the fox spawns, stays on screen. Desktop keeps the original framing (scale 1).
// Raise this value to zoom out further, lower it to zoom in.
const TOUCH_CAMERA_SCALE = 1.07;

// Fox coat palettes. `frost` reproduces the original look exactly, so the default is unchanged.
//   fur / furWhite : base colours of the two fur materials
//   accent / glow  : emissive tints (they replace the old hard-coded cyan / pale-cyan)
//   deep           : tail end of the movement trail
//   ringShield / ringDash : ground-ring tints while shielded / dashing
//   dashA / dashB  : dash trail ribbon colours (Super Fox always keeps its gold trail)
//   swatch         : [highlight, main] colours used by the title-screen swatches
export const FOX_PALETTE_ORDER = ['frost', 'ember', 'amethyst', 'celestial'];
export const FOX_PALETTES = {
  frost: {
    id: 'frost',
    name: 'Arctic Frost',
    fur: 0xdbf4ff,
    furWhite: 0xffffff,
    accent: 0x38bdf8,
    glow: 0xbae6fd,
    deep: 0x0284c7,
    sparkle: 0xe0f2fe,
    ringShield: 0x67e8f9,
    ringDash: 0xa5f3fc,
    dashA: 0xfde047,
    dashB: 0xf59e0b,
    swatch: [0xf0f9ff, 0x38bdf8],
  },
  ember: {
    id: 'ember',
    name: 'Ember Fox',
    fur: 0xffd9b8,
    furWhite: 0xfff1de,
    accent: 0xfb923c,
    glow: 0xfcd34d,
    deep: 0xc2410c,
    sparkle: 0xffedd5,
    ringShield: 0xfdba74,
    ringDash: 0xfde68a,
    dashA: 0xfcd34d,
    dashB: 0xea580c,
    swatch: [0xfde68a, 0xfb923c],
  },
  amethyst: {
    id: 'amethyst',
    name: 'Amethyst Spirit',
    fur: 0xe9d5ff,
    furWhite: 0xfaf5ff,
    accent: 0xc084fc,
    glow: 0xf0abfc,
    deep: 0x7e22ce,
    sparkle: 0xf3e8ff,
    ringShield: 0xd8b4fe,
    ringDash: 0xf5d0fe,
    dashA: 0xf0abfc,
    dashB: 0xa855f7,
    swatch: [0xf0abfc, 0xc084fc],
  },
  celestial: {
    id: 'celestial',
    name: 'Celestial Gold',
    fur: 0xfff0a6,
    furWhite: 0xffffff,
    accent: 0xfacc15,
    glow: 0x67e8f9,
    deep: 0xca8a04,
    sparkle: 0xe0fbff,
    ringShield: 0xfde047,
    ringDash: 0xa5f3fc,
    dashA: 0xfef08a,
    dashB: 0xeab308,
    swatch: [0x67e8f9, 0xfacc15],
  },
};

export class FrostScene3D {
  constructor(canvas) {
    this.canvas = canvas;
    const initW = canvas.parentElement?.clientWidth || window.innerWidth;
    const initH = canvas.parentElement?.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(initW, initH);

    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.fog = new THREE.FogExp2(STAGE_PALETTES.arctic.fog, 0.015);

    this.camera = new THREE.PerspectiveCamera(46, initW / initH, 0.1, 120);
    const isTouchDevice =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const camScale = isTouchDevice ? TOUCH_CAMERA_SCALE : 1;
    this.baseCamPos = new THREE.Vector3(0, 29 * camScale, 22 * camScale);
    this.camTiltPos = this.baseCamPos.clone();
    this.camLookTarget = new THREE.Vector3(0, 0, 1.5);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camLookTarget);

    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.currentThemeKey = '';
    this.lastSyncedGridRef = null;
    this.cutsceneBurstTimer = 0;
    this.cutsceneBurstToggle = false;

    this.foxColorCyan = new THREE.Color(0x38bdf8);
    this.foxColorGold = new THREE.Color(0xfde047);
    this.foxColorWhiteCyan = new THREE.Color(0xbae6fd);
    this.colorWhite = new THREE.Color(0xffffff);
    this.colorAmber = new THREE.Color(0xf59e0b);
    this.colorIceDeep = new THREE.Color(0x0284c7);

    // Fox movement/dash flash & ribbon tracking
    this.foxFlashTimer = 0;
    this.foxFlashDuration = 0.25;
    this.foxFlashBoost = false;
    this.prevFoxDx = 0;
    this.prevFoxDz = 0;
    this.prevFoxDashing = false;
    this.prevFoxSuper = false;
    this.prevFoxWorldX = 0;
    this.prevFoxWorldZ = 0;
    this.foxTrailCursor = 0;
    this.enemyTrailCursor = 0;

    this.dummy = new THREE.Object3D();
    this.zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    this.tmpColor = new THREE.Color();
    this.colorWater = new THREE.Color(STAGE_PALETTES.arctic.water);
    this.colorIce = new THREE.Color(STAGE_PALETTES.arctic.ice);
    this.colorTrail = new THREE.Color(STAGE_PALETTES.arctic.trail);

    this.glowTex = this.createGlowTexture();
    this.foxStarFlashTex = this.createFoxStarFlashTexture();
    this.sparkTex = this.createSparkTexture();

    this.setupLights();
    this.setupBoard();
    this.setupDioramaProps();
    this.setupEntities();
    this.setupSnow();
    this.setupBurstPool();
    this.setupShockwavePool();
    this.foxPaletteId = 'frost';
    this.foxPalette = FOX_PALETTES.frost;
    this.applyFoxPalette('frost');
    this.applyStageTheme(1);
  }

  createGlowTexture() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.30)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.06)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createFoxStarFlashTexture() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;

    // Wide soft icy-cyan radial halo
    const haloGrad = ctx.createRadialGradient(half, half, 0, half, half, half);
    haloGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    haloGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.96)');
    haloGrad.addColorStop(0.36, 'rgba(125, 211, 252, 0.85)');
    haloGrad.addColorStop(0.68, 'rgba(125, 211, 252, 0.24)');
    haloGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 0, size, size);

    // Crisp 4-point primary star flare
    ctx.save();
    ctx.translate(half, half);
    for (let a = 0; a < 2; a++) {
      ctx.save();
      ctx.rotate((a * Math.PI) / 2);
      const flareGrad = ctx.createLinearGradient(-half, 0, half, 0);
      flareGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      flareGrad.addColorStop(0.32, 'rgba(224, 242, 254, 0.72)');
      flareGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      flareGrad.addColorStop(0.68, 'rgba(224, 242, 254, 0.72)');
      flareGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flareGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, half * 0.96, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle secondary diagonal star rays
    for (let a = 0; a < 2; a++) {
      ctx.save();
      ctx.rotate(Math.PI / 4 + (a * Math.PI) / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, half * 0.48, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Hot white core glint
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.24);
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    coreGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.92)');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createSparkTexture() {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;

    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.30)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.25);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.35);
    dir.position.set(14, 26, 16);
    this.scene.add(dir);

    this.stageLight = new THREE.PointLight(STAGE_PALETTES.arctic.light, 2.4, 70, 1.1);
    this.stageLight.position.set(0, 14, 2);
    this.scene.add(this.stageLight);
  }

  setupBoard() {
    this.offset = (GRID_SIZE - 1) / 2;

    const frameGeo = new THREE.BoxGeometry(GRID_SIZE - 0.15, 0.72, GRID_SIZE - 0.15);
    this.frameMat = new THREE.MeshStandardMaterial({
      color: STAGE_PALETTES.arctic.frame,
      roughness: 0.72,
      metalness: 0.12,
    });
    const frame = new THREE.Mesh(frameGeo, this.frameMat);
    frame.position.y = -0.58;
    this.scene.add(frame);

    const tileGeo = new THREE.BoxGeometry(0.94, 0.34, 0.94);
    const waterTileMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.14,
    });
    const iceTileMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.58,
      roughness: 0.2,
      metalness: 0.18,
    });
    const borderTopMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.34,
      roughness: 0.24,
      metalness: 0.1,
    });
    const borderSideMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.38,
      roughness: 0.28,
      metalness: 0.15,
    });
    const borderMaterials = [
      borderSideMat,
      borderSideMat,
      borderTopMat,
      borderSideMat,
      borderSideMat,
      borderSideMat,
    ];

    const totalTiles = GRID_SIZE * GRID_SIZE;
    this.prevGridTypes = new Uint8Array(totalTiles);
    this.tilePopAnim = new Float32Array(totalTiles);

    this.tileInstanced = new THREE.InstancedMesh(tileGeo, waterTileMat, totalTiles);
    this.tileInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.iceInstanced = new THREE.InstancedMesh(tileGeo, iceTileMat, totalTiles);
    this.iceInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const borderCount = GRID_SIZE * 4 - 4;
    this.borderInstanced = new THREE.InstancedMesh(tileGeo, borderMaterials, borderCount);

    let idx = 0;
    let bIdx = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const isBorder = x === 0 || z === 0 || x === GRID_SIZE - 1 || z === GRID_SIZE - 1;
        if (isBorder) {
          this.dummy.position.set(x - this.offset, 0.12, z - this.offset);
          this.dummy.scale.set(1.01, 1.32, 1.01);
          this.dummy.updateMatrix();
          this.borderInstanced.setMatrixAt(bIdx++, this.dummy.matrix);
          this.tileInstanced.setMatrixAt(idx, this.zeroMatrix);
          this.iceInstanced.setMatrixAt(idx, this.zeroMatrix);
        } else {
          this.dummy.position.set(x - this.offset, -0.06, z - this.offset);
          this.dummy.scale.set(1, 0.85, 1);
          this.dummy.updateMatrix();
          this.tileInstanced.setMatrixAt(idx, this.dummy.matrix);
          this.tileInstanced.setColorAt(idx, this.colorWater);
          this.iceInstanced.setMatrixAt(idx, this.zeroMatrix);
        }
        idx++;
      }
    }
    this.borderInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.tileInstanced);
    this.scene.add(this.iceInstanced);
    this.scene.add(this.borderInstanced);

    // Crisp Glowing Tile Grid Lines (Pooled Single LineSegments)
    const halfSpan = GRID_SIZE / 2;
    const gridVerts = [];
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = i - halfSpan;
      gridVerts.push(-halfSpan, 0.125, p, halfSpan, 0.125, p);
      gridVerts.push(p, 0.125, -halfSpan, p, 0.125, halfSpan);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
    this.gridLineMat = new THREE.LineBasicMaterial({
      color: STAGE_PALETTES.arctic.grid,
      transparent: true,
      opacity: STAGE_PALETTES.arctic.gridOpacity,
      depthWrite: false,
    });
    this.gridLines = new THREE.LineSegments(gridGeo, this.gridLineMat);
    this.scene.add(this.gridLines);
  }

  setupDioramaProps() {
    this.arenaSurroundGroup = new THREE.Group();

    // Deterministic init-only vertex displacement for crisp low-poly angular snow/glacier facets
    const displaceFaceted = (geo, ax, ay, az) => {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const h1 = Math.sin(vx * 4.3 + vy * 3.1 + vz * 2.7);
        const h2 = Math.cos(vx * 2.9 - vy * 4.7 + vz * 3.5);
        pos.setXYZ(
          i,
          vx + h1 * ax,
          vy + h2 * ay,
          vz + Math.sin(vx * 3.7 - vz * 4.1) * az
        );
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      return geo;
    };

    // 1. Sculpted Faceted Low-Poly Snow Terraces on All 4 Sides (Zero SphereGeometry)
    const terraceBlockGeo = displaceFaceted(new THREE.DodecahedronGeometry(1.0, 0), 0.12, 0.08, 0.12);
    const terraceSlabGeo = displaceFaceted(new THREE.ConeGeometry(1.18, 0.92, 5), 0.1, 0.06, 0.1);
    terraceSlabGeo.translate(0, 0.2, 0);

    const snowTopMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.22,
      roughness: 0.65,
      metalness: 0.04,
      flatShading: true,
    });
    const snowMidMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.16,
      roughness: 0.7,
      metalness: 0.08,
      flatShading: true,
    });
    const iceShadowMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.24,
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    });

    const addTerrace = (x, y, z, sx, sy, sz, rx, ry, rz, mat, useSlab = false) => {
      const m = new THREE.Mesh(useSlab ? terraceSlabGeo : terraceBlockGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      this.arenaSurroundGroup.add(m);
    };

    const edge = this.offset + 1.55; // ~15.05 (tightly hugs outer frosted ice border at ±14.0)
    // Back sculpted snow ridges + icy glacier base facets
    for (let i = -5; i <= 5; i++) {
      const bx = i * 2.9;
      const h = 0.68 + Math.abs(Math.sin(i * 1.25)) * 0.34;
      addTerrace(bx, -0.05, -edge - 0.55, 2.35, h, 1.85, 0.08, i * 0.8, -0.06, snowTopMat, false);
      addTerrace(bx + 1.2, -0.28, -edge - 1.55, 2.25, h * 0.95, 1.9, -0.14, i * 1.1, 0.1, snowMidMat, true);
      addTerrace(bx - 0.8, -0.58, -edge - 2.35, 2.5, 0.72, 1.9, 0.12, i * 0.6, 0.08, iceShadowMat, false);
    }
    // Left & Right interlocking faceted snow terraces
    for (let i = -4; i <= 4; i++) {
      const bz = i * 3.15;
      const hL = 0.62 + Math.abs(Math.cos(i * 1.15)) * 0.32;
      const hR = 0.62 + Math.abs(Math.sin(i * 1.35)) * 0.32;
      addTerrace(-edge - 0.55, -0.08, bz, 1.9, hL, 2.4, 0.06, i * 0.9, 0.14, snowTopMat, false);
      addTerrace(edge + 0.55, -0.08, bz, 1.9, hR, 2.4, -0.06, -i * 0.9, -0.14, snowTopMat, false);
      addTerrace(-edge - 1.55, -0.32, bz + 1.1, 1.85, hL * 0.9, 2.25, 0.1, i * 0.7, 0.22, snowMidMat, true);
      addTerrace(edge + 1.55, -0.32, bz - 1.1, 1.85, hR * 0.9, 2.25, -0.1, -i * 0.7, -0.22, snowMidMat, true);
      addTerrace(-edge - 2.35, -0.62, bz, 1.9, 0.68, 2.4, 0.08, i * 0.5, 0.18, iceShadowMat, false);
      addTerrace(edge + 2.35, -0.62, bz, 1.9, 0.68, 2.4, -0.08, -i * 0.5, -0.18, iceShadowMat, false);
    }
    // Front sculpted faceted snow terrace (completely wraps bottom rim, zero brown plank, zero tile overlap)
    for (let i = -5; i <= 5; i++) {
      const fx = i * 2.9;
      addTerrace(fx, -0.34, edge + 0.38, 2.35, 0.42, 1.45, 0.16, i * 0.65, 0.05, snowTopMat, false);
      addTerrace(fx + 1.1, -0.56, edge + 1.18, 2.2, 0.48, 1.55, 0.28, i * 0.95, -0.08, snowMidMat, true);
      addTerrace(fx - 0.9, -0.82, edge + 1.85, 2.45, 0.54, 1.6, 0.22, i * 0.5, 0.06, iceShadowMat, false);
    }
    // Corner snow bastion terraces anchoring all 4 crystal corners
    const cornerSigns = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    cornerSigns.forEach(([sx, sz], idx) => {
      const isFront = sz > 0;
      addTerrace(
        sx * (edge + 0.95),
        isFront ? -0.22 : 0.02,
        sz * (edge + 0.65),
        2.55,
        isFront ? 0.52 : 0.82,
        2.35,
        sz * 0.12,
        idx * 1.1,
        -sx * 0.12,
        snowTopMat,
        false
      );
      addTerrace(
        sx * (edge + 1.85),
        isFront ? -0.52 : -0.32,
        sz * (edge + 1.45),
        2.35,
        0.68,
        2.25,
        sz * 0.18,
        idx * 0.7 + 0.4,
        -sx * 0.18,
        snowMidMat,
        true
      );
    });

    // 2. Tall Translucent Glowing Ice Crystal Clusters (scale 1.3–1.9, flatShading, icy-cyan)
    const prismShaftGeo = new THREE.CylinderGeometry(0.36, 0.48, 2.0, 6);
    prismShaftGeo.translate(0, 1.0, 0);
    const prismTipGeo = new THREE.ConeGeometry(0.36, 0.96, 6);
    prismTipGeo.translate(0, 2.48, 0);
    const coreShaftGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.65, 6);
    coreShaftGeo.translate(0, 0.84, 0);

    this.rimCrystalOuterMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.88,
      roughness: 0.12,
      metalness: 0.24,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    this.rimCrystalCoreMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
      roughness: 0.15,
      metalness: 0.2,
      flatShading: true,
    });

    const addCrystalCluster = (cx, cz, baseScale = 1.55, tiltOutX = 0, tiltOutZ = 0, seed = 0, baseY = 0.08) => {
      const cluster = new THREE.Group();
      cluster.position.set(cx, baseY, cz);

      const shardSpecs = [
        { ox: 0, oz: 0, sx: 1.05, sy: 1.28, rz: tiltOutX * 0.2, rx: tiltOutZ * 0.2, ry: seed },
        { ox: 0.56, oz: 0.28, sx: 0.78, sy: 0.9, rz: -0.36 + tiltOutX * 0.14, rx: 0.24 + tiltOutZ * 0.14, ry: seed + 1.0 },
        { ox: -0.52, oz: 0.3, sx: 0.74, sy: 0.84, rz: 0.38 + tiltOutX * 0.14, rx: 0.22 + tiltOutZ * 0.14, ry: seed + 2.2 },
        { ox: 0.18, oz: -0.48, sx: 0.68, sy: 0.76, rz: -0.18, rx: -0.36, ry: seed + 3.4 },
      ];

      shardSpecs.forEach((sp) => {
        const shard = new THREE.Group();
        shard.position.set(sp.ox * baseScale * 0.72, 0, sp.oz * baseScale * 0.72);
        shard.rotation.set(sp.rx, sp.ry, sp.rz);
        shard.scale.set(sp.sx * baseScale, sp.sy * baseScale, sp.sx * baseScale);

        const shaft = new THREE.Mesh(prismShaftGeo, this.rimCrystalOuterMat);
        const tip = new THREE.Mesh(prismTipGeo, this.rimCrystalOuterMat);
        const core = new THREE.Mesh(coreShaftGeo, this.rimCrystalCoreMat);
        shard.add(shaft, tip, core);
        cluster.add(shard);
      });

      this.arenaSurroundGroup.add(cluster);
    };

    const cRim = this.offset + 2.6; // ~16.1
    // 4 Dramatic Corner Crystal Clusters (scale 1.45–1.88)
    addCrystalCluster(-cRim - 0.15, -cRim - 0.15, 1.88, 1, -1, 0.3, 0.12);
    addCrystalCluster(cRim + 0.15, -cRim - 0.15, 1.88, -1, -1, 1.4, 0.12);
    addCrystalCluster(-cRim - 0.3, cRim - 0.6, 1.45, 1, 1, 2.5, -0.05);
    addCrystalCluster(cRim + 0.3, cRim - 0.6, 1.45, -1, 1, 3.6, -0.05);
    // Staggered back, left & right crystal clusters (scale 1.32–1.62)
    addCrystalCluster(-6.4, -cRim - 0.55, 1.58, 0, -1, 0.8, 0.1);
    addCrystalCluster(6.2, -cRim - 0.55, 1.62, 0, -1, 2.1, 0.1);
    addCrystalCluster(-cRim - 0.7, -5.0, 1.48, 1, 0, 1.2, 0.08);
    addCrystalCluster(-cRim - 0.7, 5.2, 1.38, 1, 0, 2.9, 0.04);
    addCrystalCluster(cRim + 0.7, -4.6, 1.5, -1, 0, 0.5, 0.08);
    addCrystalCluster(cRim + 0.7, 5.4, 1.36, -1, 0, 3.3, 0.04);

    // 3. 18 Taller Layered Evergreen Pine Trees Perched Clearly Atop the Snow Ridges (scale 1.15–1.45)
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.24, 0.72, 6);
    const tier1Geo = displaceFaceted(new THREE.ConeGeometry(0.96, 1.38, 6), 0.07, 0.04, 0.07);
    const tier2Geo = displaceFaceted(new THREE.ConeGeometry(0.76, 1.24, 6), 0.06, 0.04, 0.06);
    const tier3Geo = displaceFaceted(new THREE.ConeGeometry(0.54, 1.06, 6), 0.05, 0.03, 0.05);
    const capGeo = displaceFaceted(new THREE.ConeGeometry(0.42, 0.56, 6), 0.04, 0.03, 0.04);

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2820,
      roughness: 0.92,
      flatShading: true,
    });
    const pineDeepMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x042f2e,
      emissiveIntensity: 0.24,
      roughness: 0.78,
      flatShading: true,
    });
    const pineTealMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      emissive: 0x064e3b,
      emissiveIntensity: 0.22,
      roughness: 0.78,
      flatShading: true,
    });
    const pineSnowCapMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.22,
      roughness: 0.55,
      flatShading: true,
    });

    const pRim = this.offset + 2.75; // ~16.25
    const pineSpots = [
      // Back ridge atop snowbanks (6 trees)
      [-12.2, -pRim - 0.5, 1.38, 0.36],
      [-8.9, -pRim - 0.9, 1.22, 0.32],
      [-2.3, -pRim - 0.65, 1.44, 0.38],
      [2.5, -pRim - 0.85, 1.28, 0.34],
      [9.2, -pRim - 0.55, 1.4, 0.36],
      [12.5, -pRim - 0.4, 1.24, 0.34],
      // Left ridge atop snowbanks (6 trees)
      [-pRim - 0.75, -11.4, 1.36, 0.34],
      [-pRim - 1.15, -7.9, 1.18, 0.3],
      [-pRim - 0.7, -0.5, 1.42, 0.36],
      [-pRim - 1.05, 2.7, 1.22, 0.32],
      [-pRim - 0.7, 9.6, 1.28, 0.3],
      [-pRim - 1.25, 13.0, 1.16, 0.24],
      // Right ridge atop snowbanks (6 trees)
      [pRim + 0.75, -11.0, 1.36, 0.34],
      [pRim + 1.15, -7.4, 1.2, 0.3],
      [pRim + 0.75, 0.6, 1.44, 0.36],
      [pRim + 1.05, 3.4, 1.2, 0.32],
      [pRim + 0.7, 9.8, 1.28, 0.3],
      [pRim + 1.25, 13.0, 1.16, 0.24],
    ];

    pineSpots.forEach(([px, pz, scale, py], i) => {
      const tree = new THREE.Group();
      tree.position.set(px, py, pz);
      tree.scale.setScalar(scale);
      tree.rotation.y = i * 1.05;

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.28;

      const t1 = new THREE.Mesh(tier1Geo, pineDeepMat);
      t1.position.y = 1.08;
      t1.rotation.y = 0.2;

      const t2 = new THREE.Mesh(tier2Geo, pineTealMat);
      t2.position.set(0.03, 1.78, -0.02);
      t2.rotation.y = 0.78;

      const t3 = new THREE.Mesh(tier3Geo, pineDeepMat);
      t3.position.set(-0.02, 2.42, 0.02);
      t3.rotation.y = 1.35;

      // Sculpted snow cap crowning the top bough
      const cap = new THREE.Mesh(capGeo, pineSnowCapMat);
      cap.position.set(-0.02, 2.8, 0.02);

      tree.add(trunk, t1, t2, t3, cap);
      this.arenaSurroundGroup.add(tree);
    });

    this.scene.add(this.arenaSurroundGroup);
  }

  setupEntities() {
    // --- Multi-Part Low-Poly 3D Frost Fox ---
    this.foxGroup = new THREE.Group();
    this.foxGroup.position.set(
      Math.floor(GRID_SIZE / 2) - this.offset,
      0,
      GRID_SIZE - 1 - this.offset
    );
    this.foxGroup.rotation.y = Math.PI * 0.85;

    this.foxMat = new THREE.MeshStandardMaterial({
      color: 0xdbf4ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.16,
      flatShading: true,
    });
    this.foxWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.08,
      flatShading: true,
    });
    const foxDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.42,
      metalness: 0.1,
    });
    const foxEyeMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.75,
      roughness: 0.15,
    });

    // Glowing cyan ground ring beneath the fox (flat on XZ above raised ice tiles)
    const ringGeo = new THREE.RingGeometry(0.54, 0.76, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.foxRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.foxRing = new THREE.Mesh(ringGeo, this.foxRingMat);
    this.foxRing.position.y = 0.34;
    this.foxGroup.add(this.foxRing);

    // Pooled Additive On-Fox Starburst Flash + Expanding Ground Shockwave Ring
    this.foxFlashMat = new THREE.SpriteMaterial({
      map: this.foxStarFlashTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.foxFlashSprite = new THREE.Sprite(this.foxFlashMat);
    this.foxFlashSprite.position.set(0, 0.76, 0);
    this.foxFlashSprite.scale.set(0.7, 0.7, 1);
    this.foxFlashSprite.visible = true;
    this.foxGroup.add(this.foxFlashSprite);

    const pulseRingGeo = new THREE.RingGeometry(0.45, 0.72, 32);
    pulseRingGeo.rotateX(-Math.PI / 2);
    this.foxPulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.foxPulseRing = new THREE.Mesh(pulseRingGeo, this.foxPulseRingMat);
    this.foxPulseRing.position.y = 0.36;
    this.foxPulseRing.visible = false;
    this.foxGroup.add(this.foxPulseRing);

    this.prevFoxWorldX = this.foxGroup.position.x;
    this.prevFoxWorldZ = this.foxGroup.position.z;

    // Animated body sub-group (bobs lightly while ground ring stays grounded)
    this.foxBodyGroup = new THREE.Group();
    this.foxGroup.add(this.foxBodyGroup);

    // Sleek icy torso & fluffy white chest ruff
    const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.48, 4, 7);
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, this.foxMat);
    torso.position.set(0, 0.66, -0.02);
    this.foxBodyGroup.add(torso);

    const chestRuff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), this.foxWhiteMat);
    chestRuff.scale.set(1.05, 0.92, 0.85);
    chestRuff.position.set(0, 0.68, 0.30);
    this.foxBodyGroup.add(chestRuff);

    // Angled fox head with pointed snout, dark nose tip, glowing cyan eyes, and dark-tipped ears
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.96, 0.36);
    headGroup.rotation.x = 0.12;
    this.foxBodyGroup.add(headGroup);

    const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), this.foxMat);
    cranium.scale.set(1.12, 0.92, 1.05);
    headGroup.add(cranium);

    const snoutGeo = new THREE.ConeGeometry(0.17, 0.36, 4);
    snoutGeo.rotateX(Math.PI / 2);
    snoutGeo.rotateZ(Math.PI / 4);
    const snout = new THREE.Mesh(snoutGeo, this.foxWhiteMat);
    snout.position.set(0, -0.05, 0.31);
    headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), foxDarkMat);
    nose.position.set(0, -0.04, 0.49);
    headGroup.add(nose);

    const eyeGeo = new THREE.SphereGeometry(0.058, 6, 5);
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(eyeGeo, foxEyeMat);
      eye.scale.set(1.1, 1.0, 0.7);
      eye.position.set(side * 0.145, 0.04, 0.21);
      headGroup.add(eye);
    });

    const earBaseGeo = new THREE.ConeGeometry(0.115, 0.32, 4);
    const earTipGeo = new THREE.ConeGeometry(0.058, 0.13, 4);
    [-1, 1].forEach((side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.16, 0.24, -0.02);
      earGroup.rotation.z = -side * 0.2;
      earGroup.rotation.x = 0.08;

      const earBase = new THREE.Mesh(earBaseGeo, this.foxMat);
      const earTip = new THREE.Mesh(earTipGeo, foxDarkMat);
      earTip.position.y = 0.13;
      earGroup.add(earBase, earTip);
      headGroup.add(earGroup);
    });

    // Four small paws
    const pawGeo = new THREE.CapsuleGeometry(0.075, 0.18, 3, 5);
    const pawCoords = [
      [-0.18, 0.48, 0.24, this.foxWhiteMat],
      [0.18, 0.48, 0.24, this.foxWhiteMat],
      [-0.18, 0.48, -0.26, this.foxMat],
      [0.18, 0.48, -0.26, this.foxMat],
    ];
    pawCoords.forEach(([px, py, pz, mat]) => {
      const paw = new THREE.Mesh(pawGeo, mat);
      paw.position.set(px, py, pz);
      this.foxBodyGroup.add(paw);
    });

    // Large multi-segment fluffy icy tail angled backward & upward
    this.foxTailGroup = new THREE.Group();
    this.foxTailGroup.position.set(0, 0.72, -0.36);
    this.foxTailGroup.rotation.x = 0.42;
    this.foxBodyGroup.add(this.foxTailGroup);

    const tailRootGeo = new THREE.ConeGeometry(0.15, 0.36, 5);
    tailRootGeo.rotateX(Math.PI / 2);
    const tailRoot = new THREE.Mesh(tailRootGeo, this.foxMat);
    tailRoot.position.set(0, 0, -0.16);

    const tailMid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), this.foxMat);
    tailMid.scale.set(0.95, 1.05, 1.3);
    tailMid.position.set(0, 0.03, -0.42);

    const tailTipGeo = new THREE.ConeGeometry(0.22, 0.46, 5);
    tailTipGeo.rotateX(-Math.PI / 2);
    const tailTip = new THREE.Mesh(tailTipGeo, this.foxWhiteMat);
    tailTip.position.set(0, 0.04, -0.76);

    this.foxTailGroup.add(tailRoot, tailMid, tailTip);
    this.scene.add(this.foxGroup);

    // --- Procedural Soft Additive Glow Fire-Sprites (Pool of 10, Zero Rigid Tentacle Cones) ---
    this.enemyMeshes = [];

    const emberCoreGeo = new THREE.SphereGeometry(0.28, 10, 8);
    const seekerCoreGeo = new THREE.SphereGeometry(0.28, 10, 8);
    const twinCoreGeo = new THREE.OctahedronGeometry(0.24, 0);
    const twinStarSpikeGeo = new THREE.ConeGeometry(0.085, 0.56, 4);
    twinStarSpikeGeo.translate(0, 0.28, 0);

    const behPlateGeo = new THREE.DodecahedronGeometry(0.56, 0);
    const behCoreGeo = new THREE.IcosahedronGeometry(0.92, 1);
    const behCrownSpikeGeo = new THREE.ConeGeometry(0.24, 0.84, 5);
    behCrownSpikeGeo.translate(0, 0.38, 0);
    const behDangerRingGeo = new THREE.RingGeometry(1.26, 1.64, 32);
    behDangerRingGeo.rotateX(-Math.PI / 2);

    const emberCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde047,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });
    const emberHaloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff6b00,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const seekerCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfdf4ff,
      emissive: 0xf0abfc,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });
    const seekerHaloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xd946ef,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const twinCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 2.1,
      roughness: 0.12,
      flatShading: true,
    });
    const twinSpikeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      flatShading: true,
    });
    const twinHaloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const behShellMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      emissive: 0x29120a,
      emissiveIntensity: 0.32,
      roughness: 0.9,
      metalness: 0.25,
      flatShading: true,
    });
    const behCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf97316,
      emissiveIntensity: 2.35,
      roughness: 0.14,
      flatShading: true,
    });
    const behCrownMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.85,
      roughness: 0.2,
      flatShading: true,
    });
    const behDangerRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const behAuraMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff4500,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 10; i++) {
      const spriteGroup = new THREE.Group();

      // 1. Ember: Compact white-gold core + pulsing additive orange-gold halo (scale ~1.75)
      const emberVisual = new THREE.Group();
      const emberCore = new THREE.Mesh(emberCoreGeo, emberCoreMat);
      const emberHalo = new THREE.Sprite(emberHaloMat);
      emberHalo.scale.set(1.75, 1.75, 1);
      emberVisual.add(emberCore, emberHalo);
      spriteGroup.add(emberVisual);

      // 2. Seeker: Bright pink-white core + pulsing additive violet-magenta halo (scale ~1.8)
      const seekerVisual = new THREE.Group();
      const seekerCore = new THREE.Mesh(seekerCoreGeo, seekerCoreMat);
      const seekerHalo = new THREE.Sprite(seekerHaloMat);
      seekerHalo.scale.set(1.8, 1.8, 1);
      seekerVisual.add(seekerCore, seekerHalo);
      seekerVisual.visible = false;
      spriteGroup.add(seekerVisual);

      // 3. Twinspark: Brilliant white-gold core + rotating 4-point star spikes + golden glow halo (scale ~1.5)
      const twinsparkVisual = new THREE.Group();
      const twinCore = new THREE.Mesh(twinCoreGeo, twinCoreMat);
      const twinStarGroup = new THREE.Group();
      const starDirs = [
        [0, 0, 0],
        [0, 0, Math.PI],
        [0, 0, Math.PI / 2],
        [0, 0, -Math.PI / 2],
      ];
      starDirs.forEach(([rx, ry, rz]) => {
        const sp = new THREE.Mesh(twinStarSpikeGeo, twinSpikeMat);
        sp.rotation.set(rx, ry, rz);
        twinStarGroup.add(sp);
      });
      const twinHalo = new THREE.Sprite(twinHaloMat);
      twinHalo.scale.set(1.5, 1.5, 1);
      twinsparkVisual.add(twinCore, twinStarGroup, twinHalo);
      twinsparkVisual.visible = false;
      spriteGroup.add(twinsparkVisual);

      // 4. Magma Behemoth (Stage 06 Boss): 8 separated fractured obsidian plates over blazing molten core + 6-spike crown + danger ring + 3.2x aura
      const behemothVisual = new THREE.Group();
      const behBody = new THREE.Group();
      const behCore = new THREE.Mesh(behCoreGeo, behCoreMat);
      behBody.add(behCore);

      // 8 separated fractured obsidian armor plates revealing bright glowing lava cracks between them
      const octantDirs = [
        [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1],
        [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1],
      ];
      octantDirs.forEach(([ox, oy, oz], pIdx) => {
        const plate = new THREE.Mesh(behPlateGeo, behShellMat);
        plate.position.set(ox * 0.56, oy * 0.54, oz * 0.56);
        plate.scale.set(1.06, 0.88, 1.06);
        plate.lookAt(ox * 2, oy * 2, oz * 2);
        plate.rotation.z += pIdx * 0.4;
        behBody.add(plate);
      });

      const behCrown = new THREE.Group();
      behCrown.position.y = 0.86;
      const behCrownSpikes = [];
      for (let c = 0; c < 6; c++) {
        const ang = (c * Math.PI * 2) / 6;
        const sp = new THREE.Mesh(behCrownSpikeGeo, behCrownMat);
        sp.position.set(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68);
        sp.rotation.z = -Math.cos(ang) * 0.42;
        sp.rotation.x = Math.sin(ang) * 0.42;
        behCrown.add(sp);
        behCrownSpikes.push(sp);
      }

      const behDangerRing = new THREE.Mesh(behDangerRingGeo, behDangerRingMat);
      behDangerRing.position.y = -0.92;

      const behAura = new THREE.Sprite(behAuraMat);
      behAura.scale.set(3.2, 3.2, 1);

      behemothVisual.add(behBody, behCrown, behDangerRing, behAura);
      behemothVisual.scale.setScalar(1.12);
      behemothVisual.visible = false;
      spriteGroup.add(behemothVisual);

      spriteGroup.userData = {
        archetype: 'ember',
        trailTimer: (i * 0.012) % 0.04,
        emberVisual,
        emberCore,
        emberHalo,
        seekerVisual,
        seekerCore,
        seekerHalo,
        twinsparkVisual,
        twinCore,
        twinStarGroup,
        twinHalo,
        behemothVisual,
        behBody,
        behCore,
        behCrown,
        behCrownSpikes,
        behDangerRing,
        behAura,
      };
      spriteGroup.position.y = 0.68;
      spriteGroup.visible = false;
      this.scene.add(spriteGroup);
      this.enemyMeshes.push(spriteGroup);
    }

    // --- Pooled Sweeping Luminous Fox Comet Ribbon (96 Additive Sprites) ---
    this.foxTrailPool = [];
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.foxTrailPool.push({
        sprite,
        mat,
        life: 0,
        maxLife: 0.32,
        startScale: 0.8,
        endScale: 0.08,
        startOpacity: 0.85,
        vx: 0,
        vy: 0,
        vz: 0,
        startColor: new THREE.Color(0xffffff),
        endColor: new THREE.Color(0x38bdf8),
      });
    }

    // --- Pooled World-Space Enemy Fire-Sprite Trails (120 Additive Sprites) ---
    this.enemyTrailPool = [];
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0xfb923c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.enemyTrailPool.push({
        sprite,
        mat,
        life: 0,
        maxLife: 0.35,
        startScale: 0.9,
        endScale: 0.1,
        startOpacity: 0.8,
        vx: 0,
        vy: 0,
        vz: 0,
        startColor: new THREE.Color(0xfb923c),
        endColor: new THREE.Color(0xdc2626),
      });
    }

    // --- 3D Volcanic Crater Magma Vents (Pool of 3 Raised Basalt Cones + High-Emissive Lava Pools + Warm Glow) ---
    this.ventMeshes = [];
    this.ventColorLow = new THREE.Color(0xf97316);
    this.ventColorHigh = new THREE.Color(0xfacc15);
    const ventConeGeo = new THREE.CylinderGeometry(0.44, 0.88, 0.44, 8);
    const ventLipGeo = new THREE.TorusGeometry(0.43, 0.06, 5, 8);
    ventLipGeo.rotateX(Math.PI / 2);
    const ventLavaPoolGeo = new THREE.CircleGeometry(0.39, 16);
    ventLavaPoolGeo.rotateX(-Math.PI / 2);
    const ventLavaCenterGeo = new THREE.CircleGeometry(0.24, 14);
    ventLavaCenterGeo.rotateX(-Math.PI / 2);

    const ventBasaltMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      emissive: 0x1c1917,
      emissiveIntensity: 0.25,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    });
    const ventLipMat = new THREE.MeshStandardMaterial({
      color: 0x44403c,
      emissive: 0x991b1b,
      emissiveIntensity: 0.55,
      roughness: 0.8,
      flatShading: true,
    });

    for (let i = 0; i < 3; i++) {
      const ventGroup = new THREE.Group();
      const craterCone = new THREE.Mesh(ventConeGeo, ventBasaltMat);
      craterCone.position.y = 0.22;
      craterCone.rotation.y = i * 0.85;

      const craterLip = new THREE.Mesh(ventLipGeo, ventLipMat);
      craterLip.position.y = 0.44;
      craterLip.rotation.y = i * 0.85;

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 1.65,
        roughness: 0.2,
      });
      const centerMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfde047,
        emissiveIntensity: 1.9,
        roughness: 0.15,
      });
      const glowMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xff6b00,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const disc = new THREE.Mesh(ventLavaPoolGeo, coreMat);
      disc.position.y = 0.435;
      const ring = new THREE.Mesh(ventLavaCenterGeo, centerMat);
      ring.position.y = 0.448;
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.y = 0.62;
      glowSprite.scale.set(1.75, 1.75, 1);

      ventGroup.add(craterCone, craterLip, disc, ring, glowSprite);
      ventGroup.userData = { craterCone, craterLip, ring, disc, coreMat, centerMat, glowSprite, glowMat };
      ventGroup.visible = false;
      this.scene.add(ventGroup);
      this.ventMeshes.push(ventGroup);
    }

    // --- Pooled Multi-Shard Power-Up Crystal Cluster (3 Intersecting Shards + Light Ring + Halo) ---
    const shardMainGeo = new THREE.OctahedronGeometry(0.38, 0);
    const shardSideGeo = new THREE.OctahedronGeometry(0.26, 0);
    const orbRingGeo = new THREE.RingGeometry(0.54, 0.72, 28);
    orbRingGeo.rotateX(-Math.PI / 2);
    const orbHaloGeo = new THREE.OctahedronGeometry(0.64, 0);

    this.orbCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.45,
      roughness: 0.16,
      metalness: 0.28,
      flatShading: true,
    });
    this.orbGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.16,
      metalness: 0.32,
      flatShading: true,
    });
    this.orbCyanRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.orbGoldRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.orbCyanHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.orbGoldHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    this.orbGroup = new THREE.Group();
    this.orbClusterGroup = new THREE.Group();

    const mainShard = new THREE.Mesh(shardMainGeo, this.orbCyanMat);
    mainShard.scale.set(0.84, 1.45, 0.84);

    const sideShardA = new THREE.Mesh(shardSideGeo, this.orbCyanMat);
    sideShardA.position.set(0.22, -0.06, 0.1);
    sideShardA.rotation.set(0.25, 0.4, -0.52);
    sideShardA.scale.set(0.76, 1.32, 0.76);

    const sideShardB = new THREE.Mesh(shardSideGeo, this.orbCyanMat);
    sideShardB.position.set(-0.22, -0.08, -0.09);
    sideShardB.rotation.set(-0.28, -0.35, 0.48);
    sideShardB.scale.set(0.74, 1.28, 0.74);

    this.orbShards = [mainShard, sideShardA, sideShardB];
    this.orbMesh = mainShard;
    this.orbClusterGroup.add(mainShard, sideShardA, sideShardB);

    this.orbLightRing = new THREE.Mesh(orbRingGeo, this.orbCyanRingMat);
    this.orbLightRing.position.y = -0.22;

    this.orbHalo = new THREE.Mesh(orbHaloGeo, this.orbCyanHaloMat);
    this.orbHalo.scale.set(0.95, 1.38, 0.95);

    this.orbGroup.add(this.orbClusterGroup, this.orbLightRing, this.orbHalo);
    this.orbGroup.position.y = 0.85;
    this.orbGroup.scale.setScalar(1.35);
    this.orbGroup.visible = false;
    this.scene.add(this.orbGroup);

    // --- Enlarged Chrono Time Zones (Pool of 3 Dual Emerald/Gold Pads + Tall Floating Emerald Crystal) ---
    this.chronoMeshes = [];
    const chronoOuterRingGeo = new THREE.RingGeometry(0.86, 1.15, 28);
    chronoOuterRingGeo.rotateX(-Math.PI / 2);
    const chronoInnerRingGeo = new THREE.RingGeometry(0.52, 0.72, 24);
    chronoInnerRingGeo.rotateX(-Math.PI / 2);
    const chronoCrystalGeo = new THREE.OctahedronGeometry(0.36, 0);

    const chronoOuterMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chronoInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chronoCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.55,
      roughness: 0.16,
      metalness: 0.28,
      flatShading: true,
    });

    for (let i = 0; i < 3; i++) {
      const chronoGroup = new THREE.Group();
      const outerRing = new THREE.Mesh(chronoOuterRingGeo, chronoOuterMat);
      outerRing.position.y = 0.24;
      const innerRing = new THREE.Mesh(chronoInnerRingGeo, chronoInnerMat);
      innerRing.position.y = 0.255;
      const crystal = new THREE.Mesh(chronoCrystalGeo, chronoCrystalMat);
      crystal.scale.set(0.85, 1.58, 0.85);
      crystal.position.y = 0.84;

      chronoGroup.add(outerRing, innerRing, crystal);
      chronoGroup.userData = { outerRing, innerRing, crystal };
      chronoGroup.visible = false;
      this.scene.add(chronoGroup);
      this.chronoMeshes.push(chronoGroup);
    }
  }

  setupSnow() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 42;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 42;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
    });
    this.snow = new THREE.Points(geo, mat);
    this.scene.add(this.snow);
  }

  setupBurstPool() {
    this.burstCount = 320;
    const positions = new Float32Array(this.burstCount * 3);
    const colors = new Float32Array(this.burstCount * 3);
    this.burstData = Array.from({ length: this.burstCount }, () => ({
      life: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));

    for (let i = 0; i < this.burstCount; i++) {
      positions[i * 3 + 1] = -50;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    });
    this.burstPoints = new THREE.Points(geo, mat);
    this.scene.add(this.burstPoints);
  }

  spawnBurst(gridX, gridZ, hexColor = 0x38bdf8, count = 24) {
    const pos = this.burstPoints.geometry.attributes.position;
    const col = this.burstPoints.geometry.attributes.color;
    this.tmpColor.setHex(hexColor);
    const c = this.tmpColor;
    const wx = gridX - this.offset;
    const wz = gridZ - this.offset;

    let spawned = 0;
    for (let i = 0; i < this.burstCount && spawned < count; i++) {
      if (this.burstData[i].life <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 6.5;
        this.burstData[i].life = 0.42 + Math.random() * 0.22;
        this.burstData[i].vx = Math.cos(angle) * speed;
        this.burstData[i].vy = 3.2 + Math.random() * 4.5;
        this.burstData[i].vz = Math.sin(angle) * speed;

        pos.setXYZ(i, wx, 0.55, wz);
        col.setXYZ(i, c.r, c.g, c.b);
        spawned++;
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  spawnTrailSpark(gridX, gridZ, hexColor, evx = 0, evz = 0, count = 2) {
    const pos = this.burstPoints.geometry.attributes.position;
    const col = this.burstPoints.geometry.attributes.color;
    this.tmpColor.setHex(hexColor);
    const c = this.tmpColor;
    const wx = gridX - this.offset;
    const wz = gridZ - this.offset;

    let spawned = 0;
    for (let i = 0; i < this.burstCount && spawned < count; i++) {
      if (this.burstData[i].life <= 0) {
        this.burstData[i].life = 0.24 + Math.random() * 0.16;
        this.burstData[i].vx = -evx * 0.28 + (Math.random() - 0.5) * 1.6;
        this.burstData[i].vy = 0.8 + Math.random() * 1.4;
        this.burstData[i].vz = -evz * 0.28 + (Math.random() - 0.5) * 1.6;

        pos.setXYZ(
          i,
          wx + (Math.random() - 0.5) * 0.22,
          0.56 + Math.random() * 0.16,
          wz + (Math.random() - 0.5) * 0.22
        );
        col.setXYZ(i, c.r, c.g, c.b);
        spawned++;
      }
    }
    if (spawned > 0) {
      pos.needsUpdate = true;
      col.needsUpdate = true;
    }
  }

  applyStageTheme(stageNum) {
    const key = getStagePaletteKey(stageNum);
    if (key === this.currentThemeKey) return;
    this.currentThemeKey = key;
    const t = STAGE_PALETTES[key];

    this.scene.fog.color.setHex(t.fog);
    this.colorWater.setHex(t.water);
    this.colorIce.setHex(t.ice);
    this.colorTrail.setHex(t.trail);
    if (this.frameMat) this.frameMat.color.setHex(t.frame);
    if (this.stageLight) this.stageLight.color.setHex(t.light);
    if (this.gridLineMat) {
      this.gridLineMat.color.setHex(t.grid);
      this.gridLineMat.opacity = t.gridOpacity;
    }

    const container = this.canvas.parentElement;
    if (container) {
      container.classList.remove(...ALL_STAGE_THEME_CLASSES);
      container.classList.add(t.cssClass);
    }
  }

  triggerFoxFlash(isBoost = false) {
    this.foxFlashDuration = 0.25;
    this.foxFlashTimer = this.foxFlashDuration;
    this.foxFlashBoost = isBoost;
  }

  emitFoxTrail(wx, wy, wz, startHex, endHex, startScale, endScale, maxLife, startOpacity, vx = 0, vy = 0, vz = 0) {
    const slot = this.foxTrailPool[this.foxTrailCursor];
    this.foxTrailCursor = (this.foxTrailCursor + 1) % this.foxTrailPool.length;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.startOpacity = startOpacity;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startColor.setHex(startHex);
    slot.endColor.setHex(endHex);
    slot.mat.color.copy(slot.startColor);
    slot.mat.opacity = startOpacity;
    slot.sprite.position.set(wx, wy, wz);
    slot.sprite.scale.set(startScale, startScale, 1);
    slot.sprite.visible = true;
  }

  emitEnemyTrail(wx, wy, wz, startHex, endHex, startScale, endScale, maxLife, startOpacity, vx = 0, vy = 0, vz = 0) {
    const slot = this.enemyTrailPool[this.enemyTrailCursor];
    this.enemyTrailCursor = (this.enemyTrailCursor + 1) % this.enemyTrailPool.length;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.startOpacity = startOpacity;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startColor.setHex(startHex);
    slot.endColor.setHex(endHex);
    slot.mat.color.copy(slot.startColor);
    slot.mat.opacity = startOpacity;
    slot.sprite.position.set(wx, wy, wz);
    slot.sprite.scale.set(startScale, startScale, 1);
    slot.sprite.visible = true;
  }

  clearTrailPools() {
    for (const p of this.foxTrailPool) {
      p.life = 0;
      p.sprite.visible = false;
    }
    for (const p of this.enemyTrailPool) {
      p.life = 0;
      p.sprite.visible = false;
    }
  }

  updateSpriteTrailPool(pool, dt) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.life = 0;
        p.sprite.visible = false;
        continue;
      }
      const progress = 1 - p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const s = p.startScale + (p.endScale - p.startScale) * progress;
      p.sprite.scale.set(s, s, 1);
      p.mat.color.lerpColors(p.startColor, p.endColor, progress);
      p.mat.opacity = p.startOpacity * (1 - progress) * (1 - progress * 0.35);
    }
  }

  // Pool of 3 additive ground rings used for the DASH frost shockwave.
  setupShockwavePool() {
    const geo = new THREE.RingGeometry(0.5, 0.66, 44);
    geo.rotateX(-Math.PI / 2);
    this.shockwavePool = [];
    this.shockwaveCursor = 0;
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.position.y = 0.4;
      this.scene.add(mesh);
      this.shockwavePool.push({ mesh, mat, life: 0, maxLife: 0.45 });
    }
  }

  // Brief expanding frost ring around the fox, tinted with the active fox palette.
  spawnDashShockwave() {
    if (!this.shockwavePool || !this.foxGroup) return;
    const slot = this.shockwavePool[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % this.shockwavePool.length;
    slot.life = slot.maxLife;
    slot.mat.color.setHex(this.foxPalette.accent).lerp(this.colorWhite, 0.25);
    slot.mat.opacity = 0.8;
    slot.mesh.position.set(this.foxGroup.position.x, 0.4, this.foxGroup.position.z);
    slot.mesh.scale.set(1, 1, 1);
    slot.mesh.visible = true;
  }

  updateShockwaves(dt) {
    if (!this.shockwavePool) return;
    for (const slot of this.shockwavePool) {
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.life = 0;
        slot.mesh.visible = false;
        continue;
      }
      const t = 1 - slot.life / slot.maxLife;
      const s = 1 + t * 3.4;
      slot.mesh.scale.set(s, 1, s);
      slot.mat.opacity = 0.8 * (1 - t) * (1 - t);
    }
  }

  // Swaps the fox coat colours in place (no mesh rebuild). The per-frame fox code reads
  // foxColorCyan / foxColorWhiteCyan every frame, so updating those two colours re-tints the
  // fur glow, tail, ears, flash sprite and pulse rings in one go.
  applyFoxPalette(paletteId) {
    const p = FOX_PALETTES[paletteId] || FOX_PALETTES.frost;
    this.foxPaletteId = p.id;
    this.foxPalette = p;
    this.foxColorCyan.setHex(p.accent);
    this.foxColorWhiteCyan.setHex(p.glow);
    this.foxMat.color.setHex(p.fur);
    this.foxWhiteMat.color.setHex(p.furWhite);
    this.foxMat.emissive.setHex(p.accent);
    this.foxWhiteMat.emissive.setHex(p.glow);
    this.foxRingMat.color.setHex(p.accent);
    this.foxPulseRingMat.color.setHex(p.accent);
    this.foxFlashMat.color.setHex(p.glow);
  }

  triggerShake(intensity = 0.35, duration = 0.18) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  sync(game, dt, elapsed) {
    this.applyStageTheme(game.stage);

    if (game.grid !== this.lastSyncedGridRef) {
      let sIdx = 0;
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          this.prevGridTypes[sIdx] = game.grid[z][x];
          this.tilePopAnim[sIdx] = 0;
          sIdx++;
        }
      }
      this.lastSyncedGridRef = game.grid;
      this.clearTrailPools();
      this.foxGroup.position.x = game.player.x - this.offset;
      this.foxGroup.position.z = game.player.z - this.offset;
      this.prevFoxWorldX = this.foxGroup.position.x;
      this.prevFoxWorldZ = this.foxGroup.position.z;
      this.prevFoxDx = 0;
      this.prevFoxDz = 0;
      this.prevFoxDashing = false;
      this.prevFoxSuper = false;
    }

    let idx = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const isBorder = x === 0 || z === 0 || x === GRID_SIZE - 1 || z === GRID_SIZE - 1;
        if (isBorder) {
          this.prevGridTypes[idx] = TILE_ICE;
          idx++;
          continue;
        }
        const type = game.grid[z][x];
        const prevType = this.prevGridTypes[idx];
        if (type === TILE_ICE) {
          if (prevType !== TILE_ICE) {
            this.tilePopAnim[idx] = 1.0;
          }
          if (this.tilePopAnim[idx] > 0) {
            this.tilePopAnim[idx] = Math.max(0, this.tilePopAnim[idx] - dt * 4.5);
          }
          const t = this.tilePopAnim[idx];
          const bounce = t > 0 ? Math.sin(t * Math.PI) * 0.45 : 0;
          this.dummy.position.set(x - this.offset, 0.1 + bounce * 0.25, z - this.offset);
          this.dummy.scale.set(1, 1.25 + bounce, 1);
          this.dummy.updateMatrix();
          this.iceInstanced.setMatrixAt(idx, this.dummy.matrix);
          this.tileInstanced.setMatrixAt(idx, this.zeroMatrix);
        } else if (type === TILE_TRAIL) {
          this.tilePopAnim[idx] = 0;
          this.dummy.position.set(x - this.offset, 0.06, z - this.offset);
          this.dummy.scale.set(1, 1.1, 1);
          this.dummy.updateMatrix();
          this.tileInstanced.setMatrixAt(idx, this.dummy.matrix);
          this.tileInstanced.setColorAt(idx, this.colorTrail);
          this.iceInstanced.setMatrixAt(idx, this.zeroMatrix);
        } else {
          this.tilePopAnim[idx] = 0;
          this.dummy.position.set(x - this.offset, -0.06, z - this.offset);
          this.dummy.scale.set(1, 0.85, 1);
          this.dummy.updateMatrix();
          this.tileInstanced.setMatrixAt(idx, this.dummy.matrix);
          this.tileInstanced.setColorAt(idx, this.colorWater);
          this.iceInstanced.setMatrixAt(idx, this.zeroMatrix);
        }
        this.prevGridTypes[idx] = type;
        idx++;
      }
    }
    this.tileInstanced.instanceMatrix.needsUpdate = true;
    this.iceInstanced.instanceMatrix.needsUpdate = true;
    if (this.tileInstanced.instanceColor) {
      this.tileInstanced.instanceColor.needsUpdate = true;
    }

    const targetX = game.player.x - this.offset;
    const targetZ = game.player.z - this.offset;
    const isPowerUpCutscene = game.state === 'POWER_UP';
    const isSuperFox = game.superFoxTimer > 0;
    const isDashing = game.dashTimer > 0;
    const isBoost = isDashing || isSuperFox;
    const foxLerp = Math.min(1, dt * (isDashing ? 32 : 24));
    this.prevFoxWorldX = this.foxGroup.position.x;
    this.prevFoxWorldZ = this.foxGroup.position.z;
    this.foxGroup.position.x += (targetX - this.foxGroup.position.x) * foxLerp;
    this.foxGroup.position.z += (targetZ - this.foxGroup.position.z) * foxLerp;

    const isMoving = game.player.dx !== 0 || game.player.dz !== 0;
    const wasMoving = this.prevFoxDx !== 0 || this.prevFoxDz !== 0;
    const changedDir = isMoving && (game.player.dx !== this.prevFoxDx || game.player.dz !== this.prevFoxDz);
    const dashStarted = !this.prevFoxDashing && isDashing;
    const superStarted = !this.prevFoxSuper && isSuperFox;

    if (game.state === 'PLAYING' || isPowerUpCutscene) {
      if (dashStarted || superStarted || (isBoost && changedDir)) {
        this.triggerFoxFlash(true);
      } else if ((!wasMoving && isMoving) || changedDir) {
        this.triggerFoxFlash(false);
      }
    }
    this.prevFoxDx = game.player.dx;
    this.prevFoxDz = game.player.dz;
    this.prevFoxDashing = isDashing;
    this.prevFoxSuper = isSuperFox;

    // Update Continuous Velocity-Scaled On-Fox Starburst Flash & Expanding Pulse Ring
    const moveDx = this.foxGroup.position.x - this.prevFoxWorldX;
    const moveDz = this.foxGroup.position.z - this.prevFoxWorldZ;
    const moveDistSq = moveDx * moveDx + moveDz * moveDz;
    const foxSpeed = dt > 0.0001 ? Math.sqrt(moveDistSq) / dt : 0;
    const speedNorm = Math.min(1, foxSpeed / 12);

    let flareKick = 0;
    if (this.foxFlashTimer > 0) {
      this.foxFlashTimer = Math.max(0, this.foxFlashTimer - dt);
      const t = 1 - this.foxFlashTimer / this.foxFlashDuration;
      const fade = (1 - t) * (1 - t);
      flareKick = fade;
      this.foxPulseRing.visible = true;

      if (this.foxFlashBoost) {
        this.foxPulseRingMat.color.lerpColors(this.colorWhite, this.foxColorGold, t);
        const ringExpand = 1.05 + t * 2.55;
        this.foxPulseRing.scale.set(ringExpand, 1, ringExpand);
        this.foxPulseRingMat.opacity = 0.92 * fade;
      } else {
        this.foxPulseRingMat.color.lerpColors(this.foxColorWhiteCyan, this.foxColorCyan, t);
        const ringExpand = 0.95 + t * 1.4;
        this.foxPulseRing.scale.set(ringExpand, 1, ringExpand);
        this.foxPulseRingMat.opacity = 0.8 * fade;
      }
    } else {
      this.foxPulseRing.visible = false;
    }

    this.foxFlashSprite.visible = true;
    if (isBoost || isPowerUpCutscene || (this.foxFlashTimer > 0 && this.foxFlashBoost)) {
      const shimmer = Math.sin(elapsed * 26) * 0.14;
      const boostScale = 2.35 + shimmer + flareKick * 0.65;
      this.foxFlashSprite.scale.set(boostScale, boostScale, 1);
      this.foxFlashMat.color.lerpColors(this.foxColorGold, this.colorWhite, 0.35 + flareKick * 0.5);
      this.foxFlashMat.opacity = Math.min(1, 0.96 + flareKick * 0.04);
    } else if (isMoving || moveDistSq > 0.0006) {
      const shimmer = Math.sin(elapsed * 22) * 0.08;
      const moveScale = 1.55 + speedNorm * 0.4 + shimmer + flareKick * 0.52;
      this.foxFlashSprite.scale.set(moveScale, moveScale, 1);
      this.foxFlashMat.color.lerpColors(this.foxColorCyan, this.colorWhite, 0.48 + flareKick * 0.42);
      this.foxFlashMat.opacity = Math.min(1, 0.88 + speedNorm * 0.06 + flareKick * 0.08);
    } else {
      const idleBreath = Math.sin(elapsed * 4.2);
      const idleScale = 0.7 + idleBreath * 0.06 + flareKick * 0.8;
      this.foxFlashSprite.scale.set(idleScale, idleScale, 1);
      this.foxFlashMat.color.copy(this.foxColorWhiteCyan);
      this.foxFlashMat.opacity = 0.35 + idleBreath * 0.05 + flareKick * 0.5;
    }

    // Spawn 2–3 Tightly Spaced Overlapping Glow Particles for Sweeping Comet Ribbon (0.35s fade)
    const fp = this.foxPalette;
    if (game.state === 'PLAYING' && (isMoving || moveDistSq > 0.0005)) {
      const steps = isBoost ? 3 : 2;
      for (let s = 0; s < steps; s++) {
        const f = (s + 1) / (steps + 1);
        const rx = this.prevFoxWorldX + moveDx * f;
        const rz = this.prevFoxWorldZ + moveDz * f;
        if (isBoost) {
          // Wider, longer, golden-white high-intensity flash ribbon
          // Super Fox keeps its golden ribbon; a plain dash uses the palette's dash colours.
          const ribbonA = isSuperFox ? 0xfde047 : fp.dashA;
          const ribbonB = isSuperFox ? 0xf59e0b : fp.dashB;
          this.emitFoxTrail(rx, 0.56, rz, ribbonA, ribbonB, 1.48, 0.14, 0.45, 0.76);
          this.emitFoxTrail(rx, 0.61, rz, 0xffffff, ribbonA, 0.82, 0.08, 0.36, 0.94);
          if (Math.random() < 0.65) {
            this.emitFoxTrail(
              rx + (Math.random() - 0.5) * 0.6,
              0.55 + Math.random() * 0.38,
              rz + (Math.random() - 0.5) * 0.6,
              0xffffff,
              0xfde047,
              0.44,
              0.04,
              0.4,
              0.92,
              (Math.random() - 0.5) * 1.5,
              0.5 + Math.random() * 1.1,
              (Math.random() - 0.5) * 1.5
            );
          }
        } else {
          // Bright white inner core fading into icy cyan comet ribbon
          this.emitFoxTrail(rx, 0.54, rz, fp.accent, fp.deep, 1.12, 0.10, 0.35, 0.68);
          this.emitFoxTrail(rx, 0.59, rz, 0xffffff, fp.accent, 0.56, 0.06, 0.28, 0.9);
          if (Math.random() < 0.32) {
            this.emitFoxTrail(
              rx + (Math.random() - 0.5) * 0.44,
              0.52 + Math.random() * 0.26,
              rz + (Math.random() - 0.5) * 0.44,
              fp.sparkle,
              fp.accent,
              0.3,
              0.03,
              0.3,
              0.84,
              (Math.random() - 0.5) * 0.9,
              0.35 + Math.random() * 0.75,
              (Math.random() - 0.5) * 0.9
            );
          }
        }
      }
    }
    this.updateSpriteTrailPool(this.foxTrailPool, dt);
    this.updateShockwaves(dt);

    if (isPowerUpCutscene) {
      // Dramatic "Super Frost Fox" levitation & energy vortex
      this.foxBodyGroup.position.y = 0.45 + Math.sin(elapsed * 18) * 0.12;
      this.foxBodyGroup.rotation.x += (-0.12 - this.foxBodyGroup.rotation.x) * Math.min(1, dt * 10);
      this.foxTailGroup.rotation.y = Math.sin(elapsed * 20) * 0.48;
      this.foxGroup.rotation.y += dt * 2.2;

      const mix = 0.5 + 0.5 * Math.sin(elapsed * 18);
      this.foxMat.emissive.lerpColors(this.foxColorCyan, this.foxColorGold, mix);
      this.foxWhiteMat.emissive.lerpColors(this.foxColorWhiteCyan, this.foxColorGold, mix);
      this.foxMat.emissiveIntensity = 1.45 + mix * 0.55;
      this.foxWhiteMat.emissiveIntensity = 1.25 + mix * 0.45;

      this.foxRingMat.color.lerpColors(this.foxColorCyan, this.foxColorGold, 0.7 + 0.3 * mix);
      this.foxRingMat.opacity = 0.92;
      const cutsceneRingScale = 2.0 + 0.4 * Math.sin(elapsed * 16);
      this.foxRing.scale.set(cutsceneRingScale, 1, cutsceneRingScale);

      this.cutsceneBurstTimer += dt;
      if (this.cutsceneBurstTimer >= 0.085) {
        this.cutsceneBurstTimer = 0;
        this.cutsceneBurstToggle = !this.cutsceneBurstToggle;
        this.spawnBurst(
          game.player.x,
          game.player.z,
          this.cutsceneBurstToggle ? 0xfde047 : 0x38bdf8,
          8
        );
      }
    } else {
      this.cutsceneBurstTimer = 0;
      // Manual press-and-hold: the running cycle only plays while the fox is actually travelling
      // (held input, or still gliding onto its tile after release). At speed 0 it settles into a
      // calm idle pose - slow breathing bob, gently swaying tail, no leg/run bounce.
      const runningPose = isMoving || isDashing || foxSpeed > 1.2;
      const bobAmp = isDashing ? 0.095 : runningPose ? 0.075 : 0.022;
      const bobRate = isDashing ? 18 : runningPose ? 12 : 2.6;
      this.foxBodyGroup.position.y = Math.sin(elapsed * bobRate) * bobAmp;
      const targetLean = isDashing ? 0.16 : 0;
      this.foxBodyGroup.rotation.x += (targetLean - this.foxBodyGroup.rotation.x) * Math.min(1, dt * 14);
      const tailRate = isDashing || isSuperFox ? 16 : runningPose ? 10 : 2.2;
      this.foxTailGroup.rotation.y = Math.sin(elapsed * tailRate) * (runningPose ? 0.38 : 0.16);

      if (isSuperFox) {
        const mix = 0.5 + 0.5 * Math.sin(elapsed * 14);
        this.foxMat.emissive.lerpColors(this.foxColorCyan, this.foxColorGold, mix);
        this.foxWhiteMat.emissive.lerpColors(this.foxColorWhiteCyan, this.foxColorGold, mix);
        this.foxMat.emissiveIntensity = 1.15 + mix * 0.45;
        this.foxWhiteMat.emissiveIntensity = 0.95 + mix * 0.35;
        this.foxRingMat.color.setHex(0xfde047);
        this.foxRingMat.opacity = 0.85 + Math.sin(elapsed * 16) * 0.12;
        const superRingScale = 1.85 + Math.sin(elapsed * 14) * 0.1;
        this.foxRing.scale.set(superRingScale, 1, superRingScale);
      } else if (game.graceTimer > 0 || isDashing) {
        const isRespawnShield = game.graceTimer > 0.5;
        this.foxMat.emissive.copy(this.foxColorCyan);
        this.foxWhiteMat.emissive.copy(this.foxColorWhiteCyan);
        const pulse = Math.sin(elapsed * (isDashing ? 26 : 20));
        this.foxMat.emissiveIntensity = (isRespawnShield ? 1.3 : isDashing ? 1.25 : 1.15) + pulse * 0.45;
        this.foxWhiteMat.emissiveIntensity = (isRespawnShield ? 1.05 : 0.95) + pulse * 0.35;
        this.foxRingMat.color.setHex(isDashing ? fp.ringDash : fp.ringShield);
        this.foxRingMat.opacity = 0.85 + pulse * 0.15;
        const ringBase = isRespawnShield ? 1.26 : isDashing ? 1.14 : 1.08;
        const ringScale = ringBase + pulse * (isRespawnShield ? 0.18 : 0.14);
        this.foxRing.scale.set(ringScale, 1, ringScale);
      } else {
        this.foxMat.emissive.copy(this.foxColorCyan);
        this.foxWhiteMat.emissive.copy(this.foxColorWhiteCyan);
        this.foxMat.emissiveIntensity = 0.55;
        this.foxWhiteMat.emissiveIntensity = 0.45;
        this.foxRingMat.color.setHex(fp.accent);
        this.foxRingMat.opacity = 0.62 + Math.sin(elapsed * 4) * 0.1;
        this.foxRing.scale.set(1, 1, 1);
      }

      // Face the way the fox is travelling; when it stops, keep the last facing direction (the game
      // keeps it across stops and resets it on respawn) so DASH / FANG visibly launch forward.
      const face = isMoving ? game.player : game.facing;
      if (face && (face.dx !== 0 || face.dz !== 0)) {
        this.foxGroup.rotation.y = Math.atan2(face.dx, face.dz);
      }
    }

    this.enemyMeshes.forEach((spriteGroup, i) => {
      const e = game.enemies[i];
      if (!e || e.respawnTimer > 0) {
        spriteGroup.visible = false;
        return;
      }
      spriteGroup.visible = true;

      const archetype = e.archetype || 'ember';
      const ud = spriteGroup.userData;
      if (ud.archetype !== archetype) {
        ud.archetype = archetype;
        ud.emberVisual.visible = archetype === 'ember';
        ud.seekerVisual.visible = archetype === 'seeker';
        ud.twinsparkVisual.visible = archetype === 'twinspark';
        ud.behemothVisual.visible = archetype === 'behemoth';
      }

      const wx = e.x - this.offset;
      const wz = e.z - this.offset;
      spriteGroup.position.x = wx;
      spriteGroup.position.z = wz;

      if (archetype === 'seeker') {
        const wy = 0.68 + Math.sin(elapsed * 7 + i * 1.4) * 0.07;
        spriteGroup.position.y = wy;
        spriteGroup.rotation.y = 0;
        ud.seekerCore.scale.setScalar(1 + Math.sin(elapsed * 14 + i) * 0.12);
        const haloS = 1.8 + Math.sin(elapsed * 10 + i * 1.3) * 0.16;
        ud.seekerHalo.scale.set(haloS, haloS, 1);

        if (game.state === 'PLAYING') {
          ud.trailTimer -= dt;
          if (ud.trailTimer <= 0) {
            ud.trailTimer = 0.024;
            this.emitEnemyTrail(
              wx,
              wy,
              wz,
              0xe879f9,
              0x7e22ce,
              1.18,
              0.12,
              0.44,
              0.82,
              -(e.vx || 0) * 0.06,
              0.12,
              -(e.vz || 0) * 0.06
            );
          }
        }
      } else if (archetype === 'twinspark') {
        const wy = 0.66 + Math.sin(elapsed * 9 + i * 1.8) * 0.08;
        spriteGroup.position.y = wy;
        spriteGroup.rotation.y = elapsed * 4.5 + i;
        ud.twinCore.scale.setScalar(1 + Math.sin(elapsed * 18 + i) * 0.16);
        ud.twinStarGroup.rotation.y = elapsed * 7.5 + i;
        ud.twinStarGroup.rotation.z = elapsed * 5.2;
        const haloS = 1.5 + Math.sin(elapsed * 14 + i) * 0.14;
        ud.twinHalo.scale.set(haloS, haloS, 1);

        if (game.state === 'PLAYING') {
          ud.trailTimer -= dt;
          if (ud.trailTimer <= 0) {
            ud.trailTimer = 0.032;
            this.emitEnemyTrail(
              wx + (Math.random() - 0.5) * 0.18,
              wy + (Math.random() - 0.5) * 0.12,
              wz + (Math.random() - 0.5) * 0.18,
              0xffffff,
              0xfde047,
              0.78,
              0.08,
              0.30,
              0.86,
              -(e.vx || 0) * 0.12 + (Math.random() - 0.5) * 1.1,
              0.35 + Math.random() * 0.5,
              -(e.vz || 0) * 0.12 + (Math.random() - 0.5) * 1.1
            );
          }
        }
      } else if (archetype === 'behemoth') {
        const wy = 1.18 + Math.sin(elapsed * 4.5) * 0.09;
        spriteGroup.position.y = wy;
        spriteGroup.rotation.y = 0;
        ud.behBody.rotation.y = elapsed * 1.35;
        ud.behBody.rotation.x = Math.sin(elapsed * 2.2) * 0.1;
        ud.behCore.scale.setScalar(1.0 + Math.sin(elapsed * 11) * 0.085);
        ud.behCrown.rotation.y = -elapsed * 3.2;
        ud.behCrown.position.y = 0.88 + Math.sin(elapsed * 6) * 0.06;
        ud.behCrownSpikes.forEach((sp, sIdx) => {
          sp.scale.y = 0.86 + Math.sin(elapsed * 16 + sIdx * 1.1) * 0.26;
        });
        const ringPulse = 1 + Math.sin(elapsed * 7) * 0.1;
        ud.behDangerRing.scale.set(ringPulse, 1, ringPulse);
        const auraS = 3.2 + Math.sin(elapsed * 8) * 0.24;
        ud.behAura.scale.set(auraS, auraS, 1);

        if (game.state === 'PLAYING') {
          ud.trailTimer -= dt;
          if (ud.trailTimer <= 0) {
            ud.trailTimer = 0.045;
            this.emitEnemyTrail(
              wx + (Math.random() - 0.5) * 0.65,
              wy - 0.25 + Math.random() * 0.35,
              wz + (Math.random() - 0.5) * 0.65,
              0xf97316,
              0xdc2626,
              1.45,
              0.2,
              0.42,
              0.74,
              -(e.vx || 0) * 0.08,
              0.55,
              -(e.vz || 0) * 0.08
            );
          }
        }
      } else {
        // Ember: Compact white-gold core + pulsing additive orange-gold halo + curved orange-red flame wake
        const wy = 0.68 + Math.sin(elapsed * 7 + i * 1.4) * 0.06;
        spriteGroup.position.y = wy;
        spriteGroup.rotation.y = 0;
        ud.emberCore.scale.setScalar(1 + Math.sin(elapsed * 14 + i * 1.7) * 0.12);
        const haloS = 1.75 + Math.sin(elapsed * 11 + i * 1.5) * 0.16;
        ud.emberHalo.scale.set(haloS, haloS, 1);

        if (game.state === 'PLAYING') {
          ud.trailTimer -= dt;
          if (ud.trailTimer <= 0) {
            ud.trailTimer = 0.028;
            this.emitEnemyTrail(
              wx + (Math.random() - 0.5) * 0.12,
              wy + (Math.random() - 0.5) * 0.08,
              wz + (Math.random() - 0.5) * 0.12,
              0xfb923c,
              0xdc2626,
              1.12,
              0.14,
              0.36,
              0.8,
              -(e.vx || 0) * 0.07,
              0.28,
              -(e.vz || 0) * 0.07
            );
          }
        }
      }
    });
    this.updateSpriteTrailPool(this.enemyTrailPool, dt);

    // Pulsing 3D Volcanic Crater Magma Vents (Stage 2+)
    this.ventMeshes.forEach((ventGroup, i) => {
      const vent = game.magmaVents?.[i];
      if (!vent) {
        ventGroup.visible = false;
        return;
      }
      ventGroup.visible = true;
      ventGroup.position.x = vent.x - this.offset;
      ventGroup.position.z = vent.z - this.offset;

      const charge = Math.max(0, Math.min(1, vent.timer / vent.cycle));
      const pulse = Math.sin(elapsed * (6 + charge * 18) + i * 2.1);
      const lavaScale = 0.92 + charge * 0.2 + pulse * (0.04 + charge * 0.06);
      const craterScale = 1 + charge * 0.07;

      const { craterCone, craterLip, ring, disc, coreMat, centerMat, glowSprite, glowMat } = ventGroup.userData;
      craterCone.scale.set(craterScale, 1 + charge * 0.14, craterScale);
      craterLip.scale.set(craterScale, 1, craterScale);
      disc.scale.set(lavaScale, 1, lavaScale);
      ring.scale.set(lavaScale * (1 + pulse * 0.08), 1, lavaScale * (1 + pulse * 0.08));

      coreMat.emissive.lerpColors(this.ventColorLow, this.ventColorHigh, charge * 0.65);
      coreMat.emissiveIntensity = 1.55 + charge * 0.85 + pulse * 0.2;
      centerMat.emissiveIntensity = 1.85 + charge * 0.95 + pulse * 0.25;
      const glowS = 1.65 + charge * 0.8 + pulse * 0.18;
      glowSprite.scale.set(glowS, glowS, 1);
      glowMat.opacity = 0.6 + charge * 0.35;
    });

    // Enlarged Chrono Time Zones (+5s & +150 PTS)
    this.chronoMeshes.forEach((chronoGroup, i) => {
      const zone = game.chronoZones?.[i];
      if (!zone || !zone.active) {
        chronoGroup.visible = false;
        return;
      }
      chronoGroup.visible = true;
      chronoGroup.position.x = zone.x - this.offset;
      chronoGroup.position.z = zone.z - this.offset;

      const { outerRing, innerRing, crystal } = chronoGroup.userData;
      const pulse = 1 + Math.sin(elapsed * 5 + i * 1.7) * 0.1;
      outerRing.scale.set(pulse, 1, pulse);
      innerRing.scale.set(1.06 - (pulse - 1), 1, 1.06 - (pulse - 1));
      crystal.position.y = 0.86 + Math.sin(elapsed * 4.5 + i * 1.3) * 0.16;
      crystal.rotation.y = elapsed * 2.8 + i;
    });

    if (game.powerUp.active) {
      this.orbGroup.visible = true;
      const isFang = game.powerUp.type === 'frost_fang';
      const targetOrbMat = isFang ? this.orbGoldMat : this.orbCyanMat;
      const targetRingMat = isFang ? this.orbGoldRingMat : this.orbCyanRingMat;
      const targetHaloMat = isFang ? this.orbGoldHaloMat : this.orbCyanHaloMat;
      if (this.orbMesh.material !== targetOrbMat) {
        for (const shard of this.orbShards) {
          shard.material = targetOrbMat;
        }
      }
      if (this.orbLightRing.material !== targetRingMat) {
        this.orbLightRing.material = targetRingMat;
      }
      if (this.orbHalo.material !== targetHaloMat) {
        this.orbHalo.material = targetHaloMat;
      }
      this.orbGroup.position.x = game.powerUp.x - this.offset;
      this.orbGroup.position.z = game.powerUp.z - this.offset;
      this.orbGroup.position.y = 0.88 + Math.sin(elapsed * (isFang ? 6.5 : 4.8)) * 0.16;
      this.orbClusterGroup.rotation.y = elapsed * (isFang ? 4.2 : 2.8);
      this.orbLightRing.rotation.y = elapsed * (isFang ? 3.2 : 2.0);
      const ringPulse = 1 + Math.sin(elapsed * 6) * 0.12;
      this.orbLightRing.scale.set(ringPulse, 1, ringPulse);
      this.orbHalo.rotation.y = -elapsed * (isFang ? 2.4 : 1.6);
      const baseScale = isFang ? 1.42 : 1.35;
      const orbScale = baseScale + Math.sin(elapsed * (isFang ? 8 : 5)) * 0.08;
      this.orbGroup.scale.setScalar(orbScale);
    } else {
      this.orbGroup.visible = false;
    }

    // Snowfall
    const pos = this.snow.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 3.2;
      if (y < 0) y = 24;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // Ice & Fire Burst Particles
    const bPos = this.burstPoints.geometry.attributes.position;
    let burstDirty = false;
    for (let i = 0; i < this.burstCount; i++) {
      const p = this.burstData[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 14 * dt;
        if (p.life <= 0) {
          bPos.setY(i, -50);
        } else {
          bPos.setXYZ(
            i,
            bPos.getX(i) + p.vx * dt,
            Math.max(0.1, bPos.getY(i) + p.vy * dt),
            bPos.getZ(i) + p.vz * dt
          );
        }
        burstDirty = true;
      }
    }
    if (burstDirty) bPos.needsUpdate = true;

    // Dynamic Camera Tilt / Power-Up Cutscene Hero Camera + Camera Shake
    const foxWorldX = this.foxGroup.position.x;
    const foxWorldZ = this.foxGroup.position.z;
    if (isPowerUpCutscene) {
      const cutLerp = Math.min(1, dt * 6.5);
      this.camTiltPos.x += (foxWorldX - this.camTiltPos.x) * cutLerp;
      this.camTiltPos.y += (10.5 - this.camTiltPos.y) * cutLerp;
      this.camTiltPos.z += (foxWorldZ + 9.0 - this.camTiltPos.z) * cutLerp;
      this.camLookTarget.x += (foxWorldX - this.camLookTarget.x) * cutLerp;
      this.camLookTarget.y += (0.7 - this.camLookTarget.y) * cutLerp;
      this.camLookTarget.z += (foxWorldZ - this.camLookTarget.z) * cutLerp;
    } else {
      const camOffsetX = Math.max(-1.3, Math.min(1.3, foxWorldX * 0.08));
      const camOffsetZ = Math.max(-1.3, Math.min(1.3, foxWorldZ * 0.06));
      const camLerp = Math.min(1, dt * 5);

      this.camTiltPos.x += (this.baseCamPos.x + camOffsetX - this.camTiltPos.x) * camLerp;
      this.camTiltPos.y += (this.baseCamPos.y - this.camTiltPos.y) * camLerp;
      this.camTiltPos.z += (this.baseCamPos.z + camOffsetZ - this.camTiltPos.z) * camLerp;
      this.camLookTarget.x += (foxWorldX * 0.04 - this.camLookTarget.x) * camLerp;
      this.camLookTarget.y += (0 - this.camLookTarget.y) * camLerp;
      this.camLookTarget.z += (1.5 + foxWorldZ * 0.04 - this.camLookTarget.z) * camLerp;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.camera.position.set(
        this.camTiltPos.x + (Math.random() - 0.5) * this.shakeIntensity,
        this.camTiltPos.y + (Math.random() - 0.5) * this.shakeIntensity,
        this.camTiltPos.z + (Math.random() - 0.5) * this.shakeIntensity
      );
    } else {
      this.camera.position.copy(this.camTiltPos);
    }
    this.camera.lookAt(this.camLookTarget);

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = this.canvas.parentElement?.clientWidth || window.innerWidth;
    const h = this.canvas.parentElement?.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
