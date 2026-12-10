(() => {
  "use strict";

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const startBtn = document.getElementById("startBtn");
  const soundBtn = document.getElementById("soundBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const scoreEl = document.getElementById("score");
  const timeEl = document.getElementById("time");
  const timeStat = document.getElementById("timeStat");
  const timeBar = document.getElementById("timeBar");
  const bestEl = document.getElementById("best");
  const speedEl = document.getElementById("speed");
  const statusText = document.getElementById("statusText");
  const toastEl = document.getElementById("toast");
  const compassArrow = document.getElementById("compassArrow");
  const targetDistanceEl = document.getElementById("targetDistance");
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("game");
  const minimap = document.getElementById("minimap");
  const minimapCtx = minimap.getContext("2d");
  const joystick = document.getElementById("joystick");
  const joystickKnob = document.getElementById("joystickKnob");

  function showFatal(title, text) {
    overlay.classList.remove("hidden");
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.style.display = "none";
    statusText.textContent = "ERROR";
  }

  if (!window.THREE) {
    showFatal("THREE.JS TIDAK DITEMUKAN", "Pastikan folder vendor/three.min.js ada di samping index.html.");
    return;
  }

  // ---------------------------------------------------------------------------
  // Konstanta kota
  // ---------------------------------------------------------------------------

  const GRID = 9;
  const CELL = 22;
  const BLOCK = 14;
  const HALF = (GRID * CELL) / 2;
  const SIDEWALK_TOP = 0.2;
  const DRIVE_LIMIT = HALF - 4;
  const BEST_KEY = "kotaNeonBest";
  const MUTE_KEY = "kotaNeonMuted";

  const ROAD_LINES = [];
  const BLOCK_CENTERS = [];
  for (let i = 1; i < GRID; i += 1) {
    ROAD_LINES.push((i - GRID / 2) * CELL);
  }
  for (let i = 0; i < GRID; i += 1) {
    BLOCK_CENTERS.push((i - (GRID - 1) / 2) * CELL);
  }

  const TARGET_POINTS = [];
  for (const x of ROAD_LINES) {
    for (const z of ROAD_LINES) {
      TARGET_POINTS.push({ x, z });
    }
  }

  const STARTING_TIME = 75;
  const MAX_TIME = 99;
  const START_X = -11;
  const START_Z = -11;

  // ---------------------------------------------------------------------------
  // Util
  // ---------------------------------------------------------------------------

  function loadNumber(key) {
    try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
  }

  function saveNumber(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* localStorage bisa diblokir */ }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function mulberry32(seed) {
    let a = seed;
    return function random() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const cityRandom = mulberry32(90210);

  // ---------------------------------------------------------------------------
  // Renderer, scene, camera
  // ---------------------------------------------------------------------------

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040914);
  scene.fog = new THREE.FogExp2(0x040914, 0.0062);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 420);
  camera.position.set(12, 8, 12);

  const cameraLook = new THREE.Vector3(0, 1.2, 0);
  let cameraSnap = true;

  // ---------------------------------------------------------------------------
  // Lighting
  // ---------------------------------------------------------------------------

  const hemi = new THREE.HemisphereLight(0x7bc9ff, 0x081017, 1.55);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xbfe6ff, 2.2);
  moonLight.position.set(70, 120, 40);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.left = -125;
  moonLight.shadow.camera.right = 125;
  moonLight.shadow.camera.top = 125;
  moonLight.shadow.camera.bottom = -125;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 300;
  moonLight.shadow.bias = -0.0004;
  scene.add(moonLight);
  scene.add(moonLight.target);

  const warmFill = new THREE.DirectionalLight(0xff8c42, 0.58);
  warmFill.position.set(-80, 35, -60);
  scene.add(warmFill);

  // ---------------------------------------------------------------------------
  // Material kota
  // ---------------------------------------------------------------------------

  const palettes = [
    {
      tint: 0x172337,
      glow: 0x5ee7ff,
      window: "#5ee7ff"
    },
    {
      tint: 0x24172e,
      glow: 0xff5bd8,
      window: "#ff8ae4"
    },
    {
      tint: 0x2a2113,
      glow: 0xffd166,
      window: "#ffe29a"
    },
    {
      tint: 0x10251f,
      glow: 0x4fffb0,
      window: "#8dffd0"
    }
  ];

  function makeWindowTexture(windowColor) {
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 64;
    textureCanvas.height = 64;
    const g = textureCanvas.getContext("2d");

    g.fillStyle = "#09111c";
    g.fillRect(0, 0, 64, 64);

    for (let y = 6; y < 64; y += 14) {
      for (let x = 6; x < 64; x += 14) {
        if (Math.random() < 0.62) {
          g.fillStyle = windowColor;
          g.globalAlpha = 0.52 + Math.random() * 0.42;
          g.fillRect(x, y, 5, 7);
        } else {
          g.fillStyle = "#111c29";
          g.globalAlpha = 1;
          g.fillRect(x, y, 5, 7);
        }
      }
    }

    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  const windowTextures = palettes.map(palette => makeWindowTexture(palette.window));

  const roofMaterial = new THREE.MeshStandardMaterial({
    color: 0x080f18,
    roughness: 0.92,
    metalness: 0.08
  });

  const sidewalkMaterial = new THREE.MeshStandardMaterial({
    color: 0x0d1722,
    roughness: 0.95
  });

  const plazaMaterial = new THREE.MeshStandardMaterial({
    color: 0x0d2028,
    roughness: 0.78,
    emissive: 0x06313a,
    emissiveIntensity: 0.3
  });

  const grassMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b2b22,
    roughness: 1
  });

  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a2619,
    roughness: 1
  });

  const leafMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x1f8a5b, roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x2aa874, roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x176a4c, roughness: 0.9, flatShading: true })
  ];

  // ---------------------------------------------------------------------------
  // Ground dan jalan
  // ---------------------------------------------------------------------------

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 + 60, HALF * 2 + 60),
    new THREE.MeshStandardMaterial({ color: 0x03070b, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);

  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 + 16, HALF * 2 + 16),
    new THREE.MeshStandardMaterial({
      color: 0x0b141d,
      roughness: 0.96,
      metalness: 0.05
    })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.y = -0.02;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  const sidewalkGeometry = new THREE.BoxGeometry(BLOCK + 2, 0.2, BLOCK + 2);
  const grassGeometry = new THREE.PlaneGeometry(BLOCK - 0.5, BLOCK - 0.5);
  const treeTrunkGeometry = new THREE.CylinderGeometry(0.16, 0.23, 1.5, 6);
  const treeLeafGeometry = new THREE.ConeGeometry(1.35, 3.2, 6);

  const dashPositions = [];
  for (const x of ROAD_LINES) {
    for (let z = -HALF + 7; z <= HALF - 7; z += 6.5) {
      dashPositions.push({ x, z, rotation: 0 });
    }
  }
  for (const z of ROAD_LINES) {
    for (let x = -HALF + 7; x <= HALF - 7; x += 6.5) {
      dashPositions.push({ x, z, rotation: Math.PI / 2 });
    }
  }

  const dashGeometry = new THREE.BoxGeometry(0.17, 0.025, 2.5);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: 0x2d6b7a });
  const dashMesh = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashPositions.length);
  const dashDummy = new THREE.Object3D();

  dashPositions.forEach((dash, index) => {
    dashDummy.position.set(dash.x, 0.035, dash.z);
    dashDummy.rotation.set(0, dash.rotation, 0);
    dashDummy.updateMatrix();
    dashMesh.setMatrixAt(index, dashDummy.matrix);
  });
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.frustumCulled = false;
  scene.add(dashMesh);

  const colliders = [];

  function addTree(x, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, SIDEWALK_TOP, z);
    group.scale.setScalar(scale);
    group.rotation.y = cityRandom() * Math.PI * 2;

    const trunk = new THREE.Mesh(treeTrunkGeometry, trunkMaterial);
    trunk.position.y = 0.75;
    trunk.castShadow = true;
    group.add(trunk);

    const leaves = new THREE.Mesh(
      treeLeafGeometry,
      leafMaterials[Math.floor(cityRandom() * leafMaterials.length)]
    );
    leaves.position.y = 2.8;
    leaves.castShadow = true;
    group.add(leaves);

    const leavesTop = new THREE.Mesh(
      treeLeafGeometry,
      leafMaterials[Math.floor(cityRandom() * leafMaterials.length)]
    );
    leavesTop.position.y = 4.25;
    leavesTop.scale.setScalar(0.7);
    leavesTop.castShadow = true;
    group.add(leavesTop);

    scene.add(group);
  }

  function addPark(cx, cz) {
    const grass = new THREE.Mesh(grassGeometry, grassMaterial);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(cx, SIDEWALK_TOP + 0.01, cz);
    grass.receiveShadow = true;
    scene.add(grass);

    const treeCount = 3 + Math.floor(cityRandom() * 4);
    for (let i = 0; i < treeCount; i += 1) {
      addTree(
        cx + (cityRandom() - 0.5) * 10,
        cz + (cityRandom() - 0.5) * 10,
        0.8 + cityRandom() * 0.55
      );
    }
  }

  function addBuilding(cx, cz) {
    const paletteIndex = Math.floor(cityRandom() * palettes.length);
    const palette = palettes[paletteIndex];
    const width = 7 + cityRandom() * 4;
    const depth = 7 + cityRandom() * 4;
    const height = 7 + cityRandom() * 22;
    const maxOffsetX = Math.max(0, (BLOCK - width) / 2 - 0.5);
    const maxOffsetZ = Math.max(0, (BLOCK - depth) / 2 - 0.5);
    const x = cx + (cityRandom() * 2 - 1) * maxOffsetX;
    const z = cz + (cityRandom() * 2 - 1) * maxOffsetZ;

    const windowTexture = windowTextures[paletteIndex].clone();
    windowTexture.needsUpdate = true;
    windowTexture.repeat.set(
      Math.max(1, Math.round(width / 6)),
      Math.max(1, Math.round(height / 6))
    );

    const sideMaterial = new THREE.MeshStandardMaterial({
      color: palette.tint,
      map: windowTexture,
      emissive: new THREE.Color(palette.glow),
      emissiveMap: windowTexture,
      emissiveIntensity: 0.85,
      roughness: 0.78,
      metalness: 0.12
    });

    const building = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      [sideMaterial, sideMaterial, roofMaterial, roofMaterial, sideMaterial, sideMaterial]
    );
    building.position.set(x, SIDEWALK_TOP + height / 2, z);
    building.castShadow = true;
    building.receiveShadow = true;
    scene.add(building);

    colliders.push({
      minX: x - width / 2 - 0.35,
      maxX: x + width / 2 + 0.35,
      minZ: z - depth / 2 - 0.35,
      maxZ: z + depth / 2 + 0.35
    });

    const neonMaterial = new THREE.MeshBasicMaterial({ color: palette.glow });
    const top = SIDEWALK_TOP + height;

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.18, 0.18, depth + 0.18),
      neonMaterial
    );
    cap.position.set(x, top + 0.12, z);
    scene.add(cap);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, 0.075, depth + 0.08),
      neonMaterial
    );
    band.position.set(x, SIDEWALK_TOP + height * 0.63, z);
    scene.add(band);

    if (cityRandom() < 0.62) {
      const signWidth = width * (0.35 + cityRandom() * 0.35);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(signWidth, 0.24, 0.08),
        neonMaterial
      );
      sign.position.set(x, SIDEWALK_TOP + height * 0.52, z + depth / 2 + 0.06);
      scene.add(sign);
    }

    if (height > 17 && cityRandom() < 0.7) {
      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.09, 3.2, 5),
        new THREE.MeshStandardMaterial({ color: 0x111b25, roughness: 0.8 })
      );
      antenna.position.set(
        x + (cityRandom() - 0.5) * width * 0.4,
        top + 1.8,
        z + (cityRandom() - 0.5) * depth * 0.4
      );
      scene.add(antenna);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 6, 4),
        new THREE.MeshBasicMaterial({ color: palette.glow })
      );
      beacon.position.set(antenna.position.x, top + 3.45, antenna.position.z);
      scene.add(beacon);
    }
  }

  // ---------------------------------------------------------------------------
  // Blok kota
  // ---------------------------------------------------------------------------

  for (let ix = 0; ix < GRID; ix += 1) {
    for (let iz = 0; iz < GRID; iz += 1) {
      const cx = BLOCK_CENTERS[ix];
      const cz = BLOCK_CENTERS[iz];
      const isCenter = ix === 4 && iz === 4;

      const slab = new THREE.Mesh(
        sidewalkGeometry,
        isCenter ? plazaMaterial : sidewalkMaterial
      );
      slab.position.set(cx, SIDEWALK_TOP / 2, cz);
      slab.receiveShadow = true;
      scene.add(slab);

      if (isCenter) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(3.1, 3.8, 40),
          new THREE.MeshBasicMaterial({
            color: 0x5ee7ff,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(cx, SIDEWALK_TOP + 0.025, cz);
        scene.add(ring);
        continue;
      }

      if (cityRandom() < 0.22) {
        addPark(cx, cz);
      } else {
        addBuilding(cx, cz);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Lampu jalan
  // ---------------------------------------------------------------------------

  const poleGeometry = new THREE.CylinderGeometry(0.07, 0.1, 4.1, 6);
  const lampGeometry = new THREE.SphereGeometry(0.18, 8, 6);
  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x18232d, roughness: 0.85 });
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const poolMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const lampPoints = [-77, -33, 33, 77];
  for (const x of lampPoints) {
    for (const z of lampPoints) {
      const group = new THREE.Group();
      group.position.set(x + 3.5, SIDEWALK_TOP, z + 3.5);

      const pole = new THREE.Mesh(poleGeometry, poleMaterial);
      pole.position.y = 2.05;
      pole.castShadow = true;
      group.add(pole);

      const lamp = new THREE.Mesh(lampGeometry, lampMaterial);
      lamp.position.y = 4.18;
      group.add(lamp);

      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.7, 16), poolMaterial);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.035;
      group.add(pool);

      scene.add(group);
    }
  }

  // ---------------------------------------------------------------------------
  // Siluet kota jauh
  // ---------------------------------------------------------------------------

  const distantMaterial = new THREE.MeshStandardMaterial({
    color: 0x050b13,
    roughness: 1
  });

  for (let i = 0; i < 28; i += 1) {
    const angle = (i / 28) * Math.PI * 2 + cityRandom() * 0.08;
    const radius = 135 + cityRandom() * 45;
    const width = 8 + cityRandom() * 12;
    const height = 16 + cityRandom() * 46;
    const depth = 8 + cityRandom() * 12;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      distantMaterial
    );
    block.position.set(
      Math.sin(angle) * radius,
      height / 2 - 1,
      Math.cos(angle) * radius
    );
    scene.add(block);
  }

  // ---------------------------------------------------------------------------
  // Langit
  // ---------------------------------------------------------------------------

  const starPositions = new Float32Array(480 * 3);
  for (let i = 0; i < 480; i += 1) {
    starPositions[i * 3] = (cityRandom() * 2 - 1) * 260;
    starPositions[i * 3 + 1] = 35 + cityRandom() * 140;
    starPositions[i * 3 + 2] = (cityRandom() * 2 - 1) * 260;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      color: 0xc9f7ff,
      size: 1.15,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false
    })
  );
  stars.frustumCulled = false;
  scene.add(stars);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe8b0 })
  );
  moon.position.set(-82, 92, -150);
  scene.add(moon);

  const moonGlow = new THREE.Mesh(
    new THREE.SphereGeometry(13, 18, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  moonGlow.position.copy(moon.position);
  scene.add(moonGlow);

  // ---------------------------------------------------------------------------
  // Mobil
  // ---------------------------------------------------------------------------

  const car = new THREE.Group();
  const carBodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    metalness: 0.32,
    roughness: 0.32,
    emissive: 0x321600,
    emissiveIntensity: 0.25
  });
  const carGlassMaterial = new THREE.MeshStandardMaterial({
    color: 0x082434,
    metalness: 0.58,
    roughness: 0.22,
    emissive: 0x0a3b4a,
    emissiveIntensity: 0.45
  });
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x070a0e,
    roughness: 0.85,
    metalness: 0.1
  });

  const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.7, 4.2),
    carBodyMaterial
  );
  carBody.position.y = 0.74;
  carBody.castShadow = true;
  car.add(carBody);

  const carCabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.58, 1.85),
    carGlassMaterial
  );
  carCabin.position.set(0, 1.27, -0.14);
  carCabin.castShadow = true;
  car.add(carCabin);

  const wheelGeometry = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 10);
  for (const x of [-0.98, 0.98]) {
    for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.38, z);
      wheel.castShadow = true;
      car.add(wheel);
    }
  }

  const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xd6fbff });
  const tailMaterial = new THREE.MeshBasicMaterial({ color: 0xff3355 });

  for (const x of [-0.55, 0.55]) {
    const headlight = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.07),
      headlightMaterial
    );
    headlight.position.set(x, 0.76, 2.12);
    car.add(headlight);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.16, 0.07),
      tailMaterial
    );
    tail.position.set(x, 0.76, -2.12);
    car.add(tail);
  }

  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 5.2),
    new THREE.MeshBasicMaterial({
      color: 0x5ee7ff,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.03;
  car.add(underglow);

  const headlight = new THREE.SpotLight(0xcfefff, 24, 32, 0.46, 0.5, 1.2);
  headlight.position.set(0, 0.8, 2.2);
  headlight.target.position.set(0, 0.2, 20);
  car.add(headlight);
  car.add(headlight.target);

  car.position.set(START_X, 0, START_Z);
  scene.add(car);

  // ---------------------------------------------------------------------------
  // Target paket
  // ---------------------------------------------------------------------------

  const targetGroup = new THREE.Group();
  const targetRingMaterial = new THREE.MeshBasicMaterial({
    color: 0xff8ae4,
    transparent: true,
    opacity: 0.82
  });
  const targetBeamMaterial = new THREE.MeshBasicMaterial({
    color: 0xff5bd8,
    transparent: true,
    opacity: 0.075,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const targetGemMaterial = new THREE.MeshBasicMaterial({ color: 0xffd166 });

  const targetBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.25, 2.25, 16, 16, 1, true),
    targetBeamMaterial
  );
  targetBeam.position.y = 8;
  targetGroup.add(targetBeam);

  const targetRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.3, 0.1, 8, 36),
    targetRingMaterial
  );
  targetRing.rotation.x = Math.PI / 2;
  targetRing.position.y = 0.36;
  targetGroup.add(targetRing);

  const targetDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff5bd8,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  targetDisc.rotation.x = -Math.PI / 2;
  targetDisc.position.y = 0.245;
  targetGroup.add(targetDisc);

  const targetGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68),
    targetGemMaterial
  );
  targetGem.position.y = 4;
  targetGroup.add(targetGem);

  const targetLight = new THREE.PointLight(0xff5bd8, 12, 18, 2);
  targetLight.position.y = 4;
  targetGroup.add(targetLight);

  targetGroup.visible = false;
  scene.add(targetGroup);

  // ---------------------------------------------------------------------------
  // Partikel paket
  // ---------------------------------------------------------------------------

  const particleGroup = new THREE.Group();
  scene.add(particleGroup);

  const particleGeometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const particleMaterials = [
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    new THREE.MeshBasicMaterial({ color: 0xff5bd8 }),
    new THREE.MeshBasicMaterial({ color: 0x5ee7ff })
  ];
  const burstParticles = [];

  function spawnBurst(x, y, z) {
    for (let i = 0; i < 26; i += 1) {
      const mesh = new THREE.Mesh(
        particleGeometry,
        particleMaterials[i % particleMaterials.length]
      );
      mesh.position.set(x, y, z);
      particleGroup.add(mesh);
      burstParticles.push({
        mesh,
        vx: (Math.random() - 0.5) * 8,
        vy: 2 + Math.random() * 7,
        vz: (Math.random() - 0.5) * 8,
        life: 0.65 + Math.random() * 0.45
      });
    }
  }

  function updateBurstParticles(dt) {
    for (let i = burstParticles.length - 1; i >= 0; i -= 1) {
      const particle = burstParticles[i];
      particle.life -= dt;
      particle.vy -= 10 * dt;
      particle.mesh.position.x += particle.vx * dt;
      particle.mesh.position.y += particle.vy * dt;
      particle.mesh.position.z += particle.vz * dt;
      particle.mesh.rotation.x += dt * 7;
      particle.mesh.rotation.y += dt * 5;
      particle.mesh.scale.setScalar(Math.max(0.01, particle.life));
      if (particle.life <= 0) {
        particleGroup.remove(particle.mesh);
        burstParticles.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false
  };

  const keyMap = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    Space: "brake"
  };

  const joystickState = { x: 0, y: 0, active: false, pointerId: null };

  function clearInputs() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.brake = false;
    joystickState.x = 0;
    joystickState.y = 0;
    joystickState.active = false;
    joystickState.pointerId = null;
    joystickKnob.style.transform = "translate(0px, 0px)";
  }

  function getInput() {
    let throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

    if (joystickState.active) {
      const joyX = Math.abs(joystickState.x) < 0.12 ? 0 : joystickState.x;
      const joyY = Math.abs(joystickState.y) < 0.12 ? 0 : joystickState.y;
      steer += joyX;
      throttle += joyY;
    }

    return {
      throttle: clamp(throttle, -1, 1),
      steer: clamp(steer, -1, 1),
      brake: keys.brake
    };
  }

  function updateJoystick(event) {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const limit = rect.width * 0.32;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);

    if (distance > limit) {
      dx = (dx / distance) * limit;
      dy = (dy / distance) * limit;
    }

    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joystickState.x = dx / limit;
    joystickState.y = -dy / limit;
  }

  window.addEventListener("keydown", event => {
    if (event.target instanceof HTMLButtonElement) return;

    const mapped = keyMap[event.code];
    if (mapped) {
      event.preventDefault();
      keys[mapped] = true;
    }

    if (event.code === "KeyP" || event.code === "Escape") {
      event.preventDefault();
      if (state === "playing" || state === "paused") togglePause();
    }

    if ((event.code === "Space" || event.code === "Enter") && (state === "menu" || state === "over")) {
      event.preventDefault();
      startGame();
    }
  }, { passive: false });

  window.addEventListener("keyup", event => {
    const mapped = keyMap[event.code];
    if (mapped) keys[mapped] = false;
  });

  window.addEventListener("blur", clearInputs);

  joystick.addEventListener("pointerdown", event => {
    if (state !== "playing") return;
    event.preventDefault();
    joystickState.active = true;
    joystickState.pointerId = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });

  joystick.addEventListener("pointermove", event => {
    if (!joystickState.active || event.pointerId !== joystickState.pointerId) return;
    event.preventDefault();
    updateJoystick(event);
  });

  function releaseJoystick(event) {
    if (event.pointerId !== joystickState.pointerId) return;
    joystickState.active = false;
    joystickState.pointerId = null;
    joystickState.x = 0;
    joystickState.y = 0;
    joystickKnob.style.transform = "translate(0px, 0px)";
  }

  joystick.addEventListener("pointerup", releaseJoystick);
  joystick.addEventListener("pointercancel", releaseJoystick);
  joystick.addEventListener("lostpointercapture", releaseJoystick);

  // ---------------------------------------------------------------------------
  // Audio
  // ---------------------------------------------------------------------------

  let muted = loadNumber(MUTE_KEY) === 1;
  let audioCtx = null;

  function ensureAudio() {
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch { /* audio opsional */ }
  }

  function tone(frequency, duration, type = "sine", volume = 0.03, delay = 0) {
    if (muted || !audioCtx) return;
    try {
      const start = audioCtx.currentTime + delay;
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audioCtx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch { /* audio opsional */ }
  }

  function playDeliverySound() {
    tone(880, 0.08, "sine", 0.03);
    tone(1174, 0.1, "sine", 0.028, 0.055);
    tone(1568, 0.14, "sine", 0.025, 0.11);
  }

  function playCrashSound() {
    tone(120, 0.18, "sawtooth", 0.035);
    tone(85, 0.22, "square", 0.02, 0.04);
  }

  function playGameOverSound() {
    tone(260, 0.18, "sawtooth", 0.025);
    tone(190, 0.22, "sawtooth", 0.025, 0.13);
    tone(130, 0.32, "sawtooth", 0.025, 0.26);
  }

  function updateSoundButton() {
    soundBtn.textContent = muted ? "🔇" : "🔊";
    soundBtn.title = muted ? "Nyalakan suara" : "Matikan suara";
  }

  // ---------------------------------------------------------------------------
  // State game
  // ---------------------------------------------------------------------------

  let state = "menu";
  let score = 0;
  let best = loadNumber(BEST_KEY) || 0;
  let packages = 0;
  let timeLeft = STARTING_TIME;
  let speed = 0;
  let heading = 0;
  let crashShake = 0;
  let crashCooldown = 0;
  let toastTimer = null;
  let lastTime = performance.now();

  function updateHud() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    timeEl.textContent = Math.max(0, Math.ceil(timeLeft));
    timeBar.style.width = `${clamp((timeLeft / MAX_TIME) * 100, 0, 100)}%`;
    timeStat.classList.toggle("urgent", timeLeft < 10 && state === "playing");
    speedEl.textContent = Math.round(Math.abs(speed) * 3.6);
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1600);
  }

  function setOverlay(title, text, buttonLabel) {
    if (!title) {
      overlay.classList.add("hidden");
      return;
    }
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.textContent = buttonLabel;
    overlay.classList.remove("hidden");
  }

  function placeTarget() {
    const candidates = TARGET_POINTS.filter(point => {
      const dx = point.x - car.position.x;
      const dz = point.z - car.position.z;
      return Math.hypot(dx, dz) > 30;
    });

    const point = candidates[Math.floor(Math.random() * candidates.length)] || TARGET_POINTS[0];
    targetGroup.position.set(point.x, 0, point.z);
    targetGroup.visible = true;
  }

  function resetGame() {
    score = 0;
    packages = 0;
    timeLeft = STARTING_TIME;
    speed = 0;
    heading = 0;
    crashShake = 0;
    crashCooldown = 0;
    car.position.set(START_X, 0, START_Z);
    car.rotation.y = 0;
    targetGroup.visible = false;
    clearInputs();

    for (const particle of burstParticles) {
      particleGroup.remove(particle.mesh);
    }
    burstParticles.length = 0;

    updateHud();
  }

  function startGame() {
    ensureAudio();
    resetGame();
    state = "playing";
    setOverlay(null);
    placeTarget();
    statusText.textContent = "CARI PAKET PINK";
    cameraSnap = true;
    lastTime = performance.now();
    startBtn.blur();
    showToast("CARI MARKER PINK DI KOTA");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      clearInputs();
      setOverlay("PAUSE", "Game dijeda. Tekan P, Escape, atau tombol di bawah untuk lanjut.", "LANJUT");
      statusText.textContent = "PAUSE";
    } else if (state === "paused") {
      state = "playing";
      setOverlay(null);
      statusText.textContent = "CARI PAKET PINK";
      lastTime = performance.now();
    }
  }

  function endGame() {
    if (state !== "playing") return;
    state = "over";
    targetGroup.visible = false;
    clearInputs();
    if (score > best) {
      best = score;
      saveNumber(BEST_KEY, best);
    }
    updateHud();
    setOverlay(
      "WAKTU HABIS",
      `Skor ${score} · ${packages} paket terkirim. Terbaik: ${best}. Coba lagi?`,
      "MAIN LAGI"
    );
    statusText.textContent = "GAME OVER";
    playGameOverSound();
  }

  function deliverPackage() {
    score += 100;
    packages += 1;
    timeLeft = Math.min(MAX_TIME, timeLeft + 8);

    if (score > best) {
      best = score;
      saveNumber(BEST_KEY, best);
    }

    spawnBurst(targetGroup.position.x, 1.2, targetGroup.position.z);
    playDeliverySound();
    showToast("PAKET TERKIRIM +100 · +8 DETIK");
    placeTarget();
    updateHud();
  }

  // ---------------------------------------------------------------------------
  // Fisika mobil
  // ---------------------------------------------------------------------------

  const MAX_FORWARD = 19;
  const MAX_REVERSE = 7;
  const ACCELERATION = 14;
  const BRAKE_POWER = 29;
  const DRAG = 1.1;
  const STEER_RATE = 2.1;
  const CAR_RADIUS = 1.55;

  function isBlocked(x, z) {
    for (const collider of colliders) {
      if (
        x + CAR_RADIUS > collider.minX &&
        x - CAR_RADIUS < collider.maxX &&
        z + CAR_RADIUS > collider.minZ &&
        z - CAR_RADIUS < collider.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  function bump() {
    if (crashCooldown > 0) return;
    crashCooldown = 0.45;
    crashShake = 0.55;
    playCrashSound();
  }

  function updateDriving(dt) {
    const input = getInput();

    if (Math.abs(input.throttle) > 0.05) {
      if (input.throttle > 0) {
        speed += input.throttle * ACCELERATION * dt;
      } else if (speed > 0.5) {
        speed += input.throttle * BRAKE_POWER * dt;
      } else {
        speed += input.throttle * ACCELERATION * 0.55 * dt;
      }
    } else if (!input.brake) {
      speed *= Math.exp(-DRAG * dt);
      if (Math.abs(speed) < 0.03) speed = 0;
    }

    if (input.brake) {
      const deceleration = BRAKE_POWER * 1.2 * dt;
      if (Math.abs(speed) <= deceleration) speed = 0;
      else speed -= Math.sign(speed) * deceleration;
    }

    speed = clamp(speed, -MAX_REVERSE, MAX_FORWARD);

    const steerFactor = clamp(Math.abs(speed) / 3, 0, 1);
    heading -= input.steer * STEER_RATE * dt * steerFactor * (speed >= 0 ? 1 : -1);

    if (heading > Math.PI) heading -= Math.PI * 2;
    if (heading < -Math.PI) heading += Math.PI * 2;

    const dx = Math.sin(heading) * speed * dt;
    const dz = Math.cos(heading) * speed * dt;
    const oldX = car.position.x;
    const oldZ = car.position.z;
    const nextX = clamp(oldX + dx, -DRIVE_LIMIT, DRIVE_LIMIT);
    const nextZ = clamp(oldZ + dz, -DRIVE_LIMIT, DRIVE_LIMIT);

    if (!isBlocked(nextX, nextZ)) {
      car.position.x = nextX;
      car.position.z = nextZ;
    } else if (!isBlocked(nextX, oldZ)) {
      car.position.x = nextX;
      speed *= 0.48;
      bump();
    } else if (!isBlocked(oldX, nextZ)) {
      car.position.z = nextZ;
      speed *= 0.48;
      bump();
    } else {
      speed *= -0.22;
      bump();
    }

    car.rotation.y = heading;

    if (crashCooldown > 0) crashCooldown -= dt;
    if (crashShake > 0) crashShake = Math.max(0, crashShake - dt * 2.5);

    if (targetGroup.visible) {
      const targetDX = car.position.x - targetGroup.position.x;
      const targetDZ = car.position.z - targetGroup.position.z;
      if (targetDX * targetDX + targetDZ * targetDZ < 16) {
        deliverPackage();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Kamera
  // ---------------------------------------------------------------------------

  function updateCamera(dt, now) {
    if (state === "menu") {
      const angle = now * 0.00013 + 0.65;
      const radius = 30;
      camera.position.set(
        Math.sin(angle) * radius,
        22,
        Math.cos(angle) * radius
      );
      cameraLook.set(0, 3.2, 0);
      camera.lookAt(cameraLook);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      return;
    }

    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);
    const desiredPosition = new THREE.Vector3(
      car.position.x - forwardX * 10.4,
      5.9,
      car.position.z - forwardZ * 10.4
    );
    const desiredLook = new THREE.Vector3(
      car.position.x + forwardX * 4.4,
      1.55,
      car.position.z + forwardZ * 4.4
    );

    if (cameraSnap) {
      camera.position.copy(desiredPosition);
      cameraLook.copy(desiredLook);
      cameraSnap = false;
    } else {
      const positionBlend = 1 - Math.exp(-dt * 5.2);
      const lookBlend = 1 - Math.exp(-dt * 8);
      camera.position.lerp(desiredPosition, positionBlend);
      cameraLook.lerp(desiredLook, lookBlend);
    }

    if (crashShake > 0) {
      camera.position.x += (Math.random() - 0.5) * crashShake * 1.2;
      camera.position.y += (Math.random() - 0.5) * crashShake * 0.7;
    }

    camera.lookAt(cameraLook);

    const desiredFov = 55 + Math.min(9, Math.abs(speed) * 0.42);
    camera.fov += (desiredFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------------------
  // UI / minimap
  // ---------------------------------------------------------------------------

  function updateCompass() {
    if (!targetGroup.visible || state !== "playing") {
      targetDistanceEl.textContent = "-- m";
      compassArrow.style.opacity = "0.25";
      return;
    }

    const dx = targetGroup.position.x - car.position.x;
    const dz = targetGroup.position.z - car.position.z;
    const distance = Math.hypot(dx, dz);
    let relativeAngle = heading - Math.atan2(dx, dz);
    while (relativeAngle > Math.PI) relativeAngle -= Math.PI * 2;
    while (relativeAngle < -Math.PI) relativeAngle += Math.PI * 2;
    targetDistanceEl.textContent = `${Math.round(distance)} m`;
    compassArrow.style.opacity = "1";
    compassArrow.style.transform = `rotate(${relativeAngle}rad)`;
  }

  function drawMinimap() {
    const size = minimap.width;
    const scale = size / (HALF * 2 + 12);
    const center = size / 2;

    minimapCtx.clearRect(0, 0, size, size);
    minimapCtx.fillStyle = "#040a10";
    minimapCtx.fillRect(0, 0, size, size);

    minimapCtx.fillStyle = "rgba(255, 255, 255, .055)";
    for (const cx of BLOCK_CENTERS) {
      for (const cz of BLOCK_CENTERS) {
        minimapCtx.fillRect(
          center + cx * scale - (BLOCK / 2) * scale,
          center - cz * scale - (BLOCK / 2) * scale,
          BLOCK * scale,
          BLOCK * scale
        );
      }
    }

    minimapCtx.strokeStyle = "rgba(94, 231, 255, .10)";
    minimapCtx.lineWidth = 1;
    for (const road of ROAD_LINES) {
      minimapCtx.beginPath();
      minimapCtx.moveTo(center + road * scale, 0);
      minimapCtx.lineTo(center + road * scale, size);
      minimapCtx.stroke();
      minimapCtx.beginPath();
      minimapCtx.moveTo(0, center - road * scale);
      minimapCtx.lineTo(size, center - road * scale);
      minimapCtx.stroke();
    }

    if (targetGroup.visible) {
      const targetX = center - targetGroup.position.x * scale;
      const targetY = center - targetGroup.position.z * scale;

      minimapCtx.save();
      minimapCtx.strokeStyle = "rgba(255, 91, 216, .25)";
      minimapCtx.setLineDash([4, 5]);
      minimapCtx.beginPath();
      minimapCtx.moveTo(center - car.position.x * scale, center - car.position.z * scale);
      minimapCtx.lineTo(targetX, targetY);
      minimapCtx.stroke();
      minimapCtx.restore();

      minimapCtx.save();
      minimapCtx.fillStyle = "#ff5bd8";
      minimapCtx.shadowColor = "#ff5bd8";
      minimapCtx.shadowBlur = 12;
      minimapCtx.beginPath();
      minimapCtx.arc(targetX, targetY, 5, 0, Math.PI * 2);
      minimapCtx.fill();
      minimapCtx.restore();
    }

    const playerX = center - car.position.x * scale;
    const playerY = center - car.position.z * scale;
    minimapCtx.save();
    minimapCtx.translate(playerX, playerY);
    minimapCtx.rotate(-heading);
    minimapCtx.fillStyle = "#ffd166";
    minimapCtx.shadowColor = "#ffd166";
    minimapCtx.shadowBlur = 9;
    minimapCtx.beginPath();
    minimapCtx.moveTo(0, -7);
    minimapCtx.lineTo(4.5, 5);
    minimapCtx.lineTo(-4.5, 5);
    minimapCtx.closePath();
    minimapCtx.fill();
    minimapCtx.restore();
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------

  function updateTargetVisual(now, dt) {
    if (!targetGroup.visible) return;
    const pulse = 1 + Math.sin(now * 0.004) * 0.055;
    targetRing.scale.setScalar(pulse);
    targetGem.rotation.y += dt * 1.7;
    targetGem.rotation.x += dt * 0.8;
    targetGem.position.y = 4 + Math.sin(now * 0.0033) * 0.28;
    targetBeamMaterial.opacity = 0.065 + Math.sin(now * 0.0025) * 0.018;
    targetLight.intensity = 11 + Math.sin(now * 0.004) * 2;
  }

  function animate(now) {
    requestAnimationFrame(animate);

    const rawDt = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(rawDt, 0.1);
    const clockDt = Math.min(rawDt, 0.5);
    lastTime = now;

    if (state === "playing") {
      timeLeft -= clockDt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHud();
        endGame();
      } else {
        let remaining = Math.min(rawDt, 0.25);
        let guard = 0;
        while (remaining > 0 && state === "playing" && guard < 6) {
          const step = Math.min(remaining, 0.05);
          updateDriving(step);
          remaining -= step;
          guard += 1;
        }
      }
    }

    updateTargetVisual(now, dt);
    updateBurstParticles(dt);
    updateCamera(dt, now);
    updateCompass();
    updateHud();
    drawMinimap();
    renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------------------
  // Layout & events
  // ---------------------------------------------------------------------------

  function layout() {
    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", layout);
  if (window.ResizeObserver) {
    new ResizeObserver(layout).observe(stage);
  }

  startBtn.addEventListener("click", () => {
    if (state === "paused") togglePause();
    else startGame();
    startBtn.blur();
  });

  pauseBtn.addEventListener("click", () => {
    if (state === "playing" || state === "paused") togglePause();
    pauseBtn.blur();
  });

  soundBtn.addEventListener("click", () => {
    muted = !muted;
    saveNumber(MUTE_KEY, muted ? 1 : 0);
    updateSoundButton();
    soundBtn.blur();
    if (!muted) {
      ensureAudio();
      tone(660, 0.07, "sine", 0.025);
    }
  });

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  updateSoundButton();
  resetGame();
  state = "menu";
  setOverlay(
    "KOTA NEON",
    "Antar paket ke marker pink di kota. Setiap paket menambah skor dan 8 detik. Jangan habiskan waktu di jalan!",
    "MULAI"
  );
  statusText.textContent = "SIAP JALAN";
  layout();
  animate(performance.now());
})();
