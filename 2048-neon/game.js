(() => {
  "use strict";

  const { num, storeSet } = Arcade;
  const BEST_KEY = "classicGame.game2048.bestScore";
  const COLORS = {
    2:    ["#12303f", "#dff9ff"],
    4:    ["#17475a", "#e6fcff"],
    8:    ["#0f6673", "#ffffff"],
    16:   ["#118b8a", "#ffffff"],
    32:   ["#1aa87c", "#ffffff"],
    64:   ["#2fbf63", "#06120a"],
    128:  ["#c9a227", "#100c00"],
    256:  ["#d98b1e", "#160d00"],
    512:  ["#e2622b", "#ffffff"],
    1024: ["#e0456f", "#ffffff"],
    2048: ["#ff2fb3", "#ffffff"],
    4096: ["#a855f7", "#ffffff"],
    8192: ["#7c3aed", "#ffffff"]
  };

  let shell;
  let board;
  let state = "menu";
  let score = 0;
  let best = num(BEST_KEY, 0);
  let tiles = [];
  let nextId = 1;
  let locked = false;
  let won = false;
  let continued = false;
  let size = 400;
  let gap = 10;
  let cell = 90;

  shell = Arcade.createShell({
    game: "game2048",
    brand: "2048<span>NEON</span>",
    title: "2048 NEON",
    footer: "2048 NEON · PUZZLE / 03",
    accent: "#ff5bd8",
    status: "SIAP",
    hint: "Geser dengan <kbd>WASD</kbd> / panah / usap di HP",
    stats: [
      { key: "score", label: "SKOR", value: "0" },
      { key: "max", label: "UBIN", value: "0", className: "accent-cyan" },
      { key: "best", label: "TERBAIK", value: String(best) }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  board = document.createElement("div");
  board.className = "g2048-board";
  const wrap = document.createElement("div");
  wrap.className = "g2048-wrap";
  wrap.appendChild(board);
  shell.ui.appendChild(wrap);

  const hint = document.createElement("div");
  hint.className = "g2048-hint";
  hint.textContent = "GESER UNTUK MENGGABUNGKAN ANGKA · CAPAI 2048";
  shell.ui.appendChild(hint);

  const cells = [];
  for (let i = 0; i < 16; i += 1) {
    const el = document.createElement("div");
    el.className = "g2048-cell";
    board.appendChild(el);
    cells.push(el);
  }
  const tileLayer = document.createElement("div");
  tileLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;";
  board.appendChild(tileLayer);

  // ---------------------------------------------------------------------------

  function layout() {
    size = board.clientWidth;
    if (!size) return;
    gap = size * 0.024;
    cell = (size - gap * 5) / 4;
    cells.forEach((el, i) => {
      const r = Math.floor(i / 4);
      const c = i % 4;
      el.style.width = `${cell}px`;
      el.style.height = `${cell}px`;
      el.style.left = `${c * (cell + gap) + gap}px`;
      el.style.top = `${r * (cell + gap) + gap}px`;
    });
    for (const t of tiles) applyPosition(t);
  }

  function tileFont(value) {
    const digits = String(value).length;
    if (digits <= 2) return cell * 0.42;
    if (digits === 3) return cell * 0.34;
    if (digits === 4) return cell * 0.27;
    return cell * 0.22;
  }

  function applyPosition(t) {
    t.el.style.width = `${cell}px`;
    t.el.style.height = `${cell}px`;
    t.el.style.transform = `translate(${t.c * (cell + gap) + gap}px, ${t.r * (cell + gap) + gap}px)`;
    t.el.style.fontSize = `${tileFont(t.value)}px`;
  }

  function styleTile(t) {
    const [bg, fg] = COLORS[t.value] || ["#5b21b6", "#ffffff"];
    t.el.style.background = bg;
    t.el.style.color = fg;
    t.el.textContent = t.value;
    t.el.style.boxShadow = t.value >= 2048
      ? "0 0 28px rgba(255, 47, 179, .45), inset 0 1px 0 rgba(255, 255, 255, .28)"
      : "0 0 18px rgba(94, 231, 255, .1), inset 0 1px 0 rgba(255, 255, 255, .16)";
  }

  function createTile(r, c, value, isNew) {
    const el = document.createElement("div");
    el.className = "g2048-tile";
    const t = { id: nextId++, value, r, c, el };
    styleTile(t);
    if (isNew) el.classList.add("new");
    tileLayer.appendChild(el);
    tiles.push(t);
    applyPosition(t);
    if (isNew) setTimeout(() => el.classList.remove("new"), 220);
    return t;
  }

  function buildGrid() {
    const grid = Array.from({ length: 4 }, () => Array(4).fill(null));
    for (const t of tiles) grid[t.r][t.c] = t;
    return grid;
  }

  function emptyCells() {
    const grid = buildGrid();
    const out = [];
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) if (!grid[r][c]) out.push({ r, c });
    }
    return out;
  }

  function spawnRandom() {
    const empties = emptyCells();
    if (!empties.length) return null;
    const spot = empties[Math.floor(Math.random() * empties.length)];
    return createTile(spot.r, spot.c, Math.random() < 0.9 ? 2 : 4, true);
  }

  function maxTile() {
    return tiles.reduce((max, t) => Math.max(max, t.value), 0);
  }

  function updateHud() {
    shell.setStats({
      score: score.toLocaleString("id-ID"),
      max: maxTile() || 0,
      best: best.toLocaleString("id-ID")
    });
  }

  function resetGame() {
    for (const t of tiles) t.el.remove();
    tiles = [];
    score = 0;
    won = false;
    continued = false;
    locked = false;
    spawnRandom();
    spawnRandom();
    updateHud();
  }

  function startGame() {
    shell.audio.ensure();
    layout();
    resetGame();
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function continueGame() {
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Tekan P, Escape, atau tombol di bawah untuk lanjut. Tekan R untuk mengacak ulang papan.",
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

  function showWin() {
    state = "won";
    shell.showOverlay({
      mode: "won",
      eyebrow: "TARGET TERCAPAI",
      title: "2048!",
      text: `Skor ${score.toLocaleString("id-ID")}. Kamu bisa lanjut mengejar ubin yang lebih besar atau mulai ulang.`,
      button: "LANJUT",
      onClick: continueGame
    });
    shell.setStatus("MENANG");
    shell.audio.sweep(520, 1200, 0.45, "triangle", 0.035);
    shell.audio.tone(1560, 0.2, "sine", 0.03, 0.25);
  }

  function showOver() {
    state = "over";
    if (score > best) {
      best = score;
      storeSet(BEST_KEY, best);
    }
    updateHud();
    shell.showOverlay({
      mode: "over",
      eyebrow: "TIDAK ADA GERAKAN",
      title: "PAPAN PENUH",
      text: `Skor ${score.toLocaleString("id-ID")} · ubin tertinggi ${maxTile()}. Terbaik: ${best.toLocaleString("id-ID")}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    shell.setStatus("GAME OVER");
    shell.audio.sweep(240, 70, 0.5, "sawtooth", 0.03);
  }

  function hasMoves() {
    if (tiles.length < 16) return true;
    const grid = buildGrid();
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const v = grid[r][c].value;
        if (c < 3 && grid[r][c + 1].value === v) return true;
        if (r < 3 && grid[r + 1][c].value === v) return true;
      }
    }
    return false;
  }

  function move(dir) {
    if (locked || state !== "playing") return;
    const horizontal = dir === "left" || dir === "right";
    const lines = [];
    for (let fixed = 0; fixed < 4; fixed += 1) {
      const items = [];
      for (let i = 0; i < 4; i += 1) {
        const r = horizontal ? fixed : i;
        const c = horizontal ? i : fixed;
        const t = buildGrid()[r][c];
        if (t) items.push({ r, c, t });
      }
      items.sort((a, b) => {
        const av = horizontal ? a.c : a.r;
        const bv = horizontal ? b.c : b.r;
        return dir === "left" || dir === "up" ? av - bv : bv - av;
      });
      lines.push({ fixed, items });
    }

    let moved = false;
    let gained = 0;
    const removals = [];
    let made2048 = false;

    for (const line of lines) {
      const placed = [];
      for (const item of line.items) {
        const last = placed[placed.length - 1];
        if (last && last.value === item.t.value && !last.merged) {
          last.value *= 2;
          last.t.value = last.value;
          last.merged = true;
          gained += last.value;
          item.t.value = last.value;
          removals.push({ tile: item.t, target: last.t });
          moved = true;
          if (last.value >= 2048) made2048 = true;
        } else {
          placed.push({ value: item.t.value, t: item.t, merged: false });
        }
      }
      placed.forEach((p, i) => {
        const r = horizontal ? line.fixed : (dir === "up" ? i : 3 - i);
        const c = horizontal ? (dir === "left" ? i : 3 - i) : line.fixed;
        if (p.t.r !== r || p.t.c !== c) moved = true;
        p.t.r = r;
        p.t.c = c;
      });
    }

    if (!moved) {
      shell.audio.tone(110, 0.05, "sine", 0.01);
      return;
    }

    locked = true;
    score += gained;
    if (score > best) best = score;

    const removalSet = new Set(removals.map((r) => r.tile));
    tiles = tiles.filter((t) => !removalSet.has(t));

    for (const t of tiles) {
      applyPosition(t);
      styleTile(t);
    }

    for (const { tile, target } of removals) {
      tile.r = target.r;
      tile.c = target.c;
      tile.el.style.zIndex = "1";
      applyPosition(tile);
      requestAnimationFrame(() => tile.el.classList.add("gone"));
      setTimeout(() => tile.el.remove(), 200);
    }
    for (const t of tiles) {
      if (removals.some((rm) => rm.target === t)) {
        t.el.classList.remove("merged");
        void t.el.offsetWidth;
        t.el.classList.add("merged");
        setTimeout(() => t.el.classList.remove("merged"), 220);
      }
    }

    updateHud();
    shell.audio.tone(420 + Math.min(6, Math.log2(Math.max(2, gained))) * 70, 0.05, "triangle", 0.018);

    setTimeout(() => {
      spawnRandom();
      updateHud();
      locked = false;
      if (state !== "playing") return;
      if (made2048 && !won) {
        won = true;
        showWin();
      } else if (!hasMoves()) {
        showOver();
      }
    }, 130);
  }

  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    const map = {
      ArrowLeft: "left", KeyA: "left",
      ArrowRight: "right", KeyD: "right",
      ArrowUp: "up", KeyW: "up",
      ArrowDown: "down", KeyS: "down"
    };
    if (map[event.code] && state === "playing") {
      event.preventDefault();
      move(map[event.code]);
    }
    if (event.code === "KeyR") {
      event.preventDefault();
      if (state === "playing" || state === "paused") {
        if (window.confirm("Acak ulang papan dan mulai dari awal?")) {
          state = "playing";
          shell.hideOverlay();
          resetGame();
          shell.setStatus("MAIN");
        }
      }
    }
  }, { passive: false });

  Arcade.attachSwipe(shell.stage, (dir) => {
    if (state === "playing") move(dir);
  });

  window.addEventListener("resize", layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  function init() {
    layout();
    shell.showOverlay({
      mode: "start",
      eyebrow: "PUZZLE / 03",
      title: "2048 NEON",
      text: "Geser papan ke kiri, kanan, atas, atau bawah. Ubin dengan angka sama akan bergabung. Capai ubin 2048!",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
    setTimeout(layout, 40);
  }

  init();
})();
