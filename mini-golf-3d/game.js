(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;
  const BEST_TOTAL_KEY = "classicGame.miniGolf.bestTotal";

  const HOLES = [
    {
      name: "Lurus",
      width: 18,
      depth: 48,
      par: 2,
      start: { x: 0, z: 20 },
      hole: { x: 0, z: -19 },
      walls: []
    },
    {
      name: "Belokan L",
      width: 28,
      depth: 36,
      par: 3,
      start: { x: -9, z: 13 },
      hole: { x: 9, z: -13 },
      walls: [
        [-2, 18, -2, -2],
        [-2, -2, 14, -2]
      ]
    },
    {
      name: "Pulau Kecil",
      width: 26,
      depth: 36,
      par: 3,
      start: { x: 0, z: 14 },
      hole: { x: 0, z: -13 },
      walls: [
        [-5, -3.5, 5, -3.5],
        [5, -3.5, 5, 3.5],
        [5, 3.5, -5, 3.5],
        [-5, 3.5, -5, -3.5]
      ]
    },
    {
      name: "Dinding Pantul",
      width: 28,
      depth: 36,
      par: 3,
      start: { x: -10, z: 14 },
      hole: { x: 10, z: -14 },
      walls: [
        [-11, 7, -3, 11],
        [3, -11, 11, -7],
        [-7, -12, -1, -8]
      ]
    },
    {
      name: "Jembatan Sempit",
      width: 26,
      depth: 42,
      par: 3,
      start: { x: -8, z: 18 },
      hole: { x: 8, z: -18 },
      walls: [
        [-2, 10, -2, -10],
        [2, 10, 2, -10]
      ]
    },
    {
      name: "Tanjakan",
      width: 20,
      depth: 44,
      par: 2,
      start: { x: 0, z: 19 },
      hole: { x: 0, z: -19 },
      walls: [],
      ramp: true
    },
    {
      name: "Rintangan Berputar",
      width: 26,
      depth: 30,
      par: 3,
      start: { x: 0, z: 12 },
      hole: { x: 0, z: -12 },
      walls: [],
      spinner: { x: 0, z: 0, length: 16, speed: 1.15 }
    },
    {
      name: "Terowongan",
      width: 22,
      depth: 42,
      par: 3,
      start: { x: 0, z: 17 },
      hole: { x: 0, z: -17 },
      walls: [
        [-11, -2, -2, -2],
        [2, -2, 11, -2],
        [-11, 2, -2, 2],
        [2, 2, 11, 2],
        [-2, -2, -2, 2],
        [2, -2, 2, 2]
      ]
    },
    {
      name: "Tiga Tingkat",
      width: 28,
      depth: 46,
      par: 4,
      start: { x: 0, z: 20 },
      hole: { x: 0, z: -20 },
      walls: [
        [-14, 9, 1.5, 9],
        [-1.5, -1, 14, -1],
        [-14, -11, 1.5, -11]
      ]
    }
  ];

  const BALL_R = 0.5;
  const WALL_T = 0.34;
  const MIN_SPEED = 0.05;
  const MAX_SHOT = 24;
  const TOTAL_PAR = HOLES.reduce((sum, h) => sum + h.par, 0);

  let shell;
  let renderer;
  let scene;
  let camera;
  let raycaster;
  let groundPlane;
  let holeGroup;
  let ballMesh;
  let ballShadow;
  let aimLine;
  let aimDot;
  let holeRing;
  let flagGroup;
  let flagMesh;
  let spinnerGroup = null;
  let pointLight;

  let holeIndex = 0;
  let holeScores = new Array(HOLES.length).fill(null);
  let strokesThisHole = 0;
  let bestTotal = num(BEST_TOTAL_KEY, 0);
  let holeBests = HOLES.map((_, i) => num(`classicGame.miniGolf.bestHole${i + 1}`, 0));

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;
  let sinkTimer = 0;
  let bounceCooldown = 0;
  let hudDirty = true;

  const ball = { x: 0, z: 0, vx: 0, vz: 0, moving: false, sunk: false };
  const aim = { active: false, dragging: false, charging: false, dirX: 0, dirZ: -1, power: 0 };
  const keys = Object.create(null);
  const camTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3(0, 0, 0);
  const trail = [];

  let badge;
  let powerBar;
  let powerFill;
  let resetBtn;

  shell = Arcade.createShell({
    game: "miniGolf",
    brand: "MINI<span>GOLF</span>",
    title: "MINI GOLF 3D",
    footer: "MINI GOLF 3D · SPORTS / 08",
    accent: "#4fffb0",
    status: "SIAP",
    hint: "<kbd>klik</kbd> dan tarik dari bola · lepas untuk memukul · <kbd>R</kbd> reset · <kbd>Space</kbd> tahan untuk kekuatan",
    stats: [
      { key: "hole", label: "HOLE", value: "1/9" },
      { key: "stroke", label: "PUKULAN", value: "0", className: "accent-cyan" },
      { key: "total", label: "TOTAL", value: "0" },
      { key: "best", label: "REKOR", value: bestTotal > 0 ? String(bestTotal) : "—", className: "accent-gold" }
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
  scene.fog = new THREE.FogExp2(0x03070c, 0.016);

  camera = new THREE.PerspectiveCamera(48, 1, 0.1, 240);
  camera.position.set(0, 40, 42);
  camera.lookAt(0, 0, 0);

  raycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // ---------------------------------------------------------------------------
  // Material bersama
  // ---------------------------------------------------------------------------

  const MAT = {
    floor: new THREE.MeshStandardMaterial({ color: 0x0a2418, roughness: 0.88, metalness: 0.08 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x0c1c26, roughness: 0.7, metalness: 0.25 }),
    cyan: new THREE.MeshBasicMaterial({ color: 0x5ee7ff }),
    pink: new THREE.MeshBasicMaterial({ color: 0xff5bd8 }),
    gold: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    mint: new THREE.MeshBasicMaterial({ color: 0x4fffb0 }),
    city: new THREE.MeshStandardMaterial({ color: 0x081420, roughness: 0.8, metalness: 0.2 }),
    ball: new THREE.MeshStandardMaterial({ color: 0xf2ffff, emissive: 0x8fe8f0, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.15 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x010406 }),
    flag: new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide }),
    pole: new THREE.MeshBasicMaterial({ color: 0xcdeff5 })
  };

  // ---------------------------------------------------------------------------
  // HUD tambahan
  // ---------------------------------------------------------------------------

  badge = document.createElement("div");
  badge.className = "golf-badge";
  badge.textContent = "HOLE 1/9 · PAR 2";
  shell.ui.appendChild(badge);

  powerBar = document.createElement("div");
  powerBar.className = "golf-power";
  powerBar.innerHTML = "<i></i>";
  shell.ui.appendChild(powerBar);
  powerFill = powerBar.querySelector("i");

  const tip = document.createElement("div");
  tip.className = "golf-tip";
  tip.textContent = "TARIK DARI BOLA KE ARAH BERLAWANAN · LEPAS UNTUK MEMUKUL";
  shell.ui.appendChild(tip);

  resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "golf-reset";
  resetBtn.setAttribute("aria-label", "Reset bola ke posisi awal hole");
  resetBtn.textContent = "↺";
  resetBtn.addEventListener("click", () => resetBall());
  shell.ui.appendChild(resetBtn);

  // ---------------------------------------------------------------------------
  // Scene dasar
  // ---------------------------------------------------------------------------

  function buildBaseScene() {
    const hemi = new THREE.HemisphereLight(0x8fd8ff, 0x06110c, 1.5);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(0xcfeaff, 1.6);
    moon.position.set(30, 60, 25);
    scene.add(moon);
    const warm = new THREE.DirectionalLight(0xff9c5a, 0.4);
    warm.position.set(-40, 24, -30);
    scene.add(warm);

    pointLight = new THREE.PointLight(0xffd166, 1.8, 40, 2);
    scene.add(pointLight);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x020609, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.4;
    scene.add(ground);

    const grid = new THREE.GridHelper(600, 80, 0x1a5666, 0x0a222b);
    grid.position.y = -0.36;
    grid.material.transparent = true;
    grid.material.opacity = 0.42;
    scene.add(grid);

    const stars = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 360; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 150 + Math.random() * 60;
      starPos.push(Math.cos(a) * r, 30 + Math.random() * 100, Math.sin(a) * r);
    }
    stars.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0x9edfff, size: 0.7 })));
  }

  function buildBall() {
    ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 20, 16), MAT.ball);
    ballMesh.castShadow = false;
    scene.add(ballMesh);

    ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_R * 0.9, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    scene.add(ballShadow);

    aimLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 })
    );
    aimLine.visible = false;
    scene.add(aimLine);

    aimDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    aimDot.visible = false;
    scene.add(aimDot);

    for (let i = 0; i < 22; i += 1) trail.push({ x: 0, y: 0.5, z: 0 });
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(trail.length * 3), 3));
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.4 })
    );
    trailLine.frustumCulled = false;
    scene.add(trailLine);
    ballMesh.userData.trailLine = trailLine;
  }

  function disposeHole() {
    if (!holeGroup) return;
    holeGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    scene.remove(holeGroup);
    holeGroup = null;
    spinnerGroup = null;
  }

  function addWall(x1, z1, x2, z2, trimMat) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) return;
    const angle = -Math.atan2(dz, dx);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, WALL_T), MAT.wall);
    wall.position.set((x1 + x2) / 2, 0.45, (z1 + z2) / 2);
    wall.rotation.y = angle;
    holeGroup.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, WALL_T + 0.1), trimMat);
    trim.position.set(wall.position.x, 0.93, wall.position.z);
    trim.rotation.y = angle;
    holeGroup.add(trim);
  }

  function buildHoleVisuals(config) {
    const halfW = config.width / 2;
    const halfD = config.depth / 2;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(config.width, 0.5, config.depth), MAT.floor);
    floor.position.y = -0.27;
    holeGroup.add(floor);

    const border = 0.16;
    const lineGeoLong = new THREE.BoxGeometry(border, 0.05, config.depth);
    const lineGeoShort = new THREE.BoxGeometry(config.width, 0.05, border);
    const left = new THREE.Mesh(lineGeoLong, MAT.cyan);
    left.position.set(-halfW, 0.03, 0);
    holeGroup.add(left);
    const right = new THREE.Mesh(lineGeoLong, MAT.cyan);
    right.position.set(halfW, 0.03, 0);
    holeGroup.add(right);
    const near = new THREE.Mesh(lineGeoShort, MAT.pink);
    near.position.set(0, 0.03, halfD);
    holeGroup.add(near);
    const far = new THREE.Mesh(lineGeoShort, MAT.pink);
    far.position.set(0, 0.03, -halfD);
    holeGroup.add(far);

    // Garis tengah tipis
    const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, config.depth - 1), MAT.mint);
    centerLine.position.set(0, 0.02, 0);
    centerLine.material = new THREE.MeshBasicMaterial({ color: 0x2f8a68 });
    holeGroup.add(centerLine);

    for (const [x1, z1, x2, z2] of config.walls) {
      addWall(x1, z1, x2, z2, MAT.gold);
    }

    // Dinding luar visual
    addWall(-halfW, halfD, -halfW, -halfD, MAT.cyan);
    addWall(halfW, halfD, halfW, -halfD, MAT.pink);
    addWall(-halfW, halfD, halfW, halfD, MAT.pink);
    addWall(-halfW, -halfD, halfW, -halfD, MAT.cyan);

    // Hole, cincin, dan bendera
    const pit = new THREE.Mesh(new THREE.CircleGeometry(0.5, 22), MAT.hole);
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(config.hole.x, 0.045, config.hole.z);
    holeGroup.add(pit);

    holeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.075, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    holeRing.rotation.x = Math.PI / 2;
    holeRing.position.set(config.hole.x, 0.08, config.hole.z);
    holeGroup.add(holeRing);

    flagGroup = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), MAT.pole);
    pole.position.y = 1.6;
    flagGroup.add(pole);
    flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75), MAT.flag);
    flagMesh.position.set(0.65, 2.75, 0);
    flagGroup.add(flagMesh);
    flagGroup.position.set(config.hole.x, 0.03, config.hole.z);
    holeGroup.add(flagGroup);

    // Dekorasi kota di luar arena
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const w = 4 + Math.random() * 5;
      const d = 4 + Math.random() * 5;
      const h = 4 + Math.random() * 14;
      const x = side * (halfW + 6 + Math.random() * 12);
      const z = -halfD + 4 + Math.random() * (config.depth - 8);
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.city);
      block.position.set(x, h / 2 - 0.2, z);
      holeGroup.add(block);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.1, d + 0.2),
        i % 3 === 0 ? MAT.cyan : i % 3 === 1 ? MAT.pink : MAT.gold
      );
      cap.position.set(x, h - 0.15, z);
      holeGroup.add(cap);
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, h, 0.12),
        i % 2 === 0 ? MAT.cyan : MAT.pink
      );
      edge.position.set(x - w / 2, h / 2 - 0.2, z + d / 2);
      holeGroup.add(edge);
    }

    if (config.ramp) buildRamp(config);
    if (config.spinner) buildSpinner(config.spinner);

    pointLight.position.set(config.hole.x, 5, config.hole.z + 2);
  }

  function buildRamp(config) {
    const width = config.width - 1.2;
    const angle = Math.atan2(1.4, 7);
    const slopeLen = Math.hypot(7, 1.4);

    const up = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, slopeLen), MAT.mint);
    up.position.set(0, 0.66, 5.5);
    up.rotation.x = angle;
    holeGroup.add(up);

    const flat = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, 4), MAT.mint);
    flat.position.set(0, 1.29, 0);
    holeGroup.add(flat);

    const down = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, slopeLen), MAT.mint);
    down.position.set(0, 0.66, -5.5);
    down.rotation.x = -angle;
    holeGroup.add(down);
  }

  function buildSpinner(spin) {
    spinnerGroup = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(spin.length, 0.75, 0.42), MAT.wall);
    bar.position.y = 0.4;
    spinnerGroup.add(bar);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(spin.length, 0.08, 0.5), MAT.pink);
    trim.position.y = 0.81;
    spinnerGroup.add(trim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 12), MAT.cyan);
    hub.position.y = 0.45;
    spinnerGroup.add(hub);
    spinnerGroup.position.set(spin.x, 0, spin.z);
    holeGroup.add(spinnerGroup);
  }

  // ---------------------------------------------------------------------------
  // Fisika
  // ---------------------------------------------------------------------------

  function currentHole() {
    return HOLES[holeIndex];
  }

  function rampHeight(z) {
    if (!currentHole().ramp) return 0;
    if (z > 9 || z < -9) return 0;
    if (z > 2) return 1.4 * (9 - z) / 7;
    if (z < -2) return 1.4 * (z + 9) / 7;
    return 1.4;
  }

  function ballHeight() {
    return 0.5 + rampHeight(ball.z);
  }

  const spinState = { angle: 0 };

  function spinnerSegment() {
    const spin = currentHole().spinner;
    if (!spin) return null;
    const dirX = Math.cos(spinState.angle);
    const dirZ = -Math.sin(spinState.angle);
    return {
      x1: spin.x - dirX * spin.length / 2,
      z1: spin.z - dirZ * spin.length / 2,
      x2: spin.x + dirX * spin.length / 2,
      z2: spin.z + dirZ * spin.length / 2
    };
  }

  function bounceSound(strength) {
    const now = performance.now();
    if (now < bounceCooldown) return;
    bounceCooldown = now + 70;
    shell.audio.tone(300 + Math.min(500, strength * 26), 0.05, "triangle", 0.015);
  }

  function collideWall(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return;
    let t = ((ball.x - x1) * dx + (ball.z - z1) * dz) / lenSq;
    t = clamp(t, 0, 1);
    const cx = x1 + dx * t;
    const cz = z1 + dz * t;
    let nx = ball.x - cx;
    let nz = ball.z - cz;
    let dist = Math.hypot(nx, nz);
    const minDist = BALL_R + WALL_T / 2;

    if (dist >= minDist) return;

    if (dist < 1e-4) {
      const invLen = 1 / Math.sqrt(lenSq);
      nx = -dz * invLen;
      nz = dx * invLen;
      dist = 1;
    } else {
      nx /= dist;
      nz /= dist;
    }

    ball.x = cx + nx * minDist;
    ball.z = cz + nz * minDist;

    const vn = ball.vx * nx + ball.vz * nz;
    if (vn < 0) {
      ball.vx -= 1.75 * vn * nx;
      ball.vz -= 1.75 * vn * nz;
      ball.vx *= 0.985;
      ball.vz *= 0.985;
      bounceSound(Math.hypot(ball.vx, ball.vz));
    }
  }

  function stepBall(subDt) {
    ball.x += ball.vx * subDt;
    ball.z += ball.vz * subDt;

    const config = currentHole();
    const halfW = config.width / 2 - BALL_R;
    const halfD = config.depth / 2 - BALL_R;

    if (ball.x < -halfW) {
      ball.x = -halfW;
      ball.vx = Math.abs(ball.vx) * 0.75;
      bounceSound(Math.abs(ball.vx));
    } else if (ball.x > halfW) {
      ball.x = halfW;
      ball.vx = -Math.abs(ball.vx) * 0.75;
      bounceSound(Math.abs(ball.vx));
    }
    if (ball.z < -halfD) {
      ball.z = -halfD;
      ball.vz = Math.abs(ball.vz) * 0.75;
      bounceSound(Math.abs(ball.vz));
    } else if (ball.z > halfD) {
      ball.z = halfD;
      ball.vz = -Math.abs(ball.vz) * 0.75;
      bounceSound(Math.abs(ball.vz));
    }

    for (const [x1, z1, x2, z2] of config.walls) {
      collideWall(x1, z1, x2, z2);
    }

    const spinSeg = spinnerSegment();
    if (spinSeg) collideWall(spinSeg.x1, spinSeg.z1, spinSeg.x2, spinSeg.z2);

    const decay = Math.pow(0.985, subDt * 60);
    ball.vx *= decay;
    ball.vz *= decay;
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed < MIN_SPEED) {
      ball.vx = 0;
      ball.vz = 0;
      ball.moving = false;
    }

    const holeDist = Math.hypot(ball.x - config.hole.x, ball.z - config.hole.z);
    if (!ball.sunk && holeDist < 0.52 && speed < 4) {
      sinkBall();
    }
  }

  function updateBall(dt) {
    if (!ball.moving || ball.sunk) return;
    const speed = Math.hypot(ball.vx, ball.vz);
    const steps = clamp(Math.ceil(speed * dt / 0.16), 1, 12);
    const subDt = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      stepBall(subDt);
      if (ball.sunk || !ball.moving) break;
    }
  }

  // ---------------------------------------------------------------------------
  // Alur hole
  // ---------------------------------------------------------------------------

  function totals() {
    let done = 0;
    for (const score of holeScores) if (score !== null) done += score;
    return done;
  }

  function updateHud(force) {
    const config = currentHole();
    if (hudDirty || force) {
      shell.setStat("hole", `${holeIndex + 1}/${HOLES.length}`);
      shell.setStat("stroke", strokesThisHole);
      shell.setStat("total", totals() + strokesThisHole);
      shell.setStat("best", bestTotal > 0 ? String(bestTotal) : "—");
      badge.textContent = `HOLE ${holeIndex + 1}/${HOLES.length} · PAR ${config.par}`;
      hudDirty = false;
    }
  }

  function setupHole() {
    disposeHole();
    const config = currentHole();

    holeGroup = new THREE.Group();
    scene.add(holeGroup);
    buildHoleVisuals(config);

    strokesThisHole = 0;
    ball.x = config.start.x;
    ball.z = config.start.z;
    ball.vx = 0;
    ball.vz = 0;
    ball.moving = false;
    ball.sunk = false;
    sinkTimer = 0;
    spinState.angle = 0;

    const dx = config.hole.x - config.start.x;
    const dz = config.hole.z - config.start.z;
    const len = Math.hypot(dx, dz) || 1;
    aim.dirX = dx / len;
    aim.dirZ = dz / len;
    aim.power = 0;
    aim.active = false;
    aim.dragging = false;
    aim.charging = false;

    for (const point of trail) {
      point.x = ball.x;
      point.z = ball.z;
      point.y = ballHeight();
    }

    if (ballMesh) {
      ballMesh.scale.set(1, 1, 1);
      ballMesh.position.set(ball.x, ballHeight(), ball.z);
      ballShadow.position.set(ball.x, 0.02, ball.z);
      ballShadow.scale.set(1, 1, 1);
      aimLine.visible = false;
      aimDot.visible = false;
    }

    const halfD = config.depth / 2;
    camTarget.set(0, config.depth * 0.62 + 10, halfD + config.depth * 0.34);
    lookTarget.set(0, 0, 0);
    if (state === "menu") {
      camera.position.copy(camTarget);
      camera.lookAt(lookTarget);
    }

    hudDirty = true;
    updateHud(true);
    powerBar.classList.remove("show");
  }

  function resetBall() {
    if (state !== "playing" || ball.sunk) return;
    if (!ball.moving && strokesThisHole === 0) return;
    strokesThisHole += 1;
    ball.x = currentHole().start.x;
    ball.z = currentHole().start.z;
    ball.vx = 0;
    ball.vz = 0;
    ball.moving = false;
    aim.active = false;
    aim.dragging = false;
    aim.charging = false;
    powerBar.classList.remove("show");
    aimLine.visible = false;
    aimDot.visible = false;
    hudDirty = true;
    updateHud(true);
    shell.toast("BOLA DI-RESET · +1 PUKULAN", 1400);
    shell.audio.tone(320, 0.08, "triangle", 0.02);
  }

  function scorecardText() {
    const rows = [];
    for (let i = 0; i < HOLES.length; i += 1) {
      if (holeScores[i] === null) break;
      rows.push(`${i + 1}:${holeScores[i]}`);
    }
    const parDone = HOLES.slice(0, rows.length).reduce((sum, h) => sum + h.par, 0);
    return `${rows.join(" · ")} · total ${totals()} dari par ${parDone}`;
  }

  function completeHole() {
    if (state !== "sinking") return;
    const config = currentHole();
    holeScores[holeIndex] = strokesThisHole;
    const prevBest = holeBests[holeIndex];
    if (prevBest === 0 || strokesThisHole < prevBest) {
      holeBests[holeIndex] = strokesThisHole;
      storeSet(`classicGame.miniGolf.bestHole${holeIndex + 1}`, strokesThisHole);
    }
    const bestHoleText = holeBests[holeIndex] > 0 ? `Rekor hole ${holeBests[holeIndex]}` : "Rekor hole baru";

    if (holeIndex >= HOLES.length - 1) {
      finishRound();
      return;
    }

    state = "hole";
    hudDirty = true;
    updateHud(true);
    shell.setStatus("HOLE SELESAI");
    shell.showOverlay({
      mode: "custom",
      eyebrow: `HOLE ${holeIndex + 1} · PAR ${config.par}`,
      title: `${strokesThisHole} PUKULAN`,
      text: `${scorecardText()} · ${bestHoleText}.`,
      button: "HOLE BERIKUTNYA",
      onClick: () => {
        holeIndex += 1;
        setupHole();
        state = "playing";
        shell.setStatus("MAIN");
        last = performance.now();
      }
    });
  }

  function finishRound() {
    state = "over";
    const total = totals();
    const diff = total - TOTAL_PAR;
    const diffText = diff === 0 ? "E" : diff > 0 ? `+${diff}` : String(diff);
    const record = bestTotal === 0 || total < bestTotal;
    if (record) {
      bestTotal = total;
      storeSet(BEST_TOTAL_KEY, total);
    }
    hudDirty = true;
    updateHud(true);
    shell.setStatus("SELESAI");
    shell.audio.sweep(520, 1320, 0.5, "triangle", 0.04);
    shell.audio.tone(1560, 0.25, "sine", 0.03, 0.3);
    shell.showOverlay({
      mode: "over",
      eyebrow: "SCORECARD",
      title: record ? "REKOR BARU" : "ROUND SELESAI",
      text: `${scorecardText()} · selisih ${diffText} · rekor ${bestTotal}.`,
      button: "MAIN LAGI",
      onClick: startRound
    });
  }

  function startRound() {
    shell.audio.ensure();
    holeIndex = 0;
    holeScores = new Array(HOLES.length).fill(null);
    state = "playing";
    setupHole();
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
    shell.toast("HOLE 1 · PAR 2 · TARIK BOLA UNTUK MEMUKUL", 1800);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      aim.active = false;
      aim.dragging = false;
      aim.charging = false;
      powerBar.classList.remove("show");
      aimLine.visible = false;
      aimDot.visible = false;
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Tekan P, Escape, atau tombol di bawah untuk lanjut.",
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

  // ---------------------------------------------------------------------------
  // Pukulan dan aiming
  // ---------------------------------------------------------------------------

  function shoot(dirX, dirZ, power) {
    if (state !== "playing" || ball.moving || ball.sunk) return;
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-4 || power < 0.04) return;
    const strength = clamp(power, 0, 1);
    ball.vx = dirX / len * MAX_SHOT * strength;
    ball.vz = dirZ / len * MAX_SHOT * strength;
    ball.moving = true;
    strokesThisHole += 1;
    hudDirty = true;
    updateHud(true);
    aim.active = false;
    aim.dragging = false;
    aim.charging = false;
    aim.power = 0;
    powerBar.classList.remove("show");
    aimLine.visible = false;
    aimDot.visible = false;
    shell.audio.sweep(220 + strength * 240, 90, 0.12, "triangle", 0.03);
    shell.setStatus("PUTAR");
  }

  function pointerWorld(event) {
    const rect = shell.canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera({ x: nx, y: ny }, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return hit;
  }

  function updateAimFromPointer(point) {
    let dx = ball.x - point.x;
    let dz = ball.z - point.z;
    let dist = Math.hypot(dx, dz);
    if (dist < 0.35) {
      const config = currentHole();
      dx = config.hole.x - ball.x;
      dz = config.hole.z - ball.z;
      dist = Math.hypot(dx, dz) || 1;
      aim.power = 0.4;
    } else {
      aim.power = clamp(dist / 10, 0.08, 1);
    }
    aim.dirX = dx / dist;
    aim.dirZ = dz / dist;
    aim.active = true;
  }

  shell.stage.addEventListener("pointerdown", (event) => {
    if (state !== "playing" || ball.moving || ball.sunk) return;
    if (event.target.closest("button")) return;
    const point = pointerWorld(event);
    if (!point) return;
    aim.dragging = true;
    aim.charging = false;
    updateAimFromPointer(point);
    event.preventDefault();
  });

  window.addEventListener("pointermove", (event) => {
    if (!aim.dragging || state !== "playing") return;
    const point = pointerWorld(event);
    if (!point) return;
    updateAimFromPointer(point);
  });

  window.addEventListener("pointerup", (event) => {
    if (!aim.dragging) return;
    if (state !== "playing") {
      aim.dragging = false;
      aim.active = false;
      return;
    }
    const point = pointerWorld(event);
    if (point) updateAimFromPointer(point);
    aim.dragging = false;
    shoot(aim.dirX, aim.dirZ, aim.power);
  });

  window.addEventListener("pointercancel", () => {
    aim.dragging = false;
    aim.active = false;
    aim.power = 0;
    powerBar.classList.remove("show");
    aimLine.visible = false;
    aimDot.visible = false;
  });

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyR"].includes(event.code) && !shell.overlayVisible) {
      event.preventDefault();
    }
    if (shell.overlayVisible) return;
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      rotateAim(0.11);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      rotateAim(-0.11);
    } else if (event.code === "KeyR") {
      resetBall();
    } else if (event.code === "Space" && !event.repeat && state === "playing" && !ball.moving) {
      aim.charging = true;
      aim.active = true;
      aim.power = 0.05;
    } else if ((event.code === "ArrowUp" || event.code === "KeyW") && state === "playing" && !ball.moving) {
      if (!event.repeat) aim.power = clamp(aim.power + 0.12, 0.12, 1);
      aim.active = true;
    } else if ((event.code === "ArrowDown" || event.code === "KeyS") && state === "playing" && !ball.moving) {
      aim.power = clamp(aim.power - 0.12, 0.08, 1);
      aim.active = true;
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code === "Space" && aim.charging) {
      aim.charging = false;
      shoot(aim.dirX, aim.dirZ, aim.power);
    }
  });

  function rotateAim(delta) {
    if (state !== "playing" || ball.moving) return;
    const cos = Math.cos(delta);
    const sin = Math.sin(delta);
    const dx = aim.dirX * cos - aim.dirZ * sin;
    const dz = aim.dirX * sin + aim.dirZ * cos;
    aim.dirX = dx;
    aim.dirZ = dz;
    aim.power = Math.max(aim.power, 0.4);
    aim.active = true;
  }

  // ---------------------------------------------------------------------------
  // Update visual
  // ---------------------------------------------------------------------------

  function updateAimVisual() {
    const show = aim.active && state === "playing" && !ball.moving && !ball.sunk;
    aimLine.visible = show;
    aimDot.visible = show;
    powerBar.classList.toggle("show", show || aim.charging);
    if (!show) return;

    const y = ballHeight() * 0.85;
    const len = 2 + aim.power * 8;
    const positions = aimLine.geometry.attributes.position;
    positions.setXYZ(0, ball.x, y, ball.z);
    positions.setXYZ(1, ball.x + aim.dirX * len, y, ball.z + aim.dirZ * len);
    positions.needsUpdate = true;
    aimDot.position.set(ball.x + aim.dirX * len, y, ball.z + aim.dirZ * len);
    powerFill.style.width = `${Math.round(aim.power * 100)}%`;
  }

  function updateTrail() {
    const line = ballMesh.userData.trailLine;
    if (!line) return;
    if (ball.moving) {
      trail.pop();
      trail.unshift({ x: ball.x, y: ballHeight(), z: ball.z });
    } else {
      trail[0].x = ball.x;
      trail[0].y = ballHeight();
      trail[0].z = ball.z;
    }
    const attr = line.geometry.attributes.position;
    trail.forEach((p, i) => attr.setXYZ(i, p.x, p.y, p.z));
    attr.needsUpdate = true;
  }

  function updateScene(dt) {
    const config = currentHole();
    if (config.spinner) {
      spinState.angle = elapsed * config.spinner.speed;
      if (spinnerGroup) spinnerGroup.rotation.y = spinState.angle;
    }

    if (holeRing) {
      const pulse = 1 + Math.sin(elapsed * 3) * 0.09;
      holeRing.scale.set(pulse, pulse, pulse);
    }
    if (flagMesh) {
      flagMesh.rotation.y = Math.sin(elapsed * 2.4) * 0.18;
    }

    if (ballMesh) {
      let y = ballHeight();
      if (ball.sunk) {
        y = Math.max(0.12, ballHeight() - sinkTimer * 1.4);
      }
      ballMesh.position.set(ball.x, y, ball.z);
      if (ball.sunk) {
        const s = Math.max(0.25, 1 - sinkTimer * 0.9);
        ballMesh.scale.set(s, s, s);
      }
      const shadowScale = clamp(1 - (y - 0.5) * 0.25, 0.55, 1);
      ballShadow.position.set(ball.x, 0.021, ball.z);
      ballShadow.scale.set(shadowScale, shadowScale, 1);
      ballShadow.material.opacity = ball.sunk ? Math.max(0, 0.4 - sinkTimer) : 0.4;
    }

    updateAimVisual();
    updateTrail();

    const k = 1 - Math.exp(-dt * 4.5);
    camera.position.lerp(camTarget, k);
    const lookX = lerp(lookTarget.x, ball.x * 0.2, 0.4);
    const lookZ = lerp(lookTarget.z, ball.z * 0.12, 0.4);
    camera.lookAt(lookX, 0, lookZ);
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

  function sinkBall() {
    if (ball.sunk) return;
    ball.sunk = true;
    ball.moving = false;
    ball.vx = 0;
    ball.vz = 0;
    sinkTimer = 0;
    state = "sinking";
    aim.active = false;
    aim.dragging = false;
    aim.charging = false;
    powerBar.classList.remove("show");
    aimLine.visible = false;
    aimDot.visible = false;
    shell.setStatus("MASUK");
    shell.audio.tone(880, 0.09, "triangle", 0.03);
    shell.audio.tone(1180, 0.12, "triangle", 0.025, 0.08);
    shell.audio.tone(1480, 0.16, "sine", 0.02, 0.18);
    hudDirty = true;
    updateHud(true);
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;

    if (state === "playing") {
      if (aim.charging && !ball.moving) {
        aim.power = clamp(aim.power + dt * 0.75, 0.05, 1);
      }
      updateBall(dt);
      updateHud(false);
    } else if (state === "sinking") {
      sinkTimer += dt;
      if (sinkTimer >= 0.85) completeHole();
    }

    if (ballMesh) updateScene(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function init() {
    buildBaseScene();
    buildBall();
    setupHole();
    resize();

    shell.showOverlay({
      mode: "start",
      eyebrow: "SPORTS / 08",
      title: "MINI GOLF 3D",
      text: "Sembilan hole neon menanti. Tarik dari bola ke arah berlawanan, lepas untuk memukul, dan masukkan bola dengan pukulan sesedikit mungkin.",
      button: "MULAI",
      onClick: startRound
    });
    shell.setStatus("SIAP");
    shell.setStat("best", bestTotal > 0 ? String(bestTotal) : "—");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
