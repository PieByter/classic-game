(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const SYMBOLS = [
    { name: "lingkaran", color: "#5ee7ff", svg: '<circle cx="24" cy="24" r="12"/>' },
    { name: "segitiga", color: "#ff5bd8", svg: '<path d="M24 9 39 38H9Z"/>' },
    { name: "belah ketupat", color: "#ffd166", svg: '<path d="M24 7 41 24 24 41 7 24Z"/>' },
    { name: "bintang", color: "#4fffb0", svg: '<path d="M24 6l5.4 11.3L42 19.2l-9 8.6 2.2 12.4L24 34.4 12.8 40.2 15 27.8l-9-8.6 12.6-1.9Z"/>' },
    { name: "gelombang", color: "#b388ff", svg: '<path d="M8 29c5-10 9-10 14 0s9 10 14 0"/>' },
    { name: "salib", color: "#ff8c42", svg: '<path d="M24 9v30M9 24h30"/>' },
    { name: "heksagon", color: "#ff5c6c", svg: '<path d="M24 6 39 15v18l-15 9-15-9V15Z"/>' },
    { name: "bulan", color: "#7cf7ff", svg: '<path d="M32 9a15 15 0 1 0 0 30 12 12 0 1 1 0-30Z"/>' },
    { name: "kilat", color: "#ffe066", svg: '<path d="M27 5 13 27h8l-2 16 16-24h-9Z"/>' },
    { name: "cincin", color: "#9dff5e", svg: '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="6"/>' }
  ];
  const DIFFS = {
    easy: { label: "SANTAI", cols: 4, rows: 4, pairs: 8, symbols: 8, suffix: "Easy" },
    hard: { label: "TANTANGAN", cols: 4, rows: 5, pairs: 10, symbols: 10, suffix: "Hard" }
  };

  let shell;
  let diffKey = "easy";
  let state = "menu";

  let deck = [];
  let openCards = [];
  let lock = false;
  let moves = 0;
  let matchedPairs = 0;

  let timerStarted = false;
  let timerRunning = false;
  let elapsed = 0;
  let runStart = 0;

  let boardEl;
  let menuEl;
  let menuBtn;
  let recordEl;
  let diffBtns = [];

  shell = Arcade.createShell({
    game: "memoryMatch",
    brand: "MEMORY<span>MATCH</span>",
    title: "MEMORY MATCH NEON",
    footer: "MEMORY MATCH · MEMORI / 14",
    accent: "#b388ff",
    status: "SIAP",
    hint: "<kbd>R</kbd> acak ulang · <kbd>P</kbd> pause · klik atau ketuk kartu untuk membukanya",
    stats: [
      { key: "moves", label: "LANGKAH", value: "0" },
      { key: "time", label: "WAKTU", value: "0.0s", className: "accent-cyan" },
      { key: "bestMoves", label: "TERBAIK", value: "—", className: "accent-mint" },
      { key: "bestTime", label: "TERCEPAT", value: "—" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // Papan ----------------------------------------------------------------------
  const wrap = document.createElement("div");
  wrap.className = "mm-wrap";
  boardEl = document.createElement("div");
  boardEl.className = "mm-board";
  wrap.appendChild(boardEl);
  shell.ui.appendChild(wrap);

  boardEl.addEventListener("click", (event) => {
    const card = event.target.closest(".mm-card");
    if (card) openCard(card);
  });

  // Menu dan tombol overlay -----------------------------------------------------
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("mm-panel");
  menuEl = document.createElement("div");
  menuEl.className = "mm-menu";
  menuEl.innerHTML = `
    <p class="mm-label">TINGKAT KESULITAN</p>
    <div class="mm-diffs">
      <button type="button" class="mm-diff" data-diff="easy"><b>SANTAI</b><span>4×4 · 8 pasangan</span></button>
      <button type="button" class="mm-diff" data-diff="hard"><b>TANTANGAN</b><span>4×5 · 10 pasangan</span></button>
    </div>
    <div class="mm-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);

  menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "mm-overlay-btn";
  menuBtn.textContent = "PILIH TINGKAT";
  menuBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", menuBtn);

  recordEl = menuEl.querySelector(".mm-record");
  diffBtns = [...menuEl.querySelectorAll(".mm-diff")];
  diffBtns.forEach((button) => {
    button.addEventListener("click", () => {
      diffKey = button.dataset.diff;
      refreshMenu();
      shell.audio.tone(440 + (diffKey === "hard" ? 120 : 0), 0.06, "sine", 0.02);
    });
  });
  menuBtn.addEventListener("click", showMenu);

  // ---------------------------------------------------------------------------
  // Rekor dan format
  // ---------------------------------------------------------------------------

  function bestMoves(diff = diffKey) {
    return num(`classicGame.memoryMatch.bestMoves${DIFFS[diff].suffix}`, 0);
  }

  function bestTime(diff = diffKey) {
    return num(`classicGame.memoryMatch.bestTime${DIFFS[diff].suffix}`, 0);
  }

  function fmt(ms) {
    const seconds = ms / 1000;
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function currentTime() {
    return elapsed + (timerRunning ? performance.now() - runStart : 0);
  }

  function refreshMenu() {
    diffBtns.forEach((button) => button.classList.toggle("active", button.dataset.diff === diffKey));
    const moves = bestMoves();
    const time = bestTime();
    recordEl.innerHTML = moves && time
      ? `REKOR ${DIFFS[diffKey].label}: <b>${moves} langkah</b> · <b>${fmt(time)}</b>`
      : `REKOR ${DIFFS[diffKey].label}: <b>—</b>`;
    shell.setStat("bestMoves", moves ? String(moves) : "—");
    shell.setStat("bestTime", time ? fmt(time) : "—");
  }

  function updateHud() {
    shell.setStat("moves", moves);
    shell.setStat("time", fmt(currentTime()));
  }

  // ---------------------------------------------------------------------------
  // Papan
  // ---------------------------------------------------------------------------

  function shuffle(items) {
    const array = [...items];
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function buildBoard() {
    const diff = DIFFS[diffKey];
    const chosen = SYMBOLS.slice(0, diff.symbols);
    deck = shuffle([...chosen, ...chosen]);
    openCards = [];
    matchedPairs = 0;
    moves = 0;
    lock = false;

    boardEl.style.gridTemplateColumns = `repeat(${diff.cols}, 1fr)`;
    boardEl.innerHTML = deck.map((symbol, index) => `
      <button type="button" class="mm-card" data-index="${index}" data-symbol="${symbol.name}" aria-label="Kartu tertutup ${index + 1}">
        <span class="mm-inner">
          <span class="mm-face mm-front"></span>
          <span class="mm-face mm-back" style="--c:${symbol.color}">
            <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbol.svg}</svg>
          </span>
        </span>
      </button>
    `).join("");
    resizeBoard();
  }

  function resizeBoard() {
    const diff = DIFFS[diffKey];
    const rect = shell.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = Math.min(rect.width * 0.94, rect.height * 0.8 * diff.cols / diff.rows, 600);
    boardEl.style.width = `${Math.max(180, width)}px`;
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function startGame() {
    state = "playing";
    buildBoard();
    timerStarted = false;
    timerRunning = false;
    elapsed = 0;
    runStart = 0;
    menuEl.hidden = true;
    menuBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("MAIN");
    updateHud();
    refreshMenu();
    shell.audio.ensure();
    shell.toast(`COCOKKAN ${DIFFS[diffKey].pairs} PASANGAN`, 1400);
  }

  function showMenu() {
    state = "menu";
    timerRunning = false;
    timerStarted = false;
    elapsed = 0;
    moves = 0;
    menuEl.hidden = false;
    menuBtn.hidden = true;
    refreshMenu();
    buildBoard();
    updateHud();
    shell.showOverlay({
      mode: "start",
      eyebrow: "MEMORI / 14",
      title: "MEMORY MATCH NEON",
      text: "Buka dua kartu dan ingat posisi simbolnya. Cocokkan semua pasangan dengan langkah dan waktu sesedikit mungkin.",
      button: "MULAI",
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function flipCard(card, open) {
    card.classList.toggle("flipped", open);
    card.setAttribute("aria-label", open
      ? `Kartu ${Number(card.dataset.index) + 1}, simbol ${card.dataset.symbol}`
      : `Kartu tertutup ${Number(card.dataset.index) + 1}`);
  }

  function openCard(card) {
    if (state !== "playing" || lock) return;
    if (card.classList.contains("flipped") || card.classList.contains("matched")) return;

    if (!timerStarted) {
      timerStarted = true;
      timerRunning = true;
      runStart = performance.now();
    }

    flipCard(card, true);
    openCards.push(card);
    shell.audio.tone(520 + openCards.length * 80, 0.05, "triangle", 0.02);

    if (openCards.length < 2) return;

    moves += 1;
    updateHud();
    const [first, second] = openCards;

    if (first.dataset.symbol === second.dataset.symbol) {
      matchedPairs += 1;
      first.classList.add("matched");
      second.classList.add("matched");
      openCards = [];
      shell.audio.sweep(640, 1040, 0.22, "triangle", 0.025);
      if (matchedPairs >= DIFFS[diffKey].pairs) {
        lock = true;
        setTimeout(() => {
          if (state === "playing" && matchedPairs >= DIFFS[diffKey].pairs) finishGame();
        }, 420);
      } else {
        lock = true;
        setTimeout(() => { lock = false; }, 180);
      }
      return;
    }

    lock = true;
    first.classList.add("wrong");
    second.classList.add("wrong");
    shell.audio.tone(220, 0.12, "sawtooth", 0.025);
    setTimeout(() => {
      first.classList.remove("wrong");
      second.classList.remove("wrong");
      flipCard(first, false);
      flipCard(second, false);
      openCards = [];
      lock = false;
    }, 800);
  }

  function finishGame() {
    state = "over";
    timerRunning = false;
    const time = elapsed;
    const diff = DIFFS[diffKey];
    const prevMoves = bestMoves();
    const prevTime = bestTime();
    const newMoves = !prevMoves || moves < prevMoves;
    const newTime = !prevTime || time < prevTime;
    if (newMoves) storeSet(`classicGame.memoryMatch.bestMoves${diff.suffix}`, moves);
    if (newTime) storeSet(`classicGame.memoryMatch.bestTime${diff.suffix}`, Math.round(time));
    refreshMenu();
    updateHud();
    shell.setStatus("SELESAI");
    menuBtn.hidden = false;
    shell.audio.sweep(520, 1320, 0.5, "triangle", 0.035);
    shell.audio.tone(1560, 0.2, "sine", 0.02, 0.28);
    shell.showOverlay({
      mode: "over",
      eyebrow: newMoves || newTime ? "REKOR BARU" : "SELESAI",
      title: "SEMUA COCOK!",
      text: `${diff.label} selesai dalam ${moves} langkah dan ${fmt(time)}.\nRekor: ${bestMoves()} langkah · ${fmt(bestTime())}.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  // ---------------------------------------------------------------------------
  // Pause
  // ---------------------------------------------------------------------------

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      if (timerRunning) {
        elapsed += performance.now() - runStart;
        timerRunning = false;
      }
      menuEl.hidden = true;
      menuBtn.hidden = false;
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `${moves} langkah · ${fmt(elapsed)}. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        onClick: resumeGame
      });
      shell.setStatus("PAUSE");
      return;
    }
    if (state === "paused") resumeGame();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    if (timerStarted) {
      runStart = performance.now();
      timerRunning = true;
    }
    menuBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("MAIN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Input dan init
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.code === "KeyR" && (state === "playing" || state === "paused")) {
      event.preventDefault();
      startGame();
    }
  });

  window.addEventListener("resize", resizeBoard);

  setInterval(() => {
    if (state === "playing") updateHud();
  }, 120);

  refreshMenu();
  buildBoard();
  showMenu();
  window.__memoryDebug = () => ({
    state,
    moves,
    matched: matchedPairs,
    open: openCards.length,
    lock,
    time: Math.round(currentTime())
  });
})();
