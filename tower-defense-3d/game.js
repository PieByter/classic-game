(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;
  const BEST_WAVE_KEY = "classicGame.towerDefense.bestWave";

  // ---------------------------------------------------------------------------
  // Konfigurasi
  // ---------------------------------------------------------------------------

  const TOWER_TYPES = {
    laser: {
      name: "LASER", cost: 50, range: 8, dmg: 7, rate: 0.35, color: 0x5ee7ff,
      desc: "Cepat · target tunggal"
    },
    cannon: {
      name: "CANNON", cost: 80, range: 6.5, dmg: 16, rate: 1.15, aoe: 2.4, color: 0xffd166,
      desc: "Lambat · damage area"
    },
    slow: {
      name: "SLOW", cost: 60, range: 7, dmg: 3, rate: 0.8, slow: 0.45, slowDur: 1.6, color: 0xb388ff,
      desc: "Pelambat · damage kecil"
    }
  };

  const ENEMY_TYPES = {
    runner: { name: "RUNNER", hp: 26, speed: 10, reward: 8, color: 0xff5c6c, scale: 1 },
    tank: { name: "TANK", hp: 100, speed: 6, reward: 20, color: 0xff8c42, scale: 1.5 },
    swarm: { name: "SWARM", hp: 12, speed: 12, reward: 3, color: 0x4fffb0, scale: 0.7 },
    boss: { name: "BOSS", hp: 700, speed: 4.5, reward: 100, color: 0xb388ff, scale: 2.4 }
  };

  const WAVES = [
    [{ type: "runner", count: 6, gap: 0.9 }],
    [{ type: "runner", count: 8, gap: 0.8 }],
    [{ type: "runner", count: 6, gap: 0.8 }, { type: "swarm", count: 5, gap: 0.4 }],
    [{ type: "tank", count: 2, gap: 2.2 }, { type: "runner", count: 5, gap: 0.8 }],
    [{ type: "swarm", count: 10, gap: 0.32 }, { type: "tank", count: 2, gap: 2 }],
    [{ type: "runner", count: 10, gap: 0.6 }, { type: "tank", count: 2, gap: 2 }],
    [{ type: "tank", count: 4, gap: 1.8 }, { type: "swarm", count: 8, gap: 0.32 }],
    [{ type: "runner", count: 12, gap: 0.5 }, { type: "tank", count: 3, gap: 1.8 }],
    [{ type: "tank", count: 5, gap: 1.6 }, { type: "swarm", count: 10, gap: 0.3 }, { type: "runner", count: 8, gap: 0.6 }],
    [{ type: "boss", count: 1, gap: 1 }, { type: "swarm", count: 12, gap: 0.25 }, { type: "tank", count: 3, gap: 1.5 }]
  ];

  const WAYPOINTS = [
    { x: -36, z: 15 },
    { x: 32, z: 15 },
    { x: 32, z: 3 },
    { x: -32, z: 3 },
    { x: -32, z: -9 },
    { x: 32, z: -9 },
    { x: 32, z: -21 },
    { x: 0, z: -21 }
  ];

  const PATH_HALF = 2.3;
  const CELL = 6;
  const COLS = 10;
  const ROWS = 8;
  const GRID_X0 = -27;
  const GRID_Z0 = -21;
  const BUILD_CLEAR = 4.0;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  let shell;
  let renderer;
  let scene;
  let camera;
  let raycaster;
  let groundPlane;
  let coreGroup;
  let portalGroup;
  let marker;
  let rangeRing;
  let rangeMat;
  let markerMat;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;
  let hudClock = 0;
  let speedMult = 1;

  let lives = 20;
  let credits = 150;
  let wave = 0;
  let clearedWave = 0;
  let bestWave = num(BEST_WAVE_KEY, 0);
  let waveActive = false;
  let waveTime = 0;
  let spawnCursor = 0;
  let waveSpawns = [];

  let towers = [];
  const towerMap = new Map();
  let enemies = [];
  let projectiles = [];
  let effects = [];

  let selectedCell = null;
  let selectedTower = null;
  let pendingType = null;

  let badgeEl;
  let buildEl;
  let infoEl;
  let infoTextEl;
  let upgradeBtn;
  let sellBtn;
  let waveBtn;
  let speedBtn;
  let lastLaserSound = 0;

  const keys = Object.create(null);

  const SEGMENTS = [];
  let PATH_LENGTH = 0;
  for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
    const a = WAYPOINTS[i];
    const b = WAYPOINTS[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    SEGMENTS.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z, len, start: PATH_LENGTH });
    PATH_LENGTH += len;
  }

  const CORE = WAYPOINTS[WAYPOINTS.length - 1];

  // ---------------------------------------------------------------------------
  // Shell
  // ---------------------------------------------------------------------------

  shell = Arcade.createShell({
    game: "towerDefense",
    brand: "TOWER<span>DEFENSE</span>",
    title: "TOWER DEFENSE 3D",
    footer: "TOWER DEFENSE 3D · STRATEGI / 09",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd> pilih menara · klik petak untuk membangun · <kbd>Space</kbd> mulai gelombang",
    stats: [
      { key: "lives", label: "NYAWA", value: "20", className: "accent-cyan" },
      { key: "credits", label: "KREDIT", value: "150", className: "accent-gold" },
      { key: "wave", label: "GELOMBANG", value: "0/10" },
      { key: "best", label: "REKOR", value: String(bestWave) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  if (!window.THREE) {
    shell.showOverlay({
      mode: "error",
      eyebrow: "ERROR",
      title: "THREE.JS TIDAK DITEMUKAN",
      text: "Pastikan file shared/vendor/three.min.js tersedia.",
      button: "KEMBALI",
      onClick: () => { window.location.href = "../index.html"; }
    });
    return;
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas: shell.canvas, antialias: true, powerPreference: "high-performance" });
  } catch (error) {
    shell.showOverlay({
      mode: "error",
      eyebrow: "WEBGL",
      title: "WEBGL TIDAK TERSEDIA",
      text: "Browser ini tidak bisa menjalankan game 3D. Coba browser lain atau aktifkan akselerasi hardware.",
      button: "KEMBALI",
      onClick: () => { window.location.href = "../index.html"; }
    });
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03070c);
  scene.fog = new THREE.FogExp2(0x03070c, 0.0045);

  camera = new THREE.PerspectiveCamera(48, 1, 0.1, 300);
  camera.position.set(0, 66, 34);
  camera.lookAt(0, 0, -2);

  raycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // ---------------------------------------------------------------------------
  // Material dan geometri bersama
  // ---------------------------------------------------------------------------

  const MAT = {
    ground: new THREE.MeshStandardMaterial({ color: 0x040a10, roughness: 1 }),
    path: new THREE.MeshStandardMaterial({ color: 0x0b1a24, roughness: 0.85, metalness: 0.1 }),
    pathEdge: new THREE.MeshBasicMaterial({ color: 0x2c7f92 }),
    dash: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x081420, roughness: 0.8, metalness: 0.2 }),
    cyan: new THREE.MeshBasicMaterial({ color: 0x5ee7ff }),
    pink: new THREE.MeshBasicMaterial({ color: 0xff5bd8 }),
    gold: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    purple: new THREE.MeshBasicMaterial({ color: 0xb388ff }),
    red: new THREE.MeshBasicMaterial({ color: 0xff5c6c }),
    mint: new THREE.MeshBasicMaterial({ color: 0x4fffb0 }),
    core: new THREE.MeshStandardMaterial({ color: 0x0d4a52, emissive: 0x26c6d8, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.4 }),
    enemy: new THREE.MeshStandardMaterial({ color: 0x5a1220, emissive: 0xff3355, emissiveIntensity: 0.55, roughness: 0.6, metalness: 0.2 }),
    tank: new THREE.MeshStandardMaterial({ color: 0x4a2a08, emissive: 0xff8c42, emissiveIntensity: 0.45, roughness: 0.6, metalness: 0.2 }),
    swarm: new THREE.MeshStandardMaterial({ color: 0x0f4a34, emissive: 0x4fffb0, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.2 }),
    boss: new THREE.MeshStandardMaterial({ color: 0x241238, emissive: 0x7a3ab8, emissiveIntensity: 1, roughness: 0.4, metalness: 0.3 })
  };

  const GEO = {
    runner: new THREE.BoxGeometry(1.15, 1.5, 1.15),
    tank: new THREE.BoxGeometry(1.95, 1.8, 1.95),
    swarm: new THREE.SphereGeometry(0.58, 10, 8),
    boss: new THREE.OctahedronGeometry(1.75, 0),
    towerBase: new THREE.CylinderGeometry(1.05, 1.25, 0.5, 10),
    laserBody: new THREE.CylinderGeometry(0.55, 0.7, 1.5, 8),
    laserBarrel: new THREE.BoxGeometry(0.28, 0.28, 1.5),
    cannonBody: new THREE.SphereGeometry(0.85, 10, 8),
    cannonBarrel: new THREE.CylinderGeometry(0.24, 0.32, 1.5, 8),
    slowCrystal: new THREE.OctahedronGeometry(0.75, 0),
    levelRing: new THREE.TorusGeometry(0.95, 0.07, 8, 20),
    spike: new THREE.ConeGeometry(0.14, 0.55, 5)
  };

  const HEALTH = {
    bg: new THREE.SpriteMaterial({ color: 0x12060a, transparent: true, opacity: 0.85, depthTest: false })
  };

  // ---------------------------------------------------------------------------
  // HUD tambahan
  // ---------------------------------------------------------------------------

  badgeEl = document.createElement("div");
  badgeEl.className = "td-badge";
  badgeEl.textContent = "GELOMBANG 1 · RUNNER ×6";
  shell.ui.appendChild(badgeEl);

  speedBtn = document.createElement("button");
  speedBtn.type = "button";
  speedBtn.className = "td-speed";
  speedBtn.textContent = "1×";
  speedBtn.title = "Kecepatan permainan";
  speedBtn.addEventListener("click", () => {
    speedMult = speedMult === 1 ? 2 : 1;
    speedBtn.textContent = `${speedMult}×`;
    speedBtn.classList.toggle("fast", speedMult === 2);
    shell.toast(`KECEPATAN ${speedMult}×`, 900);
    speedBtn.blur();
  });
  shell.ui.appendChild(speedBtn);

  buildEl = document.createElement("div");
  buildEl.className = "td-build";
  buildEl.innerHTML = `
    <button type="button" class="laser" data-type="laser"><kbd>1</kbd><b>LASER</b><span>50</span></button>
    <button type="button" class="cannon" data-type="cannon"><kbd>2</kbd><b>CANNON</b><span>80</span></button>
    <button type="button" class="slow" data-type="slow"><kbd>3</kbd><b>SLOW</b><span>60</span></button>
  `;
  shell.ui.appendChild(buildEl);

  infoEl = document.createElement("div");
  infoEl.className = "td-info";
  infoEl.innerHTML = `
    <div class="td-info-text"><b></b><span></span></div>
    <button type="button" data-role="upgrade">UPGRADE</button>
    <button type="button" data-role="sell">JUAL</button>
  `;
  shell.ui.appendChild(infoEl);
  infoTextEl = infoEl.querySelector(".td-info-text");
  upgradeBtn = infoEl.querySelector('[data-role="upgrade"]');
  sellBtn = infoEl.querySelector('[data-role="sell"]');

  waveBtn = document.createElement("button");
  waveBtn.type = "button";
  waveBtn.className = "td-wave";
  waveBtn.textContent = "GELOMBANG 1 ▸";
  shell.ui.appendChild(waveBtn);

  const hintEl = document.createElement("div");
  hintEl.className = "td-hint";
  hintEl.textContent = "TAP PETAK UNTUK MEMBANGUN · 1/2/3 PILIH MENARA · SPACE MULAI GELOMBANG · U UPGRADE · X JUAL";
  shell.ui.appendChild(hintEl);

  // ---------------------------------------------------------------------------
  // Dunia
  // ---------------------------------------------------------------------------

  function buildWorld() {
    const hemi = new THREE.HemisphereLight(0x8fd8ff, 0x07131a, 1.4);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(0xcfeaff, 1.7);
    moon.position.set(30, 70, 30);
    scene.add(moon);
    const warm = new THREE.DirectionalLight(0xff9c5a, 0.45);
    warm.position.set(-40, 30, -40);
    scene.add(warm);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), MAT.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    scene.add(ground);

    // Grid petak bangunan
    const gridPts = [];
    for (let c = 0; c <= COLS; c += 1) {
      const x = -30 + c * CELL;
      gridPts.push(x, 0.005, -24, x, 0.005, 24);
    }
    for (let r = 0; r <= ROWS; r += 1) {
      const z = -24 + r * CELL;
      gridPts.push(-30, 0.005, z, 30, 0.005, z);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridPts, 3));
    const grid = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x123a44, transparent: true, opacity: 0.55 }));
    scene.add(grid);

    // Jalur
    for (const seg of SEGMENTS) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const angle = -Math.atan2(dz, dx);
      const road = new THREE.Mesh(new THREE.BoxGeometry(seg.len, 0.12, PATH_HALF * 2), MAT.path);
      road.position.set((seg.x1 + seg.x2) / 2, 0.02, (seg.z1 + seg.z2) / 2);
      road.rotation.y = angle;
      scene.add(road);

      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(seg.len, 0.06, 0.18), MAT.pathEdge);
        const nx = Math.sin(angle) * 0;
        const offsetX = Math.cos(angle + Math.PI / 2) * PATH_HALF * side;
        const offsetZ = -Math.sin(angle + Math.PI / 2) * PATH_HALF * side;
        edge.position.set((seg.x1 + seg.x2) / 2 + offsetX + nx, 0.1, (seg.z1 + seg.z2) / 2 + offsetZ);
        edge.rotation.y = angle;
        scene.add(edge);
      }
    }

    // Dashes tengah jalur
    for (let d = 2; d < PATH_LENGTH; d += 3.4) {
      const p = posAt(d);
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), MAT.dash);
      dash.position.set(p.x, 0.1, p.z);
      dash.rotation.y = p.angle - Math.PI / 2;
      scene.add(dash);
    }

    // Portal spawn
    portalGroup = new THREE.Group();
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 26), MAT.pink);
    ringA.rotation.y = Math.PI / 2;
    portalGroup.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 8, 24), MAT.purple);
    ringB.rotation.y = Math.PI / 2;
    portalGroup.add(ringB);
    const portalLight = new THREE.PointLight(0xff5bd8, 1.6, 22, 2);
    portalLight.position.set(0, 2.2, 0);
    portalGroup.add(portalLight);
    portalGroup.position.set(WAYPOINTS[0].x, 2.2, WAYPOINTS[0].z);
    scene.add(portalGroup);

    // Inti kota
    coreGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 0.6, 10), MAT.wall);
    base.position.y = 0.3;
    coreGroup.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.1, 8, 28), MAT.cyan);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.7;
    coreGroup.add(ring);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), MAT.core);
    crystal.position.y = 2.4;
    coreGroup.add(crystal);
    coreGroup.userData.crystal = crystal;
    coreGroup.userData.ring = ring;
    const coreLight = new THREE.PointLight(0x5ee7ff, 2, 26, 2);
    coreLight.position.y = 3;
    coreGroup.add(coreLight);
    coreGroup.position.set(CORE.x, 0, CORE.z);
    scene.add(coreGroup);

    buildCity();

    markerMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.7 });
    marker = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.06, 5.4), markerMat);
    marker.position.y = 0.08;
    marker.visible = false;
    scene.add(marker);

    rangeMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
    rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), rangeMat);
    rangeRing.rotation.x = -Math.PI / 2;
    rangeRing.visible = false;
    scene.add(rangeRing);

    const starGeo = new THREE.BufferGeometry();
    const stars = [];
    for (let i = 0; i < 320; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 160 + Math.random() * 70;
      stars.push(Math.cos(a) * r, 30 + Math.random() * 90, Math.sin(a) * r);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(stars, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9edfff, size: 0.7 })));
  }

  function buildCity() {
    for (let i = 0; i < 22; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (40 + Math.random() * 8);
      const z = -30 + Math.random() * 58;
      const w = 5 + Math.random() * 6;
      const d = 5 + Math.random() * 6;
      const h = 8 + Math.random() * 26;
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.wall);
      block.position.set(x, h / 2 - 0.3, z);
      scene.add(block);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.12, d + 0.2),
        i % 3 === 0 ? MAT.pink : i % 3 === 1 ? MAT.cyan : MAT.gold
      );
      cap.position.set(x, h - 0.25, z);
      scene.add(cap);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, h * 0.8, 0.14),
        i % 2 === 0 ? MAT.cyan : MAT.pink
      );
      strip.position.set(x - side * w / 2, h * 0.42, z + d / 2);
      scene.add(strip);
    }
  }

  // ---------------------------------------------------------------------------
  // Jalur
  // ---------------------------------------------------------------------------

  function posAt(dist) {
    let d = clamp(dist, 0, PATH_LENGTH - 0.0001);
    for (const seg of SEGMENTS) {
      if (d <= seg.len) {
        const t = d / seg.len;
        const x = lerp(seg.x1, seg.x2, t);
        const z = lerp(seg.z1, seg.z2, t);
        return { x, z, angle: Math.atan2(seg.x2 - seg.x1, seg.z2 - seg.z1) };
      }
      d -= seg.len;
    }
    const lastSeg = SEGMENTS[SEGMENTS.length - 1];
    return { x: lastSeg.x2, z: lastSeg.z2, angle: Math.atan2(lastSeg.x2 - lastSeg.x1, lastSeg.z2 - lastSeg.z1) };
  }

  function distToPath(x, z) {
    let best = Infinity;
    for (const seg of SEGMENTS) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const lenSq = dx * dx + dz * dz;
      let t = ((x - seg.x1) * dx + (z - seg.z1) * dz) / lenSq;
      t = clamp(t, 0, 1);
      const cx = seg.x1 + dx * t;
      const cz = seg.z1 + dz * t;
      best = Math.min(best, Math.hypot(x - cx, z - cz));
    }
    return best;
  }

  const CELLS = [];
  for (let col = 0; col < COLS; col += 1) {
    for (let row = 0; row < ROWS; row += 1) {
      const x = GRID_X0 + col * CELL;
      const z = GRID_Z0 + row * CELL;
      const valid = distToPath(x, z) >= BUILD_CLEAR;
      CELLS.push({ x, z, col, row, valid, key: `${x},${z}` });
    }
  }

  function cellKey(x, z) {
    return `${x},${z}`;
  }

  function nearestCell(wx, wz) {
    const col = Math.round((wx - GRID_X0) / CELL);
    const row = Math.round((wz - GRID_Z0) / CELL);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    const cell = CELLS[col * ROWS + row];
    if (!cell) return null;
    if (Math.abs(wx - cell.x) > CELL / 2 || Math.abs(wz - cell.z) > CELL / 2) return null;
    return cell;
  }

  // ---------------------------------------------------------------------------
  // Musuh
  // ---------------------------------------------------------------------------

  function makeHealthBar(width, y) {
    const bg = new THREE.Sprite(HEALTH.bg);
    bg.scale.set(width, 0.28, 1);
    bg.position.set(0, y, 0);
    const fillMat = new THREE.SpriteMaterial({ color: 0x4fffb0, transparent: true, opacity: 0.95, depthTest: false });
    const fill = new THREE.Sprite(fillMat);
    fill.center.set(0, 0.5);
    fill.position.set(-width / 2, y, 0.01);
    fill.scale.set(width, 0.2, 1);
    return { bg, fill, width, y };
  }

  function spawnEnemy(type) {
    const def = ENEMY_TYPES[type];
    const group = new THREE.Group();
    let body;
    if (type === "runner") {
      body = new THREE.Mesh(GEO.runner, MAT.enemy);
      body.position.y = 0.95;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.22, 1.19), MAT.red);
      trim.position.y = 1.55;
      group.add(trim);
    } else if (type === "tank") {
      body = new THREE.Mesh(GEO.tank, MAT.tank);
      body.position.y = 1.0;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.99, 0.24, 1.99), MAT.gold);
      trim.position.y = 1.85;
      group.add(trim);
    } else if (type === "swarm") {
      body = new THREE.Mesh(GEO.swarm, MAT.swarm);
      body.position.y = 0.62;
      const trim = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), MAT.mint);
      trim.scale.set(1, 0.3, 1);
      trim.position.y = 0.62;
      group.add(trim);
    } else {
      body = new THREE.Mesh(GEO.boss, MAT.boss);
      body.position.y = 2.2;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.14, 8, 22), MAT.purple);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 1.2;
      group.add(trim);
    }
    group.add(body);

    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(type === "boss" ? 1.9 : type === "tank" ? 1.3 : 0.85, 0.09, 6, 20),
      type === "runner" ? MAT.red : type === "tank" ? MAT.gold : type === "swarm" ? MAT.mint : MAT.purple
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.08;
    group.add(baseRing);

    const barWidth = type === "boss" ? 4.4 : type === "tank" ? 2.6 : type === "swarm" ? 1.4 : 1.9;
    const barY = type === "boss" ? 4.9 : type === "tank" ? 2.8 : type === "swarm" ? 1.7 : 2.4;
    const bar = makeHealthBar(barWidth, barY);
    group.add(bar.bg, bar.fill);

    const waveScale = 1 + (wave - 1) * 0.08;
    const hp = Math.round(def.hp * (type === "boss" ? 1 + (wave - 1) * 0.04 : waveScale));
    const enemy = {
      type, def, hp, maxHp: hp,
      speed: def.speed,
      reward: def.reward,
      dist: 0,
      slowTimer: 0,
      group,
      body,
      bar,
      dead: false,
      seed: Math.random() * 10
    };
    group.position.set(WAYPOINTS[0].x, 0, WAYPOINTS[0].z);
    scene.add(group);
    enemies.push(enemy);
    updateHealthBar(enemy);
  }

  function updateHealthBar(enemy) {
    const frac = clamp(enemy.hp / enemy.maxHp, 0, 1);
    enemy.bar.fill.scale.set(enemy.bar.width * frac, 0.2, 1);
    enemy.bar.fill.material.color.setHex(frac < 0.35 ? 0xff5c6c : frac < 0.65 ? 0xffd166 : 0x4fffb0);
  }

  function damageEnemy(enemy, amount) {
    if (enemy.dead) return;
    enemy.hp -= amount;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.dead = true;
      credits += enemy.reward;
      enemy.group.visible = false;
      shell.audio.tone(180 + Math.random() * 100, 0.04, "square", 0.008);
      if (enemy.type === "boss") {
        shell.audio.noise(0.4, 0.05, 400);
        shell.audio.sweep(620, 90, 0.5, "sawtooth", 0.05);
        shell.toast("BOSS DIHANCURKAN · +100 KREDIT", 1600);
      }
    } else {
      updateHealthBar(enemy);
    }
  }

  function removeDeadEnemies() {
    if (!enemies.some((e) => e.dead)) return;
    for (const enemy of enemies) {
      if (!enemy.dead) continue;
      scene.remove(enemy.group);
      enemy.bar.fill.material.dispose();
    }
    enemies = enemies.filter((e) => !e.dead);
  }

  function updateEnemies(dt) {
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      if (enemy.slowTimer > 0) enemy.slowTimer -= dt;
      const speed = enemy.speed * (enemy.slowTimer > 0 ? 0.45 : 1);
      enemy.dist += speed * dt;
      const p = posAt(enemy.dist);
      enemy.group.position.set(p.x, 0, p.z);
      enemy.group.rotation.y = p.angle;

      const bob = enemy.type === "swarm" ? Math.sin(elapsed * 7 + enemy.seed) * 0.12 : 0;
      const baseY = enemy.type === "boss" ? 2.2 : enemy.type === "tank" ? 1.0 : enemy.type === "swarm" ? 0.62 : 0.95;
      enemy.body.position.y = baseY + bob;

      if (enemy.dist >= PATH_LENGTH) {
        enemy.dead = true;
        enemy.group.visible = false;
        const loss = enemy.type === "boss" ? 5 : 1;
        lives = Math.max(0, lives - loss);
        shell.audio.noise(0.3, 0.04, 300);
        shell.toast(enemy.type === "boss" ? "BOSS MENEMBUS INTI · -5 NYAWA" : "MUSUH LOLOS · -1 NYAWA", 1300);
        if (lives <= 0) gameOver();
      }
    }
    removeDeadEnemies();
  }

  // ---------------------------------------------------------------------------
  // Menara
  // ---------------------------------------------------------------------------

  function towerStats(tower) {
    const def = TOWER_TYPES[tower.type];
    const boost = tower.level >= 2 ? 1.8 : 1;
    return {
      dmg: def.dmg * boost,
      range: def.range * (tower.level >= 2 ? 1.35 : 1),
      rate: def.rate * (tower.level >= 2 ? 0.9 : 1)
    };
  }

  function createTowerVisual(tower) {
    const def = TOWER_TYPES[tower.type];
    const group = new THREE.Group();

    const base = new THREE.Mesh(GEO.towerBase, MAT.wall);
    base.position.y = 0.25;
    group.add(base);

    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.06, 8, 22),
      new THREE.MeshBasicMaterial({ color: def.color })
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.y = 0.55;
    group.add(glow);

    if (tower.type === "laser") {
      const body = new THREE.Mesh(GEO.laserBody, MAT.cyan);
      body.position.y = 1.25;
      group.add(body);
      const barrel = new THREE.Mesh(GEO.laserBarrel, MAT.cyan);
      barrel.position.set(0, 1.7, 0.7);
      group.add(barrel);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), MAT.cyan);
      tip.position.set(0, 1.7, 1.5);
      group.add(tip);
    } else if (tower.type === "cannon") {
      const body = new THREE.Mesh(GEO.cannonBody, MAT.gold);
      body.position.y = 1.35;
      group.add(body);
      const barrel = new THREE.Mesh(GEO.cannonBarrel, MAT.wall);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 1.65, 0.8);
      group.add(barrel);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.18, 10), MAT.gold);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(0, 1.65, 1.55);
      group.add(tip);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.1, 8), MAT.purple);
      body.position.y = 1.05;
      group.add(body);
      const crystal = new THREE.Mesh(GEO.slowCrystal, MAT.purple);
      crystal.position.y = 2.15;
      group.add(crystal);
      group.userData.crystal = crystal;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 20), MAT.cyan);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.9;
      group.add(halo);
    }

    if (tower.level >= 2) {
      const ring = new THREE.Mesh(GEO.levelRing, MAT.gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.7;
      group.add(ring);
    }

    group.position.set(tower.x, 0.02, tower.z);
    scene.add(group);
    tower.group = group;
    tower.ringRef = glow;
  }

  function towerAt(cell) {
    return towerMap.get(cell.key) || null;
  }

  function buildTower(type, cell) {
    if (!cell || !cell.valid) return;
    if (towerMap.has(cell.key)) return;
    const def = TOWER_TYPES[type];
    if (credits < def.cost) {
      shell.toast("KREDIT TIDAK CUKUP", 1200);
      shell.audio.tone(160, 0.12, "square", 0.02);
      return;
    }
    credits -= def.cost;
    const tower = {
      type,
      x: cell.x,
      z: cell.z,
      cell,
      level: 1,
      cooldown: 0,
      totalSpent: def.cost,
      group: null,
      ringRef: null
    };
    createTowerVisual(tower);
    towers.push(tower);
    towerMap.set(cell.key, tower);
    shell.audio.tone(520, 0.08, "triangle", 0.03);
    shell.audio.tone(780, 0.1, "triangle", 0.025, 0.07);
    pendingType = type;
    selectTower(tower);
    refreshUi();
  }

  function selectTower(tower) {
    selectedTower = tower;
    selectedCell = null;
    marker.visible = true;
    marker.position.set(tower.x, 0.08, tower.z);
    markerMat.color.setHex(TOWER_TYPES[tower.type].color);
    const stats = towerStats(tower);
    showRange(tower.x, tower.z, stats.range, TOWER_TYPES[tower.type].color);
    refreshInfo();
    refreshBuildButtons();
  }

  function clearSelection() {
    selectedTower = null;
    selectedCell = null;
    marker.visible = false;
    rangeRing.visible = false;
    infoEl.classList.remove("show");
  }

  function showRange(x, z, range, color) {
    rangeRing.geometry.dispose();
    rangeRing.geometry = new THREE.RingGeometry(Math.max(0.2, range - 0.14), range, 54);
    rangeMat.color.setHex(color);
    rangeRing.position.set(x, 0.07, z);
    rangeRing.visible = true;
  }

  function refreshInfo() {
    if (!selectedTower) {
      infoEl.classList.remove("show");
      return;
    }
    const tower = selectedTower;
    const def = TOWER_TYPES[tower.type];
    const stats = towerStats(tower);
    const upgradeCost = Math.round(def.cost * 0.7);
    infoTextEl.querySelector("b").textContent = `${def.name} · LV ${tower.level}${tower.level >= 2 ? " MAX" : ""}`;
    infoTextEl.querySelector("span").textContent = `DMG ${stats.dmg.toFixed(0)} · JANGKAUAN ${stats.range.toFixed(1)} · ${def.desc}`;
    upgradeBtn.disabled = tower.level >= 2;
    upgradeBtn.textContent = tower.level >= 2 ? "MAX" : `UPGRADE ${upgradeCost}`;
    sellBtn.textContent = `JUAL ${Math.floor(tower.totalSpent * 0.7)}`;
    infoEl.classList.add("show");
  }

  function upgradeSelected() {
    if (!selectedTower) return;
    const tower = selectedTower;
    const def = TOWER_TYPES[tower.type];
    if (tower.level >= 2) {
      shell.toast("MENARA SUDAH LEVEL MAKSIMAL", 1100);
      return;
    }
    const cost = Math.round(def.cost * 0.7);
    if (credits < cost) {
      shell.toast("KREDIT TIDAK CUKUP UNTUK UPGRADE", 1200);
      return;
    }
    credits -= cost;
    tower.totalSpent += cost;
    tower.level = 2;
    const old = tower.group;
    scene.remove(old);
    createTowerVisual(tower);
    const stats = towerStats(tower);
    showRange(tower.x, tower.z, stats.range, def.color);
    markerMat.color.setHex(def.color);
    shell.audio.sweep(420, 980, 0.25, "triangle", 0.03);
    shell.toast(`${def.name} MENJADI LEVEL 2`, 1200);
    refreshInfo();
    refreshUi();
  }

  function sellSelected() {
    if (!selectedTower) return;
    const tower = selectedTower;
    const refund = Math.floor(tower.totalSpent * 0.7);
    credits += refund;
    scene.remove(tower.group);
    towers = towers.filter((t) => t !== tower);
    towerMap.delete(tower.cell.key);
    clearSelection();
    shell.audio.sweep(500, 200, 0.2, "sine", 0.025);
    shell.toast(`MENARA DIJUAL · +${refund} KREDIT`, 1200);
    refreshUi();
  }

  function updateTowers(dt) {
    for (const tower of towers) {
      tower.cooldown -= dt;
      if (tower.cooldown > 0) continue;
      const stats = towerStats(tower);

      let target = null;
      let bestDist = Infinity;
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        const d = Math.hypot(enemy.group.position.x - tower.x, enemy.group.position.z - tower.z);
        if (d <= stats.range && d < bestDist) {
          bestDist = d;
          target = enemy;
        }
      }
      if (!target) continue;

      tower.cooldown = stats.rate;
      fire(tower, target, stats);
    }
  }

  function towerMuzzle(tower) {
    return new THREE.Vector3(tower.x, 1.8, tower.z);
  }

  function fire(tower, target, stats) {
    const from = towerMuzzle(tower);
    const def = TOWER_TYPES[tower.type];

    if (tower.type === "cannon") {
      const geo = new THREE.SphereGeometry(0.28, 10, 8);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      mesh.position.copy(from);
      scene.add(mesh);
      projectiles.push({
        mesh,
        target,
        lastX: target.group.position.x,
        lastZ: target.group.position.z,
        speed: 26,
        dmg: stats.dmg,
        aoe: def.aoe,
        ttl: 3
      });
      shell.audio.tone(150, 0.08, "square", 0.02);
      return;
    }

    const color = tower.type === "laser" ? 0x5ee7ff : 0xb388ff;
    const to = new THREE.Vector3(target.group.position.x, target.type === "boss" ? 2 : 0.9, target.group.position.z);
    spawnBeam(from, to, color);
    damageEnemy(target, stats.dmg);
    if (tower.type === "slow") {
      target.slowTimer = Math.max(target.slowTimer, def.slowDur);
      enemySlowFlash(target);
    }
    const now = performance.now();
    if (now - lastLaserSound > 55) {
      lastLaserSound = now;
      shell.audio.tone(tower.type === "laser" ? 840 : 520, 0.04, "sawtooth", 0.008);
    }
  }

  function enemySlowFlash(enemy) {
    enemy.slowFlash = 0.35;
  }

  function spawnBeam(from, to, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    effects.push({ kind: "beam", line, mat, geo, ttl: 0.12, max: 0.12 });
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.ttl -= dt;
      let tx = p.lastX;
      let tz = p.lastZ;
      if (p.target && !p.target.dead) {
        tx = p.target.group.position.x;
        tz = p.target.group.position.z;
        p.lastX = tx;
        p.lastZ = tz;
      }
      const dx = tx - p.mesh.position.x;
      const dz = tz - p.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5 || p.ttl <= 0) {
        explode(p.mesh.position.x, p.mesh.position.z, p.dmg, p.aoe);
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        projectiles.splice(i, 1);
        continue;
      }
      const step = Math.min(dist, p.speed * dt);
      p.mesh.position.x += dx / dist * step;
      p.mesh.position.z += dz / dist * step;
    }
  }

  function explode(x, z, dmg, radius) {
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      if (Math.hypot(enemy.group.position.x - x, enemy.group.position.z - z) <= radius) {
        damageEnemy(enemy, dmg);
      }
    }
    const geo = new THREE.SphereGeometry(0.4, 12, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 });
    const ball = new THREE.Mesh(geo, mat);
    ball.position.set(x, 0.6, z);
    scene.add(ball);
    effects.push({ kind: "explosion", mesh: ball, geo, mat, ttl: 0.32, max: 0.32, radius });
    shell.audio.noise(0.16, 0.03, 700);
  }

  function updateEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const fx = effects[i];
      fx.ttl -= dt;
      if (fx.ttl <= 0) {
        if (fx.kind === "beam") {
          scene.remove(fx.line);
          fx.geo.dispose();
          fx.mat.dispose();
        } else if (fx.kind === "explosion") {
          scene.remove(fx.mesh);
          fx.geo.dispose();
          fx.mat.dispose();
        }
        effects.splice(i, 1);
        continue;
      }
      if (fx.kind === "beam") {
        fx.mat.opacity = Math.max(0, fx.ttl / fx.max);
      } else if (fx.kind === "explosion") {
        const t = 1 - fx.ttl / fx.max;
        const s = 1 + t * fx.radius;
        fx.mesh.scale.set(s, s * 0.65, s);
        fx.mat.opacity = Math.max(0, 0.8 - t);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Gelombang
  // ---------------------------------------------------------------------------

  function buildSpawns(waveIndex) {
    const list = [];
    let t = 0.8;
    for (const group of WAVES[waveIndex]) {
      for (let i = 0; i < group.count; i += 1) {
        list.push({ type: group.type, at: t });
        t += group.gap;
      }
      t += 0.9;
    }
    return list;
  }

  function startWave() {
    if (state !== "playing" || waveActive || wave >= WAVES.length) return;
    wave += 1;
    waveSpawns = buildSpawns(wave - 1);
    spawnCursor = 0;
    waveTime = 0;
    waveActive = true;
    waveBtn.classList.add("hidden");
    shell.audio.sweep(300, 900, 0.3, "square", 0.03);
    shell.toast(`GELOMBANG ${wave} DIMULAI`, 1400);
    refreshUi();
  }

  function completeWave() {
    waveActive = false;
    clearedWave = wave;
    if (wave > bestWave) {
      bestWave = wave;
      storeSet(BEST_WAVE_KEY, bestWave);
    }
    const bonus = 20 + wave * 8;
    credits += bonus;
    shell.audio.sweep(520, 1180, 0.35, "triangle", 0.035);
    shell.toast(`GELOMBANG ${wave} SELESAI · +${bonus} KREDIT`, 1800);
    if (wave >= WAVES.length) {
      winGame();
    } else {
      refreshUi();
    }
  }

  function updateWave(dt) {
    if (!waveActive) return;
    waveTime += dt;
    while (spawnCursor < waveSpawns.length && waveTime >= waveSpawns[spawnCursor].at) {
      spawnEnemy(waveSpawns[spawnCursor].type);
      spawnCursor += 1;
    }
    if (spawnCursor >= waveSpawns.length && enemies.length === 0) {
      completeWave();
    }
  }

  function remainingEnemies() {
    return Math.max(0, waveSpawns.length - spawnCursor) + enemies.length;
  }

  function nextWaveSummary() {
    if (wave >= WAVES.length) return "SEMUA GELOMBANG SELESAI";
    const parts = [];
    for (const group of WAVES[wave]) {
      parts.push(`${ENEMY_TYPES[group.type].name} ×${group.count}`);
    }
    return parts.join(" · ");
  }

  // ---------------------------------------------------------------------------
  // UI
  // ---------------------------------------------------------------------------

  function refreshBuildButtons() {
    buildEl.querySelectorAll("button").forEach((btn) => {
      const type = btn.dataset.type;
      btn.classList.toggle("active", pendingType === type);
      btn.disabled = credits < TOWER_TYPES[type].cost;
    });
  }

  function refreshUi() {
    shell.setStat("lives", lives);
    shell.setStat("credits", credits);
    shell.setStat("wave", `${wave}/${WAVES.length}`);
    shell.setStat("best", bestWave);
    if (waveActive) {
      const bossAlive = enemies.some((e) => !e.dead && e.type === "boss");
      badgeEl.textContent = bossAlive
        ? `BOSS · GELOMBANG ${wave} · ${remainingEnemies()} MUSUH TERSISA`
        : `GELOMBANG ${wave} · ${remainingEnemies()} MUSUH TERSISA`;
      badgeEl.classList.toggle("boss", bossAlive);
      waveBtn.classList.add("hidden");
    } else {
      badgeEl.textContent = wave >= WAVES.length
        ? "SEMUA GELOMBANG SELESAI"
        : `BERIKUTNYA · ${nextWaveSummary()}`;
      badgeEl.classList.remove("boss");
      if (state === "playing") {
        waveBtn.textContent = `GELOMBANG ${wave + 1} ▸`;
        waveBtn.classList.remove("hidden");
      } else {
        waveBtn.classList.add("hidden");
      }
    }
    refreshBuildButtons();
    if (selectedTower) refreshInfo();
  }

  function refreshHudOnly() {
    shell.setStat("lives", lives);
    shell.setStat("credits", credits);
    shell.setStat("wave", `${wave}/${WAVES.length}`);
    shell.setStat("best", bestWave);
  }

  // ---------------------------------------------------------------------------
  // Interaksi
  // ---------------------------------------------------------------------------

  function pointerGround(event) {
    const rect = shell.canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera({ x: nx, y: ny }, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return hit;
  }

  function handleGroundTap(world) {
    if (!world) {
      clearSelection();
      return;
    }
    const cell = nearestCell(world.x, world.z);
    if (!cell) {
      clearSelection();
      return;
    }

    const existing = towerAt(cell);
    if (existing) {
      selectTower(existing);
      return;
    }

    if (!cell.valid) {
      clearSelection();
      shell.toast("PETAK JALUR TIDAK BISA DIBANGUN", 1100);
      return;
    }

    if (pendingType) {
      buildTower(pendingType, cell);
      return;
    }

    selectedTower = null;
    selectedCell = cell;
    marker.visible = true;
    marker.position.set(cell.x, 0.08, cell.z);
    markerMat.color.setHex(0x5ee7ff);
    rangeRing.visible = false;
    infoEl.classList.remove("show");
    refreshBuildButtons();
    shell.toast("PILIH TIPE MENARA DI PANEL BAWAH", 1400);
  }

  shell.stage.addEventListener("pointerdown", (event) => {
    if (state !== "playing") return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (event.target.closest("button, .td-info, .td-build, .td-wave, .td-speed")) return;
    const world = pointerGround(event);
    handleGroundTap(world);
    event.preventDefault();
  });

  buildEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state !== "playing") return;
      const type = btn.dataset.type;
      if (selectedCell && selectedCell.valid && !towerAt(selectedCell)) {
        pendingType = type;
        buildTower(type, selectedCell);
      } else {
        pendingType = type;
        if (selectedTower) {
          selectedTower = null;
          marker.visible = false;
          rangeRing.visible = false;
          infoEl.classList.remove("show");
        }
        shell.toast(`${TOWER_TYPES[type].name} DIPILIH · TAP PETAK KOSONG`, 1300);
        refreshBuildButtons();
      }
      btn.blur();
    });
  });

  upgradeBtn.addEventListener("click", () => { upgradeSelected(); upgradeBtn.blur(); });
  sellBtn.addEventListener("click", () => { sellSelected(); sellBtn.blur(); });
  waveBtn.addEventListener("click", () => { startWave(); waveBtn.blur(); });

  window.addEventListener("keydown", (event) => {
    if (shell.overlayVisible) return;
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
    if (event.code === "Space") {
      event.preventDefault();
      startWave();
    } else if (event.code === "Digit1") {
      pendingType = "laser";
      shell.toast("LASER DIPILIH", 800);
      refreshBuildButtons();
    } else if (event.code === "Digit2") {
      pendingType = "cannon";
      shell.toast("CANNON DIPILIH", 800);
      refreshBuildButtons();
    } else if (event.code === "Digit3") {
      pendingType = "slow";
      shell.toast("SLOW DIPILIH", 800);
      refreshBuildButtons();
    } else if (event.code === "KeyU") {
      upgradeSelected();
    } else if (event.code === "KeyX") {
      sellSelected();
    }
  }, { passive: false });

  // ---------------------------------------------------------------------------
  // Alur game
  // ---------------------------------------------------------------------------

  function clearBattlefield() {
    for (const enemy of enemies) scene.remove(enemy.group);
    for (const p of projectiles) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    for (const fx of effects) {
      if (fx.kind === "beam") {
        scene.remove(fx.line);
        fx.geo.dispose();
        fx.mat.dispose();
      } else {
        scene.remove(fx.mesh);
        fx.geo.dispose();
        fx.mat.dispose();
      }
    }
    for (const tower of towers) scene.remove(tower.group);
    enemies = [];
    projectiles = [];
    effects = [];
    towers = [];
    towerMap.clear();
    selectedTower = null;
    selectedCell = null;
    pendingType = null;
    marker.visible = false;
    rangeRing.visible = false;
    infoEl.classList.remove("show");
  }

  function startGame() {
    shell.audio.ensure();
    clearBattlefield();
    lives = 20;
    credits = 150;
    wave = 0;
    clearedWave = 0;
    waveActive = false;
    waveTime = 0;
    spawnCursor = 0;
    waveSpawns = [];
    speedMult = 1;
    speedBtn.textContent = "1×";
    speedBtn.classList.remove("fast");
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("PERTAHANAN");
    last = performance.now();
    refreshUi();
    shell.toast("BANGUN MENARA, LALU MULAI GELOMBANG", 2000);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus(waveActive ? "BERTEMPUR" : "PERTAHANAN");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Gelombang ${wave}/${WAVES.length} · ${lives} nyawa · ${credits} kredit. Tekan P atau Escape untuk lanjut.`,
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function gameOver() {
    if (state === "over" || state === "win") return;
    state = "over";
    if (clearedWave > bestWave) {
      bestWave = clearedWave;
      storeSet(BEST_WAVE_KEY, bestWave);
    }
    refreshUi();
    waveBtn.classList.add("hidden");
    shell.setStatus("INTI JATUH");
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "INTI JATUH",
      text: `Bertahan sampai gelombang ${clearedWave} dari ${WAVES.length} · rekor ${bestWave}.`,
      button: "COBA LAGI",
      onClick: startGame
    });
    shell.audio.sweep(300, 70, 0.6, "sawtooth", 0.05);
  }

  function winGame() {
    state = "win";
    if (bestWave < WAVES.length) {
      bestWave = WAVES.length;
      storeSet(BEST_WAVE_KEY, bestWave);
    }
    refreshUi();
    waveBtn.classList.add("hidden");
    shell.setStatus("MENANG");
    shell.showOverlay({
      mode: "over",
      eyebrow: "KEMENANGAN",
      title: "KOTA AMAN",
      text: `Sepuluh gelombang berhasil ditahan dengan ${lives} nyawa tersisa dan ${credits} kredit.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.audio.sweep(520, 1560, 0.7, "triangle", 0.045);
    shell.audio.tone(1560, 0.3, "sine", 0.03, 0.4);
  }

  // ---------------------------------------------------------------------------
  // Loop, resize, init
  // ---------------------------------------------------------------------------

  function resize() {
    const rect = shell.stage.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function animateScene(dt) {
    if (coreGroup) {
      const crystal = coreGroup.userData.crystal;
      const ring = coreGroup.userData.ring;
      if (crystal) {
        crystal.rotation.y += dt * 0.8;
        crystal.position.y = 2.4 + Math.sin(elapsed * 1.6) * 0.16;
      }
      if (ring) ring.rotation.z += dt * 0.5;
    }
    if (portalGroup) {
      portalGroup.rotation.x = Math.sin(elapsed * 0.7) * 0.1;
      portalGroup.rotation.z += dt * 0.4;
    }
    for (const tower of towers) {
      if (tower.type === "slow" && tower.group.userData.crystal) {
        tower.group.userData.crystal.rotation.y += dt * 1.4;
      }
    }
    for (const enemy of enemies) {
      if (enemy.type === "boss") enemy.body.rotation.y += dt * 1.2;
      if (enemy.slowFlash > 0) enemy.slowFlash -= dt;
    }
    if (rangeRing.visible) {
      rangeMat.opacity = 0.18 + Math.sin(elapsed * 3) * 0.05;
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;

    if (state === "playing") {
      const step = dt * speedMult;
      updateWave(step);
      if (state === "playing") updateEnemies(step);
      updateTowers(step);
      updateProjectiles(step);
      updateEffects(step);
      hudClock += dt;
      if (hudClock >= 0.15) {
        hudClock = 0;
        refreshUi();
      }
    } else {
      updateEffects(dt);
    }

    animateScene(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function init() {
    buildWorld();
    resize();
    refreshUi();
    shell.showOverlay({
      mode: "start",
      eyebrow: "STRATEGI / 09",
      title: "TOWER DEFENSE 3D",
      text: "Pertahankan inti kota dari sepuluh gelombang. Bangun Laser, Cannon, dan Slow di petak kosong, upgrade menara, lalu mulai gelombang.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    masterLoop();
  }

  function masterLoop() {
    last = performance.now();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
