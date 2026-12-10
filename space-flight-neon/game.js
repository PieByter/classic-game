(() => {
  "use strict";

  const { clamp, lerp, rand, num, storeSet } = Arcade;
  const BEST_SCORE_KEY = "classicGame.spaceFlight.bestScore";
  const BEST_DIST_KEY = "classicGame.spaceFlight.bestDistance";
  const LASER_COOLDOWN = 0.18;
  const BOOST_MAX = 1.5;
  const SHIELD_MAX = 3;

  let shell;
  let renderer;
  let scene;
  let camera;
  let ship;
  let shipBody;
  let thrusterL;
  let thrusterR;
  let starLayers = [];
  let planetA;
  let planetB;

  let state = "menu";
  let last = performance.now();
  let elapsed = 0;
  let hudClock = 0;

  let score = 0;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let distance = 0;
  let bestDistance = num(BEST_DIST_KEY, 0);
  let shield = SHIELD_MAX;
  let invuln = 0;
  let cooldown = 0;
  let boost = BOOST_MAX;
  let shake = 0;
  let flash = 0;
  let spawnTimer = 1.0;
  let droneTimer = 4.5;

  let asteroids = [];
  let drones = [];
  let lasers = [];
  let enemyBullets = [];
  let crystals = [];
  let particles = [];

  const keys = Object.create(null);
  const player = { x: 0, y: 1, z: 0, vx: 0, vy: 0 };
  const target = { x: 0, y: 1 };
  let dragging = false;
  let mouseFire = false;
  let touchFire = false;
  let boostHeld = false;
  let aimAt = 0;

  let reticleEl;
  let cooldownFill;
  let boostFill;
  let boostWrap;
  let flashEl;
  let fireBtn;
  let boostBtn;

  const MAT = {
    ship: new THREE.MeshStandardMaterial({ color: 0x0c3440, emissive: 0x0a6a7a, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.3 }),
    shipTrim: new THREE.MeshBasicMaterial({ color: 0x5ee7ff }),
    cockpit: new THREE.MeshStandardMaterial({ color: 0x0a1a2a, emissive: 0x5ee7ff, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.15 }),
    thruster: new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.8 }),
    laser: new THREE.MeshBasicMaterial({ color: 0x5ee7ff }),
    enemyLaser: new THREE.MeshBasicMaterial({ color: 0xff5bd8 }),
    crystal: new THREE.MeshBasicMaterial({ color: 0x4fffb0 }),
    crystalCore: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    drone: new THREE.MeshStandardMaterial({ color: 0x38102c, emissive: 0xff2d7a, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.3 }),
    rock: [
      new THREE.MeshStandardMaterial({ color: 0x4b3b5e, emissive: 0x24102f, emissiveIntensity: 0.4, flatShading: true, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x574768, emissive: 0x2d1738, emissiveIntensity: 0.4, flatShading: true, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x3e3352, emissive: 0x1d0c27, emissiveIntensity: 0.4, flatShading: true, roughness: 0.9 })
    ],
    edges: new THREE.LineBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.7 }),
    edgesPink: new THREE.LineBasicMaterial({ color: 0xff5bd8, transparent: true, opacity: 0.55 })
  };

  const GEO = {
    rock: [
      new THREE.IcosahedronGeometry(0.9, 0),
      new THREE.IcosahedronGeometry(1.7, 0),
      new THREE.IcosahedronGeometry(2.8, 0)
    ],
    rockEdges: [],
    laser: new THREE.BoxGeometry(0.14, 0.14, 2.2),
    enemyBullet: new THREE.SphereGeometry(0.26, 8, 6),
    crystal: new THREE.OctahedronGeometry(0.46, 0),
    particle: new THREE.BoxGeometry(0.16, 0.16, 0.16),
    drone: new THREE.OctahedronGeometry(0.75, 0)
  };
  for (const geo of GEO.rock) GEO.rockEdges.push(new THREE.EdgesGeometry(geo));

  // ---------------------------------------------------------------------------

  shell = Arcade.createShell({
    game: "spaceFlight",
    brand: "SPACE<span>FLIGHT</span>",
    title: "SPACE FLIGHT NEON",
    footer: "SPACE FLIGHT NEON · ARCADE / 10",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<kbd>mouse</kbd> arahkan · klik/<kbd>Space</kbd> tembak · <kbd>Shift</kbd> boost · <kbd>W</kbd>/<kbd>S</kbd> kecepatan",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "shield", label: "SHIELD", value: "3/3", className: "accent-cyan" },
      { key: "dist", label: "JARAK", value: "0 m", className: "accent-gold" },
      { key: "best", label: "REKOR", value: String(bestScore) }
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
  renderer.toneMappingExposure = 1.2;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x01030a);
  scene.fog = new THREE.FogExp2(0x01030a, 0.0055);

  camera = new THREE.PerspectiveCamera(62, 1, 0.1, 420);
  camera.position.set(0, 4.2, 11.5);
  camera.lookAt(0, 1, -18);

  // ---------------------------------------------------------------------------
  // HUD tambahan
  // ---------------------------------------------------------------------------

  reticleEl = document.createElement("div");
  reticleEl.className = "flight-reticle";
  reticleEl.innerHTML = "<b></b>";
  shell.ui.appendChild(reticleEl);

  const cd = document.createElement("div");
  cd.className = "flight-cooldown";
  cd.innerHTML = "<i></i>";
  shell.ui.appendChild(cd);
  cooldownFill = cd.querySelector("i");

  boostWrap = document.createElement("div");
  boostWrap.className = "flight-boost";
  boostWrap.innerHTML = "<span>BOOST</span><div class=\"bar\"><i></i></div>";
  shell.ui.appendChild(boostWrap);
  boostFill = boostWrap.querySelector("i");

  flashEl = document.createElement("div");
  flashEl.className = "flight-flash";
  shell.ui.appendChild(flashEl);

  const hint = document.createElement("div");
  hint.className = "flight-hint";
  hint.textContent = "GERAKKAN MOUSE UNTUK MENGARAHKAN · TAHAN KLIK UNTUK MENEMBAK · SHIFT BOOST";
  shell.ui.appendChild(hint);

  const btnWrap = document.createElement("div");
  btnWrap.className = "flight-buttons";
  btnWrap.innerHTML = `
    <button class="flight-btn" type="button" data-act="fire">TEMBAK</button>
    <button class="flight-btn boost" type="button" data-act="boost">BOOST</button>
  `;
  shell.ui.appendChild(btnWrap);
  fireBtn = btnWrap.querySelector('[data-act="fire"]');
  boostBtn = btnWrap.querySelector('[data-act="boost"]');

  // ---------------------------------------------------------------------------
  // Dunia
  // ---------------------------------------------------------------------------

  function makeStars(count, spread, factor, size) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = rand(-spread, spread);
      positions[i * 3 + 1] = rand(-spread * 0.55, spread * 0.55);
      positions[i * 3 + 2] = rand(-260, 30);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: factor > 0.8 ? 0xbfe9ff : factor > 0.5 ? 0x7aa8d8 : 0x46607e, size, sizeAttenuation: false });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    starLayers.push({ points, positions, count, spread, factor });
  }

  function buildScene() {
    scene.add(new THREE.HemisphereLight(0x7ba6ff, 0x14031a, 1.7));
    const key = new THREE.DirectionalLight(0xbfe6ff, 1.7);
    key.position.set(20, 40, 20);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff5bd8, 0.6);
    rim.position.set(-30, -20, -40);
    scene.add(rim);

    makeStars(260, 140, 0.35, 1.2);
    makeStars(220, 110, 0.65, 1.6);
    makeStars(160, 80, 1.0, 2.1);

    // Planet neon
    planetA = new THREE.Group();
    const p1 = new THREE.Mesh(
      new THREE.SphereGeometry(13, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0x241442, emissive: 0x5a2a8a, emissiveIntensity: 0.65, roughness: 0.8 })
    );
    planetA.add(p1);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.35, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0xff5bd8, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = Math.PI / 2 - 0.35;
    planetA.add(ring);
    planetA.position.set(-48, -20, -190);
    scene.add(planetA);

    planetB = new THREE.Group();
    const p2 = new THREE.Mesh(
      new THREE.SphereGeometry(7, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0x0d3a4a, emissive: 0x1f8aa0, emissiveIntensity: 0.6, roughness: 0.8 })
    );
    planetB.add(p2);
    planetB.position.set(62, 24, -230);
    scene.add(planetB);
  }

  function buildShip() {
    ship = new THREE.Group();
    shipBody = new THREE.Group();
    ship.add(shipBody);

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 2.2), MAT.ship);
    shipBody.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.1, 6), MAT.ship);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0, -1.55);
    shipBody.add(nose);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 0.95), MAT.ship);
    wing.position.set(0, -0.02, 0.35);
    shipBody.add(wing);

    const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.7), MAT.shipTrim);
    wingTipL.position.set(-1.72, 0.05, 0.4);
    shipBody.add(wingTipL);
    const wingTipR = wingTipL.clone();
    wingTipR.position.x = 1.72;
    shipBody.add(wingTipR);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), MAT.cockpit);
    cockpit.scale.set(1, 0.55, 1.55);
    cockpit.position.set(0, 0.26, -0.28);
    shipBody.add(cockpit);

    const engineGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.6, 8);
    for (const dx of [-0.34, 0.34]) {
      const engine = new THREE.Mesh(engineGeo, MAT.ship);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(dx, 0, 1.18);
      shipBody.add(engine);
    }

    thrusterL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.3), MAT.thruster);
    thrusterL.position.set(-0.34, 0, 1.95);
    ship.add(thrusterL);
    thrusterR = thrusterL.clone();
    thrusterR.position.x = 0.34;
    ship.add(thrusterR);

    const light = new THREE.PointLight(0x5ee7ff, 1.6, 22, 2);
    light.position.set(0, 1, 0);
    ship.add(light);

    ship.position.set(0, 1, 0);
    scene.add(ship);
  }

  // ---------------------------------------------------------------------------
  // Spawning
  // ---------------------------------------------------------------------------

  function spawnAsteroid() {
    if (asteroids.length >= 24) return;
    const roll = Math.random();
    const size = roll < 0.5 ? 0 : roll < 0.84 ? 1 : 2;
    const radius = [0.9, 1.7, 2.8][size];
    const hp = [1, 2, 3][size];
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(GEO.rock[size], MAT.rock[size]);
    group.add(mesh);
    const edges = new THREE.LineSegments(GEO.rockEdges[size], size === 2 ? MAT.edgesPink : MAT.edges);
    group.add(edges);
    const x = rand(-16, 16);
    const y = rand(-7, 8);
    const z = rand(-180, -145);
    group.position.set(x, y, z);
    group.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    scene.add(group);
    asteroids.push({
      group, size, radius, hp, maxHp: hp,
      rotX: rand(-0.8, 0.8), rotY: rand(-0.8, 0.8), rotZ: rand(-0.6, 0.6),
      factor: rand(0.85, 1.2)
    });
  }

  function spawnDrone() {
    if (drones.length >= 4) return;
    const group = new THREE.Group();
    const body = new THREE.Mesh(GEO.drone, MAT.drone);
    group.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 22), MAT.edges);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const baseX = (Math.random() < 0.5 ? -1 : 1) * rand(5, 14);
    const baseY = rand(-4, 6);
    group.position.set(baseX, baseY, -135);
    scene.add(group);
    drones.push({
      group, body, baseX, baseY,
      hp: 2, phase: rand(0, Math.PI * 2),
      fireTimer: rand(1.2, 2.4), spin: rand(-2, 2)
    });
  }

  function spawnLaser() {
    const mesh = new THREE.Mesh(GEO.laser, MAT.laser);
    mesh.position.set(player.x, player.y, -1.4);
    scene.add(mesh);
    lasers.push({ mesh, ttl: 2.2 });
    shell.audio.tone(980, 0.05, "square", 0.012);
  }

  function spawnCrystal(x, y, z) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(GEO.crystal, MAT.crystalCore);
    group.add(core);
    const shellMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), MAT.crystal);
    shellMesh.material = new THREE.MeshBasicMaterial({ color: 0x4fffb0, transparent: true, opacity: 0.26, depthWrite: false });
    group.add(shellMesh);
    group.position.set(x, y, z);
    scene.add(group);
    crystals.push({ group, core, ttl: 8, spin: rand(1.5, 3) });
  }

  function spawnExplosion(x, y, z, color, count) {
    const mat = color === "gold" ? MAT.crystalCore : color === "pink" ? MAT.enemyLaser : MAT.crystal;
    for (let i = 0; i < count; i += 1) {
      if (particles.length > 180) break;
      const mesh = new THREE.Mesh(GEO.particle, mat);
      mesh.position.set(x + rand(-0.6, 0.6), y + rand(-0.6, 0.6), z + rand(-0.6, 0.6));
      const speed = rand(4, 18);
      const a = rand(0, Math.PI * 2);
      const b = rand(-1, 1);
      scene.add(mesh);
      particles.push({
        mesh,
        vx: Math.cos(a) * Math.sqrt(1 - b * b) * speed,
        vy: Math.sin(a) * Math.sqrt(1 - b * b) * speed,
        vz: b * speed,
        ttl: rand(0.35, 0.8),
        max: 0.8,
        spin: rand(-8, 8)
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Aksi
  // ---------------------------------------------------------------------------

  function destroyAsteroid(a, giveScore, allowCrystal) {
    if (a.dead) return;
    a.dead = true;
    scene.remove(a.group);
    if (giveScore) {
      const values = [20, 50, 100];
      score += values[a.size];
      shell.audio.noise(0.18, 0.025, 500 + a.size * 160);
    }
    spawnExplosion(a.group.position.x, a.group.position.y, a.group.position.z, a.size === 2 ? "pink" : "gold", 8 + a.size * 6);
    if (allowCrystal && Math.random() < 0.22) {
      spawnCrystal(a.group.position.x, a.group.position.y, a.group.position.z);
    }
  }

  function destroyDrone(d, giveScore) {
    if (d.dead) return;
    d.dead = true;
    scene.remove(d.group);
    if (giveScore) score += 150;
    spawnExplosion(d.group.position.x, d.group.position.y, d.group.position.z, "pink", 16);
    shell.audio.noise(0.22, 0.035, 700);
  }

  function damagePlayer(amount) {
    if (state !== "playing" || invuln > 0) return;
    shield = Math.max(0, shield - amount);
    invuln = 1;
    shake = 1;
    flash = 1;
    shell.audio.noise(0.28, 0.05, 380);
    shell.audio.sweep(320, 90, 0.3, "sawtooth", 0.035);
    shell.setStat("shield", `${shield}/${SHIELD_MAX}`, { urgent: shield <= 1 });
    if (shield <= 0) gameOver();
  }

  function fire() {
    if (state !== "playing" || cooldown > 0) return;
    cooldown = LASER_COOLDOWN;
    spawnLaser();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function updateShip(dt) {
    if (keys.left) { target.x -= 17 * dt; aimAt = performance.now(); }
    if (keys.right) { target.x += 17 * dt; aimAt = performance.now(); }
    if (keys.aimUp) { target.y += 12 * dt; aimAt = performance.now(); }
    if (keys.aimDown) { target.y -= 12 * dt; aimAt = performance.now(); }
    target.x = clamp(target.x, -14, 14);
    target.y = clamp(target.y, -5.5, 7.5);

    if (performance.now() - aimAt > 1500) {
      const k = Math.min(1, dt * 1.1);
      target.x = lerp(target.x, 0, k);
      target.y = lerp(target.y, 1, k);
    }

    const prevX = player.x;
    const prevY = player.y;
    const k = 1 - Math.exp(-dt * 5.5);
    player.x = lerp(player.x, target.x, k);
    player.y = lerp(player.y, target.y, k);
    player.vx = (player.x - prevX) / Math.max(0.0001, dt);
    player.vy = (player.y - prevY) / Math.max(0.0001, dt);

    const neutral = performance.now() - aimAt > 1500;
    ship.position.set(player.x, player.y + Math.sin(elapsed * 2.2) * 0.04, 0);
    ship.rotation.z = clamp(-player.vx * 0.045, -0.55, 0.55);
    ship.rotation.x = clamp(-player.vy * 0.035, -0.3, 0.3);
    ship.visible = invuln <= 0 || Math.floor(invuln * 14) % 2 === 0;

    if (neutral) {
      ship.rotation.z *= 0.9;
      ship.rotation.x *= 0.9;
    }
  }

  function forwardSpeed() {
    const base = 18 + Math.min(12, distance * 0.012);
    const throttle = (keys.throttleUp ? 1 : 0) - (keys.throttleDown ? 0.55 : 0);
    const boosting = boostHeld && boost > 0.04;
    return base + throttle * 5 + (boosting ? 14 : 0);
  }

  function updateBoost(dt) {
    const boosting = boostHeld && boost > 0.04;
    if (boosting) {
      boost = Math.max(0, boost - dt);
    } else {
      boost = Math.min(BOOST_MAX, boost + dt * 0.34);
    }
    return boosting;
  }

  function updateWorld(dt, speed, boosting) {
    distance += speed * dt;
    cooldown = Math.max(0, cooldown - dt);
    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 2.4);
    if (flash > 0) flash = Math.max(0, flash - dt * 3.4);

    thrusterL.scale.z = 1 + (boosting ? 1.9 : 0.25);
    thrusterR.scale.z = thrusterL.scale.z;
    thrusterL.material.opacity = 0.55 + (boosting ? 0.4 : 0.15) * Math.random();
    thrusterR.material.opacity = thrusterL.material.opacity;

    if ((mouseFire || touchFire || keys.fire) && state === "playing") fire();

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnAsteroid();
      if (distance > 600 && Math.random() < 0.22) spawnAsteroid();
      spawnTimer = Math.max(0.34, 0.95 - distance * 0.0012) * rand(0.78, 1.28);
    }
    droneTimer -= dt;
    if (droneTimer <= 0) {
      if (distance > 180) spawnDrone();
      droneTimer = Math.max(3.2, 7.5 - distance * 0.0035) * rand(0.85, 1.2);
    }

    updateAsteroids(dt, speed);
    updateDrones(dt, speed);
    updateLasers(dt);
    updateEnemyBullets(dt);
    updateCrystals(dt, speed);
    updateParticles(dt);
  }

  function updateAsteroids(dt, speed) {
    for (let i = asteroids.length - 1; i >= 0; i -= 1) {
      const a = asteroids[i];
      if (a.dead) { asteroids.splice(i, 1); continue; }
      a.group.position.z += speed * a.factor * dt;
      a.group.rotation.x += a.rotX * dt;
      a.group.rotation.y += a.rotY * dt;
      a.group.rotation.z += a.rotZ * dt;

      const dx = a.group.position.x - player.x;
      const dy = a.group.position.y - player.y;
      if (Math.abs(a.group.position.z) < 2.1 && Math.hypot(dx, dy) < a.radius + 1.0 && state === "playing") {
        damagePlayer(a.size === 2 ? 2 : 1);
        destroyAsteroid(a, false, false);
      }

      if (a.group.position.z > 16) {
        scene.remove(a.group);
        asteroids.splice(i, 1);
      }
    }
  }

  function updateDrones(dt, speed) {
    for (let i = drones.length - 1; i >= 0; i -= 1) {
      const d = drones[i];
      if (d.dead) { drones.splice(i, 1); continue; }
      d.group.position.z += (speed * 0.55 + 3.5) * dt;
      d.group.position.x = d.baseX + Math.sin(elapsed * 0.8 + d.phase) * 2.4;
      d.group.position.y = d.baseY + Math.cos(elapsed * 0.6 + d.phase) * 1.4;
      d.body.rotation.y += d.spin * dt;
      d.body.rotation.x += d.spin * 0.6 * dt;

      d.fireTimer -= dt;
      if (d.fireTimer <= 0 && d.group.position.z > -110) {
        d.fireTimer = rand(1.8, 2.8);
        const from = d.group.position.clone();
        const dir = new THREE.Vector3(player.x - from.x, player.y - from.y, 0 - from.z).normalize();
        const mesh = new THREE.Mesh(GEO.enemyBullet, MAT.enemyLaser);
        mesh.position.copy(from);
        scene.add(mesh);
        enemyBullets.push({ mesh, vx: dir.x * 24, vy: dir.y * 24, vz: dir.z * 24, ttl: 5 });
        shell.audio.tone(300, 0.06, "sawtooth", 0.012);
      }

      if (Math.abs(d.group.position.z) < 2 && Math.hypot(d.group.position.x - player.x, d.group.position.y - player.y) < 1.7 && state === "playing") {
        damagePlayer(1);
        destroyDrone(d, false);
      }

      if (d.group.position.z > 14) {
        scene.remove(d.group);
        drones.splice(i, 1);
      }
    }
  }

  function updateLasers(dt) {
    for (let i = lasers.length - 1; i >= 0; i -= 1) {
      const laser = lasers[i];
      laser.mesh.position.z -= 110 * dt;
      laser.ttl -= dt;
      let removed = false;

      for (const a of asteroids) {
        if (a.dead) continue;
        const dx = laser.mesh.position.x - a.group.position.x;
        const dy = laser.mesh.position.y - a.group.position.y;
        const dz = laser.mesh.position.z - a.group.position.z;
        if (Math.hypot(dx, dy, dz) < a.radius + 0.6) {
          a.hp -= 1;
          if (a.hp <= 0) destroyAsteroid(a, true, true);
          scene.remove(laser.mesh);
          lasers.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (removed) continue;

      for (const d of drones) {
        if (d.dead) continue;
        const dx = laser.mesh.position.x - d.group.position.x;
        const dy = laser.mesh.position.y - d.group.position.y;
        const dz = laser.mesh.position.z - d.group.position.z;
        if (Math.hypot(dx, dy, dz) < 1.2) {
          d.hp -= 1;
          if (d.hp <= 0) destroyDrone(d, true);
          scene.remove(laser.mesh);
          lasers.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (removed) continue;

      if (laser.mesh.position.z < -190 || laser.ttl <= 0) {
        scene.remove(laser.mesh);
        lasers.splice(i, 1);
      }
    }
  }

  function updateEnemyBullets(dt) {
    for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = enemyBullets[i];
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.ttl -= dt;

      const dx = b.mesh.position.x - player.x;
      const dy = b.mesh.position.y - player.y;
      const dz = b.mesh.position.z - 0;
      if (Math.hypot(dx, dy, dz) < 1.2 && state === "playing") {
        damagePlayer(1);
        scene.remove(b.mesh);
        enemyBullets.splice(i, 1);
        continue;
      }
      if (b.ttl <= 0 || b.mesh.position.z > 16) {
        scene.remove(b.mesh);
        enemyBullets.splice(i, 1);
      }
    }
  }

  function updateCrystals(dt, speed) {
    for (let i = crystals.length - 1; i >= 0; i -= 1) {
      const c = crystals[i];
      c.ttl -= dt;
      c.group.position.z += speed * dt;
      c.group.rotation.y += c.spin * dt;
      c.group.position.y += Math.sin(elapsed * 3 + i) * 0.012;
      const dx = c.group.position.x - player.x;
      const dy = c.group.position.y - player.y;
      if (Math.abs(c.group.position.z) < 1.8 && Math.hypot(dx, dy) < 1.5 && state === "playing") {
        score += 25;
        if (shield < SHIELD_MAX && Math.random() < 0.2) {
          shield += 1;
          shell.setStat("shield", `${shield}/${SHIELD_MAX}`, { urgent: shield <= 1 });
          shell.toast("SHIELD +1", 900);
        }
        shell.audio.tone(1180, 0.08, "sine", 0.03);
        shell.audio.tone(1560, 0.1, "sine", 0.02, 0.07);
        scene.remove(c.group);
        crystals.splice(i, 1);
        continue;
      }
      if (c.group.position.z > 15 || c.ttl <= 0) {
        scene.remove(c.group);
        crystals.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const s = Math.max(0.1, p.ttl / p.max);
      p.mesh.scale.setScalar(s);
    }
  }

  function updateStars(dt, speed) {
    for (const layer of starLayers) {
      const arr = layer.positions;
      const step = (speed * 0.5 + 8) * layer.factor * dt;
      for (let i = 0; i < layer.count; i += 1) {
        arr[i * 3 + 2] += step;
        if (arr[i * 3 + 2] > 25) {
          arr[i * 3 + 2] -= 285;
          arr[i * 3] = rand(-layer.spread, layer.spread);
          arr[i * 3 + 1] = rand(-layer.spread * 0.55, layer.spread * 0.55);
        }
      }
      layer.points.geometry.attributes.position.needsUpdate = true;
    }
    planetA.rotation.y += dt * 0.035;
    planetB.rotation.y -= dt * 0.05;
  }

  function updateCamera(dt, boosting) {
    const k = 1 - Math.exp(-dt * 5);
    const desiredX = player.x * 0.55;
    const desiredY = player.y * 0.5 + 3.7;
    camera.position.x = lerp(camera.position.x, desiredX, k);
    camera.position.y = lerp(camera.position.y, desiredY, k);
    camera.position.z = lerp(camera.position.z, 11.5 + (boosting ? 1.2 : 0), k);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.9;
      camera.position.y += (Math.random() - 0.5) * shake * 0.7;
    }
    camera.lookAt(player.x * 0.78, player.y * 0.55 + 0.6, -18);
    const targetFov = 62 + (boosting ? 7 : 0) + Math.min(5, distance * 0.0015);
    camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 4));
    camera.updateProjectionMatrix();
  }

  function updateHud() {
    shell.setStat("score", score.toLocaleString("id-ID"));
    shell.setStat("shield", `${shield}/${SHIELD_MAX}`, { urgent: shield <= 1 });
    shell.setStat("dist", `${Math.floor(distance)} m`);
    shell.setStat("best", bestScore.toLocaleString("id-ID"));
    cooldownFill.style.width = `${Math.round((1 - clamp(cooldown / LASER_COOLDOWN, 0, 1)) * 100)}%`;
    boostFill.style.width = `${Math.round((boost / BOOST_MAX) * 100)}%`;
    boostWrap.style.opacity = boost <= 0.05 ? "0.45" : "1";
    flashEl.style.opacity = String(flash * 0.9);
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function pointerTarget(event) {
    const rect = shell.canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    target.x = clamp(nx * 16, -14, 14);
    target.y = clamp(ny * 7 + 0.8, -5.5, 7.5);
    aimAt = performance.now();
  }

  shell.stage.addEventListener("pointerdown", (event) => {
    if (state !== "playing") return;
    if (event.target.closest("button")) return;
    event.preventDefault();
    dragging = true;
    if (event.pointerType === "mouse") mouseFire = true;
    pointerTarget(event);
    if (event.pointerType === "mouse" && event.button !== 0) return;
  });

  window.addEventListener("pointermove", (event) => {
    if (state !== "playing") return;
    if (event.pointerType === "mouse") {
      pointerTarget(event);
    } else if (dragging) {
      pointerTarget(event);
    }
  });

  window.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    dragging = false;
    mouseFire = false;
    if (event.pointerType !== "mouse") {
      aimAt = 0;
    }
  });

  window.addEventListener("pointercancel", () => {
    dragging = false;
    mouseFire = false;
  });

  shell.stage.addEventListener("pointerleave", () => {
    if (state === "playing") aimAt = 0;
  });

  function bindHold(el, on, off) {
    el.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      el.setPointerCapture?.(event.pointerId);
      on();
    });
    const end = (event) => {
      event.preventDefault();
      off();
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("lostpointercapture", off);
  }

  bindHold(fireBtn, () => { touchFire = true; }, () => { touchFire = false; });
  bindHold(boostBtn, () => { boostHeld = true; }, () => { boostHeld = false; });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (shell.overlayVisible) return;
    if (["Space", "ShiftLeft", "ShiftRight", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "Space") keys.fire = true;
    else if (event.code === "ShiftLeft" || event.code === "ShiftRight") boostHeld = true;
    else if (event.code === "ArrowLeft" || event.code === "KeyA") keys.left = true;
    else if (event.code === "ArrowRight" || event.code === "KeyD") keys.right = true;
    else if (event.code === "ArrowUp") keys.aimUp = true;
    else if (event.code === "ArrowDown") keys.aimDown = true;
    else if (event.code === "KeyW") keys.throttleUp = true;
    else if (event.code === "KeyS") keys.throttleDown = true;
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (event.code === "Space") keys.fire = false;
    else if (event.code === "ShiftLeft" || event.code === "ShiftRight") boostHeld = false;
    else if (event.code === "ArrowLeft" || event.code === "KeyA") keys.left = false;
    else if (event.code === "ArrowRight" || event.code === "KeyD") keys.right = false;
    else if (event.code === "ArrowUp") keys.aimUp = false;
    else if (event.code === "ArrowDown") keys.aimDown = false;
    else if (event.code === "KeyW") keys.throttleUp = false;
    else if (event.code === "KeyS") keys.throttleDown = false;
  });

  // ---------------------------------------------------------------------------
  // Alur game
  // ---------------------------------------------------------------------------

  function clearWorld() {
    for (const a of asteroids) scene.remove(a.group);
    for (const d of drones) scene.remove(d.group);
    for (const l of lasers) scene.remove(l.mesh);
    for (const b of enemyBullets) scene.remove(b.mesh);
    for (const c of crystals) scene.remove(c.group);
    for (const p of particles) scene.remove(p.mesh);
    asteroids = [];
    drones = [];
    lasers = [];
    enemyBullets = [];
    crystals = [];
    particles = [];
  }

  function startGame() {
    shell.audio.ensure();
    clearWorld();
    score = 0;
    shield = SHIELD_MAX;
    invuln = 0;
    cooldown = 0;
    boost = BOOST_MAX;
    shake = 0;
    flash = 0;
    distance = 0;
    spawnTimer = 0.9;
    droneTimer = 4.5;
    player.x = 0;
    player.y = 1;
    target.x = 0;
    target.y = 1;
    aimAt = performance.now();
    mouseFire = false;
    touchFire = false;
    boostHeld = false;
    keys.fire = false;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("TERBANG");
    last = performance.now();
    updateHud();
    shell.toast("HINDARI ASTEROID · TEMBAK DRONE · AMBIL KRISTAL", 1900);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("TERBANG");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      mouseFire = false;
      touchFire = false;
      dragging = false;
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Skor ${score.toLocaleString("id-ID")} · jarak ${Math.floor(distance)} m · shield ${shield}/${SHIELD_MAX}.`,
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
    if (state !== "playing") return;
    state = "over";
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (distance > bestDistance) {
      bestDistance = distance;
      storeSet(BEST_DIST_KEY, Math.floor(bestDistance));
    }
    updateHud();
    shell.setStatus("HANCUR");
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "SHIELD HABIS",
      text: `Skor ${score.toLocaleString("id-ID")} · jarak ${Math.floor(distance)} m · rekor ${bestScore.toLocaleString("id-ID")}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.audio.noise(0.5, 0.05, 240);
    shell.audio.sweep(420, 60, 0.8, "sawtooth", 0.045);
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

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;

    if (state === "playing" || state === "paused") {
      const boosting = updateBoost(state === "playing" ? dt : 0);
      const speed = forwardSpeed();
      if (state === "playing") {
        updateShip(dt);
        updateWorld(dt, speed, boosting);
        updateCamera(dt, boosting);
        hudClock += dt;
        if (hudClock >= 0.1) {
          hudClock = 0;
          updateHud();
        }
      }
      updateStars(state === "playing" ? dt : 0, speed);
      if (state === "paused") updateCamera(0, boosting);
    } else {
      updateStars(dt, 12);
      updateParticles(dt);
      updateCamera(dt, false);
    }

    if (state !== "playing") updateHud();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function init() {
    buildScene();
    buildShip();
    resize();
    shell.setStat("best", bestScore.toLocaleString("id-ID"));
    shell.showOverlay({
      mode: "start",
      eyebrow: "ARCADE / 10",
      title: "SPACE FLIGHT",
      text: "Terbang di jalur asteroid neon. Gerakkan kapal dengan mouse atau sentuh, tembak asteroid dan drone, ambil kristal energi, dan jaga tiga titik shield.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
