import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const UP = new THREE.Vector3(0, 1, 0);
const ROOM_X = 3;
const ROOM_Z = 0;
const DOOR_WIDTH = 2.1;
const TOP_DOOR_Z = -4.5;
const BOTTOM_DOOR_Z = 4.5;
const ROAM_SPOTS = [
  { x: 0, z: -6.5 },
  { x: 0, z: 6.4 },
  { x: -4.8, z: -6.5 },
  { x: -4.8, z: 6.4 },
  { x: -4.8, z: -2.4 },
  { x: -4.8, z: 2.4 },
  { x: 0, z: 3.65 },
  { x: 2.5, z: 2.15 },
  { x: -3.25, z: -2.15 },
  { x: -4.5, z: 8.2 },
  // ruang kecil kanan atas
  { x: 5.8, z: -1.5 },
  { x: 8.8, z: -3.1 },
  { x: 10.8, z: -1.5 },
  { x: 8, z: -8.3 },
  // ruang kecil kanan bawah
  { x: 5.8, z: 1.4 },
  { x: 8, z: 2.6 },
  { x: 8, z: 6.8 },
  { x: 10.8, z: 1.4 },
  { x: 10.8, z: 6.8 },
];

const DESK_LAYOUT = {
  pm: { x: -8.4, z: -4.7, ry: -Math.PI / 2, label: 'PM' },
  backend: { x: -8.4, z: 0, ry: -Math.PI / 2, label: 'BACKEND' },
  frontend: { x: -8.4, z: 4.7, ry: -Math.PI / 2, label: 'FRONTEND' },
  qa: { x: -3.4, z: -4.7, ry: Math.PI / 2, label: 'QA' },
  tryout: { x: -3.4, z: 0, ry: Math.PI / 2, label: 'TRYOUT' },
  research: { x: -3.4, z: 4.7, ry: Math.PI / 2, label: 'RESEARCH' },
};

const AGENT_RADIUS = 0.46;

function isBlockedByAgentTable(x, z) {
  return Object.values(DESK_LAYOUT).some((desk) => {
    const dx = x - desk.x;
    const dz = z - desk.z;
    const cos = Math.cos(desk.ry);
    const sin = Math.sin(desk.ry);
    const localX = cos * dx + sin * dz;
    const localZ = -sin * dx + cos * dz;
    return Math.abs(localX) < 1.7 + AGENT_RADIUS && Math.abs(localZ) < 0.825 + AGENT_RADIUS;
  });
}

function isBlockedByWalls(x, z) {
  const r = AGENT_RADIUS;
  if (x < -12 + r + 0.04 || x > 12 - r - 0.04 || z < -9 + r + 0.04 || z > 9 - r - 0.04) return true;
  if (Math.abs(x - ROOM_X) < r) {
    const topDoor = Math.abs(z - TOP_DOOR_Z) < DOOR_WIDTH / 2 - r;
    const bottomDoor = Math.abs(z - BOTTOM_DOOR_Z) < DOOR_WIDTH / 2 - r;
    return !(topDoor || bottomDoor);
  }
  if (x > ROOM_X + r && x < 12 - r && Math.abs(z - ROOM_Z) < r) return true;
  return false;
}

function roomAt(point) {
  if (point.x < ROOM_X - AGENT_RADIUS) return 'main';
  return point.z < ROOM_Z ? 'top' : 'bottom';
}

function routeWithDoors(from, to) {
  const route = [];
  const a = roomAt(from);
  const b = roomAt(to);
  if (a !== b) {
    if (a !== 'main') {
      const z = a === 'top' ? TOP_DOOR_Z : BOTTOM_DOOR_Z;
      route.push({ x: ROOM_X + 0.55, z }, { x: ROOM_X - 0.55, z });
    }
    if (a === 'main' || a !== b) {
      if (b !== 'main') {
        const z = b === 'top' ? TOP_DOOR_Z : BOTTOM_DOOR_Z;
        route.push({ x: ROOM_X - 0.55, z }, { x: ROOM_X + 0.55, z });
      }
    }
  }
  route.push({ x: to.x, z: to.z });
  return route;
}

const STATUS_COLORS = {
  working: 0x38bdf8,
  review: 0xfbbf24,
  blocked: 0xfb7185,
  idle: 0x94a3b8,
  offline: 0x64748b,
};

const AGENT_ACCENTS = {
  pm: '#f59e0b',
  backend: '#38bdf8',
  frontend: '#a78bfa',
  qa: '#34d399',
  tryout: '#f472b6',
  research: '#22d3ee',
};

const SKIN_TONES = [0xf1c7a5, 0xd9a174, 0xb97a52, 0x8d5a3b, 0xe8b48f, 0xc98d63];
const HAIR_COLORS = [0x1f2937, 0x111827, 0x3f2a1d, 0x4b5563, 0x0f172a, 0x2d1b12];

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.08,
    ...options,
  });
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function makeScreenTexture(accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 160);
  gradient.addColorStop(0, '#061523');
  gradient.addColorStop(1, '#030b13');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 160);

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, 0, 256, 16);
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(148,163,184,0.5)';
  ctx.fillRect(14, 30, 58, 5);
  ctx.fillStyle = 'rgba(148,163,184,0.25)';
  ctx.fillRect(14, 41, 96, 3);
  ctx.fillRect(14, 49, 74, 3);

  const rows = [62, 80, 98, 116];
  rows.forEach((y, index) => {
    ctx.fillStyle = 'rgba(148,163,184,0.16)';
    ctx.fillRect(14, y, 150, 9);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.75 - index * 0.12;
    ctx.fillRect(14, y, 42 + index * 22, 9);
    ctx.globalAlpha = 1;
  });

  ctx.fillStyle = 'rgba(148,163,184,0.25)';
  for (let i = 0; i < 6; i += 1) {
    const height = 12 + ((i * 17) % 38);
    ctx.fillRect(182 + i * 10, 142 - height, 6, height);
  }
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(182, 142 - 36, 56, 2);
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeCityTexture(seed = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#cfe7ff');
  sky.addColorStop(0.55, '#e9f4ff');
  sky.addColorStop(1, '#fbfdff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);

  const sun = ctx.createRadialGradient(424, 46, 4, 424, 46, 90);
  sun.addColorStop(0, 'rgba(255,236,178,0.85)');
  sun.addColorStop(1, 'rgba(255,236,178,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(320, 0, 200, 150);

  for (let i = 0; i < 5; i += 1) {
    const x = ((i * 137 + seed * 53) % 512) - 40;
    const y = 26 + ((i * 31 + seed * 11) % 46);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(x, y, 34 + (i % 3) * 10, 10 + (i % 2) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 22, y + 6, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const palette = ['#b7cde4', '#c4d7e9', '#a9c2dc', '#cbdcec'];
  for (let i = 0; i < 26; i += 1) {
    const width = 18 + ((i * 13 + seed * 7) % 34);
    const height = 42 + ((i * 29 + seed * 11) % 120);
    const x = i * 22 - 10;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(x, 256 - height, width, height);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, 256 - height, width, 3);
    for (let row = 0; row < Math.floor(height / 16); row += 1) {
      for (let col = 0; col < Math.floor(width / 12); col += 1) {
        if ((row * 7 + col * 3 + i + seed) % 5 === 0) continue;
        ctx.fillStyle =
          (row + col + i) % 4 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(86,124,164,0.34)';
        ctx.fillRect(x + 5 + col * 12, 256 - height + 8 + row * 16, 4, 5);
      }
    }
    ctx.fillStyle = palette[i % palette.length];
  }

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 214, 512, 42);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeWhiteboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 640, 360);
  ctx.strokeStyle = 'rgba(2,132,199,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 620, 340);

  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 34px Segoe UI, sans-serif';
  ctx.fillText('SPRINT 6AE', 38, 72);
  ctx.fillStyle = '#059669';
  ctx.font = 'bold 26px Segoe UI, sans-serif';
  ctx.fillText('REL-37  •  GO', 38, 116);

  ctx.font = '20px Segoe UI, sans-serif';
  const lines = [
    ['01', 'Pendaftaran mandiri tryout', '#0284c7'],
    ['02', 'Pengaturan umum + rekening', '#7c3aed'],
    ['03', 'QA 10/10  •  regresi 241/257', '#059669'],
    ['04', 'Gate rilis  •  rollback REL-36', '#b45309'],
  ];
  lines.forEach(([number, text, color], index) => {
    const y = 172 + index * 44;
    ctx.fillStyle = color;
    ctx.fillRect(38, y - 18, 4, 26);
    ctx.fillStyle = 'rgba(28,53,80,0.9)';
    ctx.fillText(`${number}  ${text}`, 56, y);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLogoTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 160);
  ctx.fillStyle = '#12263f';
  ctx.font = 'bold 54px Segoe UI, sans-serif';
  ctx.fillText('HANYADI', 36, 88);
  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 30px Segoe UI, sans-serif';
  ctx.fillText('//', 296, 86);
  ctx.fillStyle = 'rgba(90,113,140,0.85)';
  ctx.font = '28px Segoe UI, sans-serif';
  ctx.fillText('VIRTUAL OFFICE', 352, 84);
  ctx.fillStyle = 'rgba(2,132,199,0.45)';
  ctx.fillRect(36, 108, 330, 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLabelCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  return canvas;
}

function drawLabel(canvas, agent) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();

  roundedRect(ctx, 8, 8, 496, 144, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.strokeStyle = `${agent.accent}99`;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = agent.accent;
  roundedRect(ctx, 30, 36, 76, 76, 22);
  ctx.fill();
  ctx.fillStyle = '#082f49';
  ctx.font = 'bold 42px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(agent.name.slice(0, 1).toUpperCase(), 68, 76);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#12263f';
  ctx.font = 'bold 38px Segoe UI, sans-serif';
  ctx.fillText(agent.name, 128, 68);
  ctx.fillStyle = 'rgba(90,113,140,0.95)';
  ctx.font = '23px Segoe UI, sans-serif';
  ctx.fillText(agent.role, 128, 102);

  const statusColor =
    agent.status === 'blocked'
      ? '#e11d48'
      : agent.status === 'review'
        ? '#b45309'
        : agent.status === 'idle'
          ? '#64748b'
          : '#0284c7';
  ctx.fillStyle = statusColor;
  ctx.beginPath();
  ctx.arc(128, 126, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,113,140,0.95)';
  ctx.font = '19px Segoe UI, sans-serif';
  ctx.fillText(agent.statusLabel || 'Siaga', 142, 132);

  ctx.restore();
  return canvas;
}

function makeTextSprite(text, options = {}) {
  const {
    color = '#12263f',
    background = 'rgba(255,255,255,0.8)',
    border = 'rgba(2,132,199,0.3)',
    fontSize = 38,
    width = 512,
    height = 120,
    scale = [3.2, 0.75],
  } = options;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  roundedRect(ctx, 6, 6, width - 12, height - 12, 22);
  ctx.fillStyle = background;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `bold ${fontSize}px Segoe UI, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale[0], scale[1], 1);
  sprite.renderOrder = 20;
  return sprite;
}

function addShadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class OfficeScene {
  constructor(container, { onSelect } = {}) {
    this.container = container;
    this.onSelect = onSelect;
    this.disposed = false;
    this.hovered = null;
    this.selected = null;
    this.entities = new Map();
    this.pickables = [];
    this.leds = [];
    this.cameraGoal = null;
    this.targetGoal = null;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xf1e6d2, 34, 64);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.className = 'office-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 120);
    this.camera.position.set(15, 16, 18);
    this.camera.lookAt(0, 1, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.1, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.5;
    this.controls.zoomSpeed = 0.9;
    this.controls.minZoom = 0.62;
    this.controls.maxZoom = 2.2;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = 1.24;
    this.controls.update();

    this.timer = new THREE.Timer();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDown = null;

    this.buildLights();
    this.buildOffice();
    this.buildServerRack();
    this.buildAtmosphere();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xfff3df, 0xb9a88f, 1.15));
    this.scene.add(new THREE.AmbientLight(0xfff2df, 0.48));

    const key = new THREE.DirectionalLight(0xfff4df, 2.05);
    key.position.set(11, 22, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -18;
    key.shadow.camera.right = 18;
    key.shadow.camera.top = 16;
    key.shadow.camera.bottom = -16;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 55;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xffd9a8, 0.45);
    fill.position.set(-12, 12, -10);
    this.scene.add(fill);

    const centerGlow = new THREE.PointLight(0xffe2b5, 10, 18, 2);
    centerGlow.position.set(0, 3.4, 0);
    this.scene.add(centerGlow);
  }

  buildOffice() {
    const floor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(24, 0.32, 18), standard(0xd8c8ad, { roughness: 0.94 })));
    floor.position.y = -0.16;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0xa98e68, 0xc7b392);
    grid.position.y = 0.004;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    this.scene.add(grid);

    const wallMaterial = standard(0xf3ead9, { roughness: 0.9 });
    const backWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(24, 5.4, 0.34), wallMaterial));
    backWall.position.set(0, 2.7, -9);
    this.scene.add(backWall);

    const leftWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 5.4, 18), wallMaterial));
    leftWall.position.set(-12, 2.7, 0);
    this.scene.add(leftWall);

    const trimMaterial = standard(0x0f766e, {
      emissive: 0x0f766e,
      emissiveIntensity: 1.1,
      roughness: 0.4,
    });
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(24, 0.045, 0.08), trimMaterial);
    backTrim.position.set(0, 4.75, -8.8);
    this.scene.add(backTrim);
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 18), trimMaterial);
    leftTrim.position.set(-11.8, 4.75, 0);
    this.scene.add(leftTrim);

    const cityTexture = makeCityTexture(3);
    const windowFrameMaterial = standard(0xd9c7a7, { roughness: 0.4, metalness: 0.18 });
    [-5.8, 0, 5.8].forEach((x, index) => {
      const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.9, 2.7, 0.12), windowFrameMaterial));
      frame.position.set(x, 3.05, -8.79);
      this.scene.add(frame);
      const windowMaterial = new THREE.MeshBasicMaterial({
        map: makeCityTexture(index * 2 + 1),
        toneMapped: false,
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.3), windowMaterial);
      pane.position.set(x, 3.05, -8.7);
      this.scene.add(pane);
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.04), windowFrameMaterial);
      divider.position.set(x, 3.05, -8.66);
      this.scene.add(divider);
    });

    const logo = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 1.35),
      new THREE.MeshBasicMaterial({
        map: makeLogoTexture(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    logo.position.set(0.4, 5.95, -8.78);
    this.scene.add(logo);

    const boardFrame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 4.5), standard(0x8b6f47)));
    boardFrame.position.set(-11.78, 2.45, 2.4);
    this.scene.add(boardFrame);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.85),
      new THREE.MeshBasicMaterial({ map: makeWhiteboardTexture(), toneMapped: false }),
    );
    board.rotation.y = Math.PI / 2;
    board.position.set(-11.68, 2.45, 2.4);
    this.scene.add(board);

    // 3 ruang: kiri 2/3; kanan atas + kanan bawah masing-masing 1/6 total (1/3)
    const roomPartition = standard(0xe2d5bf, { roughness: 0.86 });
    const partitionHeight = 2.35;
    const doorWidth = DOOR_WIDTH;
    // vertical partition dibuat bersegmen: pintu kanan atas dan kanan bawah menghadap ruangan utama (kiri)
    [
      [-9, TOP_DOOR_Z - doorWidth / 2],
      [TOP_DOOR_Z + doorWidth / 2, 0],
      [0, BOTTOM_DOOR_Z - doorWidth / 2],
      [BOTTOM_DOOR_Z + doorWidth / 2, 9],
    ].forEach(([z0, z1]) => {
      const segment = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, partitionHeight, z1 - z0), roomPartition));
      segment.position.set(ROOM_X, partitionHeight / 2, (z0 + z1) / 2);
      this.scene.add(segment);
    });
    [TOP_DOOR_Z, BOTTOM_DOOR_Z].forEach((z) => {
      const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, doorWidth), roomPartition);
      threshold.position.set(ROOM_X, 0.014, z);
      this.scene.add(threshold);
    });
    const horizontal = addShadow(new THREE.Mesh(new THREE.BoxGeometry(12 - ROOM_X, partitionHeight, 0.12), roomPartition));
    horizontal.position.set((ROOM_X + 12) / 2, partitionHeight / 2, ROOM_Z);
    this.scene.add(horizontal);

    Object.entries(DESK_LAYOUT).forEach(([id, layout]) => {
      const agent = { id, ...layout, accent: AGENT_ACCENTS[id] || '#38bdf8' };
      const entity = this.createDeskStation(agent);
      this.entities.set(id, entity);
    });
    this.buildSmallRooms();

    const plantPositions = [
      [-10.8, -7.7],
      [10.8, -7.7],
      [-3.9, -8.1],
      [3.9, -8.1],
    ];
    plantPositions.forEach(([x, z], index) => this.createPlant(x, z, 0.8 + (index % 3) * 0.12));
  }

  createDeskStation(agent) {
    const group = new THREE.Group();
    group.position.set(agent.x, 0, agent.z);
    group.rotation.y = agent.ry;
    this.scene.add(group);

    const accentHex = AGENT_ACCENTS[agent.id] || '#38bdf8';
    const accent = new THREE.Color(accentHex);

    const floorPad = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 3.5),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
      }),
    );
    floorPad.rotation.x = -Math.PI / 2;
    floorPad.position.y = 0.012;
    group.add(floorPad);

    const deskTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.65), standard(0xe8d8bd, { metalness: 0.08, roughness: 0.62 })));
    deskTop.position.set(0, 1.02, 0);
    group.add(deskTop);

    const legMaterial = standard(0x8b6f47, { metalness: 0.15, roughness: 0.55 });
    [-1.45, 1.45].forEach((x) => {
      [-0.62, 0.62].forEach((z) => {
        const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.98, 0.08), legMaterial));
        leg.position.set(x, 0.5, z);
        group.add(leg);
      });
    });

    const modesty = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.48, 0.08), standard(0xd4c2a4));
    modesty.position.set(0, 0.7, 0.68);
    group.add(modesty);

    const monitorStand = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.16, 16), legMaterial));
    monitorStand.position.set(0, 1.16, -0.24);
    group.add(monitorStand);
    const monitorNeck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.08), legMaterial));
    monitorNeck.position.set(0, 1.36, -0.24);
    group.add(monitorNeck);

    const monitorFrame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.98, 0.08), standard(0x1f2937, { roughness: 0.35, metalness: 0.2 })));
    monitorFrame.position.set(0, 1.92, -0.25);
    group.add(monitorFrame);

    const screenTexture = makeScreenTexture(accentHex);
    const screenMaterial = new THREE.MeshStandardMaterial({
      map: screenTexture,
      emissive: 0xffffff,
      emissiveMap: screenTexture,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.1,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.82), screenMaterial);
    screen.position.set(0, 1.92, -0.2);
    group.add(screen);

    const keyboard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.035, 0.34), standard(0x2b2b33)));
    keyboard.position.set(0, 1.11, 0.32);
    group.add(keyboard);

    const mouse = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), standard(0x2b2b33)));
    mouse.scale.set(1, 0.5, 1.5);
    mouse.position.set(0.78, 1.1, 0.34);
    group.add(mouse);

    const mug = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.19, 14), standard(0xe2e8f0, { roughness: 0.5 })));
    mug.position.set(1.32, 1.19, 0.3);
    group.add(mug);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 8, 12, Math.PI), standard(0xe2e8f0));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(1.43, 1.19, 0.3);
    group.add(handle);

    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.3), standard(0xcbd5e1, { roughness: 0.9 }));
    paper.rotation.y = 0.16;
    paper.position.set(-1.16, 1.1, 0.3);
    group.add(paper);

    const chairMaterial = standard(0x3f3a36, { metalness: 0.12, roughness: 0.75 });
    const seat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.72), chairMaterial));
    seat.position.set(0, 0.62, 1.12);
    group.add(seat);
    const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.86, 0.1), chairMaterial));
    back.position.set(0, 1.04, 1.46);
    back.rotation.x = -0.08;
    group.add(back);
    const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.58, 10), legMaterial);
    chairLeg.position.set(0, 0.3, 1.12);
    group.add(chairLeg);

    this.createPlant(1.46, -0.58, 0.62, group);
    this.createPlant(-1.52, -0.58, 0.55, group);

    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), legMaterial);
    lampArm.rotation.z = 0.5;
    lampArm.position.set(-1.28, 1.6, -0.36);
    group.add(lampArm);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.2, 12, 1, true), standard(0xe8d8bd));
    lampShade.rotation.z = 0.5;
    lampShade.position.set(-1.14, 1.92, -0.36);
    group.add(lampShade);
    const lampLight = new THREE.PointLight(0xffe2b5, 2.2, 3.4, 2);
    lampLight.position.set(-1.05, 1.76, -0.36);
    group.add(lampLight);

    const deskLabel = makeTextSprite(agent.label, {
      fontSize: 34,
      width: 384,
      height: 100,
      scale: [2.0, 0.52],
      color: '#cfe8ff',
      border: 'rgba(56,189,248,0.28)',
      background: 'rgba(6,17,30,0.62)',
    });
    deskLabel.position.set(0, 3.25, -0.3);
    group.add(deskLabel);

    const avatar = this.createAvatar(agent, group);
    const homePosition = new THREE.Vector3(0, 0, 0.98)
      .applyAxisAngle(UP, agent.ry)
      .add(new THREE.Vector3(agent.x, 0, agent.z));
    avatar.root.removeFromParent();
    this.scene.add(avatar.root);
    avatar.root.position.copy(homePosition);
    avatar.root.rotation.set(0, agent.ry, 0);
    avatar.homePosition = homePosition;
    avatar.homeRotation = agent.ry;
    avatar.roam = {
      mode: 'seated',
      timer: 2.5 + Math.random() * 4,
      count: 0,
      from: homePosition.clone(),
      to: homePosition.clone(),
      progress: 0,
      duration: 1,
    };

    return {
      ...avatar,
      group,
      deskGroup: group,
      floorPad,
      screenMaterial,
      screen,
      monitorFrame,
      deskLabel,
      layout: agent,
    };
  }

  createAvatar(agent, parent) {
    const index = Object.keys(DESK_LAYOUT).indexOf(agent.id);
    const skin = SKIN_TONES[index % SKIN_TONES.length];
    const hairColor = HAIR_COLORS[index % HAIR_COLORS.length];

    const root = new THREE.Group();
    root.position.set(0, 0, 0.98);
    parent.add(root);

    const body = new THREE.Group();
    root.add(body);

    const shirtMaterial = standard(agent.accent, { roughness: 0.65 });
    const pantsMaterial = standard(0x3f4a56, { roughness: 0.85 });
    const skinMaterial = standard(skin, { roughness: 0.7 });
    const hairMaterial = standard(hairColor, { roughness: 0.9 });

    const hips = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.22, 14), pantsMaterial));
    hips.position.y = 0.78;
    body.add(hips);

    const torso = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.42, 6, 14), shirtMaterial));
    torso.position.y = 1.15;
    body.add(torso);

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), standard(0xdbeafe, { roughness: 0.4 }));
    badge.position.set(0.12, 1.22, -0.28);
    body.add(badge);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.14, 10), skinMaterial);
    neck.position.y = 1.48;
    body.add(neck);

    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), skinMaterial));
    head.position.y = 1.7;
    head.scale.set(1, 1.05, 0.97);
    body.add(head);

    const hair = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.285, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMaterial));
    hair.position.y = 1.73;
    hair.rotation.x = -0.12;
    body.add(hair);

    const eyeMaterial = standard(0x1f2937, { roughness: 0.4 });
    [-0.09, 0.09].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMaterial);
      eye.position.set(x, 1.73, -0.245);
      body.add(eye);
    });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.012), standard(0x7c3d3d));
    mouth.position.set(0, 1.6, -0.262);
    body.add(mouth);

    if (agent.id === 'frontend' || agent.id === 'research') {
      const glassesMaterial = new THREE.MeshStandardMaterial({
        color: 0x1f2937,
        roughness: 0.2,
        metalness: 0.5,
      });
      [-0.09, 0.09].forEach((x) => {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 12), glassesMaterial);
        lens.position.set(x, 1.73, -0.248);
        body.add(lens);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.012), glassesMaterial);
      bridge.position.set(0, 1.73, -0.252);
      body.add(bridge);
    }

    if (agent.id === 'qa' || agent.id === 'research') {
      const headsetBand = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 6, 18, Math.PI), standard(0x1f2937));
      headsetBand.position.set(0, 1.76, 0);
      headsetBand.rotation.z = Math.PI;
      body.add(headsetBand);
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), standard(0x1f2937));
      mic.rotation.z = Math.PI / 2.4;
      mic.position.set(-0.2, 1.62, -0.18);
      body.add(mic);
    }

    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, 1.38, 0);
      const arm = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 4, 8), shirtMaterial));
      arm.position.y = -0.26;
      pivot.add(arm);
      const hand = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMaterial));
      hand.position.y = -0.5;
      pivot.add(hand);
      body.add(pivot);
      return pivot;
    };

    const armL = makeArm(-1);
    const armR = makeArm(1);
    armL.rotation.z = 0.08;
    armR.rotation.z = -0.08;

    [-0.14, 0.14].forEach((x) => {
      const leg = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.4, 4, 8), pantsMaterial));
      leg.position.set(x, 0.45, 0);
      body.add(leg);
      const shoe = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.34), standard(0x2a241e)));
      shoe.position.set(x, 0.11, -0.07);
      body.add(shoe);
    });

    const statusColor = STATUS_COLORS.idle;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.8, 48),
      new THREE.MeshBasicMaterial({
        color: statusColor,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    root.add(ring);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 0.98, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.025;
    root.add(outerRing);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshBasicMaterial({ color: statusColor, toneMapped: false }),
    );
    beacon.position.set(0, 3.0, 0);
    root.add(beacon);

    const labelCanvas = makeLabelCanvas();
    drawLabel(labelCanvas, {
      name: agent.id.toUpperCase(),
      role: agent.label,
      accent: agent.accent || '#38bdf8',
      status: 'idle',
      statusLabel: 'Siaga',
    });
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    labelTexture.anisotropy = 4;
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: labelTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    labelSprite.scale.set(2.9, 0.9, 1);
    labelSprite.position.set(0, 2.58, 0);
    labelSprite.renderOrder = 30;
    root.add(labelSprite);

    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 2.4, 12),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
    );
    hitbox.position.y = 1.15;
    hitbox.userData.agentId = agent.id;
    root.add(hitbox);
    this.pickables.push(hitbox);

    return {
      id: agent.id,
      root,
      body,
      head,
      armL,
      armR,
      ring,
      outerRing,
      beacon,
      labelCanvas,
      labelTexture,
      labelSprite,
      hitbox,
      status: 'idle',
      agentData: null,
      phase: index * 1.7,
      baseY: 0,
    };
  }

  buildSmallRooms() {
    // ruang kecil pertama (kanan atas): sofa + meja + TV
    const lounge = new THREE.Group(); lounge.position.set(8, 0, -4.6); this.scene.add(lounge);
    const sofaMaterial = standard(0x8c6f5a, { roughness: 0.82 });
    const sofa = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.34, 0.78), sofaMaterial)); sofa.position.set(0, 0.31, -0.48); lounge.add(sofa);
    const sofaBack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.62, 0.16), sofaMaterial)); sofaBack.position.set(0, 0.68, -0.82); lounge.add(sofaBack);
    [-1, 1].forEach((side) => { const arm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.82), sofaMaterial)); arm.position.set(side * 1.115, 0.45, -0.48); lounge.add(arm); });
    [-0.5, 0.5].forEach((x) => { const cushion = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.14, 0.56), standard(0xcbb596, { roughness: 0.9 }))); cushion.position.set(x, 0.54, -0.42); lounge.add(cushion); });
    // sofa ditaruh di dekat dinding belakang; meja santai sedikit di depan
    lounge.position.z = -6.6;
    const smallTable = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.09, 32), standard(0x8b6f47, { roughness: 0.62 }))); smallTable.position.set(0, 0.45, 1.65); lounge.add(smallTable);
    const smallTableBase = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.38, 12), standard(0x8b6f47, { roughness: 0.62 }))); smallTableBase.position.set(0, 0.19, 1.65); lounge.add(smallTableBase);
    const tvFrame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 1.9), standard(0x1f2937, { roughness: 0.35, metalness: 0.2 }))); tvFrame.position.set(3.76, 1.45, 1.65); lounge.add(tvFrame);
    const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.9), new THREE.MeshBasicMaterial({ map: makeScreenTexture('#0f766e'), toneMapped: false })); tvScreen.position.set(3.70, 1.45, 1.65); tvScreen.rotation.y = -Math.PI / 2; lounge.add(tvScreen);

    // ruang kecil kedua (kanan bawah): kulkas + meja bartender besar + mesin pembuat kopi
    const pantry = new THREE.Group(); pantry.position.set(8, 0, 4.5); this.scene.add(pantry);
    const fridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.72, 0.62), standard(0xe8edf0, { roughness: 0.45, metalness: 0.08 }))); fridge.position.set(-2.5, 0.86, -3.4); pantry.add(fridge);
    const fridgeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.72, 0.52), standard(0xd5dde2, { roughness: 0.4 })); fridgeDoor.position.set(-2.12, 1.14, -3.4); pantry.add(fridgeDoor);
    const cabinetMaterial = standard(0xd9c7a7, { roughness: 0.78 });
    const barTable = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1.1), cabinetMaterial)); barTable.position.set(0, 0.35, 0.25); pantry.add(barTable);
    const barTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.09, 1.35), standard(0xefe4d1, { roughness: 0.72 }))); barTop.position.set(0, 0.74, 0.25); pantry.add(barTop);
    const machine = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.48), standard(0x374151, { roughness: 0.42, metalness: 0.2 }))); machine.position.set(2.0, 0.29, -2.1); pantry.add(machine);
    const machinePanel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.02), standard(0x0f766e, { emissive: 0x0f766e, emissiveIntensity: 0.45 })); machinePanel.position.set(2.0, 0.43, -1.85); pantry.add(machinePanel);
  }

  createPlant(x, z, scale = 1, parent = null) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    (parent || this.scene).add(group);

    const pot = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 12), standard(0x4b2e22, { roughness: 0.9 })));
    pot.position.y = 0.17;
    group.add(pot);

    const stemMaterial = standard(0x1f6b45, { roughness: 0.8 });
    const leafMaterial = standard(0x2f9e68, { roughness: 0.75 });
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      const leaf = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), i % 2 ? leafMaterial : stemMaterial));
      leaf.scale.set(1, 0.55, 0.75);
      leaf.position.set(Math.cos(angle) * 0.18, 0.48 + (i % 3) * 0.12, Math.sin(angle) * 0.18);
      leaf.rotation.z = Math.cos(angle) * 0.5;
      leaf.rotation.x = Math.sin(angle) * 0.5;
      group.add(leaf);
    }
  }

  buildMeetingArea() {
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(3.35, 64),
      new THREE.MeshStandardMaterial({ color: 0x12263f, roughness: 0.95 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.008;
    rug.receiveShadow = true;
    this.scene.add(rug);

    const rugRing = new THREE.Mesh(
      new THREE.RingGeometry(3.0, 3.12, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rugRing.rotation.x = -Math.PI / 2;
    rugRing.position.y = 0.014;
    this.scene.add(rugRing);

    this.hologram = new THREE.Group();
    this.hologram.position.set(0, 2.0, 0);
    this.scene.add(this.hologram);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.3, 1),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85, toneMapped: false }),
    );
    this.hologram.add(core);
    this.holoCore = core;

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.018, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, toneMapped: false }),
    );
    ringA.rotation.x = Math.PI / 2.2;
    this.hologram.add(ringA);
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.014, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55, toneMapped: false }),
    );
    ringB.rotation.x = Math.PI / 2.8;
    ringB.rotation.y = 0.7;
    this.hologram.add(ringB);
    this.holoRingA = ringA;
    this.holoRingB = ringB;

    const live = makeTextSprite('LIVE  •  AGENT SYNC', {
      fontSize: 30,
      width: 512,
      height: 96,
      scale: [2.7, 0.5],
      color: '#c7f0ff',
      border: 'rgba(56,189,248,0.45)',
    });
    live.position.set(0, 1.45, 0);
    this.hologram.add(live);
  }

  buildServerRack() {
    const group = new THREE.Group();
    group.position.set(-10.5, 0, -8.1);
    group.rotation.y = -0.25;
    this.scene.add(group);

    const rack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.6, 0.8), standard(0x0a1625, { metalness: 0.45, roughness: 0.4 })));
    rack.position.y = 1.3;
    group.add(rack);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.2, 0.04), standard(0x050d17, { metalness: 0.3 }));
    panel.position.set(0, 1.35, 0.42);
    group.add(panel);

    const colors = [0x34d399, 0x38bdf8, 0xfbbf24, 0xfb7185];
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.025, 0.015),
          new THREE.MeshBasicMaterial({
            color: colors[(row + col) % colors.length],
            toneMapped: false,
          }),
        );
        led.position.set(-0.28 + col * 0.18, 2.32 - row * 0.24, 0.445);
        led.userData.phase = row * 0.5 + col * 1.2;
        group.add(led);
        this.leds.push(led);
      }
    }

    const sign = makeTextSprite('EDGE', {
      fontSize: 30,
      width: 256,
      height: 88,
      scale: [1.1, 0.38],
      color: '#7dd3fc',
      border: 'rgba(56,189,248,0.3)',
    });
    sign.position.set(0, 2.95, 0.3);
    group.add(sign);
  }

  buildCoffeeCorner() {
    const group = new THREE.Group();
    group.position.set(-9.6, 0, 7.4);
    group.rotation.y = 0.35;
    this.scene.add(group);

    const counter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.0), standard(0x122237, { roughness: 0.7 })));
    counter.position.y = 0.52;
    group.add(counter);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.09, 1.12), standard(0x1b314b, { metalness: 0.25 }));
    top.position.y = 1.08;
    group.add(top);

    const machine = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.48), standard(0x0a1522, { metalness: 0.4 })));
    machine.position.set(-0.55, 1.5, 0);
    group.add(machine);
    const machinePanel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.02), standard(0x38bdf8, { emissive: 0x0f766e, emissiveIntensity: 0.8 }));
    machinePanel.position.set(-0.55, 1.68, 0.255);
    group.add(machinePanel);

    for (let i = 0; i < 4; i += 1) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.14, 10), standard(i % 2 ? 0xe2e8f0 : 0xfbbf24));
      cup.position.set(0.45 + (i % 2) * 0.2, 1.2, -0.18 + Math.floor(i / 2) * 0.32);
      group.add(cup);
    }

    const stoolMaterial = standard(0x1e3a5f, { metalness: 0.2 });
    [-0.7, 0.7].forEach((x) => {
      const stool = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.12, 14), stoolMaterial));
      stool.position.set(x, 0.62, 1.15);
      group.add(stool);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 8), standard(0x0a1726));
      leg.position.set(x, 0.31, 1.15);
      group.add(leg);
    });

    const sign = makeTextSprite('COFFEE', {
      fontSize: 30,
      width: 256,
      height: 88,
      scale: [1.3, 0.42],
      color: '#fbbf24',
      border: 'rgba(251,191,36,0.35)',
    });
    sign.position.set(0, 2.1, 0.2);
    group.add(sign);
  }

  buildPantry() {
    const group = new THREE.Group(); group.position.set(9.2, 0, -7.6); this.scene.add(group);
    const halfW = 1.85; const halfD = 1.55; const wallHeight = 2.25; const wallThickness = 0.11;
    const wallMaterial = standard(0xf3ead9, { roughness: 0.9 }); const cabinetMaterial = standard(0xd9c7a7, { roughness: 0.78 });
    const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 - 0.14, halfD * 2 - 0.14), new THREE.MeshStandardMaterial({ color: 0xf0e6d4, roughness: 0.95 })); roomFloor.rotation.x = -Math.PI / 2; roomFloor.position.y = 0.008; roomFloor.receiveShadow = true; group.add(roomFloor);
    const doorWidth = 0.95; const segment = (halfW * 2 - doorWidth) / 2;
    const sign = makeTextSprite('RUANG PANTRY', { fontSize: 28, width: 360, height: 80, scale: [1.65, 0.37], color: '#0f766e', border: 'rgba(13,148,136,.3)', background: 'rgba(255,253,248,.88)' }); sign.position.set(0, wallHeight + 0.22, -halfD + 0.02); group.add(sign);
    // kulkas
    const fridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.72, 0.62), standard(0xe8edf0, { roughness: 0.45, metalness: 0.08 }))); fridge.position.set(-1.05, 0.86, -1.05); group.add(fridge);
    const fridgeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.72, 0.52), standard(0xd5dde2, { roughness: 0.4 })); fridgeDoor.position.set(-0.68, 1.14, -1.05); group.add(fridgeDoor);
    const handle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.045), standard(0x6b7280, { metalness: 0.3 }))); handle.position.set(-0.65, 1.22, -0.78); group.add(handle);
    // dispenser air
    const dispenser = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.4), standard(0xdbe4e9, { roughness: 0.45 }))); dispenser.position.set(-1.15, 0.475, halfD - 0.5); group.add(dispenser);
    const bottle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.55, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.55, roughness: 0.15 }))); bottle.position.set(-1.15, 1.22, halfD - 0.5); group.add(bottle);
    const tap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.12), standard(0x0f766e, { roughness: 0.4 }))); tap.position.set(-1.15, 0.65, halfD - 0.28); group.add(tap);
    // coffee machine
    const machine = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.48), standard(0x374151, { roughness: 0.42, metalness: 0.2 }))); machine.position.set(0.72, 0.29, -1.08); group.add(machine);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.02), standard(0x0f766e, { emissive: 0x0f766e, emissiveIntensity: 0.45 })); panel.position.set(0.72, 0.43, -0.83); group.add(panel);
    const spout = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), standard(0x111827))); spout.position.set(0.72, 0.18, -0.78); group.add(spout);
    // meja bartender
    const table = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.7, 0.72), cabinetMaterial)); table.position.set(0.55, 0.35, halfD - 0.55); group.add(table);
    const top = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.88), standard(0xefe4d1, { roughness: 0.72 }))); top.position.set(0.55, 0.74, halfD - 0.55); group.add(top);
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.34), standard(0x9aa8b2, { metalness: 0.35, roughness: 0.4 })); sink.position.set(0.85, 0.79, halfD - 0.55); group.add(sink);
  }

  buildBreakRoom() {
    const group = new THREE.Group();
    group.position.set(5.8, 0, 7.0);
    this.scene.add(group);

    const halfW = 4.4;
    const halfD = 1.8;
    const wallHeight = 2.35;
    const wallThickness = 0.12;
    const wallMaterial = standard(0xf3ead9, { roughness: 0.9 });
    const trim = standard(0xc9b79d, { roughness: 0.8 });

    // lantai terpisah + sedikit batas agar terlihat sebagai ruang tersendiri
    const roomFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 2 - 0.16, halfD * 2 - 0.16),
      new THREE.MeshStandardMaterial({ color: 0xeadfc9, roughness: 0.95 }),
    );
    roomFloor.rotation.x = -Math.PI / 2;
    roomFloor.position.y = 0.008;
    roomFloor.receiveShadow = true;
    group.add(roomFloor);
    const partitionMaterial = standard(0xd9c7a7, { roughness: 0.82 });
    const partitionHeight = 0.55;
    const partition = (w, d, x, z) => {
      const piece = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, partitionHeight, d), partitionMaterial));
      piece.position.set(x, partitionHeight / 2, z);
      group.add(piece);
    };
    partition(halfW * 2, 0.07, 0, -halfD);
    partition(halfW * 2, 0.07, 0, halfD);
    partition(0.07, halfD * 2, -halfW, 0);
    partition(0.07, halfD * 2, halfW, 0);

    // pintu masuk di dinding belakang, menghadap ruangan utama (+z)
    const doorWidth = 1.05;
    const backSegment = (halfW * 2 - doorWidth) / 2;
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, 0.025, 0.22), trim);
    threshold.position.set(0, 0.014, -halfD + 0.08);
    group.add(threshold);

    const sign = makeTextSprite('RUANG SANTAI · KAPASITAS 10', {
      fontSize: 28,
      width: 420,
      height: 84,
      scale: [3.1, 0.37],
      color: '#0f766e',
      border: 'rgba(13,148,136,.3)',
      background: 'rgba(255,253,248,.88)',
    });
    sign.position.set(0, wallHeight + 0.25, -halfD + 0.02);
    group.add(sign);

    // TV dinding di dalam ruang santai
    const tvFrame = addShadow(new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.92, 0.1),
      standard(0x1f2937, { roughness: 0.35, metalness: 0.2 }),
    ));
    tvFrame.position.set(0, 1.45, halfD - 0.04);
    group.add(tvFrame);
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.76),
      new THREE.MeshBasicMaterial({
        map: makeScreenTexture('#0f766e'),
        toneMapped: false,
      }),
    );
    tvScreen.position.set(0, 1.45, halfD - 0.095);
    tvScreen.rotation.y = Math.PI;
    group.add(tvScreen);

    // sofa: total kapasitas 10 orang
    const sofaMaterial = standard(0x8c6f5a, { roughness: 0.82 });
    const cushionMaterial = standard(0xcbb596, { roughness: 0.9 });
    const makeSofa = (x, z, rotY = 0, seats = 2) => {
      const sofa = new THREE.Group(); sofa.position.set(x, 0, z); sofa.rotation.y = rotY; group.add(sofa);
      const width = seats === 3 ? 2.55 : 2.05;
      const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(width, 0.34, 0.78), sofaMaterial)); base.position.set(0, 0.31, -0.48); sofa.add(base);
      const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, 0.16), sofaMaterial)); back.position.set(0, 0.68, -0.82); sofa.add(back);
      [-1, 1].forEach((side) => { const arm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.82), sofaMaterial)); arm.position.set(side * (width / 2 + 0.09), 0.45, -0.48); sofa.add(arm); });
      const cushionWidth = (width - 0.16) / seats;
      for (let i = 0; i < seats; i += 1) {
        const x = -width / 2 + 0.08 + cushionWidth * (i + 0.5);
        const cushion = addShadow(new THREE.Mesh(new THREE.BoxGeometry(cushionWidth - 0.05, 0.14, 0.56), cushionMaterial)); cushion.position.set(x, 0.54, -0.42); sofa.add(cushion);
        const backCushion = addShadow(new THREE.Mesh(new THREE.BoxGeometry(cushionWidth - 0.08, 0.38, 0.12), cushionMaterial)); backCushion.position.set(x, 0.77, -0.7); sofa.add(backCushion);
      }
    };
    makeSofa(-2.15, 0.45, 0, 3); makeSofa(2.15, 0.45, 0, 3); makeSofa(-2.85, -1.0, Math.PI / 2, 2); makeSofa(2.85, -1.0, -Math.PI / 2, 2);

    // meja taman kecil di depan sofa
    const tableMaterial = standard(0x8b6f47, { metalness: 0.1, roughness: 0.62 });
    const tableBase = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.38, 12), tableMaterial));
    tableBase.position.set(0, 0.19, halfD - 0.68);
    group.add(tableBase);
    const tableTop = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 32), tableMaterial));
    tableTop.position.set(0, 0.45, halfD - 0.68);
    group.add(tableTop);

    this.createPlant(-1.55, 1.1, 0.55, group);
  }

  buildAtmosphere() {
    const count = 170;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 23;
      positions[i * 3 + 1] = 0.4 + Math.random() * 5.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 17;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.035,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dust = new THREE.Points(geometry, material);
    this.scene.add(this.dust);
  }

  setData(data) {
    if (!data || !Array.isArray(data.agents)) return;
    this.data = data;
    for (const agentData of data.agents) {
      const entity = this.entities.get(agentData.id);
      if (!entity) continue;
      entity.agentData = agentData;
      entity.status = agentData.status;
      const color = STATUS_COLORS[agentData.status] || STATUS_COLORS.idle;
      entity.ring.material.color.setHex(color);
      entity.beacon.material.color.setHex(color);
      entity.floorPad.material.color.set(agentData.accent);
      entity.screenMaterial.emissiveIntensity = agentData.status === 'working' ? 0.55 : 0.24;
      entity.screenMaterial.color.set(agentData.status === 'blocked' ? '#7f1d1d' : '#ffffff');
      drawLabel(entity.labelCanvas, {
        name: agentData.name,
        role: agentData.role,
        accent: agentData.accent,
        status: agentData.status,
        statusLabel: agentData.statusLabel,
      });
      entity.labelTexture.needsUpdate = true;
    }
    if (this.selected) {
      const selected = data.agents.find((agent) => agent.id === this.selected);
      if (selected) this.onSelect?.(selected);
    }
  }

  selectAgent(id) {
    if (!this.entities.has(id)) return;
    this.selected = id;
    for (const [entityId, entity] of this.entities) {
      entity.outerRing.material.opacity = entityId === id ? 0.85 : 0;
    }
    const agentData = this.data?.agents.find((agent) => agent.id === id) || this.entities.get(id).agentData;
    if (agentData) this.onSelect?.(agentData);
  }

  focusAgent(id) {
    const entity = this.entities.get(id);
    if (!entity) return;
    const world = new THREE.Vector3();
    entity.root.getWorldPosition(world);
    this.targetGoal = new THREE.Vector3(world.x, 1.15, world.z);
    this.cameraGoal = new THREE.Vector3(world.x + 7.5, 9.5, world.z + 8.5);
    this.selectAgent(id);
  }

  resetView() {
    this.targetGoal = new THREE.Vector3(0, 1.1, 0);
    this.cameraGoal = new THREE.Vector3(15, 16, 18);
    this.selected = null;
    for (const entity of this.entities.values()) entity.outerRing.material.opacity = 0;
  }

  bindEvents() {
    this.handleResize = () => this.resize();
    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);

    this.handlePointerMove = (event) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickables, false);
      const id = hits[0]?.object.userData.agentId || null;
      if (id !== this.hovered) {
        this.hovered = id;
        this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      }
    };

    this.handlePointerDown = (event) => {
      this.pointerDown = { x: event.clientX, y: event.clientY };
    };

    this.handlePointerUp = (event) => {
      if (!this.pointerDown) return;
      const moved =
        Math.abs(event.clientX - this.pointerDown.x) +
        Math.abs(event.clientY - this.pointerDown.y);
      this.pointerDown = null;
      if (moved > 8) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickables, false);
      const id = hits[0]?.object.userData.agentId;
      if (id) this.selectAgent(id);
    };

    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  resize() {
    const width = this.container.clientWidth || 900;
    const height = this.container.clientHeight || 620;
    const aspect = width / height;
    const frustum = width < 720 ? 27 : 23;
    this.camera.left = (-frustum * aspect) / 2;
    this.camera.right = (frustum * aspect) / 2;
    this.camera.top = frustum / 2;
    this.camera.bottom = -frustum / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  updateIdleRoam(entity, delta, time, status) {
    const home = entity.homePosition;
    const roam = entity.roam;
    if (!home || !roam) return;

    if (status !== 'idle') {
      roam.mode = 'seated';
      roam.timer = 3 + Math.random() * 3;
      entity.root.position.x = home.x;
      entity.root.position.z = home.z;
      entity.root.rotation.y = entity.homeRotation || 0;
      return;
    }

    const moveToward = (from, to, progress) => {
      const eased = progress * progress * (3 - 2 * progress);
      const desired = new THREE.Vector3().lerpVectors(from, to, eased);
      const current = entity.root.position;
      // slide around agent desks; never apply a position inside a table obstacle
      const candidates = [
        { x: desired.x, z: desired.z },
        { x: desired.x, z: current.z },
        { x: current.x, z: desired.z },
        { x: current.x, z: current.z },
      ];
      const safe = candidates.find((candidate) => !isBlockedByAgentTable(candidate.x, candidate.z) && !isBlockedByWalls(candidate.x, candidate.z)) || { x: current.x, z: current.z };
      entity.root.position.x = safe.x;
      entity.root.position.z = safe.z;
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
        entity.root.rotation.y = Math.atan2(dx, dz);
      }
    };

    if (roam.mode === 'walking-out' || roam.mode === 'walking-back') {
      roam.progress = Math.min(1, roam.progress + delta / Math.max(0.1, roam.duration));
      moveToward(roam.from, roam.to, roam.progress);
      if (roam.progress >= 1) {
        if ((roam.routeIndex || 0) < (roam.route?.length || 1) - 1) {
          roam.routeIndex = (roam.routeIndex || 0) + 1;
          roam.from = roam.to.clone();
          roam.to = roam.route[roam.routeIndex].clone();
          roam.progress = 0;
          roam.duration = Math.max(0.35, roam.from.distanceTo(roam.to) / 1.15);
        } else if (roam.mode === 'walking-out') {
          roam.mode = 'visiting';
          roam.timer = 2.2 + Math.random() * 2.8;
        } else {
          roam.mode = 'seated';
          roam.timer = 4 + Math.random() * 6;
          entity.root.position.x = home.x;
          entity.root.position.z = home.z;
          entity.root.rotation.y = entity.homeRotation || 0;
        }
      }
      return;
    }

    roam.timer -= delta;

    if (roam.mode === 'visiting') {
      entity.root.rotation.y += Math.sin(time * 0.9 + entity.phase) * 0.0015;
      if (roam.timer <= 0) {
        roam.mode = 'walking-back';
        roam.from = entity.root.position.clone();
        roam.route = routeWithDoors(roam.from, home.clone())
          .map((point) => new THREE.Vector3(point.x, home.y, point.z));
        roam.routeIndex = 0;
        roam.to = roam.route[0].clone();
        roam.progress = 0;
        roam.duration = Math.max(1.2, roam.from.distanceTo(roam.to) / 0.75);
      }
      return;
    }

    // seated
    entity.root.position.x = home.x;
    entity.root.position.z = home.z;
    entity.root.rotation.y = entity.homeRotation || 0;
    if (roam.timer <= 0) {
      const spot = ROAM_SPOTS[(roam.count + Math.floor(entity.phase)) % ROAM_SPOTS.length];
      roam.count += 1;
      roam.mode = 'walking-out';
      roam.from = entity.root.position.clone();
      roam.route = routeWithDoors(roam.from, new THREE.Vector3(spot.x, home.y, spot.z))
        .map((point) => new THREE.Vector3(point.x, home.y, point.z));
      roam.routeIndex = 0;
      roam.to = roam.route[0].clone();
      roam.progress = 0;
      roam.duration = Math.max(1.4, roam.from.distanceTo(roam.to) / 0.78);
    }
  }

  animate() {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(() => this.animate());
    this.timer.update();
    const delta = Math.min(this.timer.getDelta(), 0.05);
    const time = this.timer.getElapsed();

    for (const entity of this.entities.values()) {
      const status = entity.status || 'idle';
      const phase = entity.phase;

      const walking =
        status === 'idle' &&
        entity.roam &&
        (entity.roam.mode === 'walking-out' || entity.roam.mode === 'walking-back');
      const visiting = status === 'idle' && entity.roam?.mode === 'visiting';

      this.updateIdleRoam(entity, delta, time, status);

      const bob = status === 'working' ? Math.sin(time * 3.2 + phase) * 0.02 : Math.sin(time * 1.6 + phase) * 0.012;
      const step = walking ? Math.abs(Math.sin(time * 8.5 + phase)) * 0.028 : 0;
      entity.root.position.y = bob + step;
      entity.head.rotation.y = Math.sin(time * 0.8 + phase) * 0.18;
      entity.head.rotation.x = Math.sin(time * 0.55 + phase) * 0.06;
      entity.body.rotation.z = walking ? Math.sin(time * 8.5 + phase) * 0.025 : 0;
      entity.body.rotation.y = visiting ? Math.sin(time * 1.1 + phase) * 0.035 : 0;

      const typing = status === 'working' ? 1.0 : status === 'review' ? 0.35 : 0;
      const swing = status === 'working' ? Math.sin(time * 9 + phase) * 0.28 : 0;
      const walkSwing = walking ? Math.sin(time * 8.5 + phase) * 0.32 : 0;
      entity.armL.rotation.x += (typing + swing + walkSwing - entity.armL.rotation.x) * Math.min(1, delta * 8);
      entity.armR.rotation.x += (typing - swing - walkSwing - entity.armR.rotation.x) * Math.min(1, delta * 8);
      entity.armL.rotation.z = 0.08 + (status === 'idle' && !walking ? Math.sin(time * 1.2 + phase) * 0.03 : 0);
      entity.armR.rotation.z = -0.08 - (status === 'idle' && !walking ? Math.sin(time * 1.2 + phase) * 0.03 : 0);

      if (status === 'blocked') {
        const homeX = entity.homePosition?.x || 0;
        entity.root.position.x = homeX + Math.sin(time * 16 + phase) * 0.025;
        entity.armL.rotation.z = 0.45;
        entity.armR.rotation.z = -0.45;
      }

      const pulse = 1 + Math.sin(time * 3.4 + phase) * 0.07;
      entity.ring.scale.setScalar(pulse);
      entity.ring.material.opacity = status === 'blocked' ? 0.55 + Math.sin(time * 5) * 0.2 : 0.7;
      entity.beacon.scale.setScalar(status === 'working' ? 0.8 + Math.sin(time * 4 + phase) * 0.2 : 1);
      entity.beacon.position.y = 3.0 + Math.sin(time * 1.8 + phase) * 0.05;

      if (entity.screenMaterial) {
        entity.screenMaterial.emissiveIntensity =
          status === 'working' ? 0.55 + Math.sin(time * 2.4 + phase) * 0.12 : 0.24;
      }
      if (entity.labelSprite) {
        entity.labelSprite.position.y = 2.58 + Math.sin(time * 1.4 + phase) * 0.03;
      }
      if (entity.outerRing.material.opacity > 0) {
        entity.outerRing.rotation.z = time * 0.8;
        entity.outerRing.material.opacity = 0.6 + Math.sin(time * 3) * 0.25;
      }
    }

    if (this.hologram) {
      this.hologram.rotation.y = time * 0.35;
      this.holoCore.rotation.x = time * 0.8;
      this.holoCore.rotation.y = time * 0.5;
      this.holoRingA.rotation.z = time * 0.55;
      this.holoRingB.rotation.z = -time * 0.42;
    }

    if (this.dust) {
      this.dust.rotation.y = time * 0.018;
      this.dust.position.y = Math.sin(time * 0.25) * 0.12;
    }

    for (const led of this.leds) {
      const phase = led.userData.phase || 0;
      led.visible = Math.sin(time * 2.2 + phase) > -0.2;
    }

    if (this.cameraGoal && this.targetGoal) {
      this.camera.position.lerp(this.cameraGoal, Math.min(1, delta * 2.2));
      this.controls.target.lerp(this.targetGoal, Math.min(1, delta * 2.2));
      if (this.camera.position.distanceTo(this.cameraGoal) < 0.05) {
        this.cameraGoal = null;
        this.targetGoal = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
