(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Konfigurasi dashboard
  // ---------------------------------------------------------------------------

  const DASH_KEYS = {
    plays: "classicGame.dashboard.plays",
    last: "classicGame.dashboard.last",
    lastGame: "classicGame.dashboard.lastGame",
    favorites: "classicGame.dashboard.favorites"
  };
  const STORAGE_QUOTA = 5 * 1024 * 1024;

  const CATEGORIES = [
    { id: "all", label: "Semua" },
    { id: "Klasik", label: "Klasik" },
    { id: "Arcade", label: "Arcade" },
    { id: "3D", label: "3D" },
    { id: "Puzzle", label: "Puzzle" },
    { id: "Indonesia", label: "Indonesia" }
  ];

  // ---------------------------------------------------------------------------
  // Helper penyimpanan dan format
  // ---------------------------------------------------------------------------

  const nf = new Intl.NumberFormat("id-ID");

  function read(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* penyimpanan opsional */ }
  }

  function readNum(key, fallback = 0) {
    const value = Number(read(key, fallback));
    return Number.isFinite(value) ? value : fallback;
  }

  function readJSON(key, fallback) {
    try {
      const raw = read(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penyimpanan opsional */ }
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch { /* penyimpanan opsional */ }
  }

  const fmtNum = (value) => nf.format(Math.round(Number(value) || 0));

  function fmtDuration(ms) {
    if (!ms || ms <= 0) return "—";
    const seconds = ms / 1000;
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${minutes}:${String(rest).padStart(2, "0")}`;
  }

  function fmtRace(ms) {
    const value = Math.max(0, Number(ms) || 0);
    const minutes = Math.floor(value / 60000);
    const seconds = Math.floor((value % 60000) / 1000);
    const tenths = Math.floor((value % 1000) / 100);
    return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
  }

  function relTime(timestamp) {
    const ts = Number(timestamp) || 0;
    if (!ts) return "belum pernah";
    const diff = Math.max(0, Date.now() - ts);
    if (diff < 60000) return "baru saja";
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} menit lalu`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} hari lalu`;
    return new Date(ts).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function storageStats() {
    let bytes = 0;
    let keys = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key === null) continue;
        keys += 1;
        bytes += (key.length + String(localStorage.getItem(key) || "").length) * 2;
      }
    } catch { /* penyimpanan opsional */ }
    return { bytes, keys };
  }

  // ---------------------------------------------------------------------------
  // Pembaca rekor per game
  // ---------------------------------------------------------------------------

  function scoreRecord(key, label = "SKOR TERBAIK") {
    return () => {
      const value = readNum(key);
      return value > 0 ? { label, value: fmtNum(value) } : null;
    };
  }

  function minesweeperRecord() {
    const times = ["bestEasy", "bestMedium", "bestHard"]
      .map((suffix) => readNum(`classicGame.minesweeper.${suffix}`))
      .filter((time) => time > 0);
    if (!times.length) return null;
    const history = readJSON("classicGame.minesweeper.history", []);
    const count = Array.isArray(history) ? history.length : 0;
    return {
      label: "TERCEPAT",
      value: `${fmtDuration(Math.min(...times))}${count ? ` · ${count} hasil` : ""}`
    };
  }

  function balapRecord() {
    const total = readNum("classicGame.balapNeon.bestTotal");
    const lap = readNum("classicGame.balapNeon.bestLap");
    if (!total && !lap) return null;
    return {
      label: total ? "TOTAL TERCEPAT" : "LAP TERBAIK",
      value: fmtRace(total || lap)
    };
  }

  function bajajRecord() {
    const score = readNum("classicGame.bajajRush.bestScore");
    const deliveries = readNum("classicGame.bajajRush.bestDeliveries");
    if (!score && !deliveries) return null;
    return {
      label: "SKOR TERBAIK",
      value: deliveries ? `Skor ${fmtNum(score)} · ${deliveries} antar` : `Skor ${fmtNum(score)}`
    };
  }

  function endlessRecord() {
    const score = readNum("classicGame.endlessRunner.bestScore");
    const distance = readNum("classicGame.endlessRunner.bestDistance");
    if (!score && !distance) return null;
    return {
      label: "TERBAIK",
      value: distance ? `Skor ${fmtNum(score)} · ${fmtNum(distance)} m` : `Skor ${fmtNum(score)}`
    };
  }

  function miniGolfRecord() {
    const total = readNum("classicGame.miniGolf.bestTotal");
    return total > 0 ? { label: "TOTAL TERBAIK", value: `${total} pukulan` } : null;
  }

  function towerRecord() {
    const wave = readNum("classicGame.towerDefense.bestWave");
    return wave > 0 ? { label: "WAVE TERTINGGI", value: `Wave ${wave}` } : null;
  }

  function spaceFlightRecord() {
    const score = readNum("classicGame.spaceFlight.bestScore");
    const distance = readNum("classicGame.spaceFlight.bestDistance");
    if (!score && !distance) return null;
    return {
      label: "TERBAIK",
      value: score ? `Skor ${fmtNum(score)}${distance ? ` · ${fmtNum(distance)} m` : ""}` : `${fmtNum(distance)} m`
    };
  }

  function tankRecord() {
    const p1 = readNum("classicGame.tankDuel.winsP1");
    const p2 = readNum("classicGame.tankDuel.winsP2");
    if (!p1 && !p2) return null;
    return { label: "KEMENANGAN", value: `P1 ${p1} – ${p2} P2` };
  }

  function rhythmRecord() {
    let best = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith("classicGame.rhythmTap.best.")) continue;
        const parsed = readJSON(key, null);
        const score = Number(parsed && parsed.score);
        if (Number.isFinite(score) && score > best) best = score;
      }
    } catch { /* penyimpanan opsional */ }
    return best > 0 ? { label: "SKOR TERBAIK", value: fmtNum(best) } : null;
  }

  function memoryRecord() {
    const hard = readNum("classicGame.memoryMatch.bestMovesHard");
    const easy = readNum("classicGame.memoryMatch.bestMovesEasy");
    if (!hard && !easy) return null;
    return {
      label: "REKOR LANGKAH",
      value: `${hard || easy} langkah · ${hard ? "4×5" : "4×4"}`
    };
  }

  function slidingRecord() {
    const moves3 = readNum("classicGame.slidingPuzzle.bestMoves3");
    const moves4 = readNum("classicGame.slidingPuzzle.bestMoves4");
    if (!moves3 && !moves4) return null;
    return {
      label: "REKOR LANGKAH",
      value: moves3 ? `${moves3} langkah · 3×3` : `${moves4} langkah · 4×4`
    };
  }

  function warungRecord() {
    const profit = readNum("classicGame.warungTycoon.bestProfit");
    return profit > 0 ? { label: "LABA TERBAIK", value: `Rp${fmtNum(profit)}` } : null;
  }

  function candiRecord() {
    const height = readNum("classicGame.candiStack.bestHeight");
    const score = readNum("classicGame.candiStack.bestScore");
    if (height > 0) return { label: "REKOR TINGGI", value: `Tinggi ${height}` };
    if (score > 0) return { label: "SKOR TERBAIK", value: fmtNum(score) };
    return null;
  }

  function batikRecord() {
    let completed = 0;
    for (let level = 1; level <= 12; level += 1) {
      if (readNum(`classicGame.batikPattern.level.${level}.bestMoves`) > 0) completed += 1;
    }
    if (completed > 0) return { label: "PROGRESS", value: `${completed}/12 level` };
    const progress = readNum("classicGame.batikPattern.progress", 1);
    return progress > 1 ? { label: "PROGRESS", value: `Level ${progress}` } : null;
  }

  function congklakRecord() {
    const total = ["winsEasy", "winsMedium", "winsHard"]
      .reduce((sum, suffix) => sum + readNum(`classicGame.congklakNeon.${suffix}`), 0);
    return total > 0 ? { label: "KEMENANGAN", value: `${total} menang` } : null;
  }

  function blockDropRecord() {
    const score = readNum("classicGame.blockDropNeon.bestScore");
    const lines = readNum("classicGame.blockDropNeon.bestLines");
    if (!score && !lines) return null;
    return {
      label: "SKOR TERBAIK",
      value: lines ? `${fmtNum(score)} · ${lines} baris` : fmtNum(score)
    };
  }

  function gasingRecord() {
    const score = readNum("classicGame.gasingNeon.bestScore");
    const wins = readNum("classicGame.gasingNeon.bestWins");
    if (!score && !wins) return null;
    return {
      label: "SKOR TERBAIK",
      value: wins ? `${fmtNum(score)} · ${wins} menang` : fmtNum(score)
    };
  }

  function kataRecord() {
    const stats = readJSON("classicGame.kataNeon.stats", null);
    const best = Math.max(readNum("classicGame.kataNeon.bestStreak"), Number(stats && stats.maxStreak) || 0);
    const wins = Number(stats && stats.wins) || 0;
    if (!best && !wins) return null;
    return {
      label: "STREAK TERBAIK",
      value: wins ? `${best} hari · ${wins} menang` : `${best} hari`
    };
  }

  function slingshotRecord() {
    const score = readNum("classicGame.slingshotNeon.bestScore");
    const level = readNum("classicGame.slingshotNeon.bestLevel");
    if (!score && !level) return null;
    return {
      label: "SKOR TERBAIK",
      value: level ? `${fmtNum(score)} · level ${level}` : fmtNum(score)
    };
  }

  function bomberRecord() {
    const score = readNum("classicGame.bomberNeon.bestScore");
    const level = readNum("classicGame.bomberNeon.bestLevel");
    if (!score && !level) return null;
    return {
      label: "SKOR TERBAIK",
      value: level ? `${fmtNum(score)} · level ${level}` : fmtNum(score)
    };
  }

  function neonJumperRecord() {
    const score = readNum("classicGame.neonJumper.bestScore");
    const height = readNum("classicGame.neonJumper.bestHeight");
    if (!score && !height) return null;
    return {
      label: "REKOR TINGGI",
      value: height ? `${fmtNum(height)} m · skor ${fmtNum(score)}` : `Skor ${fmtNum(score)}`
    };
  }

  function airHockeyRecord() {
    const ai = ["winsEasy", "winsMedium", "winsHard"]
      .reduce((sum, suffix) => sum + readNum(`classicGame.airHockeyNeon.${suffix}`), 0);
    const pvp = readNum("classicGame.airHockeyNeon.wins2p1") + readNum("classicGame.airHockeyNeon.wins2p2");
    if (!ai && !pvp) return null;
    return {
      label: "KEMENANGAN",
      value: pvp ? `${ai} vs AI · ${pvp} 2P` : `${ai} vs AI`
    };
  }

  function panjatRecord() {
    const score = readNum("classicGame.panjatPinangNeon.bestScore");
    const height = readNum("classicGame.panjatPinangNeon.bestHeight");
    if (!score && !height) return null;
    return {
      label: "SKOR TERBAIK",
      value: height ? `${fmtNum(score)} · ${fmtNum(height)} m` : fmtNum(score)
    };
  }

  function lompatRecord() {
    const score = readNum("classicGame.lompatBatuNeon.bestScore");
    const level = readNum("classicGame.lompatBatuNeon.bestLevel");
    if (!score && !level) return null;
    return {
      label: "SKOR TERBAIK",
      value: level ? `${fmtNum(score)} · level ${level}` : fmtNum(score)
    };
  }

  function kelerengRecord() {
    const score = readNum("classicGame.kelerengNeon.bestScore");
    const level = readNum("classicGame.kelerengNeon.bestLevel");
    if (!score && !level) return null;
    return {
      label: "SKOR TERBAIK",
      value: level ? `${fmtNum(score)} · level ${level}` : fmtNum(score)
    };
  }

  function sudokuRecord() {
    const times = ["bestTimeEasy", "bestTimeMedium", "bestTimeHard"]
      .map((suffix) => readNum(`classicGame.sudokuNeon.${suffix}`))
      .filter((time) => time > 0);
    if (!times.length) return null;
    return { label: "TERCEPAT", value: fmtDuration(Math.min(...times)) };
  }

  // ---------------------------------------------------------------------------
  // Data 35 game
  // ---------------------------------------------------------------------------

  const GAMES = [
    {
      id: "ular-neon", num: "01", title: "Ular Neon", folder: "ular-neon/",
      category: "Klasik", genre: "Snake klasik", accent: "#4fffb0",
      desc: "Makan energi neon, memanjang, dan hindari tubuh sendiri.",
      tags: ["SNAKE", "SWIPE", "KEYBOARD"],
      controls: "WASD atau panah untuk berbelok; usap layar di HP; P pause; M mute.",
      features: ["Papan grid neon", "Skor dan rekor lokal", "Kontrol sentuh dan keyboard"],
      storage: ["ularNeonBest"],
      record: scoreRecord("ularNeonBest")
    },
    {
      id: "flappy-bird", num: "02", title: "Flappy Neon", folder: "flappy-bird/",
      category: "Klasik", genre: "Arcade tap", accent: "#5ee7ff",
      desc: "Terbang melewati pipa neon dengan sekali tap; jaga ritme dan skor.",
      tags: ["TAP", "SPASI", "HIGH SCORE"],
      controls: "Klik, ketuk, atau Space untuk mengepak; P pause; M mute.",
      features: ["Pipa prosedural", "Skor dan rekor lokal", "Kontrol satu tombol"],
      storage: ["flappyNeonBest"],
      record: scoreRecord("flappyNeonBest")
    },
    {
      id: "kota-3d", num: "03", title: "Kota Neon 3D", folder: "kota-3d/",
      category: "Klasik", genre: "3D driving", accent: "#ff5bd8",
      desc: "Kemudikan mobil low-poly dan antar paket ke marker pink sebelum waktu habis.",
      tags: ["3D", "DRIVING", "TIMER"],
      controls: "WASD atau panah untuk mengemudi; P pause; M mute.",
      features: ["Kota low-poly", "Misi antar paket", "Timer dan skor"],
      storage: ["kotaNeonBest"],
      record: scoreRecord("kotaNeonBest")
    },
    {
      id: "space-shooter-neon", num: "04", title: "Space Shooter Neon", folder: "space-shooter-neon/",
      category: "Arcade", genre: "Shooter vertikal", accent: "#5ee7ff",
      desc: "Tembak gelombang musuh, ambil power-up, dan hadapi boss.",
      tags: ["SHOOTER", "WAVE", "BOSS"],
      controls: "WASD atau panah bergerak, Space menembak; P pause; M mute.",
      features: ["Gelombang musuh", "Power-up", "Boss dan skor"],
      storage: ["classicGame.spaceShooter.*"],
      record: scoreRecord("classicGame.spaceShooter.bestScore")
    },
    {
      id: "brick-breaker-neon", num: "05", title: "Brick Breaker Neon", folder: "brick-breaker-neon/",
      category: "Arcade", genre: "Breakout", accent: "#ffd166",
      desc: "Pantulkan bola, hancurkan semua bata, dan jaga bola tetap di layar.",
      tags: ["BREAKOUT", "POWER-UP", "LEVEL"],
      controls: "Gerakkan paddle dengan mouse, panah, atau A/D; Space meluncurkan bola; P pause.",
      features: ["Bata multi-warna", "Power-up", "Level dan skor"],
      storage: ["classicGame.brickBreaker.*"],
      record: scoreRecord("classicGame.brickBreaker.bestScore")
    },
    {
      id: "2048-neon", num: "06", title: "2048 Neon", folder: "2048-neon/",
      category: "Puzzle", genre: "Puzzle angka", accent: "#ff8c42",
      desc: "Geser dan gabungkan ubin angka hingga mencapai 2048.",
      tags: ["PUZZLE", "4×4", "HIGH SCORE"],
      controls: "WASD, panah, atau usap layar untuk menggeser; P pause; M mute.",
      features: ["Papan 4×4", "Animasi gabung", "Rekor skor"],
      storage: ["classicGame.game2048.*"],
      record: scoreRecord("classicGame.game2048.bestScore")
    },
    {
      id: "minesweeper-neon", num: "07", title: "Minesweeper Neon", folder: "minesweeper-neon/",
      category: "Puzzle", genre: "Puzzle logika", accent: "#4fffb0",
      desc: "Buka papan tanpa ranjau, pasang bendera, dan catat hasil di riwayat.",
      tags: ["RANJAU", "3 KESULITAN", "RIWAYAT"],
      controls: "Klik kiri membuka, klik kanan bendera; R papan baru; P pause.",
      features: ["Tiga tingkat kesulitan", "Mode buka dan bendera", "Riwayat 30 hasil"],
      storage: ["classicGame.minesweeper.*"],
      record: minesweeperRecord
    },
    {
      id: "balap-neon-3d", num: "08", title: "Balap Neon 3D", folder: "balap-neon-3d/",
      category: "3D", genre: "3D racing", accent: "#ff5c6c",
      desc: "Balapan tiga lap di sirkuit neon; lewati checkpoint dan catat lap terbaik.",
      tags: ["3D", "RACING", "3 LAP"],
      controls: "W/↑ gas, S/↓ rem, A/D/←/→ belok; R reset checkpoint; P pause.",
      features: ["Sirkuit neon", "Enam checkpoint", "Minimap dan rekor lap"],
      storage: ["classicGame.balapNeon.*"],
      record: balapRecord
    },
    {
      id: "bajaj-rush", num: "09", title: "Bajaj Rush", folder: "bajaj-rush/",
      category: "Indonesia", genre: "3D endless", accent: "#ffd166",
      desc: "Kendarai bajaj, hindari lalu lintas, jemput penumpang, dan antar ke tujuan.",
      tags: ["3D", "ENDLESS", "DELIVERY"],
      controls: "WASD atau panah mengemudi; joystick dan tombol di HP; P pause.",
      features: ["Jalan prosedural", "Penumpang dan pengantaran", "Skor dan rekor"],
      storage: ["classicGame.bajajRush.*"],
      record: bajajRecord
    },
    {
      id: "endless-runner-3d", num: "10", title: "Endless Runner 3D", folder: "endless-runner-3d/",
      category: "3D", genre: "3D runner", accent: "#5ee7ff",
      desc: "Berlari di koridor neon, lompati rintangan, dan kumpulkan jarak.",
      tags: ["3D", "RUNNER", "ENDLESS"],
      controls: "A/D atau panah kiri/kanan berpindah lajur, Space/↑ lompat; P pause.",
      features: ["Koridor tanpa akhir", "Rintangan acak", "Jarak dan skor"],
      storage: ["classicGame.endlessRunner.*"],
      record: endlessRecord
    },
    {
      id: "mini-golf-3d", num: "11", title: "Mini Golf 3D", folder: "mini-golf-3d/",
      category: "3D", genre: "3D sports", accent: "#4fffb0",
      desc: "Selesaikan sembilan hole mini golf dengan pukulan sesedikit mungkin.",
      tags: ["3D", "GOLF", "9 HOLE"],
      controls: "Tarik dari bola ke arah berlawanan lalu lepas; R reset bola; P pause.",
      features: ["Sembilan hole", "Fisika bola sederhana", "Rekor per hole dan total"],
      storage: ["classicGame.miniGolf.*"],
      record: miniGolfRecord
    },
    {
      id: "tower-defense-3d", num: "12", title: "Tower Defense 3D", folder: "tower-defense-3d/",
      category: "3D", genre: "3D strategy", accent: "#b388ff",
      desc: "Bangun menara di jalur musuh, kelola biaya, dan bertahan dari gelombang.",
      tags: ["3D", "STRATEGI", "WAVE"],
      controls: "Pilih menara, klik lokasi build; klik wave untuk mulai; P pause.",
      features: ["Beberapa tipe menara", "Gelombang musuh", "Ekonomi dan rekor wave"],
      storage: ["classicGame.towerDefense.*"],
      record: towerRecord
    },
    {
      id: "space-flight-neon", num: "13", title: "Space Flight Neon", folder: "space-flight-neon/",
      category: "3D", genre: "3D flight", accent: "#5ee7ff",
      desc: "Terbang melewati asteroid dan drone, kumpulkan kristal, dan gunakan boost.",
      tags: ["3D", "FLIGHT", "KRISTAL"],
      controls: "Gerakkan mouse atau joystick untuk terbang, klik/Space boost; P pause.",
      features: ["Asteroid dan drone", "Kristal energi", "Shield, boost, dan rekor"],
      storage: ["classicGame.spaceFlight.*"],
      record: spaceFlightRecord
    },
    {
      id: "tank-duel-neon", num: "14", title: "Tank Duel Neon", folder: "tank-duel-neon/",
      category: "Arcade", genre: "Duel lokal", accent: "#ff8c42",
      desc: "Duel tank dua pemain di arena neon; pantulkan peluru dan menangkan tiga ronde.",
      tags: ["2 PEMAIN", "LOKAL", "3 RONDE"],
      controls: "P1: W/A/S/D + F; P2: panah + Enter; R ronde baru; P pause.",
      features: ["Arena duel", "3 HP dan 3 ronde", "Rekor kemenangan"],
      storage: ["classicGame.tankDuel.*"],
      record: tankRecord
    },
    {
      id: "maze-neon", num: "15", title: "Maze Neon", folder: "maze-neon/",
      category: "Arcade", genre: "Labirin arcade", accent: "#ffd166",
      desc: "Makan semua pelet, hindari tiga penjaga, dan gunakan pelet besar.",
      tags: ["LABIRIN", "PENJAGA", "LEVEL"],
      controls: "WASD, panah, atau usap layar; P pause; M mute.",
      features: ["Labirin simetris acak", "Tiga penjaga dengan peran", "Fright mode dan level"],
      storage: ["classicGame.mazeNeon.*"],
      record: scoreRecord("classicGame.mazeNeon.bestScore")
    },
    {
      id: "rhythm-tap-neon", num: "16", title: "Rhythm Tap Neon", folder: "rhythm-tap-neon/",
      category: "Arcade", genre: "Rhythm", accent: "#ff5bd8",
      desc: "Tiga lagu synthwave original, empat lajur, combo, dan grade S sampai D.",
      tags: ["4 LAJUR", "MUSIK", "KALIBRASI"],
      controls: "D/F/J/K atau panah untuk lajur; P pause; sentuh empat zona di HP.",
      features: ["Tiga lagu prosedural", "Tiga kesulitan", "Offset dan grade"],
      storage: ["classicGame.rhythmTap.*"],
      record: rhythmRecord
    },
    {
      id: "memory-match-neon", num: "17", title: "Memory Match Neon", folder: "memory-match-neon/",
      category: "Puzzle", genre: "Memori", accent: "#b388ff",
      desc: "Buka dua kartu dan cocokkan sepuluh simbol neon pada dua tingkat kesulitan.",
      tags: ["KARTU", "MEMORI", "REKOR"],
      controls: "Klik atau ketuk kartu; R acak ulang; P pause; M mute.",
      features: ["Papan 4×4 dan 4×5", "Flip kartu 3D", "Rekor langkah dan waktu"],
      storage: ["classicGame.memoryMatch.*"],
      record: memoryRecord
    },
    {
      id: "sliding-puzzle-neon", num: "18", title: "Sliding Puzzle Neon", folder: "sliding-puzzle-neon/",
      category: "Puzzle", genre: "Puzzle geser", accent: "#ff8c42",
      desc: "Geser ubin angka hingga tersusun; pilih papan 3×3 atau 4×4.",
      tags: ["GESER", "3×3", "4×4"],
      controls: "Klik ubin atau panah; R acak ulang; P pause; M mute.",
      features: ["Papan 3×3 dan 4×4", "Pratinjau tujuan", "Rekor langkah dan waktu"],
      storage: ["classicGame.slidingPuzzle.*"],
      record: slidingRecord
    },
    {
      id: "warung-tycoon", num: "19", title: "Warung Tycoon", folder: "warung-tycoon/",
      category: "Indonesia", genre: "Manajemen waktu", accent: "#ff8c42",
      desc: "Layani pelanggan, masak pesanan, kelola stok, dan upgrade warung.",
      tags: ["WARUNG", "STOK", "UPGRADE"],
      controls: "Klik pelanggan, pilih menu, lalu klik pelanggan lagi; P pause.",
      features: ["Empat menu plus premium", "Stok dan tip", "Toko akhir hari dan tiga upgrade"],
      storage: ["classicGame.warungTycoon.*"],
      record: warungRecord
    },
    {
      id: "candi-stack", num: "20", title: "Candi Stack", folder: "candi-stack/",
      category: "Indonesia", genre: "Timing", accent: "#ffd166",
      desc: "Jatuhkan balok tepat di atas balok sebelumnya dan susun candi setinggi mungkin.",
      tags: ["TIMING", "PERFECT", "REKOR"],
      controls: "Klik, ketuk, atau Space untuk menjatuhkan; R ulang; P pause.",
      features: ["Pemotongan balok", "Perfect bonus", "Kamera dan rekor tinggi"],
      storage: ["classicGame.candiStack.*"],
      record: candiRecord
    },
    {
      id: "batik-pattern", num: "21", title: "Batik Pattern", folder: "batik-pattern/",
      category: "Puzzle", genre: "Puzzle pola", accent: "#ffd166",
      desc: "Tukar potongan dan susun kembali pola batik original pada 12 level.",
      tags: ["12 LEVEL", "HINT", "POLA"],
      controls: "Klik dua potongan untuk tukar; klik kanan/HINT petunjuk; R acak; P pause.",
      features: ["12 level dan 3 ukuran", "Pola prosedural", "Hint dan progres"],
      storage: ["classicGame.batikPattern.*"],
      record: batikRecord
    },
    {
      id: "congklak-neon", num: "22", title: "Congklak Neon", folder: "congklak-neon/",
      category: "Indonesia", genre: "Puzzle tradisional", accent: "#ffd166",
      desc: "Main congklak tradisional melawan AI pada tiga tingkat kesulitan; tabur biji, tangkap, dan isi lumbungmu.",
      tags: ["CONGKLAK", "VS AI", "3 LEVEL"],
      controls: "Klik atau ketuk lubang sendiri, atau tekan 1–6; P pause; M mute.",
      features: ["Papan 6 lubang dan 2 lumbung", "Aturan tangkap, lumbung, dan giliran ekstra", "AI Pemula, Sedang, dan Mahir"],
      storage: ["classicGame.congklakNeon.*"],
      record: congklakRecord
    },
    {
      id: "block-drop-neon", num: "23", title: "Block Drop Neon", folder: "block-drop-neon/",
      category: "Klasik", genre: "Puzzle susun blok", accent: "#b388ff",
      desc: "Susun blok jatuh, bersihkan baris, dan gunakan hold serta combo untuk skor tinggi.",
      tags: ["BLOK", "COMBO", "HOLD"],
      controls: "A/D atau panah geser, W/X/Z rotasi, Space hard drop, C/Shift hold; tombol sentuh di HP.",
      features: ["Papan 10×20 dan 7 jenis blok", "Antrean NEXT, hold, dan ghost piece", "Combo dan level kecepatan"],
      storage: ["classicGame.blockDropNeon.*"],
      record: blockDropRecord
    },
    {
      id: "gasing-neon", num: "24", title: "Gasing Neon", folder: "gasing-neon/",
      category: "Indonesia", genre: "Adu gasing", accent: "#ff8c42",
      desc: "Adu gasing di arena neon: kunci kekuatan lemparan, boost, dan kalahkan lawan dalam tiga ronde.",
      tags: ["GASING", "FISIKA", "3 RONDE"],
      controls: "Space, klik, atau ketuk untuk launch dan boost; tombol aksi di HP; P pause.",
      features: ["Timing lemparan dan boost", "Fisika tabrakan dan spin", "Lawan makin kuat tiap ronde"],
      storage: ["classicGame.gasingNeon.*"],
      record: gasingRecord
    },
    {
      id: "kata-neon", num: "25", title: "Kata Neon", folder: "kata-neon/",
      category: "Puzzle", genre: "Tebak kata", accent: "#4fffb0",
      desc: "Tebak kata Indonesia lima huruf dalam enam percobaan; main harian atau bebas.",
      tags: ["KATA", "HARIAN", "STREAK"],
      controls: "Ketik pada keyboard atau ketuk keyboard layar; Enter kirim; P pause; M mute.",
      features: ["Mode harian dan bebas", "Kamus kata Indonesia", "Statistik dan distribusi tebakan"],
      storage: ["classicGame.kataNeon.*"],
      record: kataRecord
    },
    {
      id: "pinball-neon", num: "26", title: "Pinball Neon", folder: "pinball-neon/",
      category: "Arcade", genre: "Pinball", accent: "#ff5bd8",
      desc: "Jalankan bola pinball, pukul bumper, aktifkan misi, dan kumpulkan skor setinggi mungkin.",
      tags: ["PINBALL", "FLIPPER", "MISI"],
      controls: "A/← dan D/→ untuk flipper, tahan-lepas Space untuk peluncur; tombol sentuh di HP.",
      features: ["Flipper dan fisika bola", "Bumper, slingshot, dan target misi", "Multiplier dan tiga bola"],
      storage: ["classicGame.pinballNeon.*"],
      record: scoreRecord("classicGame.pinballNeon.bestScore")
    },
    {
      id: "slingshot-neon", num: "27", title: "Slingshot Neon", folder: "slingshot-neon/",
      category: "Arcade", genre: "Fisika katapel", accent: "#ffd166",
      desc: "Tarik katapel, luncurkan proyektil, dan runtuhkan struktur untuk menghancurkan semua target.",
      tags: ["KATAPEL", "FISIKA", "6 LEVEL"],
      controls: "Tarik dan lepas untuk menembak; panah dan Space sebagai alternatif; R ulang level; P pause.",
      features: ["Enam level struktur", "Fisika proyektil dan balok", "Skor dan rekor"],
      storage: ["classicGame.slingshotNeon.*"],
      record: slingshotRecord
    },
    {
      id: "bomber-neon", num: "28", title: "Bomber Neon", folder: "bomber-neon/",
      category: "Arcade", genre: "Labirin bom", accent: "#ff5bd8",
      desc: "Letakkan bom, hancurkan peti, kumpulkan power-up, dan kalahkan semua musuh di labirin neon.",
      tags: ["BOM", "LABIRIN", "POWER-UP"],
      controls: "WASD atau panah bergerak, Space pasang bom; D-pad dan tombol BOM di HP; P pause.",
      features: ["Labirin dan peti acak", "Ledakan berantai dan power-up", "Musuh AI dan level tanpa batas"],
      storage: ["classicGame.bomberNeon.*"],
      record: bomberRecord
    },
    {
      id: "crossy-neon", num: "29", title: "Crossy Neon", folder: "crossy-neon/",
      category: "Arcade", genre: "Seberang jalan", accent: "#4fffb0",
      desc: "Lompati jalan raya dan sungai yang sibuk; seberangi sebanyak mungkin lajur tanpa tertabrak.",
      tags: ["LALU LINTAS", "SUNGAI", "ENDLESS"],
      controls: "Panah atau WASD, usap layar, atau ketuk untuk maju; P pause; M mute.",
      features: ["Lajur jalan dan sungai prosedural", "Kesulitan meningkat", "Skor lajur dan rekor"],
      storage: ["classicGame.crossyNeon.*"],
      record: scoreRecord("classicGame.crossyNeon.bestScore")
    },
    {
      id: "neon-jumper", num: "30", title: "Neon Jumper", folder: "neon-jumper/",
      category: "Arcade", genre: "Platform vertikal", accent: "#5ee7ff",
      desc: "Lompat dari platform ke platform setinggi mungkin, kumpulkan orb, dan jangan sampai jatuh.",
      tags: ["LOMPAT", "PLATFORM", "ENDLESS"],
      controls: "A/D atau panah kiri/kanan; tombol ◀ ▶ di HP; P pause; M mute.",
      features: ["Platform bergerak, rapuh, dan pegas", "Orb energi bonus", "Kamera naik dan rekor tinggi"],
      storage: ["classicGame.neonJumper.*"],
      record: neonJumperRecord
    },
    {
      id: "air-hockey-neon", num: "31", title: "Air Hockey Neon", folder: "air-hockey-neon/",
      category: "Arcade", genre: "Olahraga meja", accent: "#5ee7ff",
      desc: "Kalahkan AI pada tiga kesulitan atau tantang teman dalam duel air hockey satu perangkat.",
      tags: ["2 PEMAIN", "VS AI", "7 GOL"],
      controls: "Seret mallet dengan mouse atau sentuh, atau WASD/panah; P pause; M mute.",
      features: ["Mode 1P vs AI dan 2P lokal", "Tiga kesulitan AI", "Fisika puck dan gawang neon"],
      storage: ["classicGame.airHockeyNeon.*"],
      record: airHockeyRecord
    },
    {
      id: "panjat-pinang-neon", num: "32", title: "Panjat Pinang Neon", folder: "panjat-pinang-neon/",
      category: "Indonesia", genre: "Timing & mashing", accent: "#ffd166",
      desc: "Panjat tiang pinang licin dengan tekanan kiri-kanan bergantian dan cengkeraman tepat waktu.",
      tags: ["TRADISI", "TIMING", "REFLEKS"],
      controls: "A/D bergantian, Space untuk cengkeraman; tombol KIRI/KANAN/CEKAM di HP; P pause.",
      features: ["Tiang licin dengan gerbang timing", "Hadiah di beberapa ketinggian", "Timer dan rekor tinggi"],
      storage: ["classicGame.panjatPinangNeon.*"],
      record: panjatRecord
    },
    {
      id: "lompat-batu-neon", num: "33", title: "Lompat Batu Neon", folder: "lompat-batu-neon/",
      category: "Indonesia", genre: "Timing lompat", accent: "#ff8c42",
      desc: "Ambil ancang-ancang dan lompat ke puncak batu Nias dengan timing yang tepat.",
      tags: ["TRADISI NIAS", "TIMING", "3 NYAWA"],
      controls: "Space, klik, atau ketuk untuk melompat; tombol LOMPAT di HP; P pause; M mute.",
      features: ["Timing takeoff dan pendaratan", "Batu makin tinggi dan sempit", "Combo dan rekor skor"],
      storage: ["classicGame.lompatBatuNeon.*"],
      record: lompatRecord
    },
    {
      id: "kelereng-neon", num: "34", title: "Kelereng Neon", folder: "kelereng-neon/",
      category: "Klasik", genre: "Fisika kelereng", accent: "#5ee7ff",
      desc: "Bidik dan tembak kelereng untuk menjatuhkan semua kelereng target keluar dari ring.",
      tags: ["KELERENG", "FISIKA", "BIDIK"],
      controls: "Tarik dan lepas untuk menembak; panah putar bidikan dan tahan Space; P pause.",
      features: ["Fisika tumbukan kelereng", "Level dengan target bertambah", "Jatah tembakan dan skor"],
      storage: ["classicGame.kelerengNeon.*"],
      record: kelerengRecord
    },
    {
      id: "sudoku-neon", num: "35", title: "Sudoku Neon", folder: "sudoku-neon/",
      category: "Puzzle", genre: "Puzzle logika", accent: "#5ee7ff",
      desc: "Isi papan Sudoku 9×9 dengan catatan, hint, dan tiga tingkat kesulitan.",
      tags: ["SUDOKU", "CATATAN", "HINT"],
      controls: "Panah pindah sel, 1–9 isi, N catatan, Backspace hapus, H hint; numpad layar di HP.",
      features: ["Generator puzzle solusi unik", "Mode catatan dan tiga hint", "Timer dan rekor waktu"],
      storage: ["classicGame.sudokuNeon.*"],
      record: sudokuRecord
    }
  ];

  const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game]));
  const ORDER = new Map(GAMES.map((game, index) => [game.id, index]));
  const CATEGORY_ORDER = Object.fromEntries(CATEGORIES.map((category, index) => [category.id, index]));

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const state = {
    query: "",
    view: "all",
    category: "all",
    sort: "collection"
  };

  let playsData = {};
  let lastData = {};
  let favorites = new Set();
  let continueGameId = null;
  let modalId = null;
  let lastFocus = null;
  let toastTimer = null;
  let hasRendered = false;

  // ---------------------------------------------------------------------------
  // Elemen
  // ---------------------------------------------------------------------------

  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");
  const resultCount = document.getElementById("resultCount");
  const activeFilter = document.getElementById("activeFilter");
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  const favToggle = document.getElementById("favToggle");
  const catNav = document.getElementById("catNav");
  const navAllCount = document.getElementById("navAllCount");
  const navFavCount = document.getElementById("navFavCount");
  const navPlayedCount = document.getElementById("navPlayedCount");
  const statGames = document.getElementById("statGames");
  const statRecords = document.getElementById("statRecords");
  const statPlays = document.getElementById("statPlays");
  const statPlayedNote = document.getElementById("statPlayedNote");
  const statStorage = document.getElementById("statStorage");
  const statStorageNote = document.getElementById("statStorageNote");
  const storageSize = document.getElementById("storageSize");
  const storageBar = document.getElementById("storageBar");
  const clock = document.getElementById("clock");
  const continueCard = document.getElementById("continueCard");
  const continueMeta = document.getElementById("continueMeta");
  const continueTitle = document.getElementById("continueTitle");
  const continueText = document.getElementById("continueText");
  const continuePlay = document.getElementById("continuePlay");
  const resetDashboard = document.getElementById("resetDashboard");
  const clearFilters = document.getElementById("clearFilters");
  const toast = document.getElementById("toast");

  const modal = document.getElementById("modal");
  const modalCard = modal.querySelector(".modal-card");
  const modalClose = modal.querySelector(".modal-close");
  const modalNum = document.getElementById("modalNum");
  const modalMeta = document.getElementById("modalMeta");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const modalRecord = document.getElementById("modalRecord");
  const modalControls = document.getElementById("modalControls");
  const modalFeatures = document.getElementById("modalFeatures");
  const modalStorage = document.getElementById("modalStorage");
  const modalSession = document.getElementById("modalSession");
  const modalFav = document.getElementById("modalFav");
  const modalPlay = document.getElementById("modalPlay");

  // ---------------------------------------------------------------------------
  // Data dashboard
  // ---------------------------------------------------------------------------

  function sanitizeMap(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!GAME_BY_ID[key]) continue;
      const number = Number(entry);
      if (Number.isFinite(number) && number > 0) clean[key] = number;
    }
    return clean;
  }

  function refreshData() {
    playsData = sanitizeMap(readJSON(DASH_KEYS.plays, {}));
    lastData = sanitizeMap(readJSON(DASH_KEYS.last, {}));
    const storedFavorites = readJSON(DASH_KEYS.favorites, []);
    favorites = new Set(
      (Array.isArray(storedFavorites) ? storedFavorites : [])
        .filter((id) => typeof id === "string" && GAME_BY_ID[id])
    );
  }

  function recordPlay(id) {
    if (!GAME_BY_ID[id]) return;
    const now = Date.now();
    const plays = { ...playsData, [id]: (playsData[id] || 0) + 1 };
    const last = { ...lastData, [id]: now };
    writeJSON(DASH_KEYS.plays, plays);
    writeJSON(DASH_KEYS.last, last);
    write(DASH_KEYS.lastGame, id);
    playsData = plays;
    lastData = last;
  }

  function toggleFavorite(id) {
    if (!GAME_BY_ID[id]) return;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    writeJSON(DASH_KEYS.favorites, [...favorites]);
    render();
    if (modalId === id) updateModalFavorite();
    showToast(favorites.has(id) ? "DITAMBAHKAN KE FAVORIT" : "DIHAPUS DARI FAVORIT");
  }

  // ---------------------------------------------------------------------------
  // Filter dan render
  // ---------------------------------------------------------------------------

  function filteredGames() {
    const query = state.query.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (state.view === "favorites" && !favorites.has(game.id)) return false;
      if (state.view === "played" && !(playsData[game.id] > 0)) return false;
      if (state.category !== "all" && game.category !== state.category) return false;
      if (!query) return true;
      const haystack = `${game.title} ${game.genre} ${game.category} ${game.desc} ${game.tags.join(" ")}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  function sortedGames(list) {
    const sorted = [...list];
    if (state.sort === "plays") {
      sorted.sort((a, b) => (playsData[b.id] || 0) - (playsData[a.id] || 0) || ORDER.get(a.id) - ORDER.get(b.id));
    } else if (state.sort === "last") {
      sorted.sort((a, b) => (lastData[b.id] || 0) - (lastData[a.id] || 0) || ORDER.get(a.id) - ORDER.get(b.id));
    } else if (state.sort === "az") {
      sorted.sort((a, b) => a.title.localeCompare(b.title, "id") || ORDER.get(a.id) - ORDER.get(b.id));
    } else if (state.sort === "category") {
      sorted.sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] || ORDER.get(a.id) - ORDER.get(b.id));
    } else {
      sorted.sort((a, b) => ORDER.get(a.id) - ORDER.get(b.id));
    }
    return sorted;
  }

  function sessionText(id) {
    const count = playsData[id] || 0;
    if (!count) return "Belum dimainkan";
    return `${count}× · ${relTime(lastData[id])}`;
  }

  function cardHTML(game, index) {
    const record = game.record();
    const isFavorite = favorites.has(game.id);
    const delay = Math.min(index * 18, 220);
    return `
      <article class="game" style="--c:${game.accent};animation-delay:${delay}ms" data-id="${game.id}">
        <div class="game-top">
          <span class="game-num">${game.num}</span>
          <div class="game-badges">
            <span class="cat-chip">${esc(game.category)}</span>
            <button type="button" class="fav ${isFavorite ? "active" : ""}" data-fav="${game.id}"
              aria-pressed="${isFavorite}" aria-label="${isFavorite ? "Hapus dari favorit" : "Tambah ke favorit"} ${esc(game.title)}">
              ${isFavorite ? "★" : "☆"}
            </button>
          </div>
        </div>
        <h3>${esc(game.title)}</h3>
        <p class="game-desc">${esc(game.desc)}</p>
        <div class="tags">${game.tags.slice(0, 3).map((tag) => `<span class="tag">${esc(tag)}</span>`).join("")}</div>
        <div class="record">
          <span>${record ? esc(record.label) : "REKOR"}</span>
          <b class="${record ? "" : "is-empty"}">${record ? esc(record.value) : "Belum ada rekor"}</b>
        </div>
        <div class="game-foot">
          <span class="session">${esc(sessionText(game.id))}</span>
          <div class="game-actions">
            <button type="button" class="detail-btn" data-detail="${game.id}">DETAIL</button>
            <a class="play-link" data-play="${game.id}" href="${game.folder}index.html">MAIN <span>→</span></a>
          </div>
        </div>
      </article>
    `;
  }

  function activeFilterText() {
    const parts = [];
    if (state.view === "favorites") parts.push("Favorit");
    if (state.view === "played") parts.push("Pernah dimainkan");
    if (state.category !== "all") parts.push(state.category);
    if (state.query.trim()) parts.push(`“${state.query.trim()}”`);
    return parts.length ? `· ${parts.join(" · ")}` : "· Semua game";
  }

  function render() {
    const list = sortedGames(filteredGames());
    grid.innerHTML = list.map(cardHTML).join("");
    grid.hidden = list.length === 0;
    empty.hidden = list.length > 0;
    resultCount.textContent = list.length;
    activeFilter.textContent = activeFilterText();

    navAllCount.textContent = GAMES.length;
    navFavCount.textContent = favorites.size;
    navPlayedCount.textContent = GAMES.filter((game) => (playsData[game.id] || 0) > 0).length;

    document.querySelectorAll(".nav-btn").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === state.view);
    });
    document.querySelectorAll(".cat-btn").forEach((button) => {
      button.classList.toggle("active", button.dataset.cat === state.category);
    });
    favToggle.classList.toggle("active", state.view === "favorites");
    favToggle.setAttribute("aria-pressed", String(state.view === "favorites"));
    favToggle.innerHTML = `${state.view === "favorites" ? "★" : "☆"} <span>Favorit</span>`;

    updateStats();
    updateContinue();
    if (hasRendered) document.body.classList.add("no-card-anim");
    hasRendered = true;
  }

  function updateStats() {
    const records = GAMES.filter((game) => game.record() !== null).length;
    const totalPlays = GAMES.reduce((sum, game) => sum + (playsData[game.id] || 0), 0);
    const playedGames = GAMES.filter((game) => (playsData[game.id] || 0) > 0).length;
    const storage = storageStats();

    statGames.textContent = GAMES.length;
    statRecords.textContent = records;
    statPlays.textContent = fmtNum(totalPlays);
    statPlayedNote.textContent = `${playedGames} game pernah dimainkan`;

    const sizeText = storage.bytes >= 1024 * 1024
      ? `${(storage.bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(storage.bytes / 1024).toFixed(1)} KB`;
    statStorage.textContent = sizeText;
    statStorageNote.textContent = `${storage.keys} kunci lokal`;
    storageSize.textContent = sizeText;
    storageBar.style.width = `${Math.min(100, Math.max(1.5, (storage.bytes / STORAGE_QUOTA) * 100))}%`;
  }

  function updateContinue() {
    let game = null;
    const storedLast = read(DASH_KEYS.lastGame);
    if (storedLast && GAME_BY_ID[storedLast]) game = GAME_BY_ID[storedLast];
    if (!game) {
      const newest = Object.entries(lastData).sort((a, b) => b[1] - a[1])[0];
      if (newest && GAME_BY_ID[newest[0]]) game = GAME_BY_ID[newest[0]];
    }
    if (!game) {
      continueCard.hidden = true;
      continueGameId = null;
      return;
    }
    continueGameId = game.id;
    continueCard.hidden = false;
    continueCard.style.setProperty("--c", game.accent);
    continueMeta.textContent = `${game.category} · ${game.genre}`;
    continueTitle.textContent = game.title;
    const count = playsData[game.id] || 0;
    continueText.textContent = `Terakhir dimainkan ${relTime(lastData[game.id])} · ${count} sesi`;
    continuePlay.href = `${game.folder}index.html`;
    continuePlay.dataset.play = game.id;
  }

  function buildCategories() {
    catNav.innerHTML = CATEGORIES.map((category) => {
      const count = category.id === "all"
        ? GAMES.length
        : GAMES.filter((game) => game.category === category.id).length;
      return `
        <button type="button" class="cat-btn ${category.id === state.category ? "active" : ""}" data-cat="${category.id}">
          <span>${category.label}</span><b>${count}</b>
        </button>
      `;
    }).join("");
  }

  // ---------------------------------------------------------------------------
  // Modal detail
  // ---------------------------------------------------------------------------

  function updateModalFavorite() {
    if (!modalId) return;
    const active = favorites.has(modalId);
    modalFav.classList.toggle("active", active);
    modalFav.textContent = active ? "★ FAVORIT" : "☆ FAVORIT";
    modalFav.setAttribute("aria-pressed", String(active));
  }

  function openDetail(id) {
    const game = GAME_BY_ID[id];
    if (!game) return;
    modalId = id;
    lastFocus = document.activeElement;
    const record = game.record();
    const count = playsData[id] || 0;

    modalCard.style.setProperty("--c", game.accent);
    modalNum.textContent = game.num;
    modalMeta.textContent = `${game.category} · ${game.genre}`;
    modalTitle.textContent = game.title;
    modalDesc.textContent = game.desc;
    modalRecord.innerHTML = record
      ? `<span>${esc(record.label)}</span><b>${esc(record.value)}</b>`
      : '<span>REKOR</span><b class="is-empty">Belum ada rekor</b>';
    modalControls.textContent = game.controls;
    modalFeatures.innerHTML = game.features.map((feature) => `<li>${esc(feature)}</li>`).join("");
    modalStorage.innerHTML = game.storage.map((key) => `<code class="key-chip">${esc(key)}</code>`).join("");
    modalSession.textContent = count
      ? `${count} sesi · terakhir dimainkan ${relTime(lastData[id])}`
      : "Belum pernah dimainkan dari dashboard.";
    modalPlay.href = `${game.folder}index.html`;
    modalPlay.dataset.play = id;
    updateModalFavorite();

    modal.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => {
      modal.classList.add("open");
      modalClose.focus({ preventScroll: true });
    });
  }

  function closeDetail() {
    if (!modalId) return;
    modalId = null;
    modal.classList.remove("open");
    document.body.classList.remove("modal-open");
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
    }
    setTimeout(() => {
      if (!modalId) modal.hidden = true;
    }, 220);
  }

  // ---------------------------------------------------------------------------
  // Toast dan jam
  // ---------------------------------------------------------------------------

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1600);
  }

  function tickClock() {
    clock.textContent = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }

  // ---------------------------------------------------------------------------
  // Event
  // ---------------------------------------------------------------------------

  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    render();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    render();
  });

  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      state.category = "all";
      render();
    });
  });

  catNav.addEventListener("click", (event) => {
    const button = event.target.closest(".cat-btn");
    if (!button) return;
    state.category = button.dataset.cat;
    render();
  });

  favToggle.addEventListener("click", () => {
    state.view = state.view === "favorites" ? "all" : "favorites";
    state.category = "all";
    render();
  });

  grid.addEventListener("click", (event) => {
    const favorite = event.target.closest("[data-fav]");
    if (favorite) {
      toggleFavorite(favorite.dataset.fav);
      return;
    }
    const detail = event.target.closest("[data-detail]");
    if (detail) {
      openDetail(detail.dataset.detail);
      return;
    }
    const play = event.target.closest("[data-play]");
    if (play) recordPlay(play.dataset.play);
  });

  continuePlay.addEventListener("click", () => {
    if (continueGameId) recordPlay(continueGameId);
  });

  modalPlay.addEventListener("click", () => {
    if (modalId) recordPlay(modalId);
  });

  modalFav.addEventListener("click", () => {
    if (modalId) toggleFavorite(modalId);
  });

  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) closeDetail();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalId) closeDetail();
  });

  resetDashboard.addEventListener("click", () => {
    if (!window.confirm("Reset favorit, jumlah sesi, dan riwayat main di dashboard? Rekor game tidak dihapus.")) return;
    Object.values(DASH_KEYS).forEach(remove);
    refreshData();
    render();
    showToast("DATA DASHBOARD DIRESET");
  });

  clearFilters.addEventListener("click", () => {
    state.query = "";
    state.view = "all";
    state.category = "all";
    searchInput.value = "";
    render();
  });

  let firstPageShow = true;
  window.addEventListener("pageshow", () => {
    if (firstPageShow) {
      firstPageShow = false;
      return;
    }
    refreshData();
    render();
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshData();
      render();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key && event.key.startsWith("classicGame.dashboard")) {
      refreshData();
      render();
    }
  });

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  buildCategories();
  refreshData();
  render();
  tickClock();
  setInterval(tickClock, 30000);
})();
