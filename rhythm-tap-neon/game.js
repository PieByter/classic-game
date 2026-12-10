(() => {
  "use strict";

  const { clamp, num, storeSet, storeGet } = Arcade;

  const SONGS = [
    {
      id: "neon-drift",
      title: "NEON DRIFT",
      bpm: 84,
      bars: 24,
      pad: "sawtooth",
      arp: "triangle",
      arpDiv: 2,
      chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      bass: [45, 41, 36, 43]
    },
    {
      id: "midnight-grid",
      title: "MIDNIGHT GRID",
      bpm: 100,
      bars: 26,
      pad: "triangle",
      arp: "square",
      arpDiv: 4,
      chords: [[50, 53, 57], [46, 50, 53], [41, 45, 48], [48, 52, 55]],
      bass: [38, 34, 29, 36]
    },
    {
      id: "laser-bloom",
      title: "LASER BLOOM",
      bpm: 128,
      bars: 32,
      pad: "sawtooth",
      arp: "sawtooth",
      arpDiv: 2,
      chords: [[52, 55, 59], [48, 52, 55], [43, 47, 50], [50, 54, 57]],
      bass: [40, 36, 31, 38]
    }
  ];
  const DIFFS = [
    { key: "easy", label: "MUDAH" },
    { key: "normal", label: "NORMAL" },
    { key: "hard", label: "SULIT" }
  ];
  const LANE_COLORS = ["#5ee7ff", "#ff5bd8", "#ffd166", "#4fffb0"];
  const KEYMAP = {
    KeyD: 0, ArrowLeft: 0,
    KeyF: 1, ArrowDown: 1,
    KeyJ: 2, ArrowUp: 2,
    KeyK: 3, ArrowRight: 3
  };
  const APPROACH = 1.5;
  const WINDOW = { perfect: 0.045, great: 0.08, good: 0.12 };
  const OFFSET_KEY = "classicGame.rhythmTap.offset";
  const BEST_PREFIX = "classicGame.rhythmTap.best.";

  let shell;
  let g;
  let W = 800;
  let H = 700;
  let view = { x0: 0, laneW: 110, hitY: 560, topY: 46 };
  let bgGrad = null;

  let state = "menu";
  let songIndex = 0;
  let diffIndex = 1;
  let offsetMs = clamp(num(OFFSET_KEY, 0), -200, 200);

  let musicCtx = null;
  let musicGain = null;
  let audioStart = 0;
  let perfStart = 0;
  let clockMode = "perf";
  let pausedAt = 0;
  let frozenVt = 0;
  let songDuration = 0;

  let chart = [];
  let noteCount = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let points = 0;
  let counts = { perfect: 0, great: 0, good: 0, miss: 0 };
  let laneFlash = [0, 0, 0, 0];
  let bursts = [];
  let judgement = null;
  let lastNow = performance.now();
  let elapsed = 0;

  let panelMenu;
  let menuBtn;
  let songBtns = [];
  let diffBtns = [];
  let offsetVal;
  let offsetRange;
  let recordEl;

  shell = Arcade.createShell({
    game: "rhythmTap",
    brand: "RHYTHM<span>TAP</span>",
    title: "RHYTHM TAP NEON",
    footer: "RHYTHM TAP · MUSIK / 13",
    accent: "#ff5bd8",
    status: "SIAP",
    hint: "<kbd>D</kbd><kbd>F</kbd><kbd>J</kbd><kbd>K</kbd> atau panah · sentuh empat zona di bawah · <kbd>P</kbd> pause",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "combo", label: "COMBO", value: "0", className: "accent-pink" },
      { key: "acc", label: "AKURASI", value: "0.0%", className: "accent-mint" },
      { key: "best", label: "REKOR", value: "—" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause,
    onSoundChange: applyMute
  });

  g = shell.canvas.getContext("2d");

  // Menu pemilihan lagu --------------------------------------------------------
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("rt-panel");

  panelMenu = document.createElement("div");
  panelMenu.className = "rt-menu";
  panelMenu.innerHTML = `
    <p class="rt-label">PILIH LAGU</p>
    <div class="rt-songs">
      ${SONGS.map((song, i) => `
        <button type="button" class="rt-song" data-song="${i}">
          <b>${song.title}</b>
          <span>${song.bpm} BPM</span>
          <em>${Math.round(song.bars * 4 * 60 / song.bpm)} dtk</em>
        </button>
      `).join("")}
    </div>
    <p class="rt-label">KESULITAN</p>
    <div class="rt-diffs">
      ${DIFFS.map((diff, i) => `<button type="button" class="rt-diff" data-diff="${i}">${diff.label}</button>`).join("")}
    </div>
    <div class="rt-offset">
      <div class="rt-offset-head">
        <span>KALIBRASI OFFSET</span>
        <b class="rt-offset-val">0 ms</b>
        <button type="button" class="rt-offset-test">TES</button>
      </div>
      <input type="range" min="-200" max="200" step="5" aria-label="Kalibrasi offset audio">
      <small>Geser agar ketukan selaras. Nilai positif membuat catatan tiba sedikit lebih lambat.</small>
    </div>
    <div class="rt-record"></div>
  `;
  panel.insertBefore(panelMenu, shell.startBtn);

  menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "rt-menu-btn";
  menuBtn.textContent = "GANTI LAGU";
  menuBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", menuBtn);

  songBtns = [...panelMenu.querySelectorAll(".rt-song")];
  diffBtns = [...panelMenu.querySelectorAll(".rt-diff")];
  offsetVal = panelMenu.querySelector(".rt-offset-val");
  offsetRange = panelMenu.querySelector(".rt-offset input");
  recordEl = panelMenu.querySelector(".rt-record");

  songBtns.forEach((button, index) => {
    button.addEventListener("click", () => {
      songIndex = index;
      refreshMenu();
      shell.audio.tone(520 + index * 90, 0.06, "sine", 0.02);
    });
  });
  diffBtns.forEach((button, index) => {
    button.addEventListener("click", () => {
      diffIndex = index;
      refreshMenu();
      shell.audio.tone(420 + index * 110, 0.06, "sine", 0.02);
    });
  });
  offsetRange.addEventListener("input", () => {
    offsetMs = clamp(Number(offsetRange.value) || 0, -200, 200);
    offsetVal.textContent = `${offsetMs} ms`;
    storeSet(OFFSET_KEY, offsetMs);
  });
  panelMenu.querySelector(".rt-offset-test").addEventListener("click", () => {
    shell.audio.ensure();
    for (let i = 0; i < 4; i += 1) {
      shell.audio.tone(i === 0 ? 1040 : 780, 0.06, "sine", 0.03, i * 0.6);
    }
    shell.toast("METRONOME · 4 KETUKAN", 1200);
  });

  menuBtn.addEventListener("click", () => {
    stopMusic();
    showMenu();
  });

  // Zona sentuh ----------------------------------------------------------------
  const zones = document.createElement("div");
  zones.className = "rt-zones";
  for (let lane = 0; lane < 4; lane += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rt-zone";
    button.style.setProperty("--lane", LANE_COLORS[lane]);
    button.dataset.lane = String(lane);
    button.innerHTML = `<span>${["D", "F", "J", "K"][lane]}</span>`;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      hitLane(lane);
      button.classList.add("active");
      button.setPointerCapture?.(event.pointerId);
    });
    const release = () => button.classList.remove("active");
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    zones.appendChild(button);
  }
  shell.ui.appendChild(zones);

  // ---------------------------------------------------------------------------
  // Musik
  // ---------------------------------------------------------------------------

  function midiFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function stopMusic() {
    if (musicCtx) {
      try { musicCtx.close(); } catch { /* audio opsional */ }
    }
    musicCtx = null;
    musicGain = null;
  }

  function applyMute(unmuted) {
    if (musicGain) musicGain.gain.value = unmuted ? 1 : 0;
  }

  function setupMusic() {
    stopMusic();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      clockMode = "perf";
      perfStart = performance.now() / 1000 + 0.7;
      songDuration = songDurationFor(songIndex);
      return;
    }

    musicCtx = new Ctx();
    const master = musicCtx.createGain();
    master.gain.value = shell.audio.muted ? 0 : 1;
    master.connect(musicCtx.destination);
    musicGain = master;

    const song = SONGS[songIndex];
    const beat = 60 / song.bpm;
    const start = musicCtx.currentTime + 0.7;
    const noiseBuffer = makeNoiseBuffer(musicCtx);

    for (let bar = 0; bar < song.bars; bar += 1) {
      const chord = song.chords[bar % 4];
      const root = song.bass[bar % 4];
      const barTime = start + bar * 4 * beat;

      for (const midi of chord) padVoice(musicCtx, master, barTime, beat * 3.9, midiFreq(midi), song.pad);

      for (let b = 0; b < 4; b += 1) {
        bassVoice(musicCtx, master, barTime + b * beat, midiFreq(root), beat * 0.44);
        if (songIndex === 2) {
          bassVoice(musicCtx, master, barTime + b * beat + beat * 0.5, midiFreq(root), beat * 0.26, 0.032);
        }
      }

      const div = song.arpDiv;
      const step = beat / div;
      for (let i = 0; i < 4 * div; i += 1) {
        const midi = chord[i % chord.length] + 12;
        arpVoice(musicCtx, master, barTime + i * step, midiFreq(midi), step * 0.85, song.arp);
      }

      kickVoice(musicCtx, master, barTime);
      kickVoice(musicCtx, master, barTime + beat * 2);
      if (songIndex === 2) kickVoice(musicCtx, master, barTime + beat * 3.5);
      snareVoice(musicCtx, master, barTime + beat, noiseBuffer);
      snareVoice(musicCtx, master, barTime + beat * 3, noiseBuffer);
      for (let i = 0; i < 8; i += 1) hatVoice(musicCtx, master, barTime + i * beat * 0.5, noiseBuffer);
    }

    songDuration = song.bars * 4 * beat;
    audioStart = start;
    perfStart = performance.now() / 1000 + 0.7;
    try { musicCtx.resume().catch(() => {}); } catch { /* audio opsional */ }
    clockMode = musicCtx.state === "running" ? "audio" : "perf";
  }

  function makeNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function padVoice(ctx, dest, time, duration, freq, type) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.value = 1300;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.02, time + duration * 0.18);
    gain.gain.linearRampToValueAtTime(0.014, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  function bassVoice(ctx, dest, time, freq, duration, volume = 0.055) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  function arpVoice(ctx, dest, time, freq, duration, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.011, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function kickVoice(ctx, dest, time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  function snareVoice(ctx, dest, time, buffer) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.9;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(time, 0, 0.16);
  }

  function hatVoice(ctx, dest, time, buffer) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.value = 6800;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.022, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(time, 0, 0.06);
  }

  function songTimeNow() {
    if (clockMode === "audio" && musicCtx) return musicCtx.currentTime - audioStart;
    return performance.now() / 1000 - perfStart;
  }

  function songDurationFor(index) {
    const song = SONGS[index];
    return song.bars * 4 * 60 / song.bpm;
  }

  // ---------------------------------------------------------------------------
  // Chart
  // ---------------------------------------------------------------------------

  function mulberry32(seed) {
    return function random() {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildChart(si, di) {
    const song = SONGS[si];
    const beat = 60 / song.bpm;
    const rng = mulberry32(9001 + si * 131 + di * 977);
    const density = [0.38, 0.6, 0.78][di];
    const ghostChance = [0, 0.06, 0.14][di];
    const chordChance = [0, 0.06, 0.1][di];
    const notes = [];
    let lastLane = -1;

    const push = (t, lane) => {
      if (notes.some((note) => note.lane === lane && Math.abs(note.t - t) < 0.16)) return;
      notes.push({ t, lane, judged: null });
    };

    for (let bar = 1; bar < song.bars - 1; bar += 1) {
      for (let slot = 0; slot < 8; slot += 1) {
        if (rng() > density) continue;
        let lane = Math.floor(rng() * 4);
        if (lane === lastLane) lane = (lane + 1 + Math.floor(rng() * 3)) % 4;
        const t = (bar * 4 + slot * 0.5) * beat;
        push(t, lane);
        lastLane = lane;
        if (slot % 2 === 0 && rng() < chordChance) push(t, (lane + 2) % 4);
        if (rng() < ghostChance) push(t + beat * 0.25, (lane + 1) % 4);
      }
    }

    notes.sort((a, b) => a.t - b.t);
    return notes;
  }

  // ---------------------------------------------------------------------------
  // Menu dan rekor
  // ---------------------------------------------------------------------------

  function bestKey(si = songIndex, di = diffIndex) {
    return `${BEST_PREFIX}${SONGS[si].id}.${DIFFS[di].key}`;
  }

  function readBest(si = songIndex, di = diffIndex) {
    try {
      const parsed = JSON.parse(storeGet(bestKey(si, di), "null"));
      if (!parsed || typeof parsed !== "object") return null;
      const bestScore = Number(parsed.score);
      if (!Number.isFinite(bestScore)) return null;
      return {
        score: bestScore,
        acc: Number(parsed.acc) || 0,
        grade: typeof parsed.grade === "string" ? parsed.grade : "—"
      };
    } catch {
      return null;
    }
  }

  function refreshMenu() {
    songBtns.forEach((button, index) => button.classList.toggle("active", index === songIndex));
    diffBtns.forEach((button, index) => button.classList.toggle("active", index === diffIndex));
    offsetVal.textContent = `${offsetMs} ms`;
    offsetRange.value = String(offsetMs);

    const best = readBest();
    recordEl.innerHTML = best
      ? `REKOR LAGU INI <b>${best.score.toLocaleString("id-ID")}</b> <span class="rt-grade">${best.grade} · ${best.acc.toFixed(1)}%</span>`
      : "REKOR LAGU INI <b>—</b>";
    shell.setStat("best", best ? best.score.toLocaleString("id-ID") : "—");
  }

  function updateBestStat() {
    const best = readBest();
    if (best) {
      shell.setStat("best", Math.max(best.score, score).toLocaleString("id-ID"));
    } else {
      shell.setStat("best", score > 0 ? score.toLocaleString("id-ID") : "—");
    }
  }

  // ---------------------------------------------------------------------------
  // Alur lagu
  // ---------------------------------------------------------------------------

  function startSong() {
    shell.audio.ensure();
    chart = buildChart(songIndex, diffIndex);
    noteCount = chart.length;
    score = 0;
    combo = 0;
    maxCombo = 0;
    points = 0;
    counts = { perfect: 0, great: 0, good: 0, miss: 0 };
    laneFlash = [0, 0, 0, 0];
    bursts = [];
    judgement = null;
    frozenVt = 0;
    state = "playing";
    panelMenu.hidden = true;
    menuBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("MAIN");
    setupMusic();
    updateHud(true);
    lastNow = performance.now();
    shell.toast(`${SONGS[songIndex].title} · ${DIFFS[diffIndex].label}`, 1400);
  }

  function showMenu() {
    state = "menu";
    stopMusic();
    panelMenu.hidden = false;
    menuBtn.hidden = true;
    chart = [];
    noteCount = 0;
    frozenVt = 0;
    refreshMenu();
    shell.showOverlay({
      mode: "start",
      eyebrow: "MUSIK / 13",
      title: "RHYTHM TAP NEON",
      text: "Pilih lagu dan kesulitan, lalu tekan lajur tepat saat catatan mencapai garis. Jaga combo untuk multiplier hingga x4.",
      button: "MULAI LAGU",
      onClick: startSong
    });
    shell.setStatus("SIAP");
  }

  function resumeSong() {
    if (state !== "paused") return;
    state = "playing";
    const delta = (performance.now() - pausedAt) / 1000;
    perfStart += delta;
    if (musicCtx) {
      try { musicCtx.resume().catch(() => {}); } catch { /* audio opsional */ }
    }
    menuBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("MAIN");
    lastNow = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      frozenVt = songTimeNow() - offsetMs / 1000;
      pausedAt = performance.now();
      state = "paused";
      if (musicCtx) {
        try { musicCtx.suspend().catch(() => {}); } catch { /* audio opsional */ }
      }
      panelMenu.hidden = true;
      menuBtn.hidden = false;
      const acc = accuracy();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Skor ${score.toLocaleString("id-ID")} · ${combo}x combo · akurasi ${acc.toFixed(1)}%. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        onClick: resumeSong
      });
      shell.setStatus("PAUSE");
      return;
    }
    if (state === "paused") resumeSong();
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function accuracy() {
    if (!noteCount) return 0;
    return clamp((points / (noteCount * 300)) * 100, 0, 100);
  }

  function gradeFor(acc) {
    if (acc >= 95) return "S";
    if (acc >= 90) return "A";
    if (acc >= 80) return "B";
    if (acc >= 70) return "C";
    return "D";
  }

  function finishSong() {
    state = "result";
    const acc = accuracy();
    const grade = gradeFor(acc);
    const prev = readBest();
    const isBest = score > 0 && (!prev || score > prev.score);
    if (isBest) {
      storeSet(bestKey(), JSON.stringify({
        score,
        acc: Math.round(acc * 10) / 10,
        grade
      }));
    }
    stopMusic();
    updateBestStat();
    menuBtn.hidden = false;
    panelMenu.hidden = true;
    shell.setStatus("SELESAI");
    const lines = [
      `Skor ${score.toLocaleString("id-ID")} · Akurasi ${acc.toFixed(1)}%`,
      `Perfect ${counts.perfect} · Great ${counts.great} · Good ${counts.good} · Miss ${counts.miss}`,
      `Combo maks ${maxCombo} · ${isBest ? "REKOR BARU" : prev ? `Rekor ${prev.score.toLocaleString("id-ID")}` : "Belum ada rekor"}`
    ].join("\n");
    shell.showOverlay({
      mode: "over",
      eyebrow: isBest ? "REKOR BARU" : "HASIL LAGU",
      title: `GRADE ${grade}`,
      text: lines,
      button: "ULANGI",
      onClick: startSong
    });
    shell.audio.sweep(420, 1180, 0.5, "triangle", 0.035);
    shell.audio.tone(1560, 0.2, "sine", 0.02, 0.3);
  }

  // ---------------------------------------------------------------------------
  // Input dan penilaian
  // ---------------------------------------------------------------------------

  function visualTime() {
    if (state === "paused") return frozenVt;
    return songTimeNow() - offsetMs / 1000;
  }

  function hitLane(lane) {
    if (state !== "playing" || !chart.length) return;
    laneFlash[lane] = 1;
    const vt = visualTime();
    let target = null;
    let bestDelta = Infinity;
    for (const note of chart) {
      if (note.judged || note.lane !== lane) continue;
      const delta = Math.abs(vt - note.t);
      if (delta <= WINDOW.good && delta < bestDelta) {
        target = note;
        bestDelta = delta;
      }
    }
    if (!target) {
      shell.audio.tone(220, 0.03, "sine", 0.008);
      return;
    }

    const grade = bestDelta <= WINDOW.perfect ? "perfect" : bestDelta <= WINDOW.great ? "great" : "good";
    target.judged = grade;
    counts[grade] += 1;
    combo += 1;
    maxCombo = Math.max(maxCombo, combo);
    const multiplier = Math.min(4, 1 + Math.floor(combo / 10));
    const base = grade === "perfect" ? 300 : grade === "great" ? 200 : 100;
    points += base;
    score += base * multiplier;

    const color = grade === "perfect" ? "#4fffb0" : grade === "great" ? "#5ee7ff" : "#ffd166";
    judgement = {
      text: grade === "perfect" ? "PERFECT" : grade === "great" ? "GREAT" : "GOOD",
      color,
      life: 0.55,
      max: 0.55
    };
    laneFlash[lane] = 1;
    spawnBurst(lane, color);
    if (grade === "perfect") {
      shell.audio.tone(1320, 0.06, "sine", 0.018);
      shell.audio.tone(1760, 0.05, "sine", 0.012, 0.03);
    } else if (grade === "great") {
      shell.audio.tone(1040, 0.05, "sine", 0.015);
    } else {
      shell.audio.tone(780, 0.04, "sine", 0.012);
    }
    updateHud(true);
  }

  function spawnBurst(lane, color) {
    const particles = [];
    for (let i = 0; i < 8; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      particles.push({
        x: 0,
        y: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40
      });
    }
    bursts.push({
      lane,
      color,
      life: 0.42,
      max: 0.42,
      particles
    });
  }

  function missNote(note) {
    note.judged = "miss";
    counts.miss += 1;
    combo = 0;
    judgement = { text: "MISS", color: "#ff5c6c", life: 0.45, max: 0.45 };
    updateHud(true);
  }

  function updateHud(force = false) {
    shell.setStat("score", score.toLocaleString("id-ID"));
    shell.setStat("combo", combo > 0 ? `${combo}x` : "0");
    shell.setStat("acc", `${accuracy().toFixed(1)}%`);
    if (force) updateBestStat();
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  function update(dt) {
    for (let i = 0; i < 4; i += 1) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5.5);

    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const burst = bursts[i];
      burst.life -= dt;
      if (burst.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      for (const particle of burst.particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 240 * dt;
      }
    }

    if (judgement) {
      judgement.life -= dt;
      if (judgement.life <= 0) judgement = null;
    }

    if (state === "playing") {
      const st = songTimeNow();
      if (st >= songDuration + 0.6) {
        finishSong();
        return;
      }
      const vt = st - offsetMs / 1000;
      for (const note of chart) {
        if (!note.judged && vt > note.t + WINDOW.good) missNote(note);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function resize() {
    shell.resizeCanvas2D((width, height) => {
      W = width;
      H = height;
      const areaW = clamp(W * 0.62, Math.min(320, W - 40), 560);
      view = {
        x0: Math.floor((W - areaW) / 2),
        laneW: areaW / 4,
        hitY: Math.floor(H - clamp(H * 0.16, 88, 132)),
        topY: 46
      };
      bgGrad = g.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#060a16");
      bgGrad.addColorStop(0.55, "#03060e");
      bgGrad.addColorStop(1, "#0a0714");
    });
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }

  function draw() {
    const { x0, laneW, hitY, topY } = view;
    const areaW = laneW * 4;
    const song = SONGS[songIndex];
    const diff = DIFFS[diffIndex];
    const vt = state === "playing" || state === "paused" ? visualTime() : 0;

    g.fillStyle = bgGrad || "#04070d";
    g.fillRect(0, 0, W, H);

    // Cahaya tengah
    const glow = g.createRadialGradient(W / 2, hitY, 10, W / 2, hitY, areaW * 0.9);
    glow.addColorStop(0, "rgba(255, 91, 216, .10)");
    glow.addColorStop(0.5, "rgba(94, 231, 255, .045)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    // Kolom lajur
    const colGrad = g.createLinearGradient(0, topY, 0, hitY);
    colGrad.addColorStop(0, "rgba(255, 255, 255, .012)");
    colGrad.addColorStop(1, "rgba(255, 255, 255, .05)");
    g.fillStyle = colGrad;
    g.fillRect(x0, topY, areaW, hitY - topY);

    for (let i = 0; i < 4; i += 1) {
      g.globalAlpha = 0.2;
      g.fillStyle = LANE_COLORS[i];
      g.fillRect(x0 + i * laneW + 1, topY, laneW - 2, 2);
      g.globalAlpha = 1;
      g.strokeStyle = "rgba(94, 231, 255, .09)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x0 + i * laneW, topY);
      g.lineTo(x0 + i * laneW, hitY + 18);
      g.stroke();
    }
    g.strokeStyle = "rgba(94, 231, 255, .09)";
    g.beginPath();
    g.moveTo(x0 + areaW, topY);
    g.lineTo(x0 + areaW, hitY + 18);
    g.stroke();

    // Judul dan progres
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#eafcff";
    g.font = "900 12px ui-sans-serif, system-ui, sans-serif";
    g.fillText(`${song.title} · ${diff.label}`, W / 2, 20);

    const progress = state === "playing" || state === "paused"
      ? clamp(visualTime() / songDuration, 0, 1)
      : 0;
    const barW = Math.min(areaW * 0.8, 320);
    g.fillStyle = "rgba(255, 255, 255, .08)";
    roundRect(W / 2 - barW / 2, 32, barW, 3, 1.5);
    g.fill();
    if (progress > 0) {
      g.fillStyle = "#ff5bd8";
      g.shadowColor = "rgba(255, 91, 216, .8)";
      g.shadowBlur = 8;
      roundRect(W / 2 - barW / 2, 32, Math.max(3, barW * progress), 3, 1.5);
      g.fill();
      g.shadowBlur = 0;
    }

    // Garis hit
    g.strokeStyle = "rgba(234, 252, 255, .3)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, hitY);
    g.lineTo(x0 + areaW, hitY);
    g.stroke();

    // Reseptor
    for (let i = 0; i < 4; i += 1) {
      const cx = x0 + i * laneW + laneW / 2;
      const width = laneW * 0.68;
      const height = 12;
      roundRect(cx - width / 2, hitY - height / 2, width, height, 6);
      g.fillStyle = "rgba(4, 10, 18, .85)";
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = LANE_COLORS[i];
      g.globalAlpha = 0.45 + laneFlash[i] * 0.55;
      g.shadowColor = LANE_COLORS[i];
      g.shadowBlur = laneFlash[i] * 22;
      g.stroke();
      g.globalAlpha = 1;
      g.shadowBlur = 0;
    }

    // Catatan
    if (state === "playing" || state === "paused") {
      const travel = hitY - topY;
      for (const note of chart) {
        if (note.judged) continue;
        const delta = note.t - vt;
        if (delta > APPROACH || delta < -0.16) continue;
        const y = hitY - (delta / APPROACH) * travel;
        if (y < topY - 24 || y > hitY + 24) continue;
        const cx = x0 + note.lane * laneW + laneW / 2;
        const width = laneW * 0.66;
        const height = clamp(laneW * 0.22, 12, 22);
        g.save();
        g.shadowColor = LANE_COLORS[note.lane];
        g.shadowBlur = 14;
        g.fillStyle = LANE_COLORS[note.lane];
        roundRect(cx - width / 2, y - height / 2, width, height, height / 2);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = "rgba(255, 255, 255, .38)";
        roundRect(cx - width / 2 + 5, y - height / 2 + 3, width - 10, 2.5, 1.25);
        g.fill();
        g.restore();
      }
    }

    // Efek ledakan
    for (const burst of bursts) {
      const cx = x0 + burst.lane * laneW + laneW / 2;
      const alpha = clamp(burst.life / burst.max, 0, 1);
      g.globalAlpha = alpha;
      g.strokeStyle = burst.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, hitY, 8 + (1 - alpha) * 28, 0, Math.PI * 2);
      g.stroke();
      for (const particle of burst.particles) {
        g.fillStyle = burst.color;
        g.fillRect(cx + particle.x - 1.5, hitY + particle.y - 1.5, 3, 3);
      }
      g.globalAlpha = 1;
    }

    // Teks penilaian
    if (judgement) {
      const alpha = clamp(judgement.life / judgement.max, 0, 1);
      g.globalAlpha = alpha;
      g.fillStyle = judgement.color;
      g.font = "900 24px ui-sans-serif, system-ui, sans-serif";
      g.shadowColor = judgement.color;
      g.shadowBlur = 18;
      g.fillText(judgement.text, W / 2, hitY - 44 - (1 - alpha) * 16);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Loop dan init
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (event.repeat || state !== "playing") return;
    const lane = KEYMAP[event.code];
    if (lane === undefined) return;
    event.preventDefault();
    hitLane(lane);
  }, { passive: false });

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  refreshMenu();
  showMenu();
  window.__rhythmDebug = () => ({
    state,
    song: SONGS[songIndex].id,
    diff: DIFFS[diffIndex].key,
    notes: noteCount,
    score,
    combo,
    counts,
    clock: clockMode,
    duration: Math.round(songDuration * 10) / 10,
    time: state === "playing" ? Math.round(songTimeNow() * 10) / 10 : 0
  });
  window.__rhythmDebugSeek = (seconds) => {
    if (state !== "playing") return;
    if (clockMode === "audio") audioStart -= seconds;
    else perfStart -= seconds;
  };
  lastNow = performance.now();
  requestAnimationFrame(loop);
})();
