(() => {
  "use strict";

  const { clamp, num, storeSet } = Arcade;

  const DAY_LENGTH = 180;
  const BEST_KEY = "classicGame.warungTycoon.bestProfit";

  const ICONS = {
    nasi: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="24" cy="31" r="12"/><path d="M15 28c2-8 5-11 9-11s7 3 9 11"/><path d="M20 23l2 3M28 22l-2 3"/></svg>',
    mie: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 26h28l-3 9a7 7 0 0 1-7 5H20a7 7 0 0 1-7-5Z"/><path d="M14 26c3-7 7-7 10 0s7 7 10 0"/><path d="M17 11l2 10M29 9l-2 12"/></svg>',
    sate: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 8v32M24 8v32M34 8v32"/><rect x="11" y="13" width="6" height="5" rx="1"/><rect x="21" y="21" width="6" height="5" rx="1"/><rect x="31" y="16" width="6" height="5" rx="1"/><rect x="21" y="31" width="6" height="5" rx="1"/></svg>',
    teh: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M16 9h16l-2 29H18Z"/><path d="M20 16h9v7h-9zM19 27h4v6h-4z"/><path d="M34 11l4-6"/></svg>',
    premium: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 13v27M24 13v27M34 13v27"/><rect x="11" y="18" width="6" height="5" rx="1"/><rect x="21" y="25" width="6" height="5" rx="1"/><rect x="31" y="20" width="6" height="5" rx="1"/><path d="M15 8l3-4 2 3 2-3 2 3 2-3 3 4Z"/></svg>'
  };

  const MENUS = [
    { id: "nasi", name: "NASI GORENG", price: 25, cost: 10, prep: 3, color: "#ffd166", icon: ICONS.nasi },
    { id: "mie", name: "MIE GORENG", price: 22, cost: 9, prep: 3, color: "#ff8c42", icon: ICONS.mie },
    { id: "sate", name: "SATE", price: 30, cost: 12, prep: 3, color: "#ff5c6c", icon: ICONS.sate },
    { id: "teh", name: "ES TEH", price: 10, cost: 3, prep: 1.5, color: "#4fffb0", icon: ICONS.teh },
    { id: "premium", name: "SATE PREMIUM", price: 45, cost: 18, prep: 3, color: "#b388ff", icon: ICONS.premium, premium: true }
  ];
  const MENU_BY_ID = Object.fromEntries(MENUS.map((menu) => [menu.id, menu]));
  const UPGRADES = [
    { id: "table", name: "MEJA TAMBAHAN", desc: "Kapasitas pelanggan +1 (maksimal 4).", price: 100 },
    { id: "cooker", name: "ALAT MASAK CEPAT", desc: "Waktu memasak turun dari 3 detik menjadi 2 detik.", price: 150 },
    { id: "premium", name: "MENU PREMIUM", desc: "Membuka Sate Premium dengan harga Rp45.", price: 200 }
  ];

  const AVATAR = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="24" cy="17" r="7"/><path d="M10 40c2-9 7-13 14-13s12 4 14 13"/></svg>';

  let shell;
  let state = "menu";
  let day = 1;
  let money = 50;
  let stock = { nasi: 8, mie: 8, sate: 8, teh: 8, premium: 0 };
  let upgrades = { table: 0, cooker: 0, premium: 0 };
  let bestProfit = num(BEST_KEY, 0);

  let dayTime = 0;
  let spawnTimer = 0;
  let nextId = 1;
  let selectedId = null;
  let customers = [];
  let dayRevenue = 0;
  let dayTips = 0;
  let dayIngredient = 0;
  let dayServed = 0;
  let dayLost = 0;
  let lastTimeText = "";
  let last = performance.now();

  let customersEl;
  let menuList;
  let headSub;
  let closeBtn;
  let dayBadge;
  let shopEl;
  let menuRefs = new Map();
  let panelFoot;

  shell = Arcade.createShell({
    game: "warungTycoon",
    brand: "WARUNG<span>TYCOON</span>",
    title: "WARUNG TYCOON",
    footer: "WARUNG TYCOON · MANAJEMEN / 18",
    accent: "#ff8c42",
    status: "SIAP",
    hint: "klik pelanggan → pilih menu → klik pelanggan lagi untuk menyajikan · <kbd>P</kbd> pause",
    stats: [
      { key: "money", label: "UANG", value: "Rp50" },
      { key: "time", label: "WAKTU", value: "3:00", className: "accent-cyan" },
      { key: "profit", label: "LABA", value: "Rp0", className: "accent-mint" },
      { key: "served", label: "DILAYANI", value: "0" }
    ],
    onTogglePause: togglePause,
    onBlur: autoPause
  });

  // UI warung ------------------------------------------------------------------
  const wrap = document.createElement("div");
  wrap.className = "wt-wrap";
  wrap.innerHTML = `
    <div class="wt-scene">
      <div class="wt-lamp l1"></div>
      <div class="wt-lamp l2"></div>
      <div class="wt-lamp l3"></div>
      <div class="wt-counter" aria-hidden="true"></div>
      <div class="wt-customers"></div>
    </div>
    <aside class="wt-menu-panel">
      <p class="wt-panel-head">MENU WARUNG<span class="wt-head-sub"></span></p>
      <div class="wt-menu-list"></div>
      <p class="wt-panel-foot">REKOR LABA<b>Rp0</b></p>
    </aside>
    <div class="wt-bottom">
      <button type="button" class="wt-close">TUTUP WARUNG</button>
      <span class="wt-hint">klik pelanggan → pilih menu → klik pelanggan lagi untuk menyajikan</span>
    </div>
  `;
  shell.ui.appendChild(wrap);

  customersEl = wrap.querySelector(".wt-customers");
  menuList = wrap.querySelector(".wt-menu-list");
  headSub = wrap.querySelector(".wt-head-sub");
  closeBtn = wrap.querySelector(".wt-close");
  panelFoot = wrap.querySelector(".wt-panel-foot b");

  dayBadge = document.createElement("div");
  dayBadge.className = "wt-day";
  shell.ui.appendChild(dayBadge);

  shopEl = document.createElement("div");
  shopEl.className = "wt-shop";
  shopEl.hidden = true;

  // Overlay --------------------------------------------------------------------
  const panel = shell.overlay.querySelector(".arcade-panel");
  panel.classList.add("wt-panel");
  panel.insertBefore(shopEl, shell.startBtn);

  // Menu warung -----------------------------------------------------------------
  for (const menu of MENUS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wt-menu-item";
    button.dataset.menu = menu.id;
    button.style.setProperty("--c", menu.color);
    if (menu.premium) button.hidden = true;
    button.innerHTML = `
      <span class="wt-food">${menu.icon}</span>
      <span class="wt-meta"><b>${menu.name}</b><i></i></span>
      <span class="wt-plus">+</span>
    `;
    menuList.appendChild(button);
    menuRefs.set(menu.id, { button, stockEl: button.querySelector(".wt-meta i") });
  }

  menuList.addEventListener("click", (event) => {
    const button = event.target.closest(".wt-menu-item");
    if (button) tryCook(button.dataset.menu);
  });
  customersEl.addEventListener("click", (event) => {
    const card = event.target.closest(".wt-customer");
    if (card) clickCustomer(Number(card.dataset.id));
  });
  closeBtn.addEventListener("click", () => {
    if (state === "playing") endDay();
  });

  shopEl.addEventListener("click", (event) => {
    const buy = event.target.closest("[data-buy]");
    const upgrade = event.target.closest("[data-upgrade]");
    if (buy) buyStock(buy.dataset.buy);
    else if (upgrade) buyUpgrade(upgrade.dataset.upgrade);
  });

  // ---------------------------------------------------------------------------
  // HUD dan helper
  // ---------------------------------------------------------------------------

  function fmtClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }

  function capacity() {
    return 3 + upgrades.table;
  }

  function currentProfit() {
    return dayRevenue + dayTips - dayIngredient;
  }

  function updateHud() {
    shell.setStat("money", `Rp${money.toLocaleString("id-ID")}`);
    shell.setStat("profit", `Rp${currentProfit().toLocaleString("id-ID")}`);
    shell.setStat("served", dayServed);
  }

  function updateTimeHud(force = false) {
    const remaining = Math.max(0, DAY_LENGTH - dayTime);
    const text = fmtClock(remaining);
    if (force || text !== lastTimeText) {
      lastTimeText = text;
      shell.setStat("time", text, { urgent: remaining <= 30 });
    }
  }

  function updateMenus() {
    for (const menu of MENUS) {
      const ref = menuRefs.get(menu.id);
      if (!ref) continue;
      if (menu.premium) ref.button.hidden = !upgrades.premium;
      ref.stockEl.textContent = `Rp${menu.price} · stok ${stock[menu.id]}`;
      ref.button.classList.toggle("out", stock[menu.id] <= 0);
    }
    const menuCount = upgrades.premium ? 5 : 4;
    headSub.textContent = `MEJA ${capacity()}/4 · ${upgrades.cooker ? "ALAT CEPAT" : "ALAT STANDAR"} · ${menuCount} MENU`;
    if (panelFoot) panelFoot.textContent = `Rp${bestProfit.toLocaleString("id-ID")}`;
  }

  function updateBadge() {
    dayBadge.textContent = `HARI ${day} · MEJA ${capacity()}/4 · ${upgrades.cooker ? "ALAT CEPAT" : "ALAT STANDAR"}`;
  }

  function prepTime(menu) {
    return menu.prep * (upgrades.cooker ? 2 / 3 : 1);
  }

  // ---------------------------------------------------------------------------
  // Pelanggan
  // ---------------------------------------------------------------------------

  function spawnCustomer() {
    const available = MENUS.filter((menu) => stock[menu.id] > 0 && (!menu.premium || upgrades.premium));
    if (!available.length) return false;
    const active = customers.filter((customer) => !customer.leaving).length;
    const itemCount = active === 0 ? 1 : (Math.random() < 0.55 ? 1 : 2);
    const items = [];
    for (let i = 0; i < itemCount; i += 1) {
      const menu = available[Math.floor(Math.random() * available.length)];
      items.push({ menuId: menu.id, state: "pending", progress: 0, total: 0 });
    }
    const patience = 25 + Math.random() * 15;
    const customer = {
      id: nextId++,
      items,
      patience,
      patienceMax: patience,
      el: null,
      leaving: false
    };
    customers.push(customer);
    buildCustomerEl(customer);
    updateCustomerCard(customer);
    shell.audio.tone(660, 0.09, "sine", 0.022);
    return true;
  }

  function buildCustomerEl(customer) {
    const card = document.createElement("div");
    card.className = "wt-customer";
    card.dataset.id = String(customer.id);
    card.innerHTML = `
      <div class="wt-avatar">${AVATAR}</div>
      <div class="wt-body">
        <div class="wt-order">
          ${customer.items.map((item) => {
            const menu = MENU_BY_ID[item.menuId];
            return `<span class="wt-chip" data-menu="${menu.id}" style="--c:${menu.color}">${menu.icon}<b>${menu.name}</b></span>`;
          }).join("")}
        </div>
        <div class="wt-patience"><i></i></div>
        <div class="wt-card-foot"><span class="wt-state">MENUNGGU</span><span class="wt-timer"></span></div>
        <div class="wt-cook"><i></i></div>
      </div>
    `;
    customersEl.appendChild(card);
    customer.el = card;
    customer.bar = card.querySelector(".wt-patience i");
    customer.stateEl = card.querySelector(".wt-state");
    customer.timerEl = card.querySelector(".wt-timer");
    customer.cookBar = card.querySelector(".wt-cook i");
  }

  function updateCustomerCard(customer) {
    if (!customer.el) return;
    const fraction = clamp(customer.patience / customer.patienceMax, 0, 1);
    const ready = customer.items.every((item) => item.state === "ready");
    const cooking = customer.items.find((item) => item.state === "cooking");
    customer.el.classList.toggle("ready", ready);
    customer.el.classList.toggle("cooking", Boolean(cooking));
    customer.el.classList.toggle("low", fraction < 0.25);
    customer.el.classList.toggle("mid", fraction >= 0.25 && fraction < 0.55);
    customer.el.classList.toggle("selected", customer.id === selectedId);
    customer.bar.style.width = `${fraction * 100}%`;
    customer.timerEl.textContent = `${Math.ceil(customer.patience)}s`;
    if (cooking) {
      customer.stateEl.textContent = "DIMASAK";
      customer.cookBar.style.width = `${clamp(1 - cooking.progress / Math.max(0.01, cooking.total), 0, 1) * 100}%`;
    } else if (ready) {
      customer.stateEl.textContent = customer.id === selectedId ? "KLIK LAGI · SAJIKAN" : "SIAP DISAJIKAN";
      customer.cookBar.style.width = "0%";
    } else {
      customer.stateEl.textContent = "MENUNGGU";
      customer.cookBar.style.width = "0%";
    }
  }

  function clickCustomer(id) {
    if (state !== "playing") return;
    const customer = customers.find((item) => item.id === id && !item.leaving);
    if (!customer) return;
    const ready = customer.items.every((item) => item.state === "ready");
    if (selectedId === id && ready) {
      serveCustomer(customer);
      return;
    }
    if (selectedId !== id) {
      selectedId = id;
      shell.audio.tone(760, 0.05, "sine", 0.018);
      maskSelection();
    }
    updateCustomerCard(customer);
  }

  function maskSelection() {
    for (const customer of customers) {
      if (customer.el) customer.el.classList.toggle("selected", customer.id === selectedId);
      if (!customer.leaving) updateCustomerCard(customer);
    }
  }

  function serveCustomer(customer) {
    const total = customer.items.reduce((sum, item) => sum + MENU_BY_ID[item.menuId].price, 0);
    const tip = Math.round(10 * clamp(customer.patience / customer.patienceMax, 0, 1));
    money += total + tip;
    dayRevenue += total;
    dayTips += tip;
    dayServed += 1;
    selectedId = null;
    customer.leaving = true;
    customer.el.classList.remove("selected");
    customer.el.classList.add("leaving");
    shell.audio.sweep(620, 1040, 0.25, "triangle", 0.03);
    shell.toast(`+Rp${total.toLocaleString("id-ID")}${tip > 0 ? ` · TIP Rp${tip}` : ""}`, 1300);
    setTimeout(() => {
      customer.el.remove();
      customers = customers.filter((item) => item !== customer);
    }, 340);
    updateHud();
    updateMenus();
  }

  function leaveCustomer(customer) {
    customer.leaving = true;
    dayLost += 1;
    if (selectedId === customer.id) selectedId = null;
    customer.el.classList.remove("selected");
    customer.el.classList.add("leaving");
    shell.audio.tone(220, 0.16, "sawtooth", 0.03);
    shell.toast("PELANGGAN PERGI · SABAR HABIS", 1300);
    setTimeout(() => {
      customer.el.remove();
      customers = customers.filter((item) => item !== customer);
    }, 340);
    updateHud();
  }

  // ---------------------------------------------------------------------------
  // Memasak
  // ---------------------------------------------------------------------------

  function tryCook(menuId) {
    if (state !== "playing") return;
    const customer = customers.find((item) => item.id === selectedId && !item.leaving);
    if (!customer) {
      shell.toast("PILIH PELANGGAN DULU", 1100);
      return;
    }
    if (customer.items.some((item) => item.state === "cooking")) {
      shell.toast("TUNGGU MASAKAN SELESAI", 1100);
      return;
    }
    const pending = customer.items.find((item) => item.menuId === menuId && item.state === "pending");
    if (!pending) {
      shell.toast("TIDAK ADA PESANAN ITU", 1100);
      return;
    }
    if (stock[menuId] <= 0) {
      shell.toast(`${MENU_BY_ID[menuId].name} · STOK HABIS`, 1200);
      return;
    }
    const menu = MENU_BY_ID[menuId];
    stock[menuId] -= 1;
    dayIngredient += menu.cost;
    pending.state = "cooking";
    pending.total = prepTime(menu);
    pending.progress = pending.total;
    shell.audio.tone(520, 0.07, "triangle", 0.02);
    updateMenus();
    updateHud();
    updateCustomerCard(customer);
  }

  // ---------------------------------------------------------------------------
  // Hari, belanja, upgrade
  // ---------------------------------------------------------------------------

  function startDay() {
    state = "playing";
    dayTime = 0;
    spawnTimer = 1.2;
    selectedId = null;
    customers = [];
    customersEl.innerHTML = "";
    dayRevenue = 0;
    dayTips = 0;
    dayIngredient = 0;
    dayServed = 0;
    dayLost = 0;
    lastTimeText = "";
    shopEl.hidden = true;
    updateMenus();
    updateBadge();
    updateHud();
    updateTimeHud(true);
    shell.hideOverlay();
    shell.setStatus("BUKA");
    shell.audio.ensure();
    shell.toast(`HARI ${day} · BUKA WARUNG`, 1400);
  }

  function startNewSession() {
    day = 1;
    money = 50;
    stock = { nasi: 8, mie: 8, sate: 8, teh: 8, premium: 0 };
    upgrades = { table: 0, cooker: 0, premium: 0 };
    selectedId = null;
    customers = [];
    customersEl.innerHTML = "";
    shopEl.hidden = true;
    updateMenus();
    startDay();
  }

  function nextDay() {
    day += 1;
    startDay();
  }

  function endDay() {
    if (state !== "playing") return;
    state = "dayEnd";
    dayTime = DAY_LENGTH;
    updateTimeHud(true);
    updateHud();
    const profit = currentProfit();
    if (profit > bestProfit) {
      bestProfit = profit;
      storeSet(BEST_KEY, bestProfit);
    }
    renderShop();
    shopEl.hidden = false;
    shell.setStatus("TUTUP");
    shell.audio.sweep(520, 1180, 0.4, "triangle", 0.03);
    shell.showOverlay({
      mode: "over",
      eyebrow: `HARI ${day} SELESAI`,
      title: "TUTUP WARUNG",
      text: `Laba hari ini Rp${profit.toLocaleString("id-ID")} · ${dayServed} dilayani · ${dayLost} pergi.\nRekor laba Rp${bestProfit.toLocaleString("id-ID")}. Belanja stok atau upgrade, lalu lanjut ke hari berikutnya.`,
      button: "HARI BERIKUTNYA",
      onClick: nextDay,
      hint: "Saldo uang terlihat di HUD atas · belanja stok +5 porsi · upgrade berlaku untuk hari berikutnya"
    });
  }

  function renderShop() {
    const profit = currentProfit();
    shopEl.innerHTML = `
      <div class="wt-summary">
        <div><span>PENDAPATAN</span><b>Rp${dayRevenue.toLocaleString("id-ID")}</b></div>
        <div><span>TIP</span><b>Rp${dayTips.toLocaleString("id-ID")}</b></div>
        <div><span>BAHAN</span><b>Rp${dayIngredient.toLocaleString("id-ID")}</b></div>
        <div><span>LABA</span><b>Rp${profit.toLocaleString("id-ID")}</b></div>
      </div>
      ${["nasi", "mie", "sate", "teh", "premium"].map((id) => {
        const menu = MENU_BY_ID[id];
        if (menu.premium && !upgrades.premium) return "";
        const price = menu.cost * 5;
        return `
          <div class="wt-shop-row">
            <div><b>${menu.name}</b><span>stok ${stock[id]} · Rp${price} / 5 porsi</span></div>
            <button type="button" class="wt-buy" data-buy="${id}" ${money < price ? "disabled" : ""}>+5</button>
          </div>
        `;
      }).join("")}
      <p class="wt-shop-label">TINGKATKAN WARUNG</p>
      <div class="wt-upgrades">
        ${UPGRADES.map((upgrade) => {
          const owned = Boolean(upgrades[upgrade.id]);
          return `
            <div class="wt-upgrade ${owned ? "owned" : ""}">
              <div><b>${upgrade.name}</b><small>${upgrade.desc}</small></div>
              <button type="button" data-upgrade="${upgrade.id}" ${owned || money < upgrade.price ? "disabled" : ""}>
                ${owned ? "DIMILIKI" : `Rp${upgrade.price}`}
              </button>
            </div>
          `;
        }).join("")}
      </div>
      <div class="wt-record">REKOR LABA HARIAN: <b>Rp${bestProfit.toLocaleString("id-ID")}</b> · SALDO Rp${money.toLocaleString("id-ID")}</div>
    `;
  }

  function buyStock(id) {
    const menu = MENU_BY_ID[id];
    const price = menu.cost * 5;
    if (money < price) {
      shell.toast("UANG TIDAK CUKUP", 1200);
      return;
    }
    money -= price;
    stock[id] += 5;
    updateMenus();
    updateHud();
    renderShop();
    shell.audio.tone(700, 0.05, "sine", 0.018);
    shell.toast(`+5 ${menu.name}`, 1000);
  }

  function buyUpgrade(id) {
    const upgrade = UPGRADES.find((item) => item.id === id);
    if (!upgrade || upgrades[id]) return;
    if (money < upgrade.price) {
      shell.toast("UANG TIDAK CUKUP", 1200);
      return;
    }
    money -= upgrade.price;
    upgrades[id] = 1;
    if (id === "premium") {
      stock.premium = Math.max(0, stock.premium);
    }
    updateMenus();
    updateHud();
    updateBadge();
    renderShop();
    shell.audio.sweep(560, 1040, 0.25, "triangle", 0.025);
    shell.toast(`${upgrade.name} · DIMILIKI`, 1200);
  }

  // ---------------------------------------------------------------------------
  // Alur pause dan menu
  // ---------------------------------------------------------------------------

  function showMenu() {
    state = "menu";
    day = 1;
    money = 50;
    stock = { nasi: 8, mie: 8, sate: 8, teh: 8, premium: 0 };
    upgrades = { table: 0, cooker: 0, premium: 0 };
    customers = [];
    customersEl.innerHTML = "";
    shopEl.hidden = true;
    dayTime = 0;
    dayRevenue = 0;
    dayTips = 0;
    dayIngredient = 0;
    dayServed = 0;
    dayLost = 0;
    selectedId = null;
    updateMenus();
    updateBadge();
    updateHud();
    updateTimeHud(true);
    shell.showOverlay({
      mode: "start",
      eyebrow: "MANAJEMEN / 18",
      title: "WARUNG TYCOON",
      text: `Kelola warung makan malam: pilih pelanggan, masak pesanannya, lalu sajikan sebelum sabar mereka habis. Belanja stok dan upgrade di akhir hari.\nRekor laba: Rp${bestProfit.toLocaleString("id-ID")}.`,
      button: "BUKA WARUNG",
      onClick: startNewSession
    });
    shell.setStatus("SIAP");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      shopEl.hidden = true;
      shell.showOverlay({
        mode: "pause",
        eyebrow: "PAUSE",
        title: "PAUSE",
        text: `Hari ${day} · uang Rp${money.toLocaleString("id-ID")} · ${dayServed} pelanggan dilayani. Tekan P atau Escape untuk melanjutkan.`,
        button: "LANJUT",
        onClick: resumeDay
      });
      shell.setStatus("PAUSE");
      return;
    }
    if (state === "paused") resumeDay();
  }

  function resumeDay() {
    if (state !== "paused") return;
    state = "playing";
    shopEl.hidden = true;
    shell.hideOverlay();
    shell.setStatus("BUKA");
  }

  function autoPause() {
    if (state === "playing") togglePause();
  }

  // ---------------------------------------------------------------------------
  // Update dan loop
  // ---------------------------------------------------------------------------

  function update(dt) {
    if (state !== "playing") return;

    dayTime += dt;
    if (dayTime >= DAY_LENGTH) {
      dayTime = DAY_LENGTH;
      updateTimeHud(true);
      endDay();
      return;
    }
    updateTimeHud();

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const active = customers.filter((customer) => !customer.leaving).length;
      if (active >= capacity()) {
        spawnTimer = 1.2;
      } else if (spawnCustomer()) {
        spawnTimer = Math.max(5.5, 10 - day * 0.4 - dayTime * 0.012) + Math.random() * 2;
      } else {
        spawnTimer = 2.5;
      }
    }

    for (const customer of [...customers]) {
      if (customer.leaving) continue;
      customer.patience -= dt;
      if (customer.patience <= 0) {
        leaveCustomer(customer);
        continue;
      }
      for (const item of customer.items) {
        if (item.state !== "cooking") continue;
        item.progress -= dt;
        if (item.progress <= 0) {
          item.progress = 0;
          item.state = "ready";
          shell.audio.tone(980, 0.06, "sine", 0.018);
        }
      }
      updateCustomerCard(customer);
    }
  }

  function loop(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // Input dan init
  // ---------------------------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (event.code === "KeyR" && (state === "playing" || state === "paused" || state === "dayEnd")) {
      event.preventDefault();
      if (window.confirm("Mulai ulang sesi warung dari hari 1?")) startNewSession();
    }
  });

  updateMenus();
  updateBadge();
  updateHud();
  updateTimeHud(true);
  showMenu();
  window.__warungDebug = () => ({
    state,
    day,
    money,
    stock: { ...stock },
    upgrades: { ...upgrades },
    dayTime: Math.round(dayTime),
    served: dayServed,
    lost: dayLost,
    selected: selectedId,
    customers: customers.filter((customer) => !customer.leaving).map((customer) => ({
      patience: Math.round(customer.patience),
      items: customer.items.map((item) => item.state)
    }))
  });
  window.__warungDebugEndDay = () => {
    if (state === "playing") endDay();
  };
  last = performance.now();
  requestAnimationFrame(loop);
})();
