(() => {
  "use strict";

  const { num, storeGet, storeSet } = Arcade;

  const HISTORY_KEY = "classicGame.minesweeper.history";
  const HISTORY_MAX = 30;

  const DIFFS = {
    easy:   { label: "MUDAH", rows: 9,  cols: 9,  mines: 10, key: "bestEasy" },
    medium: { label: "SEDANG", rows: 16, cols: 16, mines: 40, key: "bestMedium" },
    hard:   { label: "SULIT", rows: 16, cols: 30, mines: 99, key: "bestHard" }
  };

  let shell;
  let board;
  let wrap;
  let modeBtn;
  let diffWrap;
  let diffButtons = {};
  let cells = [];
  let diffKey = "easy";
  let rows = 9;
  let cols = 9;
  let mineCount = 10;
  let best = 0;
  let minesPlaced = false;
  let phase = "idle"; // idle | playing | won | lost
  let state = "menu"; // menu | playing | paused | over
  let flagMode = false;
  let elapsed = 0;
  let lastTick = 0;
  let timerId = null;
  let longPressTimer = null;
  let longPressIndex = -1;
  let suppressClick = false;
  let historyOpen = false;
  let historyPrevState = "menu";
  let historyPrevStatus = "SIAP";
  let historyReturnFocus = null;
  let overTimer = null;

  shell = Arcade.createShell({
    game: "minesweeper",
    brand: "MINE<span>SWEEPER</span>",
    title: "MINESWEEPER NEON",
    footer: "MINESWEEPER NEON · PUZZLE / 04",
    accent: "#4fffb0",
    status: "SIAP",
    hint: "Klik kiri buka · klik kanan bendera · tekan lama di HP",
    stats: [
      { key: "mines", label: "RANJAU", value: "10" },
      { key: "time", label: "WAKTU", value: "0.0s", className: "accent-cyan" },
      { key: "best", label: "REKOR", value: "—", className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  wrap = document.createElement("div");
  wrap.className = "ms-wrap";
  board = document.createElement("div");
  board.className = "ms-board";
  wrap.appendChild(board);
  shell.ui.appendChild(wrap);

  modeBtn = document.createElement("button");
  modeBtn.type = "button";
  modeBtn.className = "ms-mode";
  modeBtn.textContent = "MODE: BUKA";
  shell.ui.appendChild(modeBtn);

  const historyBtn = document.createElement("button");
  historyBtn.type = "button";
  historyBtn.className = "ms-history-btn";
  historyBtn.textContent = "RIWAYAT";
  shell.ui.appendChild(historyBtn);

  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("ms-panel");
  const overlayHistoryBtn = document.createElement("button");
  overlayHistoryBtn.type = "button";
  overlayHistoryBtn.className = "ms-open-history";
  overlayHistoryBtn.textContent = "RIWAYAT PERMAINAN";
  shell.startBtn.insertAdjacentElement("afterend", overlayHistoryBtn);

  diffWrap = document.createElement("div");
  diffWrap.className = "ms-diff";
  Object.entries(DIFFS).forEach(([key, d]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `${d.label}<small>${d.cols}×${d.rows} · ${d.mines}</small>`;
    b.addEventListener("click", () => {
      diffKey = key;
      refreshBest();
      selectDiffButton();
      if (state === "menu") newBoard();
      shell.audio.tone(520, 0.05, "sine", 0.015);
    });
    diffWrap.appendChild(b);
    diffButtons[key] = b;
  });
  panel.insertBefore(diffWrap, shell.startBtn);

  const historyEl = document.createElement("div");
  historyEl.className = "ms-history";
  historyEl.setAttribute("aria-hidden", "true");
  historyEl.innerHTML = `
    <div class="ms-history-backdrop"></div>
    <section class="ms-history-panel" role="dialog" aria-modal="true" aria-labelledby="ms-history-title">
      <header class="ms-history-head">
        <div>
          <p>ARSIP LOKAL</p>
          <h2 id="ms-history-title">RIWAYAT</h2>
        </div>
        <button type="button" class="ms-history-close" aria-label="Tutup riwayat">✕</button>
      </header>
      <div class="ms-history-summary"></div>
      <div class="ms-history-list"></div>
      <footer class="ms-history-foot">
        <span>Disimpan di browser ini</span>
        <button type="button" class="ms-history-clear">HAPUS</button>
      </footer>
    </section>
  `;
  shell.stage.appendChild(historyEl);

  const historyBackdrop = historyEl.querySelector(".ms-history-backdrop");
  const historyCloseBtn = historyEl.querySelector(".ms-history-close");
  const historySummaryEl = historyEl.querySelector(".ms-history-summary");
  const historyListEl = historyEl.querySelector(".ms-history-list");
  const historyClearBtn = historyEl.querySelector(".ms-history-clear");

  historyBtn.addEventListener("click", () => openHistory(historyBtn));
  overlayHistoryBtn.addEventListener("click", () => openHistory(overlayHistoryBtn));
  historyBackdrop.addEventListener("click", closeHistory);
  historyCloseBtn.addEventListener("click", closeHistory);
  historyClearBtn.addEventListener("click", clearHistory);

  // ---------------------------------------------------------------------------

  function currentDiff() { return DIFFS[diffKey]; }

  function bestKey() {
    return `classicGame.minesweeper.${currentDiff().key}`;
  }

  function refreshBest() {
    best = num(bestKey(), 0);
    shell.setStat("best", best > 0 ? fmt(best) : "—");
  }

  function selectDiffButton() {
    for (const [key, btn] of Object.entries(diffButtons)) {
      btn.classList.toggle("active", key === diffKey);
    }
  }

  function setDiffVisible(visible) {
    diffWrap.style.display = visible ? "flex" : "none";
  }

  function fmt(ms) {
    const s = ms / 1000;
    if (s < 60) return `${s.toFixed(1)}s`;
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  }

  function fmtDate(timestamp) {
    const d = new Date(Number(timestamp));
    if (Number.isNaN(d.getTime())) return "—";
    const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const day = String(d.getDate()).padStart(2, "0");
    const hour = String(d.getHours()).padStart(2, "0");
    const minute = String(d.getMinutes()).padStart(2, "0");
    return `${day} ${months[d.getMonth()]} · ${hour}.${minute}`;
  }

  function readHistory() {
    let parsed;
    try {
      parsed = JSON.parse(storeGet(HISTORY_KEY, "[]"));
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry
        && typeof entry === "object"
        && (entry.result === "win" || entry.result === "loss")
        && DIFFS[entry.diff]
        && Number.isFinite(Number(entry.time))
        && Number.isFinite(Number(entry.at)))
      .slice(0, HISTORY_MAX);
  }

  function updateHistoryIndicators() {
    const count = readHistory().length;
    historyBtn.innerHTML = count > 0 ? `RIWAYAT <b>${count}</b>` : "RIWAYAT";
    overlayHistoryBtn.textContent = count > 0 ? `RIWAYAT PERMAINAN · ${count}` : "RIWAYAT PERMAINAN";
  }

  function renderHistory() {
    const entries = readHistory();
    const wins = entries.filter((entry) => entry.result === "win").length;
    const rate = entries.length ? `${Math.round((wins / entries.length) * 100)}%` : "—";

    historySummaryEl.innerHTML = [
      ["TOTAL", String(entries.length)],
      ["MENANG", String(wins)],
      ["WIN RATE", rate]
    ].map(([label, value]) => `<div class="ms-history-stat"><span>${label}</span><strong>${value}</strong></div>`).join("");

    historyClearBtn.disabled = entries.length === 0;

    if (entries.length === 0) {
      historyListEl.innerHTML = `
        <div class="ms-history-empty">
          <b>Belum ada riwayat</b>
          <span>Selesaikan satu papan untuk mulai mencatat hasil menang dan meledak di sini.</span>
        </div>
      `;
      return;
    }

    historyListEl.innerHTML = entries.map((entry) => {
      const diff = DIFFS[entry.diff];
      const win = entry.result === "win";
      return `
        <article class="ms-history-item ${win ? "win" : "loss"}">
          <span class="ms-history-dot" aria-hidden="true"></span>
          <div class="ms-history-main">
            <b>${win ? "MENANG" : "MELEDAK"} · ${diff.label}</b>
            <span>${diff.cols}×${diff.rows} · ${diff.mines} ranjau</span>
          </div>
          <div class="ms-history-meta">
            <b>${fmt(Number(entry.time))}</b>
            <span>${fmtDate(entry.at)}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  function openHistory(opener) {
    if (historyOpen) return;
    historyOpen = true;
    historyReturnFocus = opener || null;
    historyPrevState = state;
    historyPrevStatus = shell.root.querySelector(".arcade-status").textContent;
    if (state === "playing") {
      state = "history";
      stopTimer();
    }
    renderHistory();
    historyEl.classList.add("show");
    historyEl.setAttribute("aria-hidden", "false");
    shell.setStatus("RIWAYAT");
    try { historyCloseBtn.focus({ preventScroll: true }); } catch { historyCloseBtn.focus(); }
  }

  function closeHistory() {
    if (!historyOpen) return;
    historyOpen = false;
    historyEl.classList.remove("show");
    historyEl.setAttribute("aria-hidden", "true");
    if (state === "history") {
      state = historyPrevState;
      if (state === "playing" && phase === "playing") startTimer();
    }
    shell.setStatus(historyPrevStatus || (state === "playing" ? "MAIN" : "SIAP"));
    if (historyReturnFocus) {
      try { historyReturnFocus.focus({ preventScroll: true }); } catch { /* fokus opsional */ }
    }
  }

  function recordHistory(result) {
    const entries = readHistory();
    entries.unshift({
      result,
      diff: diffKey,
      time: Math.max(0, Math.round(elapsed)),
      at: Date.now()
    });
    storeSet(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_MAX)));
    updateHistoryIndicators();
    if (historyOpen) renderHistory();
  }

  function clearHistory() {
    if (!readHistory().length) return;
    if (!window.confirm("Hapus semua riwayat permainan? Tindakan ini tidak bisa dibatalkan.")) return;
    storeSet(HISTORY_KEY, "[]");
    renderHistory();
    updateHistoryIndicators();
    shell.toast("RIWAYAT DIHAPUS", 1400);
  }

  function layout() {
    const rect = wrap.getBoundingClientRect();
    const gap = 2;
    const availW = Math.max(120, rect.width - 26);
    const availH = Math.max(120, rect.height - 26);
    const cellW = (availW - gap * (cols - 1)) / cols;
    const cellH = (availH - gap * (rows - 1)) / rows;
    const cell = Math.max(15, Math.min(38, Math.floor(Math.min(cellW, cellH))));
    board.style.setProperty("--ms-cell", `${cell}px`);
  }

  function buildBoard() {
    const d = currentDiff();
    rows = d.rows;
    cols = d.cols;
    mineCount = d.mines;
    board.innerHTML = "";
    board.style.gridTemplateColumns = `repeat(${cols}, var(--ms-cell))`;
    cells = [];
    for (let i = 0; i < rows * cols; i += 1) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ms-cell";
      el.dataset.index = String(i);
      el.setAttribute("aria-label", "Petak tertutup");
      board.appendChild(el);
      cells.push({ mine: false, adj: 0, open: false, flag: false, el });
    }
    layout();
    updateStats();
  }

  function newBoard() {
    stopTimer();
    minesPlaced = false;
    phase = "idle";
    elapsed = 0;
    lastTick = 0;
    flagMode = false;
    modeBtn.classList.remove("flag");
    modeBtn.textContent = "MODE: BUKA";
    buildBoard();
    shell.setStat("time", "0.0s");
  }

  function updateStats() {
    const flags = cells.filter((c) => c.flag).length;
    shell.setStat("mines", Math.max(0, mineCount - flags));
    shell.setStat("time", fmt(elapsed));
  }

  function neighbors(r, c) {
    const out = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push([nr, nc]);
      }
    }
    return out;
  }

  function placeMines(safeR, safeC) {
    const forbidden = new Set();
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const r = safeR + dr;
        const c = safeC + dc;
        if (r >= 0 && r < rows && c >= 0 && c < cols) forbidden.add(r * cols + c);
      }
    }
    const spots = [];
    for (let i = 0; i < rows * cols; i += 1) if (!forbidden.has(i)) spots.push(i);
    for (let i = spots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (let i = 0; i < Math.min(mineCount, spots.length); i += 1) {
      const idx = spots[i];
      cells[idx].mine = true;
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const cell = cells[r * cols + c];
        if (cell.mine) continue;
        cell.adj = neighbors(r, c).filter(([nr, nc]) => cells[nr * cols + nc].mine).length;
      }
    }
  }

  function updateCell(cell) {
    const el = cell.el;
    el.className = "ms-cell";
    el.textContent = "";
    if (cell.open) {
      el.classList.add("open");
      if (cell.mine) {
        el.classList.add("mine");
        el.textContent = "✹";
        el.setAttribute("aria-label", "Ranjau");
      } else if (cell.adj > 0) {
        el.classList.add(`n${cell.adj}`);
        el.textContent = String(cell.adj);
        el.setAttribute("aria-label", `${cell.adj} ranjau di sekitar`);
      } else {
        el.setAttribute("aria-label", "Petak kosong");
      }
    } else if (cell.flag) {
      el.classList.add("flag");
      el.textContent = "⚑";
      el.setAttribute("aria-label", "Ditandai ranjau");
    } else {
      el.setAttribute("aria-label", "Petak tertutup");
    }
  }

  function openCell(r, c) {
    const cell = cells[r * cols + c];
    if (cell.open || cell.flag || cell.mine) return;
    cell.open = true;
    updateCell(cell);
  }

  function floodReveal(startR, startC) {
    const stack = [[startR, startC]];
    const seen = new Set();
    while (stack.length) {
      const [r, c] = stack.pop();
      const key = r * cols + c;
      if (seen.has(key)) continue;
      seen.add(key);
      const cell = cells[key];
      if (cell.open || cell.flag || cell.mine) continue;
      cell.open = true;
      updateCell(cell);
      if (cell.adj === 0) {
        for (const [nr, nc] of neighbors(r, c)) {
          const n = cells[nr * cols + nc];
          if (!n.open && !n.flag && !n.mine) stack.push([nr, nc]);
        }
      }
    }
  }

  function checkWin() {
    const opened = cells.filter((c) => c.open && !c.mine).length;
    if (opened < rows * cols - mineCount) return false;
    phase = "won";
    state = "over";
    stopTimer();
    if (best === 0 || elapsed < best) {
      best = Math.round(elapsed);
      storeSet(bestKey(), best);
    }
    shell.setStat("best", fmt(best));
    updateStats();
    recordHistory("win");
    shell.audio.sweep(520, 1200, 0.4, "triangle", 0.03);
    shell.audio.tone(1560, 0.18, "sine", 0.03, 0.24);
    shell.showOverlay({
      mode: "won",
      eyebrow: "PAPAN BERSIH",
      title: "AMAN!",
      text: `Waktu ${fmt(elapsed)} · rekor ${fmt(best)}. Semua ranjau berhasil dihindari. Hasil masuk ke RIWAYAT.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
    setDiffVisible(false);
    shell.setStatus("MENANG");
    return true;
  }

  function lose(explodedIndex) {
    phase = "lost";
    state = "over";
    stopTimer();
    recordHistory("loss");
    cells.forEach((cell, i) => {
      if (cell.mine) {
        cell.open = true;
        updateCell(cell);
      } else if (cell.flag) {
        cell.el.classList.add("wrong");
      }
      if (i === explodedIndex) cell.el.classList.add("exploded");
    });
    shell.audio.noise(0.4, 0.045, 500);
    shell.audio.sweep(260, 60, 0.45, "sawtooth", 0.04);
    shell.setStatus("MELEDAK");
    clearTimeout(overTimer);
    overTimer = setTimeout(() => {
      if (state !== "over") return;
      shell.showOverlay({
        mode: "over",
        eyebrow: "GAME OVER",
        title: "MELEDAK",
        text: `Kamu membuka ranjau setelah ${fmt(elapsed)}. Coba papan baru dan hindari semua ranjau. Hasil masuk ke RIWAYAT.`,
        button: "COBA LAGI",
        onClick: startGame
      });
      setDiffVisible(false);
    }, 700);
  }

  function reveal(r, c) {
    if (state !== "playing" || phase === "won" || phase === "lost") return;
    const cell = cells[r * cols + c];
    if (cell.flag || cell.open) return;
    if (!minesPlaced) {
      minesPlaced = true;
      phase = "playing";
      placeMines(r, c);
      startTimer();
      shell.setStatus("MAIN");
      shell.audio.ensure();
    }
    if (cell.mine) {
      cell.open = true;
      updateCell(cell);
      lose(r * cols + c);
      return;
    }
    floodReveal(r, c);
    updateStats();
    shell.audio.tone(600 + (cell.adj || 0) * 70, 0.04, "sine", 0.014);
    checkWin();
  }

  function toggleFlagAt(index) {
    if (state !== "playing" || phase === "won" || phase === "lost") return;
    const cell = cells[index];
    if (cell.open) return;
    cell.flag = !cell.flag;
    updateCell(cell);
    updateStats();
    shell.audio.tone(cell.flag ? 920 : 440, 0.05, "triangle", 0.018);
  }

  // ---------------------------------------------------------------------------

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerId = setInterval(() => {
      if (state !== "playing") return;
      const now = performance.now();
      elapsed += now - lastTick;
      lastTick = now;
      shell.setStat("time", fmt(elapsed));
    }, 100);
  }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    lastTick = 0;
  }

  function startGame() {
    clearTimeout(overTimer);
    shell.audio.ensure();
    newBoard();
    state = "playing";
    shell.hideOverlay();
    setDiffVisible(false);
    shell.setStatus("MEMBERI PETUNJUK");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    shell.hideOverlay();
    if (phase === "playing") startTimer();
    shell.setStatus("MAIN");
  }

  function togglePause() {
    if (historyOpen) {
      closeHistory();
      return;
    }
    if (state === "playing") {
      state = "paused";
      stopTimer();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: "Timer berhenti selama game dijeda. Tekan P, Escape, atau tombol di bawah untuk lanjut.",
        button: "LANJUT",
        onClick: resumeGame
      });
      setDiffVisible(false);
      shell.setStatus("PAUSE");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  function restartCurrent(confirmed) {
    if (!confirmed && !window.confirm("Mulai papan baru? Progres saat ini akan hilang.")) return;
    newBoard();
    state = "playing";
    shell.hideOverlay();
    setDiffVisible(false);
    shell.setStatus("MEMBERI PETUNJUK");
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  board.addEventListener("contextmenu", (event) => {
    const el = event.target.closest(".ms-cell");
    if (!el) return;
    event.preventDefault();
    toggleFlagAt(Number(el.dataset.index));
  });

  board.addEventListener("pointerdown", (event) => {
    const el = event.target.closest(".ms-cell");
    if (!el || event.pointerType === "mouse") return;
    longPressIndex = Number(el.dataset.index);
    clearTimeout(longPressTimer);
    longPressTimer = setTimeout(() => {
      if (longPressIndex >= 0) {
        suppressClick = true;
        toggleFlagAt(longPressIndex);
      }
    }, 430);
  });

  function cancelLongPress() {
    clearTimeout(longPressTimer);
    longPressTimer = null;
    longPressIndex = -1;
  }
  board.addEventListener("pointerup", cancelLongPress);
  board.addEventListener("pointercancel", cancelLongPress);
  board.addEventListener("pointerleave", cancelLongPress);

  board.addEventListener("click", (event) => {
    const el = event.target.closest(".ms-cell");
    if (!el) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const index = Number(el.dataset.index);
    if (flagMode) toggleFlagAt(index);
    else reveal(Math.floor(index / cols), index % cols);
  });

  modeBtn.addEventListener("click", () => {
    flagMode = !flagMode;
    modeBtn.classList.toggle("flag", flagMode);
    modeBtn.textContent = flagMode ? "MODE: BENDERA" : "MODE: BUKA";
    modeBtn.blur();
  });

  window.addEventListener("keydown", (event) => {
    if (historyOpen) {
      if (event.code === "Escape") {
        event.preventDefault();
        closeHistory();
      }
      return;
    }
    if (event.code === "KeyR") {
      event.preventDefault();
      if (state === "playing" || state === "paused") restartCurrent(false);
      else if (state === "over") startGame();
    }
  });

  window.addEventListener("resize", () => {
    layout();
  });

  // ---------------------------------------------------------------------------

  function updateDiffPreview() {
    const d = DIFFS[diffKey];
    mineCount = d.mines;
  }

  function init() {
    selectDiffButton();
    refreshBest();
    updateDiffPreview();
    newBoard();
    updateHistoryIndicators();
    shell.setStat("mines", mineCount);
    shell.showOverlay({
      mode: "start",
      eyebrow: "PUZZLE / 04",
      title: "MINESWEEPER",
      text: "Pilih tingkat kesulitan, lalu buka petak aman. Angka menunjukkan jumlah ranjau di sekitar. Tandai ranjau dengan klik kanan atau tekan lama.",
      button: "MULAI",
      onClick: startGame
    });
    setDiffVisible(true);
    shell.setStatus("SIAP");
  }

  init();
})();
