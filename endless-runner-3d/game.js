(() => {
  "use strict";

  const { clamp, rand, randInt, num, storeSet } = Arcade;
  const BEST_SCORE_KEY = "classicGame.endlessRunner.bestScore";
  const BEST_DISTANCE_KEY = "classicGame.endlessRunner.bestDistance";

  let shell;
  let renderer;
  let scene;
  let camera;
  let playerGroup;
  let bodyGroup;
  let legL;
  let legR;
  let armL;
  let armR;
  let magnetBadge;

  const CHUNK_LEN = 26;
  const CHUNK_COUNT = 13;
  const LANE_SPACING = 3;
  const chunks = [];
  let frontZ = 0;

  let state = "menu";
  let last = performance.now();
  let distance = 0;
  let speed = 14;
  let coins = 0;
  let score = 0;
  let bestScore = num(BEST_SCORE_KEY, 0);
  let bestDistance = num(BEST_DISTANCE_KEY, 0);
  let magnetTimer = 0;
  let shake = 0;

  const player = { lane: 0, targetLane: 0, x: 0, y: 0, vy: 0, jumpHeight: 0, sliding: 0, grounded: true };
  const keys = Object.create(null);

  shell = Arcade.createShell({
    game: "endlessRunner",
    brand: "ENDLESS<span>RUNNER</span>",
    title: "ENDLESS RUNNER 3D",
    footer: "ENDLESS RUNNER 3D · RUNNER / 07",
    accent: "#5ee7ff",
    status: "SIAP",
    hint: "<kbd>A</kbd>/<kbd>D</kbd> pindah lajur · <kbd>W</kbd>/<kbd>Space</kbd> lompat · <kbd>S</kbd> meluncur",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "dist", label: "JARAK", value: "0 m", className: "accent-cyan" },
      { key: "coins", label: "KOIN", value: "0", className: "accent-gold" },
      { key: "best", label: "TERBAIK", value: String(bestScore) }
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
  scene.background = new THREE.Color(0x03070c);
  scene.fog = new THREE.FogExp2(0x03070c, 0.011);

  camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
  camera.position.set(0, 4.6, -8.6);

  magnetBadge = document.createElement("div");
  magnetBadge.className = "run-magnet";
  magnetBadge.textContent = "MAGNET AKTIF";
  shell.ui.appendChild(magnetBadge);

  const hint = document.createElement("div");
  hint.className = "run-hint";
  hint.textContent = "SWIPE / WASD · LOMPATI PEMBATAS RENDAH · MELUNCUR DI PALANG TINGGI";
  shell.ui.appendChild(hint);

  // ---------------------------------------------------------------------------
  // Material bersama
  // ---------------------------------------------------------------------------

  const COLORS = [0x5ee7ff, 0xff5bd8, 0xffd166, 0x4fffb0, 0xb388ff];

  function makeRoadTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const c = canvas.getContext("2d");
    c.fillStyle = "#08121b";
    c.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 260; i += 1) {
      const v = 10 + Math.random() * 14;
      c.fillStyle = `rgba(${v}, ${v + 8}, ${v + 14}, .8)`;
      c.fillRect(Math.random() * 128, Math.random() * 256, 1.5, 1.5);
    }
    c.strokeStyle = "rgba(94, 231, 255, .32)";
    c.lineWidth = 2;
    c.setLineDash([16, 18]);
    for (const x of [42, 86]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 256);
      c.stroke();
    }
    c.setLineDash([]);
    c.strokeStyle = "rgba(255, 91, 216, .5)";
    c.beginPath();
    c.moveTo(5, 0);
    c.lineTo(5, 256);
    c.stroke();
    c.strokeStyle = "rgba(94, 231, 255, .5)";
    c.beginPath();
    c.moveTo(123, 0);
    c.lineTo(123, 256);
    c.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 3);
    texture.anisotropy = 4;
    return texture;
  }

  const roadTexture = makeRoadTexture();
  const roadGeo = new THREE.PlaneGeometry(12, CHUNK_LEN);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture, roughness: 0.9, metalness: 0.1 });
  const edgeGeo = new THREE.BoxGeometry(0.18, 0.06, CHUNK_LEN);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff });
  const edgeMatPink = new THREE.MeshBasicMaterial({ color: 0xff5bd8 });
  const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
  const buildingMat = new THREE.MeshStandardMaterial({ color: 0x0b1923, roughness: 0.75, metalness: 0.25 });
  const buildingTopGeo = new THREE.BoxGeometry(1.06, 0.18, 1.06);
  const buildingTopMats = COLORS.map((color) => new THREE.MeshBasicMaterial({ color }));

  const blockGeo = new THREE.BoxGeometry(1.9, 1.7, 1);
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x101d26, roughness: 0.7, metalness: 0.3 });
  const neonMats = {
    pink: new THREE.MeshBasicMaterial({ color: 0xff5bd8 }),
    gold: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    mint: new THREE.MeshBasicMaterial({ color: 0x4fffb0 })
  };
  const lowGeo = new THREE.BoxGeometry(2.3, 0.55, 0.55);
  const highGeo = new THREE.BoxGeometry(2.5, 1.05, 0.5);
  const postGeo = new THREE.BoxGeometry(0.18, 1.9, 0.18);
  const coinGeo = new THREE.TorusGeometry(0.26, 0.08, 8, 14);
  const coinMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const magnetGeo = new THREE.OctahedronGeometry(0.34, 0);
  const magnetMat = new THREE.MeshBasicMaterial({ color: 0xff5bd8 });

  // ---------------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------------

  function buildPlayer() {
    playerGroup = new THREE.Group();
    bodyGroup = new THREE.Group();
    playerGroup.add(bodyGroup);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.12, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x0b3f4c, emissive: 0x0d7f92, emissiveIntensity: 1.1, metalness: 0.4, roughness: 0.3 })
    );
    board.position.y = 0.16;
    playerGroup.add(board);

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 3.4),
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.16, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.04;
    playerGroup.add(glow);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.95, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x123444, emissive: 0x0a2c38, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.35 })
    );
    torso.position.y = 1.25;
    bodyGroup.add(torso);

    const jacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.32, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xff5bd8 })
    );
    jacket.position.y = 1.45;
    bodyGroup.add(jacket);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xbfeef5, roughness: 0.6 })
    );
    head.position.y = 1.93;
    bodyGroup.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.12, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff })
    );
    visor.position.set(0, 1.95, 0.25);
    bodyGroup.add(visor);

    const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.3);
    legGeo.translate(0, -0.39, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x0a1a22, roughness: 0.8 });
    legL = new THREE.Mesh(legGeo, legMat);
    legR = new THREE.Mesh(legGeo, legMat);
    legL.position.set(-0.22, 0.78, 0);
    legR.position.set(0.22, 0.78, 0);
    bodyGroup.add(legL, legR);

    const armGeo = new THREE.BoxGeometry(0.18, 0.7, 0.22);
    armGeo.translate(0, -0.35, 0);
    armL = new THREE.Mesh(armGeo, legMat);
    armR = new THREE.Mesh(armGeo, legMat);
    armL.position.set(-0.52, 1.55, 0);
    armR.position.set(0.52, 1.55, 0);
    armL.rotation.z = 0.18;
    armR.rotation.z = -0.18;
    bodyGroup.add(armL, armR);

    playerGroup.position.set(0, 0, 0);
    scene.add(playerGroup);
  }

  // ---------------------------------------------------------------------------
  // Chunks
  // ---------------------------------------------------------------------------

  function addBuilding(group, side, localZ, index) {
    const w = 5 + Math.random() * 4;
    const d = 5 + Math.random() * 4;
    const h = 7 + Math.random() * 16;
    const x = side * (9.5 + Math.random() * 5);

    const body = new THREE.Mesh(buildingGeo, buildingMat);
    body.scale.set(w, h, d);
    body.position.set(x, h / 2, localZ);
    group.add(body);

    const top = new THREE.Mesh(buildingTopGeo, buildingTopMats[index % buildingTopMats.length]);
    top.scale.set(w, 1, d);
    top.position.set(x, h + 0.06, localZ);
    group.add(top);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, h * 0.55, 0.16),
      buildingTopMats[(index + 2) % buildingTopMats.length]
    );
    strip.position.set(x + side * (w / 2 - 0.2), h * 0.42, localZ + d / 2 - 0.2);
    group.add(strip);
  }

  function addRoad(group) {
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, CHUNK_LEN / 2);
    group.add(road);

    const left = new THREE.Mesh(edgeGeo, edgeMat);
    left.position.set(-5.95, 0.05, CHUNK_LEN / 2);
    group.add(left);
    const right = new THREE.Mesh(edgeGeo, edgeMatPink);
    right.position.set(5.95, 0.05, CHUNK_LEN / 2);
    group.add(right);

    addBuilding(group, -1, 6 + rand(0, 5), randInt(0, 4));
    addBuilding(group, 1, 14 + rand(0, 6), randInt(0, 4));
  }

  function makeObstacle(kind, lane, localZ) {
    const group = new THREE.Group();
    if (kind === "block") {
      const body = new THREE.Mesh(blockGeo, blockMat);
      body.position.y = 0.85;
      group.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.16, 1.04), neonMats.pink);
      top.position.y = 1.72;
      group.add(top);
    } else if (kind === "low") {
      const bar = new THREE.Mesh(lowGeo, neonMats.gold);
      bar.position.y = 0.28;
      group.add(bar);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.16), neonMats.gold);
      post.position.set(-1.05, 0.35, 0);
      group.add(post);
      const post2 = post.clone();
      post2.position.x = 1.05;
      group.add(post2);
    } else {
      const bar = new THREE.Mesh(highGeo, neonMats.mint);
      bar.position.y = 1.85;
      group.add(bar);
      const left = new THREE.Mesh(postGeo, neonMats.mint);
      left.position.set(-1.15, 0.95, 0);
      group.add(left);
      const right = left.clone();
      right.position.x = 1.15;
      group.add(right);
    }
    group.position.set(lane * LANE_SPACING, 0, localZ);
    return group;
  }

  function addCoin(group, lane, localZ) {
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position.set(lane * LANE_SPACING, 1.15, localZ);
    group.add(mesh);
    return mesh;
  }

  function clearGroup(group) {
    while (group.children.length) group.remove(group.children[group.children.length - 1]);
  }

  function fillChunk(chunk, withItems) {
    clearGroup(chunk.group);
    chunk.items = [];
    addRoad(chunk.group);
    if (!withItems) return;

    const rowCount = Math.random() < 0.5 ? 2 : 1;
    for (let row = 0; row < rowCount; row += 1) {
      const localZ = 6 + row * 11 + rand(-1, 1);
      const freeLane = randInt(-1, 1);
      const blocked = [-1, 0, 1].filter((lane) => lane !== freeLane);
      if (Math.random() < 0.45) blocked.pop();
      for (const lane of blocked) {
        const roll = Math.random();
        const kind = roll < 0.4 ? "block" : roll < 0.72 ? "low" : "high";
        const group = makeObstacle(kind, lane, localZ);
        chunk.group.add(group);
        chunk.items.push({ kind: "obstacle", type: kind, lane, localZ, group });
      }
      if (Math.random() < 0.75) {
        const count = randInt(3, 5);
        for (let i = 0; i < count; i += 1) {
          const lz = localZ - 5 + i * 2.2;
          const mesh = addCoin(chunk.group, freeLane, lz);
          chunk.items.push({ kind: "coin", lane: freeLane, localZ: lz, mesh, collected: false });
        }
      }
      if (Math.random() < 0.07) {
        const lz = localZ + 5;
        const mesh = new THREE.Mesh(magnetGeo, magnetMat);
        mesh.position.set(freeLane * LANE_SPACING, 1.15, lz);
        chunk.group.add(mesh);
        chunk.items.push({ kind: "magnet", lane: freeLane, localZ: lz, mesh, collected: false });
      }
    }
  }

  function buildChunks() {
    for (let i = 0; i < CHUNK_COUNT; i += 1) {
      const group = new THREE.Group();
      scene.add(group);
      const chunk = { group, z: -30 + i * CHUNK_LEN, items: [] };
      group.position.z = chunk.z;
      scene.add(group);
      chunks.push(chunk);
      fillChunk(chunk, chunk.z > 40);
    }
    frontZ = chunks[chunks.length - 1].z;
  }

  function recycleChunks() {
    for (const chunk of chunks) {
      if (chunk.z > -60) continue;
      chunk.z = frontZ + CHUNK_LEN;
      frontZ = chunk.z;
      chunk.group.position.z = chunk.z;
      fillChunk(chunk, true);
    }
  }

  // ---------------------------------------------------------------------------
  // Scene
  // ---------------------------------------------------------------------------

  function buildScene() {
    scene.add(new THREE.HemisphereLight(0x7bc9ff, 0x081017, 1.5));
    const moon = new THREE.DirectionalLight(0xbfe6ff, 1.9);
    moon.position.set(24, 60, -30);
    scene.add(moon);
    const warm = new THREE.DirectionalLight(0xff8c42, 0.45);
    warm.position.set(-40, 25, 30);
    scene.add(warm);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshStandardMaterial({ color: 0x03070c, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.08, 150);
    scene.add(ground);

    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 420; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 180 + Math.random() * 60;
      starPos.push(Math.cos(a) * r, 30 + Math.random() * 110, Math.sin(a) * r + 120);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9edfff, size: 0.8 })));
  }

  // ---------------------------------------------------------------------------
  // Reset dan loop
  // ---------------------------------------------------------------------------

  function resetGame() {
    distance = 0;
    speed = 14;
    coins = 0;
    score = 0;
    magnetTimer = 0;
    shake = 0;
    player.lane = 0;
    player.targetLane = 0;
    player.x = 0;
    player.y = 0;
    player.vy = 0;
    player.sliding = 0;
    player.grounded = true;
    playerGroup.position.set(0, 0, 0);
    playerGroup.rotation.set(0, 0, 0);
    bodyGroup.rotation.set(0, 0, 0);
    bodyGroup.scale.set(1, 1, 1);
    chunks.forEach((chunk, i) => {
      chunk.z = -30 + i * CHUNK_LEN;
      chunk.group.position.z = chunk.z;
      fillChunk(chunk, chunk.z > 40);
    });
    frontZ = chunks[chunks.length - 1].z;
    magnetBadge.classList.remove("show");
    shell.setStats({ score: 0, dist: "0 m", coins: 0, best: bestScore });
    shell.setStat("dist", "0 m");
    shell.setStat("coins", 0);
  }

  function startGame() {
    shell.audio.ensure();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("LARI");
    last = performance.now();
    shell.toast("HINDARI RINTANGAN · AMBIL KOIN", 1500);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("LARI");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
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

  function gameOver() {
    if (state !== "playing") return;
    state = "over";
    if (score > bestScore) {
      bestScore = score;
      storeSet(BEST_SCORE_KEY, bestScore);
    }
    if (distance > bestDistance) {
      bestDistance = distance;
      storeSet(BEST_DISTANCE_KEY, Math.floor(bestDistance));
    }
    shell.setStat("best", bestScore.toLocaleString("id-ID"));
    shell.showOverlay({
      mode: "over",
      eyebrow: "GAME OVER",
      title: "TABRAKAN",
      text: `Jarak ${Math.floor(distance)} m · ${coins} koin · skor ${score.toLocaleString("id-ID")}. Terbaik: ${bestScore.toLocaleString("id-ID")}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("GAME OVER");
    shell.audio.noise(0.35, 0.05, 500);
  }

  function hitObstacle() {
    if (state !== "playing") return;
    shake = 1;
    gameOver();
  }

  function collectCoin(item) {
    if (item.collected) return;
    item.collected = true;
    item.mesh.visible = false;
    coins += 1;
    score += 10;
    shell.audio.tone(1180, 0.05, "sine", 0.02);
  }

  function collectMagnet(item) {
    if (item.collected) return;
    item.collected = true;
    item.mesh.visible = false;
    magnetTimer = 6;
    shell.audio.tone(660, 0.08, "triangle", 0.03);
    shell.audio.tone(990, 0.1, "triangle", 0.025, 0.07);
    magnetBadge.classList.add("show");
  }

  function updatePlayer(dt) {
    const diff = player.targetLane - player.lane;
    player.lane += diff * Math.min(1, dt * 12);
    if (Math.abs(diff) < 0.02) player.lane = player.targetLane;
    player.x = player.lane * LANE_SPACING;

    if (!player.grounded) {
      player.vy -= 24 * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.grounded = true;
      }
    }

    if (player.sliding > 0) {
      player.sliding -= dt;
      if (player.sliding <= 0) bodyGroup.scale.set(1, 1, 1);
    }

    playerGroup.position.set(player.x, player.y, 0);
    const tilt = clamp(-diff * 0.18, -0.25, 0.25);
    playerGroup.rotation.z = tilt;
    bodyGroup.rotation.x = player.grounded ? -0.12 : -0.28;
    const run = performance.now() * 0.012;
    legL.rotation.x = Math.sin(run) * 0.7;
    legR.rotation.x = Math.sin(run + Math.PI) * 0.7;
    armL.rotation.x = Math.sin(run + Math.PI) * 0.55;
    armR.rotation.x = Math.sin(run) * 0.55;
  }

  function updateWorld(dt) {
    speed = 14 + Math.min(16, distance * 0.08);
    const move = speed * dt;
    distance += move;
    score += move * 0.5;
    if (score > bestScore) bestScore = Math.floor(score);

    for (const chunk of chunks) {
      chunk.z -= move;
      chunk.group.position.z = chunk.z;
    }
    recycleChunks();

    if (magnetTimer > 0) {
      magnetTimer -= dt;
      if (magnetTimer <= 0) magnetBadge.classList.remove("show");
    }

    for (const chunk of chunks) {
      for (const item of chunk.items) {
        const worldZ = chunk.z + item.localZ;
        if (item.kind === "obstacle") {
          if (worldZ > -1.3 && worldZ < 1.3 && Math.abs(player.x - item.lane * LANE_SPACING) < 1.05) {
            if (item.type === "block") hitObstacle();
            else if (item.type === "low" && player.y < 0.82) hitObstacle();
            else if (item.type === "high" && player.sliding <= 0) hitObstacle();
          }
        } else if (item.kind === "coin") {
          if (item.collected) continue;
          const close = magnetTimer > 0
            ? worldZ > -1 && worldZ < 16
            : worldZ > -1.2 && worldZ < 1.2 && Math.abs(player.x - item.lane * LANE_SPACING) < 1.2;
          if (close) {
            if (magnetTimer > 0) {
              item.mesh.position.x += (player.x - item.mesh.position.x) * Math.min(1, dt * 8);
              item.mesh.position.z += (0 - item.localZ) * Math.min(1, dt * 3);
              if (worldZ < 2.5) collectCoin(item);
            } else {
              collectCoin(item);
            }
          }
        } else if (item.kind === "magnet") {
          if (item.collected) continue;
          if (worldZ > -1.2 && worldZ < 1.2 && Math.abs(player.x - item.lane * LANE_SPACING) < 1.2) {
            collectMagnet(item);
          }
        }
      }
    }

    for (const item of chunks.flatMap((c) => c.items)) {
      if (item.mesh && item.kind === "coin" && !item.collected) {
        item.mesh.rotation.y += dt * 4;
      } else if (item.mesh && item.kind === "magnet" && !item.collected) {
        item.mesh.rotation.y += dt * 3;
        item.mesh.rotation.x += dt * 1.5;
      }
    }

    if (shake > 0) shake = Math.max(0, shake - dt * 3);
  }

  function updateCamera(dt) {
    const desiredX = player.x * 0.35;
    const k = 1 - Math.exp(-dt * 6);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, k);
    camera.position.y = 4.6 + (player.y > 0 ? 0.4 : 0);
    camera.position.z = -8.6;
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    }
    camera.lookAt(player.x * 0.25, 1.2 + player.y * 0.3, 7);
    const targetFov = 62 + (speed - 14) * 0.55;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }

  function updateHud() {
    shell.setStat("score", Math.floor(score).toLocaleString("id-ID"));
    shell.setStat("dist", `${Math.floor(distance)} m`);
    shell.setStat("coins", coins);
    if (bestScore > 0) shell.setStat("best", bestScore.toLocaleString("id-ID"));
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function jump() {
    if (state !== "playing" || !player.grounded) return;
    player.vy = 8;
    player.grounded = false;
    player.y = 0.01;
    shell.audio.tone(520, 0.07, "triangle", 0.02);
  }

  function slide() {
    if (state !== "playing" || player.sliding > 0) return;
    player.sliding = 0.65;
    bodyGroup.scale.set(1, 0.55, 1);
    shell.audio.sweep(400, 160, 0.18, "triangle", 0.018);
  }

  function moveLane(dir) {
    if (state !== "playing") return;
    player.targetLane = clamp(player.targetLane + dir, -1, 1);
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "KeyA", "ArrowRight", "KeyD", "ArrowUp", "KeyW", "ArrowDown", "KeyS", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      if (!event.repeat) moveLane(-1);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      if (!event.repeat) moveLane(1);
    } else if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") {
      if (!event.repeat) jump();
    } else if (event.code === "ArrowDown" || event.code === "KeyS") {
      if (!event.repeat) slide();
    }
  }, { passive: false });

  Arcade.attachSwipe(shell.stage, (dir) => {
    if (state !== "playing") return;
    if (dir === "left") moveLane(-1);
    else if (dir === "right") moveLane(1);
    else if (dir === "up") jump();
    else if (dir === "down") slide();
  });

  // ---------------------------------------------------------------------------
  // Resize / loop / init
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
    if (state === "playing") {
      updateWorld(dt);
      updatePlayer(dt);
      updateCamera(dt);
      updateHud();
    } else {
      updateCamera(dt);
      if (playerGroup) {
        const run = performance.now() * 0.004;
        bodyGroup.rotation.x = -0.1;
        legL.rotation.x = Math.sin(run) * 0.2;
        legR.rotation.x = Math.sin(run + Math.PI) * 0.2;
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function init() {
    buildScene();
    buildPlayer();
    buildChunks();

    for (const chunk of chunks) {
      for (const item of chunk.items) {
        if (item.kind === "coin") item.mesh.rotation.y = Math.random() * 6;
      }
    }

    resetGame();
    resize();
    shell.showOverlay({
      mode: "start",
      eyebrow: "RUNNER / 07",
      title: "ENDLESS RUNNER",
      text: "Berlari tanpa akhir di jalan neon. Pindah lajur, lompati pembatas rendah, dan meluncur di bawah palang tinggi.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    shell.setStat("best", bestScore.toLocaleString("id-ID"));
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
