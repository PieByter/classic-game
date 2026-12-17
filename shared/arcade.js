/* Shared helper untuk game-game Classic Game. Tanpa dependensi. */
(() => {
  "use strict";

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const now = () => performance.now();

  function storeGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return raw;
    } catch {
      return fallback;
    }
  }

  function storeSet(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* penyimpanan opsional */ }
  }

  function num(key, fallback = 0) {
    const value = Number(storeGet(key, fallback));
    return Number.isFinite(value) ? value : fallback;
  }

  function flag(key) {
    return storeGet(key, "0") === "1";
  }

  class AudioKit {
    constructor(key) {
      this.key = key;
      this.ctx = null;
      this.muted = flag(key);
      this.master = 0.05;
    }

    ensure() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    setMuted(value) {
      this.muted = Boolean(value);
      storeSet(this.key, this.muted ? "1" : "0");
      return this.muted;
    }

    toggle() { return this.setMuted(!this.muted); }

    tone(freq, duration = 0.1, type = "sine", volume = 0.03, delay = 0) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
      } catch { /* audio opsional */ }
    }

    sweep(from, to, duration = 0.3, type = "sawtooth", volume = 0.03) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const start = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
      } catch { /* audio opsional */ }
    }

    noise(duration = 0.2, volume = 0.03, filterFreq = 800) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const length = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = filterFreq;
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start();
      } catch { /* audio opsional */ }
    }
  }

  function createShell(config) {
    const gameId = config.game || "game";
    const accent = config.accent || "#5ee7ff";
    document.documentElement.style.setProperty("--accent", accent);

    const root = document.createElement("div");
    root.className = "arcade-shell";
    root.innerHTML = `
      <header class="arcade-hud">
        <div class="arcade-brand">${config.brand || config.title || "CLASSIC GAME"}</div>
        <div class="arcade-stats"></div>
        <div class="arcade-actions">
          <button class="arcade-icon" type="button" data-role="pause" aria-label="Pause">⏸</button>
          <button class="arcade-icon" type="button" data-role="sound" aria-label="Nyalakan atau matikan suara">🔊</button>
        </div>
      </header>
      <main class="arcade-stage">
        <canvas class="arcade-canvas"></canvas>
        <div class="arcade-vignette"></div>
        <div class="arcade-ui"></div>
        <div class="arcade-toast"></div>
        <div class="arcade-overlay">
          <div class="arcade-panel">
            <p class="arcade-eyebrow"></p>
            <h1></h1>
            <p class="arcade-text"></p>
            <button class="arcade-start" type="button"></button>
            <p class="arcade-hint">${config.hint || ""}</p>
          </div>
        </div>
      </main>
      <footer class="arcade-footer">
        <span>${config.footer || (config.title + " · CLASSIC GAME")}</span>
        <span class="arcade-status">${config.status || "SIAP"}</span>
      </footer>
    `;
    document.body.appendChild(root);

    const stage = root.querySelector(".arcade-stage");
    const canvas = root.querySelector(".arcade-canvas");
    const ui = root.querySelector(".arcade-ui");
    const overlay = root.querySelector(".arcade-overlay");
    const eyebrow = root.querySelector(".arcade-eyebrow");
    const titleEl = root.querySelector(".arcade-panel h1");
    const textEl = root.querySelector(".arcade-text");
    const startBtn = root.querySelector(".arcade-start");
    const hintEl = root.querySelector(".arcade-hint");
    const toastEl = root.querySelector(".arcade-toast");
    const statsEl = root.querySelector(".arcade-stats");
    const pauseBtn = root.querySelector('[data-role="pause"]');
    const soundBtn = root.querySelector('[data-role="sound"]');
    const statusEl = root.querySelector(".arcade-status");

    const audio = new AudioKit(`classicGame.${gameId}.muted`);
    const statEls = new Map();
    for (const stat of config.stats || []) {
      const el = document.createElement("div");
      el.className = `arcade-stat ${stat.className || ""}`.trim();
      el.innerHTML = `<span>${stat.label}</span><strong>${stat.value ?? "0"}</strong>${stat.bar ? '<div class="arcade-stat-bar"><i></i></div>' : ""}`;
      statsEl.appendChild(el);
      statEls.set(stat.key, el);
    }

    let toastTimer = null;
    let overlayOnClick = null;
    let overlayMode = "start";

    function setStat(key, value, options = {}) {
      const el = statEls.get(key);
      if (!el) return;
      const strong = el.querySelector("strong");
      if (strong) strong.textContent = String(value);
      el.classList.toggle("urgent", Boolean(options.urgent));
      if (options.bar !== undefined) {
        const bar = el.querySelector(".arcade-stat-bar i");
        if (bar) bar.style.width = `${clamp(options.bar, 0, 100)}%`;
      }
    }

    function setStats(values) {
      for (const [key, value] of Object.entries(values)) setStat(key, value);
    }

    function showOverlay(options = {}) {
      overlayMode = options.mode || "custom";
      overlayOnClick = options.onClick || null;
      eyebrow.textContent = options.eyebrow || "";
      titleEl.textContent = options.title || "";
      textEl.textContent = options.text || "";
      startBtn.textContent = options.button || "MULAI";
      if (options.hint !== undefined) hintEl.innerHTML = options.hint;
      overlay.classList.remove("hidden");
      startBtn.blur();
    }

    function hideOverlay() {
      overlay.classList.add("hidden");
      overlayOnClick = null;
    }

    function setStatus(text) { statusEl.textContent = text; }
    function setHint(html) { hintEl.innerHTML = html; }

    function toast(message, duration = 1500) {
      toastEl.textContent = message;
      toastEl.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove("show"), duration);
    }

    function updateSoundIcon() {
      soundBtn.textContent = audio.muted ? "🔇" : "🔊";
      soundBtn.title = audio.muted ? "Nyalakan suara" : "Matikan suara";
    }

    function primaryAction() {
      if (overlay.classList.contains("hidden")) return;
      const callback = overlayOnClick;
      hideOverlay();
      if (callback) callback();
      startBtn.blur();
    }

    startBtn.addEventListener("click", primaryAction);
    pauseBtn.addEventListener("click", () => {
      if (config.onTogglePause) config.onTogglePause("button");
      pauseBtn.blur();
    });
    soundBtn.addEventListener("click", () => {
      audio.toggle();
      updateSoundIcon();
      if (!audio.muted) {
        audio.ensure();
        audio.tone(660, 0.07, "sine", 0.025);
      }
      if (config.onSoundChange) config.onSoundChange(!audio.muted);
      soundBtn.blur();
    });

    window.addEventListener("keydown", (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
      if (event.code === "KeyP" || event.code === "Escape") {
        event.preventDefault();
        if (config.onTogglePause) config.onTogglePause("key");
      } else if (event.code === "KeyM") {
        event.preventDefault();
        audio.toggle();
        updateSoundIcon();
      } else if ((event.code === "Space" || event.code === "Enter") && !overlay.classList.contains("hidden")) {
        event.preventDefault();
        primaryAction();
      }
    });

    window.addEventListener("blur", () => {
      if (config.onBlur) config.onBlur();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && config.onBlur) config.onBlur();
    });

    function resizeCanvas2D(onResize) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (onResize) onResize(width, height, dpr);
      return { width, height, dpr };
    }

    const shell = {
      root, stage, canvas, ui, overlay, startBtn, audio,
      setStat, setStats, showOverlay, hideOverlay, setStatus, setHint, toast,
      updateSoundIcon, resizeCanvas2D,
      get overlayVisible() { return !overlay.classList.contains("hidden"); },
      get overlayMode() { return overlayMode; }
    };

    updateSoundIcon();
    if (config.onReady) config.onReady(shell);
    return shell;
  }

  function attachSwipe(element, onSwipe) {
    let startX = 0;
    let startY = 0;
    let active = false;
    let pointerId = null;

    function finish(event, cancelled) {
      if (!active || event.pointerId !== pointerId) return;
      active = false;
      pointerId = null;
      if (cancelled) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.hypot(dx, dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? "right" : "left");
      else onSwipe(dy > 0 ? "down" : "up");
    }

    // Jangan memakai setPointerCapture di sini: capture pada elemen induk
    // membatalkan event click tombol (mis. tombol MULAI di overlay).
    element.addEventListener("pointerdown", (event) => {
      if (active || (event.pointerType === "mouse" && event.button !== 0)) return;
      active = true;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
    });

    window.addEventListener("pointerup", (event) => finish(event, false));
    window.addEventListener("pointercancel", (event) => finish(event, true));
  }

  function createJoystick(parent, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "arcade-joystick";
    wrap.innerHTML = '<div class="arcade-joystick-base"><div class="arcade-joystick-knob"></div></div>';
    parent.appendChild(wrap);
    const knob = wrap.querySelector(".arcade-joystick-knob");
    const state = { x: 0, y: 0, active: false, pointerId: null };

    function update(event) {
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const limit = rect.width * 0.33;
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > limit) {
        dx = (dx / len) * limit;
        dy = (dy / len) * limit;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      state.x = dx / limit;
      state.y = -dy / limit;
      if (onChange) onChange(state);
    }

    wrap.addEventListener("pointerdown", (event) => {
      state.active = true;
      state.pointerId = event.pointerId;
      wrap.setPointerCapture(event.pointerId);
      update(event);
      event.preventDefault();
    });
    wrap.addEventListener("pointermove", (event) => {
      if (!state.active || event.pointerId !== state.pointerId) return;
      update(event);
      event.preventDefault();
    });
    const end = (event) => {
      if (event.pointerId !== state.pointerId) return;
      state.active = false;
      state.pointerId = null;
      state.x = 0;
      state.y = 0;
      knob.style.transform = "translate(0px, 0px)";
      if (onChange) onChange(state);
    };
    wrap.addEventListener("pointerup", end);
    wrap.addEventListener("pointercancel", end);
    wrap.addEventListener("lostpointercapture", end);

    return { element: wrap, state, reset: () => end({ pointerId: state.pointerId }) };
  }

  window.Arcade = {
    clamp, lerp, rand, randInt, dist, now, storeGet, storeSet, num, flag,
    AudioKit, createShell, attachSwipe, createJoystick
  };
})();
