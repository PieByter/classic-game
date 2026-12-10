(() => {
  "use strict";

  const { clamp, lerp, num, storeSet } = Arcade;
  const BEST_LAP_KEY = "classicGame.balapNeon.bestLap";
  const BEST_TOTAL_KEY = "classicGame.balapNeon.bestTotal";
  const TOTAL_LAPS = 3;

  let shell;
  let renderer;
  let scene;
  let camera;
  let carGroup;
  let gates = [];
  let trackSamples = [];
  let startPos = null;
  let startTan = null;
  let curve;
  let minimap;
  let mmCtx;
  let cpBadge;
  let engineAudio = null;

  let state = "menu";
  let last = performance.now();
  let raceTime = 0;
  let lapTime = 0;
  let completedLaps = 0;
  let nextCp = 0;
  let bestLap = num(BEST_LAP_KEY, 0);
  let bestTotal = num(BEST_TOTAL_KEY, 0);
  let shake = 0;
  let hudClock = 0;
  let crashCooldown = 0;
  let resetHint = 0;

  const keys = Object.create(null);
  const touch = { steer: 0, gas: false, brake: false };
  const car = { x: 0, z: 0, heading: 0, speed: 0 };

  const HALF_WIDTH = 8;
  const MAX_SPEED = 32;

  shell = Arcade.createShell({
    game: "balapNeon",
    brand: "BALAP<span>NEON</span>",
    title: "BALAP NEON 3D",
    footer: "BALAP NEON 3D · RACING / 05",
    accent: "#ffd166",
    status: "SIAP",
    hint: "<kbd>W</kbd> gas · <kbd>S</kbd> rem · <kbd>A</kbd>/<kbd>D</kbd> belok · <kbd>R</kbd> reset",
    stats: [
      { key: "lap", label: "LAP", value: "1/3" },
      { key: "time", label: "WAKTU", value: "0:00.0", className: "accent-cyan" },
      { key: "best", label: "LAP TERBAIK", value: bestLap > 0 ? fmt(bestLap) : "—" }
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
  scene.fog = new THREE.FogExp2(0x03070c, 0.0085);

  camera = new THREE.PerspectiveCamera(58, 1, 0.1, 320);
  camera.position.set(0, 6, -12);

  // ---------------------------------------------------------------------------
  // HUD tambahan
  // ---------------------------------------------------------------------------

  minimap = document.createElement("canvas");
  minimap.className = "balap-minimap";
  minimap.width = 264;
  minimap.height = 264;
  shell.ui.appendChild(minimap);
  mmCtx = minimap.getContext("2d");

  cpBadge = document.createElement("div");
  cpBadge.className = "balap-cp";
  cpBadge.textContent = "CHECKPOINT 1/6";
  shell.ui.appendChild(cpBadge);

  const hint = document.createElement("div");
  hint.className = "balap-hint";
  hint.textContent = "IKUTI GAPURA GOLD · 3 LAP · R UNTUK RESET KE CHECKPOINT";
  shell.ui.appendChild(hint);

  const btnWrap = document.createElement("div");
  btnWrap.className = "balap-buttons";
  btnWrap.innerHTML = `
    <button class="balap-btn" type="button" data-act="brake">REM</button>
    <button class="balap-btn" type="button" data-act="gas">GAS</button>
    <button class="balap-btn reset" type="button" data-act="reset" aria-label="Reset ke checkpoint">↺</button>
  `;
  shell.ui.appendChild(btnWrap);
  const resetBtn = btnWrap.querySelector('[data-act="reset"]');
  resetBtn.style.width = "44px";
  resetBtn.style.height = "44px";
  resetBtn.style.fontSize = "16px";

  const joystick = Arcade.createJoystick(shell.ui, (s) => { touch.steer = s.x; });

  // ---------------------------------------------------------------------------
  // Track
  // ---------------------------------------------------------------------------

  function buildTrack() {
    const points = [
      new THREE.Vector3(-48, 0, -32),
      new THREE.Vector3(-8, 0, -52),
      new THREE.Vector3(42, 0, -46),
      new THREE.Vector3(66, 0, -18),
      new THREE.Vector3(64, 0, 20),
      new THREE.Vector3(36, 0, 48),
      new THREE.Vector3(-2, 0, 56),
      new THREE.Vector3(-42, 0, 48),
      new THREE.Vector3(-68, 0, 20),
      new THREE.Vector3(-70, 0, -10)
    ];
    curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.5);

    const N = 720;
    const positions = [];
    const indices = [];
    trackSamples = [];

    for (let i = 0; i <= N; i += 1) {
      const u = (i % N) / N;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const rx = t.z;
      const rz = -t.x;
      const leftX = p.x + rx * HALF_WIDTH;
      const leftZ = p.z + rz * HALF_WIDTH;
      const rightX = p.x - rx * HALF_WIDTH;
      const rightZ = p.z - rz * HALF_WIDTH;
      positions.push(leftX, 0.02, leftZ, rightX, 0.02, rightZ);
      if (i < N) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      if (i < N) {
        trackSamples.push({ u, x: p.x, z: p.z, tx: t.x, tz: t.z, rx, rz });
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x0a1520,
      roughness: 0.85,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    scene.add(road);

    const leftPts = [];
    const rightPts = [];
    for (let i = 0; i <= N; i += 1) {
      const u = (i % N) / N;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const rx = t.z;
      const rz = -t.x;
      leftPts.push(new THREE.Vector3(p.x + rx * (HALF_WIDTH + 0.08), 0.05, p.z + rz * (HALF_WIDTH + 0.08)));
      rightPts.push(new THREE.Vector3(p.x - rx * (HALF_WIDTH + 0.08), 0.05, p.z - rz * (HALF_WIDTH + 0.08)));
    }
    const edgeA = new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftPts), new THREE.LineBasicMaterial({ color: 0x5ee7ff }));
    const edgeB = new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightPts), new THREE.LineBasicMaterial({ color: 0xff5bd8 }));
    scene.add(edgeA, edgeB);

    const dashGeo = new THREE.BoxGeometry(0.18, 0.04, 2.2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0x2b6774 });
    const dashCount = 96;
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dashCount; i += 1) {
      const u = i / dashCount;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      dummy.position.set(p.x, 0.05, p.z);
      dummy.rotation.set(0, Math.atan2(t.x, t.z), 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    scene.add(dashes);

    const startSample = trackSamples[0];
    startPos = new THREE.Vector3(startSample.x, 0, startSample.z);
    startTan = new THREE.Vector2(startSample.tx, startSample.tz);
    car.x = startPos.x;
    car.z = startPos.z;
    car.heading = Math.atan2(startSample.tx, startSample.tz);

    buildCity();
    buildGates();
    buildCar();
    drawStaticMinimap();
  }

  function buildCity() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshStandardMaterial({ color: 0x03070c, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    const citySamples = [];
    for (let i = 0; i < 120; i += 1) citySamples.push(curve.getPointAt(i / 120));

    const spots = [];
    for (let gx = -100; gx <= 100; gx += 18) {
      for (let gz = -100; gz <= 100; gz += 18) {
        let ok = true;
        for (const p of citySamples) {
          if (Math.hypot(gx - p.x, gz - p.z) < 15.5) { ok = false; break; }
        }
        if (!ok) continue;
        if (Math.hypot(gx, gz) > 130) continue;
        spots.push({ x: gx + (Math.random() - 0.5) * 4, z: gz + (Math.random() - 0.5) * 4 });
      }
    }

    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b1822, roughness: 0.7, metalness: 0.25 });
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, spots.length);
    const bandGeo = new THREE.BoxGeometry(1.06, 0.14, 1.06);
    const bandMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bands = new THREE.InstancedMesh(bandGeo, bandMat, spots.length);
    const bands2 = new THREE.InstancedMesh(bandGeo, bandMat, spots.length);
    const neon = [0x5ee7ff, 0xff5bd8, 0xffd166, 0x4fffb0, 0xb388ff];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    spots.forEach((spot, i) => {
      const w = 6 + Math.random() * 6;
      const d = 6 + Math.random() * 6;
      const h = 6 + Math.random() * 18;
      dummy.position.set(spot.x, h / 2, spot.z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(spot.x, h * 0.78, spot.z);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      bands.setMatrixAt(i, dummy.matrix);
      color.setHex(neon[i % neon.length]);
      bands.setColorAt(i, color);

      dummy.position.set(spot.x, h * 0.4, spot.z);
      dummy.updateMatrix();
      bands2.setMatrixAt(i, dummy.matrix);
      bands2.setColorAt(i, color);
    });
    bodies.instanceMatrix.needsUpdate = true;
    bands.instanceMatrix.needsUpdate = true;
    bands2.instanceMatrix.needsUpdate = true;
    if (bands.instanceColor) bands.instanceColor.needsUpdate = true;
    if (bands2.instanceColor) bands2.instanceColor.needsUpdate = true;
    scene.add(bodies, bands, bands2);

    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 500; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.48;
      const r = 190;
      starPos.push(Math.cos(theta) * Math.cos(phi) * r, 40 + Math.sin(phi) * r, Math.sin(theta) * Math.cos(phi) * r);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9edfff, size: 0.7, sizeAttenuation: true })));

    const hemi = new THREE.HemisphereLight(0x7bc9ff, 0x081017, 1.4);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(0xbfe6ff, 1.8);
    moon.position.set(40, 80, -30);
    scene.add(moon);
    const warm = new THREE.DirectionalLight(0xff8c42, 0.5);
    warm.position.set(-50, 30, 40);
    scene.add(warm);
  }

  function makeGate(u, color, label) {
    const sample = trackSamples[Math.round(u * trackSamples.length) % trackSamples.length];
    const group = new THREE.Group();
    const postMat = new THREE.MeshBasicMaterial({ color });
    const beamMat = new THREE.MeshBasicMaterial({ color });
    const postGeo = new THREE.BoxGeometry(0.45, 6.2, 0.45);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sample.x + sample.rx * (HALF_WIDTH - 0.5) * side, 3.1, sample.z + sample.rz * (HALF_WIDTH - 0.5) * side);
      group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2, 0.4, 0.45), beamMat);
    beam.position.set(sample.x, 6.1, sample.z);
    beam.rotation.y = Math.atan2(sample.tx, sample.tz);
    group.add(beam);
    scene.add(group);
    return { u, x: sample.x, z: sample.z, materials: [postMat, beamMat], label };
  }

  const CP_US = [0.14, 0.29, 0.44, 0.59, 0.74, 0.89];

  function buildGates() {
    const start = makeGate(0, 0x5ee7ff, "START");
    gates = CP_US.map((u) => makeGate(u, 0xb388ff, "CP"));
    gates.unshift(start);
    paintGates();
  }

  function paintGates() {
    gates.forEach((gate, i) => {
      let color = 0xb388ff;
      if (i === 0) color = nextCp === 6 ? 0xffd166 : 0x5ee7ff;
      else if (i - 1 === nextCp) color = 0xffd166;
      else if (i - 1 < nextCp) color = 0x4fffb0;
      for (const mat of gate.materials) mat.color.setHex(color);
    });
  }

  function buildCar() {
    carGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x14c7e6, metalness: 0.4, roughness: 0.35, emissive: 0x05323c, emissiveIntensity: 0.8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 3.2), bodyMat);
    body.position.y = 0.55;
    carGroup.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.45, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x0a1a22, metalness: 0.6, roughness: 0.2, emissive: 0x0b2f3a, emissiveIntensity: 0.5 })
    );
    cabin.position.set(0, 0.98, -0.15);
    carGroup.add(cabin);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.6), new THREE.MeshBasicMaterial({ color: 0xbdf8ff }));
    nose.position.set(0, 0.62, 1.55);
    carGroup.add(nose);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0xff5bd8 }));
    tail.position.set(0, 0.62, -1.62);
    carGroup.add(tail);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x06090c, roughness: 0.95 });
    for (const dx of [-0.85, 0.85]) {
      for (const dz of [-1.02, 1.02]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(dx, 0.4, dz);
        carGroup.add(wheel);
      }
    }

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 4.2),
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.14, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.03;
    carGroup.add(glow);

    const lightGeo = new THREE.SphereGeometry(0.12, 6, 5);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    for (const dx of [-0.55, 0.55]) {
      const lamp = new THREE.Mesh(lightGeo, lightMat);
      lamp.position.set(dx, 0.62, 1.72);
      carGroup.add(lamp);
    }

    carGroup.position.set(car.x, 0, car.z);
    carGroup.rotation.y = car.heading;
    scene.add(carGroup);
  }

  // ---------------------------------------------------------------------------
  // Minimap
  // ---------------------------------------------------------------------------

  const mmState = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, scale: 1, pad: 10 };

  function computeBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of trackSamples) {
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
      minZ = Math.min(minZ, s.z);
      maxZ = Math.max(maxZ, s.z);
    }
    mmState.minX = minX;
    mmState.maxX = maxX;
    mmState.minZ = minZ;
    mmState.maxZ = maxZ;
    const span = Math.max(maxX - minX, maxZ - minZ) || 1;
    mmState.scale = (132 - 22) / span;
    mmState.pad = 11;
  }

  function mapPoint(x, z) {
    return {
      x: 11 + (x - mmState.minX) * mmState.scale,
      y: 11 + (z - mmState.minZ) * mmState.scale
    };
  }

  function drawStaticMinimap() {
    computeBounds();
  }

  function drawMinimap() {
    if (!trackSamples.length) return;
    const size = 132;
    mmCtx.setTransform(2, 0, 0, 2, 0, 0);
    mmCtx.clearRect(0, 0, size, size);

    mmCtx.strokeStyle = "rgba(94, 231, 255, .26)";
    mmCtx.lineWidth = 5;
    mmCtx.lineJoin = "round";
    mmCtx.beginPath();
    trackSamples.forEach((s, i) => {
      const p = mapPoint(s.x, s.z);
      if (i === 0) mmCtx.moveTo(p.x, p.y);
      else mmCtx.lineTo(p.x, p.y);
    });
    mmCtx.closePath();
    mmCtx.stroke();

    mmCtx.strokeStyle = "rgba(255, 91, 216, .35)";
    mmCtx.lineWidth = 1.5;
    mmCtx.stroke();

    gates.forEach((gate, i) => {
      const p = mapPoint(gate.x, gate.z);
      mmCtx.fillStyle = i === 0 ? "#5ee7ff" : i - 1 === nextCp ? "#ffd166" : i - 1 < nextCp ? "#4fffb0" : "#6a4b8f";
      mmCtx.beginPath();
      mmCtx.arc(p.x, p.y, i === 0 ? 3 : 2.1, 0, Math.PI * 2);
      mmCtx.fill();
    });

    const cp = mapPoint(car.x, car.z);
    const hx = Math.sin(car.heading);
    const hz = Math.cos(car.heading);
    const px = Math.cos(car.heading);
    const pz = -Math.sin(car.heading);
    mmCtx.fillStyle = "#ffffff";
    mmCtx.beginPath();
    mmCtx.moveTo(cp.x + hx * 5, cp.y + hz * 5);
    mmCtx.lineTo(cp.x - hx * 3 + px * 3, cp.y - hz * 3 + pz * 3);
    mmCtx.lineTo(cp.x - hx * 3 - px * 3, cp.y - hz * 3 - pz * 3);
    mmCtx.closePath();
    mmCtx.fill();
  }

  // ---------------------------------------------------------------------------
  // Physics dan race
  // ---------------------------------------------------------------------------

  function fmt(seconds) {
    if (!seconds) return "—";
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(1).padStart(4, "0")}`;
  }

  function resetRace() {
    raceTime = 0;
    lapTime = 0;
    completedLaps = 0;
    nextCp = 0;
    shake = 0;
    crashCooldown = 0;
    resetHint = 0;
    car.speed = 0;
    car.x = startPos.x;
    car.z = startPos.z;
    car.heading = Math.atan2(startTan.x, startTan.y);
    cpBadge.textContent = "CHECKPOINT 1/6";
    if (carGroup) {
      carGroup.position.set(car.x, 0, car.z);
      carGroup.rotation.y = car.heading;
    }
    paintGates();
    shell.setStats({
      lap: `1/${TOTAL_LAPS}`,
      time: "0:00.0",
      best: bestLap > 0 ? fmt(bestLap) : "—"
    });
  }

  function startGame() {
    shell.audio.ensure();
    resetRace();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("BALAP");
    last = performance.now();
    shell.toast("GAS! 3 LAP UNTUK FINIS", 1700);
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("BALAP");
    last = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Tekan P, Escape, atau tombol di bawah untuk lanjut. Tekan R untuk kembali ke checkpoint terakhir.",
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

  function finishRace() {
    state = "finished";
    car.speed = 0;
    if (bestTotal === 0 || raceTime < bestTotal) {
      bestTotal = raceTime;
      storeSet(BEST_TOTAL_KEY, bestTotal);
    }
    shell.showOverlay({
      mode: "over",
      eyebrow: "FINIS",
      title: "BALAP SELESAI",
      text: `Total ${fmt(raceTime)} · lap terbaik ${fmt(bestLap)}. Rekor total: ${fmt(bestTotal)}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("FINIS");
    shell.audio.sweep(520, 1320, 0.5, "triangle", 0.04);
    shell.audio.tone(1560, 0.25, "sine", 0.03, 0.3);
  }

  function completeLap() {
    completedLaps += 1;
    if (lapTime > 0 && (bestLap === 0 || lapTime < bestLap)) {
      bestLap = lapTime;
      storeSet(BEST_LAP_KEY, bestLap);
      shell.setStat("best", fmt(bestLap));
    }
    const lapMessage = `LAP ${completedLaps} · ${fmt(lapTime)}`;
    lapTime = 0;
    nextCp = 0;
    paintGates();
    cpBadge.textContent = "CHECKPOINT 1/6";
    shell.audio.tone(1040, 0.12, "triangle", 0.03);
    shell.audio.tone(1320, 0.16, "triangle", 0.025, 0.1);
    if (completedLaps >= TOTAL_LAPS) {
      shell.setStat("lap", `${TOTAL_LAPS}/${TOTAL_LAPS}`);
      shell.toast(lapMessage, 1600);
      finishRace();
    } else {
      shell.toast(lapMessage, 1500);
      shell.setStat("lap", `${completedLaps + 1}/${TOTAL_LAPS}`);
    }
  }

  function nearestSample(x, z) {
    let best = Infinity;
    let bestIndex = 0;
    for (let i = 0; i < trackSamples.length; i += 1) {
      const s = trackSamples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d = dx * dx + dz * dz;
      if (d < best) { best = d; bestIndex = i; }
    }
    return { sample: trackSamples[bestIndex], dist: Math.sqrt(best), index: bestIndex };
  }

  function resetToCheckpoint() {
    if (state !== "playing") return;
    const u = nextCp > 0 ? gates[nextCp].u : 0;
    const sample = trackSamples[Math.round(u * trackSamples.length) % trackSamples.length];
    car.x = sample.x;
    car.z = sample.z;
    car.heading = Math.atan2(sample.tx, sample.tz);
    car.speed = 0;
    shake = 0.3;
    resetHint = 1.2;
    shell.toast("RESET KE CHECKPOINT", 1200);
    shell.audio.tone(420, 0.08, "triangle", 0.02);
  }

  function updateCar(dt) {
    const throttle = (keys.up ? 1 : 0) + (touch.gas ? 1 : 0) > 0;
    const brake = (keys.down ? 1 : 0) + (touch.brake ? 1 : 0) > 0;
    let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (Math.abs(touch.steer) > 0.12) steer = touch.steer;

    if (throttle) car.speed += 14 * dt;
    if (brake) car.speed -= (car.speed > 0 ? 26 : 9) * dt;
    car.speed *= Math.exp(-0.45 * dt);
    if (keys.handbrake) car.speed *= Math.exp(-1.5 * dt);
    car.speed = clamp(car.speed, -9, MAX_SPEED);

    const grip = clamp(Math.abs(car.speed) / 9, 0.2, 1);
    const reverse = car.speed < -0.2 ? -1 : 1;
    car.heading -= steer * 2.0 * dt * grip * reverse * Math.min(1, Math.abs(car.speed) / 3);

    car.x += Math.sin(car.heading) * car.speed * dt;
    car.z += Math.cos(car.heading) * car.speed * dt;

    const near = nearestSample(car.x, car.z);
    const s = near.sample;
    let lateral = (car.x - s.x) * s.rx + (car.z - s.z) * s.rz;
    const limit = HALF_WIDTH - 1.35;
    if (Math.abs(lateral) > limit) {
      const sign = Math.sign(lateral);
      car.x = s.x + s.rx * sign * limit;
      car.z = s.z + s.rz * sign * limit;
      if (Math.abs(car.speed) > 4) {
        car.speed *= 0.55;
        shake = 0.55;
        if (crashCooldown <= 0) {
          crashCooldown = 0.7;
          shell.audio.noise(0.14, 0.03, 900);
        }
      }
      lateral = sign * limit;
    }
    if (crashCooldown > 0) crashCooldown -= dt;

    carGroup.position.set(car.x, 0, car.z);
    carGroup.rotation.y = car.heading;

    raceTime += dt;
    lapTime += dt;

    const cpGate = nextCp < 6 ? gates[nextCp + 1] : null;
    if (cpGate) {
      if (Math.hypot(car.x - cpGate.x, car.z - cpGate.z) < 8.5) {
        nextCp += 1;
        paintGates();
        cpBadge.textContent = nextCp < 6 ? `CHECKPOINT ${nextCp}/6` : "KEMBALI KE GARIS FINIS";
        shell.audio.tone(880, 0.07, "triangle", 0.02);
        shell.audio.tone(1180, 0.09, "triangle", 0.018, 0.06);
        shell.toast(`CHECKPOINT ${nextCp}/6`, 900);
      }
    } else if (Math.hypot(car.x - startPos.x, car.z - startPos.z) < 9) {
      completeLap();
    }
  }

  function updateCamera(dt) {
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const desiredX = car.x - fx * (8.2 + Math.abs(car.speed) * 0.06);
    const desiredZ = car.z - fz * (8.2 + Math.abs(car.speed) * 0.06);
    const desiredY = 4.1;
    const k = 1 - Math.exp(-dt * 4.5);
    camera.position.x = lerp(camera.position.x, desiredX, k);
    camera.position.y = lerp(camera.position.y, desiredY, k);
    camera.position.z = lerp(camera.position.z, desiredZ, k);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * shake * 0.3;
      shake = Math.max(0, shake - dt * 2.2);
    }
    const lookX = car.x + fx * 5;
    const lookZ = car.z + fz * 5;
    camera.lookAt(lookX, 1.1, lookZ);
    const targetFov = 58 + clamp(Math.abs(car.speed) / MAX_SPEED, 0, 1) * 9;
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 3));
    camera.updateProjectionMatrix();
  }

  function updateHud(dt) {
    hudClock += dt;
    if (hudClock < 0.1) return;
    hudClock = 0;
    shell.setStat("time", fmt(raceTime));
    const lapNo = Math.min(TOTAL_LAPS, completedLaps + 1);
    if (state === "playing") shell.setStat("lap", `${lapNo}/${TOTAL_LAPS}`);
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  const keyMap = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    Space: "handbrake"
  };

  window.addEventListener("keydown", (event) => {
    if (keyMap[event.code]) {
      event.preventDefault();
      keys[keyMap[event.code]] = true;
    }
    if (event.code === "KeyR") {
      event.preventDefault();
      resetToCheckpoint();
    }
  }, { passive: false });

  window.addEventListener("keyup", (event) => {
    if (keyMap[event.code]) keys[keyMap[event.code]] = false;
  });

  function bindHold(el, on, off) {
    el.addEventListener("pointerdown", (event) => {
      event.preventDefault();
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

  btnWrap.querySelectorAll("[data-act]").forEach((btn) => {
    const act = btn.dataset.act;
    if (act === "gas") bindHold(btn, () => { touch.gas = true; }, () => { touch.gas = false; });
    else if (act === "brake") bindHold(btn, () => { touch.brake = true; }, () => { touch.brake = false; });
    else if (act === "reset") btn.addEventListener("click", () => resetToCheckpoint());
  });

  // ---------------------------------------------------------------------------
  // Resize, loop, init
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
      updateCar(dt);
      updateCamera(dt);
      updateHud(dt);
      drawMinimap();
    } else {
      updateCamera(dt);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  function init() {
    scene.add(new THREE.HemisphereLight(0x7bc9ff, 0x081017, 1.2));
    buildTrack();
    resize();
    resetRace();
    drawMinimap();
    shell.showOverlay({
      mode: "start",
      eyebrow: "RACING / 05",
      title: "BALAP NEON",
      text: "Selesaikan tiga lap. Lewati enam checkpoint, kembali ke garis finis, dan kejar rekor lap terbaik.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    shell.setStat("best", bestLap > 0 ? fmt(bestLap) : "—");
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  init();
})();
