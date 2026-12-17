(() => {
  "use strict";

  const { clamp, num, storeGet, storeSet } = Arcade;

  const STATS_KEY = "classicGame.kataNeon.stats";
  const BEST_STREAK_KEY = "classicGame.kataNeon.bestStreak";
  const DAILY_KEY = "classicGame.kataNeon.daily";
  const MAX_TRIES = 6;
  const WORD_LENGTH = 5;
  const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL"];
  const KEY_RANK = { absent: 1, present: 2, correct: 3 };

  const WORDS = `ABADI ABJAD ABSAH ACARA ADUAN AGAMA AJAIB AKHIR AKBAR AKSEN AKTIF AKTOR ALAMI ALARM ALBUM AMBIL AMPAS AMPUH ANEKA ANGIN ANGKA ANTRE APUNG APRIL ARANG ARENA ARSIP ASING ATLET BABAK BADAI BAGUS BAHAN BAJAK BAKAR BAKAT BAKAU BAKTI BALAP BALIK BALON BAMBU BANDA BAPAK BARAT BARIS BASAH BASUH BATAS BATIK BAWAH BAYAM BAYAR BEBAS BEBEK BECAK BEKAS BELAH BENAR BENDA BERAS BERAT BESAR BESOK BETAH BETON BIBIR BIDAN BIDIK BIJAK BISIK BOBOT BOCAH BOCOR BODOH BOLEH BOLOS BONUS BOROS BOSAN BOTOL BUANG BUAYA BUBAR BUBUR BUGAR BUJUR BUKIT BULAN BULAT BUNGA BUNUH BURAM BURSA BUSUK BUTIR CABAI CACAT CAKAP CAKAR CALON CANDI CAPAI CATAT CATUR CAWAN CEGAH CELAH CELUP CEMAS CEPAT CERAH CERIA CETAK CINTA CIPTA COCOK CORAK DALAM DANAU DAPAT DARAH DARAT DASAR DEBAT DEKAT DEMAM DEPAN DERAS DETAK DOMBA DUNIA DUSUN EJAAN EMBER EMPAT ETIKA FAJAR FAKTA FISIK FOKUS GADIS GAJAH GALAK GANDA GANTI GARAM GARIS GELAP GELAS GEMPA GERAK GOSOK GULAI HABIS HADIR HAKIM HALAL HAMPA HANYA HAPUS HARAP HARGA HARTA HARUS HEBAT HEMAT HENTI HIDUP HIJAU HITAM HUJAN HUKUM HUMOR HUTAN INDAH INDUK INGAT INGIN INSAN INTAN JAHAT JAJAR JAKET JALAN JAMAN JAMIN JANJI JARAK JARUM JATAH JAWAB JELAS JENIS JERUK JODOH JUARA JUDUL JUMAT JURUS KABAR KABUT KAGUM KAKAK KALAH KALAU KAMAR KANAN KAPAL KAPUR KARET KARTU KARYA KASAR KASIH KASUR KATAK KEBUN KECIL KECOA KEDAI KEJAR KEKAL KELAS KEMAH KENAL KERJA KESAL KETAT KETIK KETUA KILAT KIMIA KIPAS KIRIM KISAH KODOK KOLAM KOMIK KORAN KOTAK KOTOR KULIT KUMIS KUNCI KURSI KURUS KUSUT KUTIP LAHAN LAHAP LAHIR LAKON LAMPU LAPAR LARIS LAYAK LAYAN LAYAR LEBAR LEBIH LEHER LEKAS LEMAH LEMAS LEPAS LEZAT LIHAT LILIN LIPAT LIRIK LOGAM LUKIS LULUS LURUS LUTUT MABUK MACAN MAHAL MAKAN MAKAM MAKNA MALAM MALAS MAMPU MANDI MANIS MARAH MASAK MASAM MASIH MASUK MAWAR MAYAT MEGAH MEKAR MERAH MESIN MEWAH MILIK MIMPI MINTA MINUM MIRIP MOBIL MODAL MOMEN MULAI MULIA MULUT MURAH MURID MUSIK MUSIM NAKAL NANAS NANTI NASIB NENEK NILAI NOMOR NYALA NYATA OMBAK ORANG PADAM PAHAM PAHAT PAKAI PAKET PALSU PAMAN PANAS PANEN PAPAN PARAH PARIT PASAR PASIR PASTI PATUH PECAH PEDAS PELAN PELUK PENUH PERAK PERGI PERIH PERUT PESAN PETAK PETIR PIANO PIKIR PILIH PINTU PISAU POHON POKOK POMPA PUCAT PUISI PUKUL PULAU PUNAH PUNYA PURBA PUSAT PUTAR PUTIH PUTRI RACUN RADIO RAGAM RAJIN RAKIT RAKUS RAMAI RAMAH RAPAT RAWAT REBUT REKAT REKOR RESEP RESMI RINDU RISAU RITME ROBOH ROKOK ROTAN RUANG RUMAH RUSAK RUSUH RUTIN SABAR SABUK SABUN SADAR SAHAM SAHUR SAJAK SAKIT SALAH SALAM SALJU SALON SAUNG SAWAH SAWIT SAYAP SAYUR SEBAB SEDAP SEDIH SEGAR SEHAT SELAM SEMUA SEMUT SENIN SENJA SERAH SERAM SESAK SESAT SETIA SETOR SIANG SIKAP SIKAT SINAR SINGA SIRIP SITUS SOBAT SOROT SUARA SUBUH SUDUT SUKAR SULAP SULIT SUMUR SUPIR SURAT SURGA SUSAH SUTRA TABAH TAHAN TAJAM TAKUT TAMAN TAMAT TANAH TANAM TANDA TANTE TANPA TARIK TARUH TATAP TAWAR TEBAL TEBAR TEGAK TEGAR TEGAS TEKAN TEKUN TELAH TELAN TELUK TELUR TEMAN TENDA TENTU TEPAT TERUS TETAP TIANG TIDAK TIDUR TIKAR TIKET TIMUN TIMUR TINJU TIRAI TOLAK TOMAT TUANG TUBUH TUGAS TULIS TUNAS TURUN TUTUP TUJUH UDARA UJIAN ULANG UMPAN UMPAT UTAMA UTARA WABAH WADAH WAFAT WAHYU WAJAH WAJAR WAKIL WAKTU WALAU WANGI WARGA WARIS WARNA WARTA WATAK WUJUD YAKIN YATIM ZAMAN ZEBRA`.split(/\s+/);
  const VALID = new Set(WORDS);

  let shell;
  let state = "menu";
  let mode = "daily";
  let word = "";
  let guesses = [];
  let statuses = [];
  let current = "";
  let row = 0;
  let busy = false;
  let pendingResolve = false;
  let timerHandles = [];
  let lastFreeWord = "";
  let stats = defaultStats();
  let daily = null;
  let bestStreak = 0;
  let keyStates = {};

  let wrapEl;
  let boardEl;
  let badgeEl;
  let rowEls = [];
  let tileEls = [];
  let keyEls = new Map();
  let menuEl;
  let recordEl;
  let distEl;
  let statEls = {};
  let modeBtns = [];
  let nextBtn;

  function defaultStats() {
    return { played: 0, wins: 0, streak: 0, maxStreak: 0, distribution: [0, 0, 0, 0, 0, 0] };
  }

  shell = Arcade.createShell({
    game: "kataNeon",
    brand: "KATA<span>NEON</span>",
    title: "KATA NEON",
    footer: "KATA NEON · KATA / 25",
    accent: "#4fffb0",
    status: "SIAP",
    hint: "ketik 5 huruf lalu <kbd>Enter</kbd> · <kbd>Backspace</kbd> hapus · hijau posisi tepat, kuning huruf ada · <kbd>P</kbd> pause · mute lewat tombol suara",
    stats: [
      { key: "mode", label: "MODE", value: "HARIAN" },
      { key: "try", label: "COBAAN", value: "0/6", className: "accent-cyan" },
      { key: "streak", label: "STREAK", value: "0", className: "accent-mint" },
      { key: "best", label: "TERBAIK", value: "0" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------

  wrapEl = document.createElement("div");
  wrapEl.className = "kt-wrap";
  badgeEl = document.createElement("div");
  badgeEl.className = "kt-badge";
  badgeEl.hidden = true;
  boardEl = document.createElement("div");
  boardEl.className = "kt-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Papan tebak kata");
  for (let r = 0; r < MAX_TRIES; r += 1) {
    const rowEl = document.createElement("div");
    rowEl.className = "kt-row";
    const tiles = [];
    for (let c = 0; c < WORD_LENGTH; c += 1) {
      const tile = document.createElement("div");
      tile.className = "kt-tile";
      tile.setAttribute("role", "gridcell");
      rowEl.appendChild(tile);
      tiles.push(tile);
    }
    boardEl.appendChild(rowEl);
    rowEls.push(rowEl);
    tileEls.push(tiles);
  }
  wrapEl.appendChild(badgeEl);
  wrapEl.appendChild(boardEl);

  const keyboardEl = document.createElement("div");
  keyboardEl.className = "kt-keyboard";
  const KEY_LAYOUT = [
    KEY_ROWS[0].split(""),
    KEY_ROWS[1].split(""),
    ["ENTER", ..."ZXCVBNM".split(""), "BACKSPACE"]
  ];
  for (const keys of KEY_LAYOUT) {
    const keyRow = document.createElement("div");
    keyRow.className = "kt-krow";
    for (const key of keys) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kt-key" + (key.length > 1 ? " wide" : "");
      btn.textContent = key === "BACKSPACE" ? "HAPUS" : key === "ENTER" ? "ENTER" : key;
      btn.dataset.key = key;
      btn.setAttribute("aria-label", key === "BACKSPACE" ? "Hapus huruf" : key === "ENTER" ? "Kirim tebakan" : `Huruf ${key}`);
      btn.addEventListener("click", () => {
        handleKey(key);
        btn.blur();
      });
      keyRow.appendChild(btn);
      keyEls.set(key, btn);
    }
    keyboardEl.appendChild(keyRow);
  }
  wrapEl.appendChild(keyboardEl);
  shell.ui.appendChild(wrapEl);

  // Menu overlay
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("kt-panel");
  menuEl = document.createElement("div");
  menuEl.className = "kt-menu";
  menuEl.innerHTML = `
    <p class="kt-label">PILIH MODE</p>
    <div class="kt-modes">
      <button type="button" class="kt-mode" data-mode="daily"><b>HARIAN</b><span>satu kata per hari</span></button>
      <button type="button" class="kt-mode" data-mode="free"><b>BEBAS</b><span>kata acak tanpa batas</span></button>
    </div>
    <div class="kt-stats">
      <div class="kt-stat"><span>DIMAINKAN</span><b data-stat="played">0</b></div>
      <div class="kt-stat"><span>MENANG</span><b data-stat="wins">0</b></div>
      <div class="kt-stat"><span>STREAK</span><b data-stat="streak">0</b></div>
      <div class="kt-stat"><span>TERBAIK</span><b data-stat="best">0</b></div>
    </div>
    <div class="kt-dist"></div>
    <div class="kt-record"></div>
  `;
  panel.insertBefore(menuEl, shell.startBtn);
  nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "kt-overlay-btn";
  nextBtn.textContent = "PILIH MODE";
  nextBtn.hidden = true;
  shell.startBtn.insertAdjacentElement("afterend", nextBtn);
  nextBtn.addEventListener("click", showMenu);

  modeBtns = [...menuEl.querySelectorAll(".kt-mode")];
  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => selectMode(btn.dataset.mode));
  });
  statEls = {
    played: menuEl.querySelector('[data-stat="played"]'),
    wins: menuEl.querySelector('[data-stat="wins"]'),
    streak: menuEl.querySelector('[data-stat="streak"]'),
    best: menuEl.querySelector('[data-stat="best"]')
  };
  distEl = menuEl.querySelector(".kt-dist");
  recordEl = menuEl.querySelector(".kt-record");

  // ---------------------------------------------------------------------------
  // Penyimpanan
  // ---------------------------------------------------------------------------

  function loadStats() {
    try {
      const parsed = JSON.parse(storeGet(STATS_KEY, "null"));
      if (!parsed || typeof parsed !== "object") return defaultStats();
      const dist = Array.isArray(parsed.distribution) ? parsed.distribution : [];
      return {
        played: Math.max(0, Number(parsed.played) || 0),
        wins: Math.max(0, Number(parsed.wins) || 0),
        streak: Math.max(0, Number(parsed.streak) || 0),
        maxStreak: Math.max(0, Number(parsed.maxStreak) || 0),
        distribution: Array.from({ length: MAX_TRIES }, (_, i) => Math.max(0, Number(dist[i]) || 0))
      };
    } catch {
      return defaultStats();
    }
  }

  function saveStats() {
    try {
      storeSet(STATS_KEY, JSON.stringify(stats));
    } catch { /* penyimpanan opsional */ }
    bestStreak = Math.max(bestStreak, stats.maxStreak);
    storeSet(BEST_STREAK_KEY, bestStreak);
  }

  function todayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function dailyWordFor(dateKey) {
    return WORDS[hashString(`kata-neon-${dateKey}`) % WORDS.length];
  }

  function saveDaily() {
    try {
      storeSet(DAILY_KEY, JSON.stringify(daily));
    } catch { /* penyimpanan opsional */ }
  }

  function loadDaily() {
    const today = todayKey();
    let saved = null;
    try {
      saved = JSON.parse(storeGet(DAILY_KEY, "null"));
    } catch {
      saved = null;
    }
    if (!saved || saved.date !== today || !VALID.has(saved.word)) {
      const fresh = { date: today, word: dailyWordFor(today), guesses: [], done: false };
      try {
        storeSet(DAILY_KEY, JSON.stringify(fresh));
      } catch { /* penyimpanan opsional */ }
      return fresh;
    }
    const clean = (Array.isArray(saved.guesses) ? saved.guesses : [])
      .map((g) => String(g).toUpperCase())
      .filter((g) => VALID.has(g))
      .slice(0, MAX_TRIES);
    return {
      date: today,
      word: saved.word,
      guesses: clean,
      done: Boolean(saved.done) || clean.length >= MAX_TRIES || clean.includes(saved.word)
    };
  }

  // ---------------------------------------------------------------------------
  // Logika kata
  // ---------------------------------------------------------------------------

  function scoreGuess(guess, answer) {
    const result = Array(WORD_LENGTH).fill("absent");
    const remaining = {};
    for (let i = 0; i < WORD_LENGTH; i += 1) {
      if (guess[i] === answer[i]) {
        result[i] = "correct";
      } else {
        remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
      }
    }
    for (let i = 0; i < WORD_LENGTH; i += 1) {
      if (result[i] === "correct") continue;
      const ch = guess[i];
      if (remaining[ch] > 0) {
        result[i] = "present";
        remaining[ch] -= 1;
      }
    }
    return result;
  }

  function rebuildKeyStates() {
    keyStates = {};
    for (let i = 0; i < guesses.length; i += 1) {
      const guess = guesses[i];
      const status = statuses[i];
      for (let c = 0; c < WORD_LENGTH; c += 1) {
        const ch = guess[c];
        const nextState = status[c];
        if (!keyStates[ch] || KEY_RANK[nextState] > KEY_RANK[keyStates[ch]]) {
          keyStates[ch] = nextState;
        }
      }
    }
    renderKeyboard();
  }

  function renderKeyboard() {
    for (const [key, btn] of keyEls) {
      if (key.length > 1) continue;
      const value = keyStates[key];
      if (value) btn.dataset.state = value;
      else delete btn.dataset.state;
    }
  }

  function renderBoard() {
    for (let r = 0; r < MAX_TRIES; r += 1) {
      for (let c = 0; c < WORD_LENGTH; c += 1) {
        const tile = tileEls[r][c];
        tile.className = "kt-tile";
        if (r < guesses.length) {
          tile.textContent = guesses[r][c];
          tile.dataset.state = statuses[r][c];
        } else {
          tile.textContent = r === row && state !== "menu" ? current[c] || "" : "";
          if (r === row && state !== "menu" && c < current.length) tile.classList.add("filled");
          delete tile.dataset.state;
        }
      }
    }
  }

  function renderCurrentRow() {
    const r = row;
    for (let c = 0; c < WORD_LENGTH; c += 1) {
      const tile = tileEls[r][c];
      if (!tile) continue;
      tile.textContent = current[c] || "";
      if (c < current.length) {
        tile.classList.add("filled");
      } else {
        tile.classList.remove("filled");
      }
    }
  }

  function shakeRow() {
    const rowEl = rowEls[row];
    if (!rowEl) return;
    rowEl.classList.remove("shake");
    void rowEl.offsetWidth;
    rowEl.classList.add("shake");
  }

  function clearTimers() {
    for (const handle of timerHandles) clearTimeout(handle);
    timerHandles = [];
  }

  function updateHud() {
    shell.setStat("mode", mode === "daily" ? "HARIAN" : "BEBAS");
    shell.setStat("try", `${guesses.length}/6`);
    shell.setStat("streak", stats.streak);
    shell.setStat("best", Math.max(bestStreak, stats.maxStreak));
    if (state !== "menu") {
      badgeEl.textContent = mode === "daily" ? `HARIAN · ${todayKey()}` : "BEBAS · KATA ACAK";
    }
  }

  function refreshMenu() {
    modeBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === mode));
    statEls.played.textContent = stats.played;
    statEls.wins.textContent = stats.wins;
    statEls.streak.textContent = stats.streak;
    statEls.best.textContent = Math.max(bestStreak, stats.maxStreak);
    const maxCount = Math.max(1, ...stats.distribution);
    distEl.innerHTML = stats.distribution
      .map((count, index) => `
        <div class="kt-dist-row">
          <span>${index + 1}</span>
          <div class="kt-dist-track"><div class="kt-dist-bar" style="width:${Math.round((count / maxCount) * 100)}%"></div></div>
          <b>${count}</b>
        </div>`)
      .join("");
    if (mode === "daily") {
      recordEl.innerHTML = daily && daily.done
        ? `HARIAN HARI INI SELESAI · <b>${daily.word}</b>`
        : "HARIAN HARI INI · <b>5 HURUF · 6 COBAAN</b>";
    } else {
      recordEl.innerHTML = `MODE BEBAS · STREAK <b>${stats.streak}</b> · TERBAIK <b>${Math.max(bestStreak, stats.maxStreak)}</b>`;
    }
    if (state === "menu") {
      shell.setStat("mode", mode === "daily" ? "HARIAN" : "BEBAS");
      shell.setStat("try", "0/6");
      shell.setStat("streak", stats.streak);
      shell.setStat("best", Math.max(bestStreak, stats.maxStreak));
      shell.startBtn.textContent = mode === "daily" && daily && daily.done ? "LIHAT HASIL HARIAN" : `MAIN · ${mode === "daily" ? "HARIAN" : "BEBAS"}`;
    }
  }

  // ---------------------------------------------------------------------------
  // Alur permainan
  // ---------------------------------------------------------------------------

  function selectMode(nextMode) {
    if (state !== "menu" || (nextMode !== "daily" && nextMode !== "free")) return;
    mode = nextMode;
    if (mode === "daily") {
      daily = loadDaily();
      if (daily.done) {
        word = daily.word;
        guesses = [...daily.guesses];
        statuses = guesses.map((guess) => scoreGuess(guess, word));
        row = guesses.length;
      } else {
        guesses = [];
        statuses = [];
        row = 0;
      }
    } else {
      guesses = [];
      statuses = [];
      row = 0;
    }
    current = "";
    keyStates = {};
    rebuildKeyStates();
    renderBoard();
    refreshMenu();
    shell.audio.tone(mode === "daily" ? 520 : 620, 0.05, "triangle", 0.018);
  }

  function randomWord() {
    let pick = WORDS[Math.floor(Math.random() * WORDS.length)];
    if (WORDS.length > 1 && pick === lastFreeWord) {
      pick = WORDS[(WORDS.indexOf(pick) + 1 + Math.floor(Math.random() * (WORDS.length - 1))) % WORDS.length];
    }
    lastFreeWord = pick;
    return pick;
  }

  function startGame(selectedMode = mode) {
    clearTimers();
    shell.audio.ensure();
    mode = selectedMode === "daily" ? "daily" : "free";
    modeBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === mode));
    busy = false;
    pendingResolve = false;
    current = "";
    keyStates = {};
    badgeEl.hidden = false;

    if (mode === "daily") {
      daily = loadDaily();
      word = daily.word;
      guesses = [...daily.guesses];
      statuses = guesses.map((guess) => scoreGuess(guess, word));
      row = guesses.length;
      rebuildKeyStates();
      renderBoard();
      if (daily.done) {
        state = "over";
        menuEl.hidden = true;
        nextBtn.hidden = false;
        refreshMenu();
        updateHud();
        shell.hideOverlay();
        shell.setStatus("SELESAI");
        const won = guesses.includes(word);
        shell.showOverlay({
          mode: "over",
          eyebrow: "HARIAN SELESAI",
          title: word,
          text: guesses.includes(word)
            ? `Kata harian hari ini sudah kamu tebak dalam ${guesses.length}/6 kesempatan. Main mode Bebas untuk kata lain.`
            : `Kesempatan harian hari ini sudah habis. Kata rahasianya ${word}. Main mode Bebas untuk mencoba lagi.`,
          button: "MAIN BEBAS",
          onClick: () => startGame("free")
        });
        return;
      }
    } else {
      word = randomWord();
      guesses = [];
      statuses = [];
      row = 0;
    }

    state = "playing";
    menuEl.hidden = true;
    nextBtn.hidden = true;
    rebuildKeyStates();
    renderBoard();
    refreshMenu();
    updateHud();
    shell.hideOverlay();
    shell.setStatus("TEBAK KATA");
    shell.toast(mode === "daily" ? "KATA HARIAN · 6 COBAAN" : "MODE BEBAS · KATA ACAK", 1400);
  }

  function showMenu() {
    clearTimers();
    state = "menu";
    busy = false;
    pendingResolve = false;
    current = "";
    daily = loadDaily();
    if (!daily.done) mode = mode === "daily" ? "daily" : "free";
    if (mode === "daily" && daily.done) {
      word = daily.word;
      guesses = [...daily.guesses];
      statuses = guesses.map((guess) => scoreGuess(guess, word));
      row = guesses.length;
    } else {
      guesses = [];
      statuses = [];
      row = 0;
    }
    keyStates = {};
    rebuildKeyStates();
    renderBoard();
    badgeEl.hidden = true;
    menuEl.hidden = false;
    nextBtn.hidden = true;
    refreshMenu();
    shell.showOverlay({
      mode: "start",
      eyebrow: "KATA / 25",
      title: "KATA NEON",
      text: "Tebak kata bahasa Indonesia lima huruf dalam enam percobaan. Hijau berarti huruf tepat posisi, kuning berarti huruf ada di posisi lain. Pilih mode Harian atau Bebas.",
      button: mode === "daily" && daily.done ? "LIHAT HASIL HARIAN" : `MAIN · ${mode === "daily" ? "HARIAN" : "BEBAS"}`,
      onClick: () => startGame(mode)
    });
    shell.setStatus("SIAP");
  }

  function handleKey(key) {
    if (state !== "playing" || busy) return;
    if (key === "ENTER") {
      submitGuess();
      return;
    }
    if (key === "BACKSPACE") {
      if (!current.length) return;
      current = current.slice(0, -1);
      renderCurrentRow();
      shell.audio.tone(300, 0.03, "sine", 0.01);
      return;
    }
    if (/^[A-Z]$/.test(key) && current.length < WORD_LENGTH) {
      current += key;
      renderCurrentRow();
      shell.audio.tone(420 + current.length * 24, 0.035, "sine", 0.013);
    }
  }

  function submitGuess() {
    if (current.length < WORD_LENGTH) {
      shakeRow();
      shell.toast("ISI 5 HURUF DULU", 1000);
      shell.audio.tone(200, 0.07, "square", 0.016);
      return;
    }
    if (!VALID.has(current)) {
      shakeRow();
      shell.toast("KATA TIDAK ADA DI KAMUS", 1300);
      shell.audio.tone(180, 0.09, "square", 0.02);
      return;
    }
    const guess = current;
    const status = scoreGuess(guess, word);
    const guessRow = row;
    guesses.push(guess);
    statuses.push(status);
    row = guesses.length;
    current = "";
    busy = true;
    if (mode === "daily") {
      daily.guesses = [...guesses];
      saveDaily();
    }
    shell.setStat("try", `${row}/6`);

    for (let c = 0; c < WORD_LENGTH; c += 1) {
      const tile = tileEls[guessRow][c];
      const delay = c * 130;
      const handle = setTimeout(() => {
        tile.textContent = guess[c];
        tile.dataset.state = status[c];
        tile.classList.remove("filled", "reveal");
        void tile.offsetWidth;
        tile.classList.add("reveal");
        shell.audio.tone(status[c] === "correct" ? 640 + c * 40 : status[c] === "present" ? 500 + c * 30 : 300, 0.05, "triangle", 0.016);
      }, delay);
      timerHandles.push(handle);
    }
    const finishHandle = setTimeout(finishReveal, (WORD_LENGTH - 1) * 130 + 430);
    timerHandles.push(finishHandle);
  }

  function finishReveal() {
    if (state === "paused") {
      pendingResolve = true;
      return;
    }
    busy = false;
    const lastGuess = guesses[guesses.length - 1];
    const lastStatus = statuses[statuses.length - 1];
    for (let c = 0; c < WORD_LENGTH; c += 1) {
      const ch = lastGuess[c];
      const nextState = lastStatus[c];
      if (!keyStates[ch] || KEY_RANK[nextState] > KEY_RANK[keyStates[ch]]) keyStates[ch] = nextState;
    }
    renderKeyboard();
    const won = lastStatus.every((value) => value === "correct");
    if (won || row >= MAX_TRIES) {
      endRound(won);
    } else {
      renderBoard();
      updateHud();
    }
  }

  function endRound(won) {
    clearTimers();
    busy = false;
    const used = row;
    stats.played += 1;
    if (won) {
      stats.wins += 1;
      stats.streak += 1;
      stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
      stats.distribution[clamp(used - 1, 0, MAX_TRIES - 1)] += 1;
    } else {
      stats.streak = 0;
    }
    saveStats();
    if (mode === "daily") {
      daily.done = true;
      daily.guesses = [...guesses];
      saveDaily();
    }
    state = "over";
    renderBoard();
    updateHud();
    nextBtn.hidden = false;
    shell.setStatus(won ? "BENAR!" : "SELESAI");
    if (won) shell.audio.sweep(600, 1500, 0.45, "triangle", 0.035);
    else shell.audio.sweep(320, 90, 0.5, "sawtooth", 0.035);
    const bestNow = Math.max(bestStreak, stats.maxStreak);
    shell.showOverlay({
      mode: "over",
      eyebrow: won ? "MENANG · KATA RAHASIA" : "KESEMPATAN HABIS",
      title: word,
      text: won
        ? `Kamu menebak dalam ${used}/6 kesempatan. Streak ${stats.streak} · terbaik ${bestNow}.`
        : `Kata rahasianya ${word}. Streak direset · terbaik ${bestNow}. Coba lagi di ronde berikutnya.`,
      button: mode === "daily" ? "MAIN BEBAS" : "MAIN LAGI",
      onClick: () => startGame(mode === "daily" ? "free" : mode)
    });
  }

  function togglePause() {
    if (state === "paused") {
      resumeGame();
      return;
    }
    if (state !== "playing") return;
    state = "paused";
    menuEl.hidden = true;
    nextBtn.hidden = false;
    shell.showOverlay({
      mode: "pause",
      eyebrow: "PAUSE",
      title: "PAUSE",
      text: `Mode ${mode === "daily" ? "Harian" : "Bebas"} · percobaan ${row}/6. Tekan P atau Escape untuk melanjutkan.`,
      button: "LANJUT",
      onClick: resumeGame
    });
    shell.setStatus("PAUSE");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    nextBtn.hidden = true;
    shell.hideOverlay();
    shell.setStatus("TEBAK KATA");
    if (pendingResolve) {
      pendingResolve = false;
      finishReveal();
    }
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Ukuran dan input
  // ---------------------------------------------------------------------------

  function resize() {
    const rect = shell.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const byWidth = (Math.min(rect.width - 26, 520) - 4 * 6) / 5;
    const byHeight = (rect.height - 236) / 6 - 6;
    const tile = Math.floor(clamp(Math.min(byWidth, byHeight, 72), 34, 72));
    wrapEl.style.setProperty("--kt-tile", `${tile}px`);
    keyboardEl.style.width = `${Math.min(Math.floor(rect.width - 16), 520)}px`;
  }

  // Shell memakai tombol M untuk mute (bubble phase di window). Saat bermain,
  // huruf M adalah input huruf, jadi intercept lebih dulu di capture phase agar
  // tidak dibatalkan oleh handler mute shell. Mute tetap tersedia lewat tombol
  // suara di HUD dan tombol M saat di menu/pause/over.
  window.addEventListener("keydown", (event) => {
    if (event.code !== "KeyM" || state !== "playing") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) handleKey("M");
  }, true);

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (state !== "playing") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Enter" || event.code === "NumpadEnter") {
      event.preventDefault();
      handleKey("ENTER");
      return;
    }
    if (event.code === "Backspace") {
      event.preventDefault();
      handleKey("BACKSPACE");
      return;
    }
    const match = /^Key([A-Z])$/.exec(event.code);
    if (match) {
      event.preventDefault();
      handleKey(match[1]);
    }
  });

  window.addEventListener("resize", resize);

  // ---------------------------------------------------------------------------
  // Debug
  // ---------------------------------------------------------------------------

  const snapshot = () => ({
    state,
    mode,
    word,
    guesses: [...guesses],
    row,
    statuses: statuses.map((s) => [...s]),
    stats: { ...stats, distribution: [...stats.distribution] },
    dailyResult: daily ? { ...daily, guesses: [...daily.guesses] } : null,
    bestStreak: Math.max(bestStreak, stats.maxStreak)
  });

  const debug = () => snapshot();
  debug.guess = (value) => {
    if (state !== "playing" || busy) return snapshot();
    const text = String(value || "").toUpperCase();
    current = text.slice(0, WORD_LENGTH);
    renderCurrentRow();
    submitGuess();
    return snapshot();
  };
  debug.type = (value) => {
    if (state !== "playing" || busy) return snapshot();
    for (const ch of String(value || "").toUpperCase()) handleKey(ch);
    return snapshot();
  };
  debug.press = (key) => {
    handleKey(String(key || "").toUpperCase());
    return snapshot();
  };
  debug.newGame = (nextMode) => {
    startGame(nextMode === "daily" ? "daily" : "free");
    return snapshot();
  };
  debug.menu = () => {
    showMenu();
    return snapshot();
  };
  debug.resetStats = () => {
    stats = defaultStats();
    bestStreak = 0;
    saveStats();
    return snapshot();
  };
  for (const key of ["state", "mode", "word", "guesses", "row", "stats", "dailyResult"]) {
    Object.defineProperty(debug, key, { get: () => snapshot()[key] });
  }
  window.__kataDebug = debug;

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  stats = loadStats();
  bestStreak = Math.max(num(BEST_STREAK_KEY, 0), stats.maxStreak);
  daily = loadDaily();
  resize();
  showMenu();
})();
