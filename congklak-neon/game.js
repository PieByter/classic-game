(() => {
  "use strict";

  const { num, storeSet, clamp } = Arcade;

  const HUMAN = 0;
  const AI = 1;
  const PLAYER_BARN = 6;
  const AI_BARN = 13;
  const BASE_DROP = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 30 : 82;

  const DIFFS = {
    easy: {
      label: "PEMULA", short: "PEMULA", desc: "Acak, sesekali menangkap",
      key: "classicGame.congklakNeon.winsEasy", think: 380
    },
    medium: {
      label: "SEDANG", short: "SEDANG", desc: "Heuristik tangkapan & ekstra",
      key: "classicGame.congklakNeon.winsMedium", think: 340
    },
    hard: {
      label: "MAHIR", short: "MAHIR", desc: "Minimax alpha-beta",
      key: "classicGame.congklakNeon.winsHard", think: 150
    }
  };
  const HARD_BUDGET = 190;

  let shell;
  let state = "menu";
  let difficulty = "medium";
  let board = initialBoard();
  let turn = HUMAN;
  let debugSpeed = 1;
  let lastAiMs = 0;

  const timeline = { tasks: [], wait: 0, active: false, gen: 0 };
  let lastTs = 0;

  const pitEls = [];
  let boardEl;
  let turnEl;
  let menuEl;
  let menuBtn;
  let recordEl;
  let levelBtns = [];

  shell = Arcade.createShell({
    game: "congklakNeon",
    brand: "CONGKLAK<span>NEON</span>",
    title: "CONGKLAK NEON",
    footer: "CONGKLAK NEON · TRADISIONAL / 22",
    accent: "#ffd166",
    status: "SIAP",
    hint: "klik lubangmu atau tekan <kbd>1</kbd>–<kbd>6</kbd> · biji terakhir di lumbung = giliran ekstra · <kbd>P</kbd> pause",
    stats: [
      { key: "biji", label: "BIJIMU", value: "36" },
      { key: "lawan", label: "LAWAN", value: "36", className: "accent-pink" },
      { key: "kesulitan", label: "LEVEL", value: "SEDANG", className: "accent-cyan" },
      { key: "menang", label: "MENANG", value: "0", className: "accent-mint" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // ---------------------------------------------------------------------------
  // Papan DOM
  // ---------------------------------------------------------------------------

  const wrap = document.createElement("div");
  wrap.className = "cn-wrap";
  turnEl = document.createElement("div");
  turnEl.className = "cn-turn";
  turnEl.innerHTML = "<span>SIAP MAIN</span><small>TRADISIONAL / 22</small>";
  wrap.appendChild(turnEl);

  boardEl = document.createElement("div");
  boardEl.className = "cn-board";
  boardEl.setAttribute("role", "group");
  boardEl.setAttribute("aria-label", "Papan congklak");
  wrap.appendChild(boardEl);

  const legend = document.createElement("div");
  legend.className = "cn-legend";
  legend.innerHTML = '<span><b>GOLD</b> BIJIMU</span><span><b>PINK</b> LAWAN</span><span class="cn-desktop">·</span><span class="cn-desktop">BIJI TERAKHIR DI LUMBUNG = EKSTRA</span>';
  wrap.appendChild(legend);
  shell.ui.appendChild(wrap);

  function addPit(pit, owner, isBarn, col, row) {
    const el = document.createElement(isBarn || owner === "ai" ? "div" : "button");
    if (el.tagName === "BUTTON") el.type = "button";
    el.className = `cn-pit ${isBarn ? "cn-barn" : "cn-hole"}`;
    el.dataset.pit = String(pit);
    el.dataset.owner = owner;
    el.style.gridColumn = String(col);
    el.style.gridRow = row;
    if (!isBarn) {
      const key = owner === "player" ? 6 - pit : pit - 6;
      el.dataset.key = String(key);
      if (owner === "player") {
        el.innerHTML = `<span class="cn-key">${key}</span><span class="cn-beads"></span><b class="cn-count">0</b>`;
      } else {
        el.innerHTML = `<span class="cn-beads"></span><b class="cn-count">0</b>`;
      }
    } else {
      const label = owner === "player"
        ? '<span class="cn-long">LUMBUNGMU</span><span class="cn-short">KAMU</span>'
        : '<span class="cn-long">LUMBUNG AI</span><span class="cn-short">AI</span>';
      el.innerHTML = `<span class="cn-barn-label">${label}</span><span class="cn-beads"></span><b class="cn-count">0</b>`;
    }
    boardEl.appendChild(el);
    pitEls[pit] = el;
  }

  addPit(PLAYER_BARN, "player", true, 1, "1 / span 2");
  for (let k = 1; k <= 6; k += 1) addPit(6 + k, "ai", false, k + 1, "1");
  for (let k = 1; k <= 6; k += 1) addPit(6 - k, "player", false, k + 1, "2");
  addPit(AI_BARN, "ai", true, 8, "1 / span 2");

  // ---------------------------------------------------------------------------
  // Menu overlay
  // ---------------------------------------------------------------------------

  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("cn-panel", "bp-panel");
  menuEl = document.createElement("div");
  menuEl.className = "cn-menu";
  menuEl.innerHTML = `
    <p class="cn-label">PILIH KESULITAN</p>
    <div class="cn-levels bp-levels">
      <button type="button" class="cn-level bp-level" data-difficulty="easy"><b>PEMULA</b><span>Acak santai</span><em>0×</em></button>
      <button type="button" class="cn-level bp-level" data-difficulty="medium"><b>SEDANG</b><span>Tangkan &amp; ekstra</span><em>0×</em></button>
      <button type="button" class="cn-level bp-level" data-difficulty="hard"><b>MAHIR</b><span>Minimax tajam</span><em>0×</em></button>
    </div>
    <div class="cn-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);

  menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "cn-overlay-btn bp-overlay-btn";
  menuBtn.textContent = "PILIH LEVEL";
  menuBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", menuBtn);
  menuBtn.addEventListener("click", showMenu);

  recordEl = menuEl.querySelector(".cn-record");
  levelBtns = [...menuEl.querySelectorAll(".cn-level")];
  levelBtns.forEach((button) => {
    button.addEventListener("click", () => {
      difficulty = button.dataset.difficulty;
      refreshMenu();
      updateHud();
      shell.audio.ensure();
      shell.audio.tone(430 + Object.keys(DIFFS).indexOf(difficulty) * 70, 0.05, "triangle", 0.018);
    });
  });

  // ---------------------------------------------------------------------------
  // Util papan
  // ---------------------------------------------------------------------------

  function initialBoard() {
    const b = new Array(14).fill(6);
    b[PLAYER_BARN] = 0;
    b[AI_BARN] = 0;
    return b;
  }

  function validPits(src, player) {
    const out = [];
    const start = player === HUMAN ? 0 : 7;
    const end = player === HUMAN ? 6 : 13;
    for (let i = start; i < end; i += 1) if (src[i] > 0) out.push(i);
    return out;
  }

  function hasMoves(player) {
    return validPits(board, player).length > 0;
  }

  function busy() {
    return timeline.active || (state === "playing" && turn === AI);
  }

  function scale(ms) {
    return Math.max(0, Math.round(ms * debugSpeed));
  }

  // Rencana langkah lengkap (termasuk rantai & tangkapan) untuk animasi.
  function planMove(src, hole, player) {
    const nb = src.slice();
    const ownBarn = player === HUMAN ? PLAYER_BARN : AI_BARN;
    const oppBarn = player === HUMAN ? AI_BARN : PLAYER_BARN;
    const phases = [];
    let extra = false;
    let captured = 0;
    let cur = hole;
    let guard = 0;

    while (guard++ < 80) {
      const handStart = nb[cur];
      if (handStart <= 0) break;
      nb[cur] = 0;
      const phase = { pickup: cur, count: handStart, path: [], result: "stop", captureGain: 0 };
      phases.push(phase);
      let hand = handStart;
      let pos = cur;
      let wasEmpty = false;
      while (hand > 0) {
        pos += 1;
        if (pos >= 14) pos -= 14;
        if (pos === oppBarn) continue;
        wasEmpty = nb[pos] === 0;
        nb[pos] += 1;
        hand -= 1;
        phase.path.push(pos);
      }
      if (pos === ownBarn) {
        phase.result = "barn";
        extra = true;
        break;
      }
      const own = player === HUMAN ? pos <= 5 : pos >= 7 && pos <= 12;
      if (own) {
        if (wasEmpty) {
          const opp = pos >= 7 ? pos - 7 : pos + 7;
          const gain = nb[pos] + nb[opp];
          nb[ownBarn] += gain;
          nb[pos] = 0;
          nb[opp] = 0;
          phase.result = "capture";
          phase.captureGain = gain;
          captured += gain;
          break;
        }
        cur = pos;
        phase.result = "chain";
        continue;
      }
      phase.result = "stop";
      break;
    }
    return { board: nb, phases, extra, captured };
  }

  // Versi ringan tanpa alokasi objek untuk pencarian AI.
  let simCaptured = 0;
  let simExtra = false;
  function applyMove(src, hole, player, dst) {
    for (let i = 0; i < 14; i += 1) dst[i] = src[i];
    const ownBarn = player === HUMAN ? PLAYER_BARN : AI_BARN;
    const oppBarn = player === HUMAN ? AI_BARN : PLAYER_BARN;
    let cur = hole;
    let captured = 0;
    let extra = false;
    let guard = 0;
    while (guard++ < 80) {
      let hand = dst[cur];
      if (hand <= 0) break;
      dst[cur] = 0;
      let pos = cur;
      while (hand > 0) {
        pos += 1;
        if (pos >= 14) pos -= 14;
        if (pos === oppBarn) continue;
        dst[pos] += 1;
        hand -= 1;
      }
      if (pos === ownBarn) {
        extra = true;
        break;
      }
      const own = player === HUMAN ? pos <= 5 : pos >= 7 && pos <= 12;
      if (own) {
        if (dst[pos] === 1) {
          const opp = pos >= 7 ? pos - 7 : pos + 7;
          captured += dst[pos] + dst[opp];
          dst[ownBarn] += dst[pos] + dst[opp];
          dst[pos] = 0;
          dst[opp] = 0;
          break;
        }
        cur = pos;
        continue;
      }
      break;
    }
    simCaptured = captured;
    simExtra = extra;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  function renderPit(pit, opts = {}) {
    const el = pitEls[pit];
    if (!el) return;
    const count = board[pit];
    const isBarn = pit === PLAYER_BARN || pit === AI_BARN;
    const maxDots = isBarn ? 16 : 12;
    const dots = Math.min(count, maxDots);
    let html = "";
    for (let i = 0; i < dots; i += 1) {
      html += `<i class="cn-bead${opts.drop && i === dots - 1 ? " new" : ""}"></i>`;
    }
    el.querySelector(".cn-beads").innerHTML = html;
    el.querySelector(".cn-count").textContent = String(count);
    if (opts.drop) {
      el.classList.remove("dropping");
      void el.offsetWidth;
      el.classList.add("dropping");
    }
    const label = isBarn
      ? `${pit === PLAYER_BARN ? "Lumbungmu" : "Lumbung lawan"}, ${count} biji`
      : `${pit < 6 ? "Lubangmu" : "Lubang lawan"} ${pit < 6 ? 6 - pit : pit - 6}, ${count} biji`;
    el.setAttribute("aria-label", label);
  }

  function renderAll() {
    for (let i = 0; i < 14; i += 1) renderPit(i);
  }

  function clearTransient() {
    for (const el of pitEls) el.classList.remove("picked", "dropping", "capturing");
  }

  function floatText(text, pit) {
    const el = pitEls[pit];
    if (!el) return;
    const bRect = boardEl.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const span = document.createElement("span");
    span.className = "cn-float";
    span.textContent = text;
    span.style.left = `${rect.left - bRect.left + rect.width / 2}px`;
    span.style.top = `${rect.top - bRect.top + rect.height / 2}px`;
    boardEl.appendChild(span);
    window.setTimeout(() => span.remove(), 900);
  }

  function flashBarn(pit) {
    const el = pitEls[pit];
    el.classList.remove("gain");
    void el.offsetWidth;
    el.classList.add("gain");
  }

  function updateHud() {
    let mine = board[PLAYER_BARN];
    let theirs = board[AI_BARN];
    for (let i = 0; i < 6; i += 1) mine += board[i];
    for (let i = 7; i < 13; i += 1) theirs += board[i];
    shell.setStat("biji", mine);
    shell.setStat("lawan", theirs);
    shell.setStat("kesulitan", DIFFS[difficulty].short);
    shell.setStat("menang", num(DIFFS[difficulty].key, 0));
  }

  function updateTurnUI() {
    let main = "GILIRANMU";
    let sub = "PILIH LUBANG";
    let cls = "";
    if (state === "menu") { main = "SIAP MAIN"; sub = "PILIH LEVEL"; }
    else if (state === "paused") { main = "PAUSE"; sub = "LANJUTKAN"; }
    else if (state === "over") { main = "SELESAI"; sub = "LIHAT HASIL"; cls = "over"; }
    else if (turn === AI) { main = timeline.active ? "AI MENABUR" : "AI BERPIKIR"; sub = DIFFS[difficulty].label; cls = "ai"; }
    else if (timeline.active) { main = "MENABUR"; sub = "TUNGGU SEBENTAR"; }
    turnEl.classList.toggle("ai", cls === "ai");
    turnEl.classList.toggle("over", cls === "over");
    turnEl.querySelector("span").textContent = main;
    turnEl.querySelector("small").textContent = sub;
  }

  function updateInteractivity() {
    const canPick = state === "playing" && turn === HUMAN && !timeline.active;
    for (let k = 1; k <= 6; k += 1) {
      const pit = 6 - k;
      const el = pitEls[pit];
      const valid = canPick && board[pit] > 0;
      if (el.tagName === "BUTTON") el.disabled = !valid;
      el.classList.toggle("valid", valid);
    }
  }

  function refreshMenu() {
    levelBtns.forEach((button) => {
      const key = button.dataset.difficulty;
      button.classList.toggle("active", key === difficulty);
      button.querySelector("em").textContent = `${num(DIFFS[key].key, 0)}×`;
    });
    recordEl.innerHTML = `MENANG ${DIFFS[difficulty].label}: <b>${num(DIFFS[difficulty].key, 0)}×</b> · LUMBUNG TERBANYAK MENANG`;
    if (state === "menu") shell.startBtn.textContent = `MULAI · ${DIFFS[difficulty].label}`;
  }

  // ---------------------------------------------------------------------------
  // Efek suara
  // ---------------------------------------------------------------------------

  const sfx = {
    pickup: () => shell.audio.tone(300, 0.05, "triangle", 0.02),
    drop: (i) => shell.audio.tone(500 + (i % 7) * 42, 0.03, "sine", 0.011),
    chain: () => shell.audio.tone(700, 0.06, "triangle", 0.018),
    capture: () => {
      shell.audio.sweep(560, 1180, 0.28, "triangle", 0.03);
      shell.audio.tone(1480, 0.12, "sine", 0.018, 0.06);
    },
    extra: () => {
      shell.audio.tone(820, 0.07, "sine", 0.02);
      shell.audio.tone(1120, 0.11, "sine", 0.02, 0.08);
    },
    empty: () => shell.audio.tone(170, 0.07, "square", 0.015),
    win: () => {
      shell.audio.sweep(480, 1320, 0.5, "triangle", 0.032);
      shell.audio.tone(1560, 0.22, "sine", 0.02, 0.24);
    },
    lose: () => shell.audio.sweep(620, 160, 0.55, "sawtooth", 0.022)
  };

  // ---------------------------------------------------------------------------
  // Animasi & giliran
  // ---------------------------------------------------------------------------

  function schedule(tasks) {
    timeline.tasks = tasks;
    timeline.wait = tasks.length ? tasks[0].delay : 0;
    timeline.active = tasks.length > 0;
    timeline.gen += 1;
  }

  function startMove(hole, player) {
    if (state !== "playing") return;
    clearTransient();
    const plan = planMove(board, hole, player);
    if (!plan.phases.length) return;
    const tasks = [];
    const ownBarn = player === HUMAN ? PLAYER_BARN : AI_BARN;
    const gap = scale(BASE_DROP);

    tasks.push({
      delay: 0,
      run: () => {
        board[hole] = 0;
        renderPit(hole);
        pitEls[hole].classList.add("picked");
        sfx.pickup();
        updateHud();
      }
    });

    plan.phases.forEach((phase) => {
      phase.path.forEach((pit, index) => {
        tasks.push({
          delay: gap,
          run: () => {
            board[pit] += 1;
            renderPit(pit, { drop: true });
            if (debugSpeed >= 0.5) sfx.drop(index);
            updateHud();
          }
        });
      });
      if (phase.result === "chain") {
        tasks.push({
          delay: Math.max(scale(60), gap),
          run: () => {
            const from = phase.path[phase.path.length - 1];
            board[from] = 0;
            renderPit(from);
            pitEls[from].classList.add("picked");
            sfx.chain();
            updateHud();
          }
        });
      } else if (phase.result === "capture") {
        tasks.push({
          delay: Math.max(scale(90), gap),
          run: () => {
            const last = phase.path[phase.path.length - 1];
            const opp = last >= 7 ? last - 7 : last + 7;
            const gain = board[last] + board[opp];
            board[ownBarn] += gain;
            board[last] = 0;
            board[opp] = 0;
            renderPit(last);
            renderPit(opp);
            renderPit(ownBarn);
            pitEls[last].classList.add("capturing");
            pitEls[opp].classList.add("capturing");
            flashBarn(ownBarn);
            floatText(`+${gain}`, ownBarn);
            sfx.capture();
            updateHud();
            shell.toast(player === HUMAN ? `TANGKAPAN +${gain}` : `AI MENANGKAP +${gain}`, 1100);
          }
        });
      } else if (phase.result === "barn") {
        tasks.push({
          delay: Math.max(scale(80), gap),
          run: () => {
            flashBarn(ownBarn);
            sfx.extra();
            shell.toast(player === HUMAN ? "GILIRAN EKSTRA!" : "AI DAPAT GILIRAN EKSTRA", 900);
          }
        });
      }
    });

    tasks.push({
      delay: Math.max(scale(140), gap),
      run: () => finishMove(plan.extra)
    });

    schedule(tasks);
    shell.setStatus(player === HUMAN ? "MENABUR" : "AI");
    updateTurnUI();
    updateInteractivity();
    updateHud();
  }

  function finishMove(extra) {
    if (state !== "playing") return;
    clearTransient();
    updateHud();
    if (!hasMoves(HUMAN) && !hasMoves(AI)) {
      endGame();
      return;
    }
    let next = extra ? turn : 1 - turn;
    if (!hasMoves(next)) {
      const other = 1 - next;
      if (!hasMoves(other)) {
        endGame();
        return;
      }
      shell.toast(next === HUMAN ? "GILIRAN LAWAN DILEWATI" : "GILIRANMU DILEWATI", 1100);
      next = other;
    }
    turn = next;
    if (turn === AI) {
      updateTurnUI();
      updateInteractivity();
      scheduleAi();
    } else {
      updateTurnUI();
      updateInteractivity();
      shell.setStatus("MAIN");
    }
  }

  function scheduleAi() {
    schedule([{
      delay: scale(DIFFS[difficulty].think),
      run: () => {
        if (state !== "playing" || turn !== AI) return;
        const started = performance.now();
        const hole = pickAiMove();
        lastAiMs = Math.round(performance.now() - started);
        if (hole === null || board[hole] <= 0) {
          finishMove(false);
          return;
        }
        startMove(hole, AI);
      }
    }]);
    shell.setStatus("AI");
    updateTurnUI();
    updateInteractivity();
  }

  // ---------------------------------------------------------------------------
  // AI
  // ---------------------------------------------------------------------------

  function pickAiMove() {
    if (difficulty === "hard") return chooseHardMove();
    if (difficulty === "medium") return chooseMediumMove();
    return chooseEasyMove();
  }

  function chooseEasyMove() {
    const moves = validPits(board, AI);
    if (!moves.length) return null;
    if (Math.random() < 0.68) return moves[Math.floor(Math.random() * moves.length)];
    let best = moves[0];
    let bestScore = -Infinity;
    for (const pit of moves) {
      const plan = planMove(board, pit, AI);
      const score = plan.captured * 1.2 + (plan.extra ? 1 : 0) + Math.random() * 2.4;
      if (score > bestScore) { bestScore = score; best = pit; }
    }
    return best;
  }

  function chooseMediumMove() {
    const moves = validPits(board, AI);
    if (!moves.length) return null;
    let best = moves[0];
    let bestScore = -Infinity;
    for (const pit of moves) {
      const plan = planMove(board, pit, AI);
      let score = plan.captured * 3 + (plan.extra ? 2.4 : 0);
      if (plan.extra) {
        let follow = 0;
        for (const next of validPits(plan.board, AI)) {
          const reply = planMove(plan.board, next, AI);
          follow = Math.max(follow, reply.captured * 2.4 + (reply.extra ? 1.2 : 0));
        }
        score += follow * 0.8;
      }
      let threat = 0;
      for (const next of validPits(plan.board, HUMAN)) {
        const reply = planMove(plan.board, next, HUMAN);
        threat = Math.max(threat, reply.captured * 2.6 + (reply.extra ? 1.8 : 0));
      }
      score -= threat * 0.42;
      let ownSide = 0;
      for (let i = 7; i < 13; i += 1) ownSide += plan.board[i];
      score += ownSide * 0.02;
      score += Math.random() * 0.12;
      if (score > bestScore) { bestScore = score; best = pit; }
    }
    return best;
  }

  const pool = Array.from({ length: 18 }, () => new Int16Array(14));
  const moveLists = Array.from({ length: 18 }, () => new Int8Array(6));
  const keyLists = Array.from({ length: 18 }, () => new Float32Array(6));
  let deadline = 0;
  let nodes = 0;
  let aborted = false;

  function evaluateBoard(b) {
    let aiSide = 0;
    let humanSide = 0;
    for (let i = 7; i < 13; i += 1) aiSide += b[i];
    for (let i = 0; i < 6; i += 1) humanSide += b[i];
    return (b[AI_BARN] - b[PLAYER_BARN]) + (aiSide - humanSide) * 0.3;
  }

  function finalScoreOf(b) {
    let ai = b[AI_BARN];
    let human = b[PLAYER_BARN];
    for (let i = 7; i < 13; i += 1) ai += b[i];
    for (let i = 0; i < 6; i += 1) human += b[i];
    return ai - human;
  }

  function search(b, player, depth, alpha, beta, ply) {
    nodes += 1;
    if ((nodes & 255) === 0 && performance.now() > deadline) {
      aborted = true;
      return 0;
    }
    const mv = moveLists[ply];
    const keys = keyLists[ply];
    const start = player === AI ? 7 : 0;
    const end = player === AI ? 13 : 6;
    let count = 0;
    for (let i = start; i < end; i += 1) if (b[i] > 0) mv[count++] = i;

    if (count === 0) {
      const os = player === AI ? 0 : 7;
      const oe = player === AI ? 6 : 13;
      let otherHas = false;
      for (let i = os; i < oe; i += 1) if (b[i] > 0) { otherHas = true; break; }
      if (!otherHas) return finalScoreOf(b);
      return search(b, 1 - player, depth, alpha, beta, ply);
    }
    if (depth <= 0) return evaluateBoard(b);

    const buf = pool[ply];
    for (let k = 0; k < count; k += 1) {
      applyMove(b, mv[k], player, buf);
      keys[k] = simCaptured * 4 + (simExtra ? 2.2 : 0);
    }
    for (let i = 1; i < count; i += 1) {
      const move = mv[i];
      const key = keys[i];
      let j = i - 1;
      while (j >= 0 && (player === AI ? keys[j] < key : keys[j] > key)) {
        mv[j + 1] = mv[j];
        keys[j + 1] = keys[j];
        j -= 1;
      }
      mv[j + 1] = move;
      keys[j + 1] = key;
    }

    if (player === AI) {
      let best = -Infinity;
      for (let k = 0; k < count; k += 1) {
        applyMove(b, mv[k], AI, buf);
        const val = search(buf, simExtra ? AI : HUMAN, depth - 1, alpha, beta, ply + 1);
        if (aborted) return 0;
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    let best = Infinity;
    for (let k = 0; k < count; k += 1) {
      applyMove(b, mv[k], HUMAN, buf);
      const val = search(buf, simExtra ? HUMAN : AI, depth - 1, alpha, beta, ply + 1);
      if (aborted) return 0;
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function chooseHardMove() {
    const moves = validPits(board, AI);
    if (!moves.length) return null;
    if (moves.length === 1) return moves[0];
    deadline = performance.now() + HARD_BUDGET;
    nodes = 0;
    aborted = false;
    let order = moves.slice();
    let bestMove = order[0];
    const buf = pool[0];
    for (let depth = 1; depth <= 10; depth += 1) {
      let alpha = -Infinity;
      let iterBest = null;
      let iterScore = -Infinity;
      const scores = new Map();
      for (const pit of order) {
        applyMove(board, pit, AI, buf);
        const val = search(buf, simExtra ? AI : HUMAN, depth - 1, alpha, Infinity, 1);
        if (aborted) break;
        scores.set(pit, val);
        if (val > iterScore) { iterScore = val; iterBest = pit; }
        if (val > alpha) alpha = val;
      }
      if (aborted) break;
      bestMove = iterBest;
      order = moves.slice().sort((x, y) => (scores.get(y) ?? -99) - (scores.get(x) ?? -99));
      if (iterScore >= 30) break;
    }
    return bestMove;
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function startGame() {
    state = "playing";
    board = initialBoard();
    turn = HUMAN;
    clearTransient();
    schedule([]);
    lastTs = performance.now();
    menuEl.hidden = true;
    menuBtn.hidden = true;
    renderAll();
    updateHud();
    refreshMenu();
    updateTurnUI();
    updateInteractivity();
    shell.hideOverlay();
    shell.setStatus("MAIN");
    shell.audio.ensure();
    shell.toast(`${DIFFS[difficulty].label} · KAMU MELAWAN AI`, 1500);
  }

  function showMenu() {
    state = "menu";
    schedule([]);
    board = initialBoard();
    turn = HUMAN;
    clearTransient();
    renderAll();
    updateHud();
    refreshMenu();
    updateTurnUI();
    updateInteractivity();
    menuEl.hidden = false;
    menuBtn.hidden = true;
    shell.showOverlay({
      mode: "start",
      eyebrow: "TRADISIONAL / 22",
      title: "CONGKLAK NEON",
      text: "Tabur biji dari lubangmu searah jarum jam. Biji terakhir di lumbungmu memberi giliran ekstra; lubang sendiri yang tadinya kosong menangkap biji lawan di seberang. Kumpulkan biji terbanyak di lumbungmu.",
      button: `MULAI · ${DIFFS[difficulty].label}`,
      onClick: startGame
    });
    shell.setStatus("SIAP");
  }

  function endGame() {
    state = "over";
    schedule([]);
    let mineSweep = 0;
    let theirsSweep = 0;
    for (let i = 0; i < 6; i += 1) { mineSweep += board[i]; board[i] = 0; }
    for (let i = 7; i < 13; i += 1) { theirsSweep += board[i]; board[i] = 0; }
    board[PLAYER_BARN] += mineSweep;
    board[AI_BARN] += theirsSweep;
    renderAll();
    if (mineSweep) floatText(`+${mineSweep}`, PLAYER_BARN);
    if (theirsSweep) floatText(`+${theirsSweep}`, AI_BARN);
    flashBarn(PLAYER_BARN);
    flashBarn(AI_BARN);

    const mine = board[PLAYER_BARN];
    const theirs = board[AI_BARN];
    const won = mine > theirs;
    if (won) storeSet(DIFFS[difficulty].key, num(DIFFS[difficulty].key, 0) + 1);

    updateHud();
    refreshMenu();
    updateTurnUI();
    updateInteractivity();
    clearTransient();
    shell.setStatus("SELESAI");
    menuBtn.hidden = false;
    menuBtn.textContent = "PILIH LEVEL";
    if (won) sfx.win(); else sfx.lose();

    const wins = num(DIFFS[difficulty].key, 0);
    shell.showOverlay({
      mode: "over",
      eyebrow: won ? "KEMENANGAN" : "SELESAI",
      title: won ? "KAMU MENANG!" : mine < theirs ? "AI MENANG" : "SERI!",
      text: `Lumbungmu ${mine} — ${theirs} lumbung lawan.\nTotal kemenangan ${DIFFS[difficulty].label}: ${wins}×.`,
      button: "MAIN LAGI",
      onClick: startGame
    });
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      menuEl.hidden = true;
      menuBtn.hidden = false;
      menuBtn.textContent = "PILIH LEVEL";
      updateTurnUI();
      updateInteractivity();
      updateHud();
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `${DIFFS[difficulty].label} · Lumbungmu ${board[PLAYER_BARN]} — ${board[AI_BARN]} lawan. Tekan P atau Escape untuk melanjutkan.`,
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
    lastTs = performance.now();
    menuBtn.hidden = true;
    updateTurnUI();
    updateInteractivity();
    shell.hideOverlay();
    shell.setStatus(turn === AI ? "AI" : "MAIN");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function chooseHole(key) {
    if (state !== "playing" || turn !== HUMAN || timeline.active) return;
    const pit = 6 - key;
    if (pit < 0 || pit > 5) return;
    if (board[pit] <= 0) {
      sfx.empty();
      shell.toast("LUBANG ITU KOSONG", 900);
      return;
    }
    startMove(pit, HUMAN);
  }

  boardEl.addEventListener("click", (event) => {
    const el = event.target.closest(".cn-hole");
    if (!el) return;
    el.blur();
    if (el.dataset.owner !== "player") return;
    if (state !== "playing" || turn !== HUMAN || timeline.active) return;
    const pit = Number(el.dataset.pit);
    if (board[pit] <= 0) {
      sfx.empty();
      shell.toast("LUBANG ITU KOSONG", 900);
      return;
    }
    startMove(pit, HUMAN);
  });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (state !== "playing" || turn !== HUMAN || timeline.active) return;
    if (/^[1-6]$/.test(event.key)) {
      event.preventDefault();
      chooseHole(Number(event.key));
    }
  });

  // ---------------------------------------------------------------------------
  // Loop animasi (menghormati pause)
  // ---------------------------------------------------------------------------

  function tick(ts) {
    requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    let dt = ts - lastTs;
    lastTs = ts;
    if (dt < 0) dt = 0;
    if (dt > 200) dt = 200;
    if (state !== "playing" || !timeline.active) return;
    timeline.wait -= dt;
    let guard = 0;
    while (timeline.active && timeline.wait <= 0 && guard < 80) {
      guard += 1;
      const gen = timeline.gen;
      const task = timeline.tasks.shift();
      if (!task) {
        timeline.active = false;
        break;
      }
      task.run();
      if (timeline.gen !== gen) break;
      if (timeline.tasks.length) timeline.wait += timeline.tasks[0].delay;
      else timeline.active = false;
    }
    // finishMove() bisa berjalan saat timeline masih aktif, sehingga pit belum
    // diaktifkan lagi. Setelah antrean selesai, segarkan UI giliran & pit agar
    // pemain bisa langsung memilih lubang berikutnya.
    if (!timeline.active && state === "playing") {
      updateTurnUI();
      updateInteractivity();
    }
  }
  requestAnimationFrame(tick);

  // ---------------------------------------------------------------------------
  // Debug hook
  // ---------------------------------------------------------------------------

  function snapshot() {
    return {
      state,
      holes: {
        player: [board[5], board[4], board[3], board[2], board[1], board[0]],
        ai: [board[7], board[8], board[9], board[10], board[11], board[12]]
      },
      barns: { player: board[PLAYER_BARN], ai: board[AI_BARN] },
      turn: turn === HUMAN ? "player" : "ai",
      difficulty,
      busy: busy(),
      validMoves: validPits(board, HUMAN).map((pit) => 6 - pit).sort((a, b) => a - b),
      wins: {
        easy: num(DIFFS.easy.key, 0),
        medium: num(DIFFS.medium.key, 0),
        hard: num(DIFFS.hard.key, 0)
      },
      lastAiMs,
      speed: debugSpeed
    };
  }

  const debug = () => snapshot();
  ["state", "holes", "barns", "turn", "difficulty", "busy", "validMoves"].forEach((key) => {
    Object.defineProperty(debug, key, { get: () => snapshot()[key], enumerable: true });
  });
  debug.setSpeed = (value) => {
    const v = Number(value);
    if (Number.isFinite(v) && v > 0) debugSpeed = clamp(v, 0.01, 20);
    return debugSpeed;
  };
  debug.move = (key) => chooseHole(Number(key));
  debug.endNow = () => {
    if (state !== "playing" || timeline.active) return false;
    for (let i = 0; i < 6; i += 1) board[i] = 0;
    for (let i = 7; i < 13; i += 1) board[i] = 0;
    renderAll();
    endGame();
    return true;
  };
  debug.load = (data) => {
    if (!data || state === "paused" || timeline.active) return false;
    if (state !== "playing") startGame();
    const toInt = (value) => Math.max(0, Math.min(72, Math.floor(Number(value) || 0)));
    if (Array.isArray(data.player) && data.player.length === 6) {
      for (let k = 0; k < 6; k += 1) board[5 - k] = toInt(data.player[k]);
    }
    if (Array.isArray(data.ai) && data.ai.length === 6) {
      for (let k = 0; k < 6; k += 1) board[7 + k] = toInt(data.ai[k]);
    }
    if (data.barns) {
      board[PLAYER_BARN] = toInt(data.barns.player ?? board[PLAYER_BARN]);
      board[AI_BARN] = toInt(data.barns.ai ?? board[AI_BARN]);
    }
    turn = HUMAN;
    renderAll();
    updateHud();
    updateTurnUI();
    updateInteractivity();
    return true;
  };
  debug.plan = (key, who = "player") => {
    const player = who === "ai" ? AI : HUMAN;
    const pit = player === HUMAN ? 6 - Number(key) : 6 + Number(key);
    if (pit < 0 || pit > 13 || board[pit] <= 0) return null;
    const plan = planMove(board, pit, player);
    return {
      extra: plan.extra,
      captured: plan.captured,
      phases: plan.phases.map((phase) => ({ count: phase.count, path: phase.path.slice(), result: phase.result, captureGain: phase.captureGain })),
      holes: {
        player: [plan.board[5], plan.board[4], plan.board[3], plan.board[2], plan.board[1], plan.board[0]],
        ai: [plan.board[7], plan.board[8], plan.board[9], plan.board[10], plan.board[11], plan.board[12]]
      },
      barns: { player: plan.board[PLAYER_BARN], ai: plan.board[AI_BARN] }
    };
  };
  debug.chooseAi = (who = difficulty) => {
    const saved = difficulty;
    difficulty = who;
    const pit = pickAiMove();
    difficulty = saved;
    return pit === null ? null : (pit < 6 ? 6 - pit : pit - 6);
  };
  window.__congklakDebug = debug;

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  renderAll();
  refreshMenu();
  showMenu();
})();
