/* ==========================================================================
   Mindful Pocket — Application State, Cashflow Engine & View Renderers
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "mindful_pocket_v1";
  const { MONTHS, MONTHS_SHORT, CURRENCIES, COLORWAYS } = window.MP_CONSTANTS;

  const now = new Date();
  const TODAY_ISO = toISO(now);

  let state = loadState();
  let ui = {
    view: "today", // setup | home | today | calendar | goals | savings | debt | envelopes | yearly | log | settings
    year: now.getFullYear(),
    month: now.getMonth(), // 0..11
    calYear: now.getFullYear(),
    calMonth: now.getMonth(),
    envMode: "actual", // actual | budgeted
    drawerOpen: false
  };

  /* -------------------- Utilities -------------------- */
  function toISO(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseISO(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function monthKey(y, m) {
    return `${y}-${String(m + 1).padStart(2, "0")}`;
  }

  function uid() {
    return Math.random().toString(36).slice(2, 10);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtMoney(val, showSign = false) {
    const num = Number(val) || 0;
    const abs = Math.abs(num);
    let formatted;
    try {
      formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: state.settings.currency || "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(abs);
    } catch {
      formatted = `$${abs.toFixed(2)}`;
    }
    if (num < 0) return `-${formatted}`;
    if (showSign && num > 0) return `+${formatted}`;
    return formatted;
  }

  function fmtHero(val) {
    const full = fmtMoney(val);
    const dotIdx = full.lastIndexOf(".");
    if (dotIdx === -1) return esc(full);
    return `${esc(full.slice(0, dotIdx))}<span class="cents">${esc(full.slice(dotIdx))}</span>`;
  }

  function fmtShortDate(iso) {
    if (iso === TODAY_ISO) return "Today";
    const tom = new Date(now);
    tom.setDate(now.getDate() + 1);
    if (iso === toISO(tom)) return "Tomorrow";
    const d = parseISO(iso);
    return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
  }

  function fmtLongDate(iso) {
    const d = parseISO(iso);
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric"
    });
  }

  const STORAGE_OK = (() => {
    try {
      const k = "__mp_test__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  })();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage access errors (e.g. content:// URIs)
    }
    const init = window.createInitialState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
    } catch {
      // ignore
    }
    return init;
  }

  const DEMO_MAX = 15;
  const DEMO_KEY = "mindful_pocket_demo_left";

  function getDemoLeft() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw !== null) return Math.max(0, parseInt(raw, 10) || 0);
    } catch {
      // ignore
    }
    return DEMO_MAX;
  }

  function updateDemoBanner() {
    const txt = document.getElementById("demo-banner-text");
    if (!txt) return;
    const left = getDemoLeft();
    txt.innerHTML =
      left > 0
        ? `Live demo — <strong>${left}</strong> of ${DEMO_MAX} free changes left`
        : `Live demo — <strong>0</strong> free changes left`;
  }

  function openDemoLimitModal() {
    const etsyHref = document.getElementById("demo-etsy-link")?.getAttribute("href") || "https://www.etsy.com/ca/listing/4639171124/adhd-budget-planner-app-browser-based";
    openModal(
      "Demo limit reached",
      `
      <p style="margin-top:0">You've used all <strong>${DEMO_MAX} free changes</strong> in this live demo.</p>
      <p class="muted">Get the full version on Etsy for unlimited changes, blank fresh start, offline desktop HTML, mobile installable app, and JSON backups.</p>
      <div class="modal-footer">
        <button type="button" class="btn" id="dl-close">Keep browsing</button>
        <a class="btn btn-primary" style="text-decoration:none" href="${esc(etsyHref)}" target="_blank" rel="noopener noreferrer">Get the full app on Etsy →</a>
      </div>
      `,
      (body) => {
        body.querySelector("#dl-close").addEventListener("click", closeModal);
      }
    );
  }

  function saveState() {
    const left = getDemoLeft();
    if (left <= 0) {
      state = loadState();
      openDemoLimitModal();
      return;
    }
    try {
      localStorage.setItem(DEMO_KEY, String(left - 1));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage access errors
    }
    updateDemoBanner();
  }

  function ensureMonth(y, m) {
    const k = monthKey(y, m);
    if (!state.months[k]) {
      const budgets = {};
      state.envelopes.forEach((e) => (budgets[e.id] = 0));
      const debtBudgets = {};
      state.debts.forEach((d) => (debtBudgets[d.id] = d.minPayment || 0));
      const savingsBudgets = {};
      state.funds.forEach((f) => (savingsBudgets[f.id] = 0));
      state.months[k] = {
        expectedIncome: 0,
        budgets,
        debtBudgets,
        savingsBudgets,
        transactions: [],
        notes: ""
      };
    }
    return state.months[k];
  }

  /* -------------------- Theme Engine -------------------- */
  function hexToHsl(hex) {
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function applyTheme() {
    const root = document.documentElement.style;
    const { colorway, customColor, nightMode } = state.settings;
    let palette;

    if (colorway === "custom" && customColor) {
      const [h, s] = hexToHsl(customColor);
      const sat = Math.min(48, Math.max(22, s));
      palette = {
        primary: customColor,
        primaryStrong: `hsl(${h}, ${Math.min(60, sat + 10)}%, 42%)`,
        bg: `hsl(${h}, ${sat}%, 97%)`,
        surfaceAlt: `hsl(${h}, ${sat}%, 92%)`,
        line: `hsl(${h}, ${sat}%, 85%)`,
        ink: `hsl(${h}, 22%, 18%)`,
        inkSoft: `hsl(${h}, 15%, 44%)`
      };
    } else {
      palette = COLORWAYS[colorway] || COLORWAYS.mint;
    }

    root.setProperty("--primary", palette.primary);
    root.setProperty("--primary-strong", palette.primaryStrong);

    if (nightMode) {
      const [h] = hexToHsl(palette.primary);
      root.setProperty("--bg", `hsl(${h}, 18%, 13%)`);
      root.setProperty("--surface", `hsl(${h}, 16%, 18%)`);
      root.setProperty("--surface-alt", `hsl(${h}, 18%, 23%)`);
      root.setProperty("--line", `hsl(${h}, 18%, 30%)`);
      root.setProperty("--ink", "#F2F4F3");
      root.setProperty("--ink-soft", "#A8B5B0");
      root.setProperty("--success-bg", "#1E2D24");
      root.setProperty("--warning-bg", "#332818");
      root.setProperty("--danger-bg", "#362026");
      root.setProperty("--info-bg", "#1D2834");
    } else {
      root.setProperty("--bg", palette.bg);
      root.setProperty("--surface", "#FFFFFF");
      root.setProperty("--surface-alt", palette.surfaceAlt);
      root.setProperty("--line", palette.line);
      root.setProperty("--ink", palette.ink);
      root.setProperty("--ink-soft", palette.inkSoft);
      root.setProperty("--success-bg", "#DFF3E4");
      root.setProperty("--warning-bg", "#FEF0D5");
      root.setProperty("--danger-bg", "#FDE4E8");
      root.setProperty("--info-bg", "#E1ECF8");
    }

    document.getElementById("sidebar-subtitle").textContent =
      `${state.settings.name || "Your"}'s money space`;
  }

  /* -------------------- Calendar Occurrence & Cashflow Engine -------------------- */
  function getOccurrencesForMonth(y, m) {
    const startOfMonth = new Date(y, m, 1);
    const endOfMonth = new Date(y, m + 1, 0);
    const out = [];

    for (const ev of state.calendarEvents) {
      const base = parseISO(ev.date);
      if (base > endOfMonth) continue;

      const pushIfValid = (d) => {
        if (d.getFullYear() !== y || d.getMonth() !== m) return;
        const iso = toISO(d);
        if (ev.excludedDates && ev.excludedDates.includes(iso)) return;
        out.push({
          ...ev,
          occDate: iso,
          isPaid: (ev.paidDates || []).includes(iso)
        });
      };

      if (!ev.repeat || ev.repeat === "none") {
        pushIfValid(base);
        continue;
      }

      if (ev.repeat === "monthly") {
        const targetDay = Math.min(base.getDate(), endOfMonth.getDate());
        const cand = new Date(y, m, targetDay);
        if (cand >= base) pushIfValid(cand);
      } else if (ev.repeat === "quarterly") {
        const diffMonths = (y - base.getFullYear()) * 12 + (m - base.getMonth());
        if (diffMonths >= 0 && diffMonths % 3 === 0) {
          const cand = new Date(y, m, Math.min(base.getDate(), endOfMonth.getDate()));
          pushIfValid(cand);
        }
      } else if (ev.repeat === "yearly") {
        if (m === base.getMonth() && y >= base.getFullYear()) {
          const cand = new Date(y, m, Math.min(base.getDate(), endOfMonth.getDate()));
          pushIfValid(cand);
        }
      } else {
        // daily, weekly, biweekly, semimonthly
        let cur = new Date(base);
        let guard = 0;
        while (cur <= endOfMonth && guard++ < 400) {
          if (cur >= startOfMonth) pushIfValid(cur);
          if (ev.repeat === "daily") cur.setDate(cur.getDate() + 1);
          else if (ev.repeat === "weekly") cur.setDate(cur.getDate() + 7);
          else if (ev.repeat === "biweekly") cur.setDate(cur.getDate() + 14);
          else if (ev.repeat === "semimonthly") cur.setDate(cur.getDate() + 15);
        }
      }
    }

    return out.sort((a, b) => a.occDate.localeCompare(b.occDate));
  }

  function getUpcomingOccurrences(limit = 6) {
    const list = [];
    for (let offset = 0; offset < 3; offset++) {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const occs = getOccurrencesForMonth(d.getFullYear(), d.getMonth());
      for (const o of occs) {
        if (o.occDate >= TODAY_ISO && !o.isPaid) list.push(o);
      }
    }
    return list.slice(0, limit);
  }

  function getMonthSummary(y, m, visited = new Set()) {
    const k = monthKey(y, m);
    if (visited.has(k)) return { income: 0, upcomingIncome: 0, envSpend: 0, debtSpend: 0, savingsSpend: 0, totalOut: 0, safeToSpend: 0, plannedOut: 0 };
    visited.add(k);

    const md = ensureMonth(y, m);
    const occs = getOccurrencesForMonth(y, m);

    let loggedIncome = 0;
    let envSpend = 0;
    let debtSpend = 0;
    let savingsSpend = 0;

    const envActuals = {};
    state.envelopes.forEach((e) => (envActuals[e.id] = 0));
    const debtActuals = {};
    state.debts.forEach((d) => (debtActuals[d.id] = 0));
    const savingsActuals = {};
    state.funds.forEach((f) => (savingsActuals[f.id] = 0));

    for (const tx of md.transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === "income") loggedIncome += amt;
      else if (tx.type === "envelope") {
        envSpend += amt;
        envActuals[tx.targetId] = (envActuals[tx.targetId] || 0) + amt;
      } else if (tx.type === "debt") {
        debtSpend += amt;
        debtActuals[tx.targetId] = (debtActuals[tx.targetId] || 0) + amt;
      } else if (tx.type === "savings") {
        savingsSpend += amt;
        savingsActuals[tx.targetId] = (savingsActuals[tx.targetId] || 0) + amt;
      }
    }

    // Calendar rules:
    // - Upcoming paydays count immediately toward Safe to spend (unless already logged on same date/amount)
    // - Scheduled bills/debt/savings count once due (<= TODAY_ISO) or ticked paid
    let upcomingIncome = 0;
    for (const oc of occs) {
      const amt = Number(oc.amount) || 0;
      if (!amt) continue;
      if (oc.mapKind === "income") {
        const alreadyLogged = md.transactions.some(
          (t) => t.type === "income" && t.date === oc.occDate && Math.abs(t.amount - amt) < 0.01
        );
        if (!alreadyLogged) {
          upcomingIncome += amt;
        }
      } else if (oc.mapKind && oc.mapKind !== "none") {
        const dueOrPaid = oc.occDate <= TODAY_ISO || oc.isPaid;
        if (dueOrPaid) {
          if (oc.mapKind === "envelope") {
            envSpend += amt;
            envActuals[oc.mapTargetId] = (envActuals[oc.mapTargetId] || 0) + amt;
          } else if (oc.mapKind === "debt") {
            debtSpend += amt;
            debtActuals[oc.mapTargetId] = (debtActuals[oc.mapTargetId] || 0) + amt;
          } else if (oc.mapKind === "savings") {
            savingsSpend += amt;
            savingsActuals[oc.mapTargetId] = (savingsActuals[oc.mapTargetId] || 0) + amt;
          }
        }
      }
    }

    // Starting balance on earliest month
    const allKeys = Object.keys(state.months).sort();
    let startingBonus = 0;
    if (allKeys[0] === k && state.settings.startingBalance) {
      startingBonus = Number(state.settings.startingBalance) || 0;
    }

    // Rollover from previous month
    let rolloverBonus = 0;
    if (state.settings.rollover) {
      const prevD = new Date(y, m - 1, 1);
      const prevKey = monthKey(prevD.getFullYear(), prevD.getMonth());
      if (state.months[prevKey]) {
        const prevSum = getMonthSummary(prevD.getFullYear(), prevD.getMonth(), visited);
        if (prevSum.safeToSpend > 0) rolloverBonus = prevSum.safeToSpend;
      }
    }

    const income = loggedIncome + upcomingIncome + startingBonus + rolloverBonus;
    const totalOut = envSpend + debtSpend + savingsSpend;
    const safeToSpend = income - totalOut;

    const plannedEnv = Object.values(md.budgets || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const plannedDebt = Object.values(md.debtBudgets || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const plannedSav = Object.values(md.savingsBudgets || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const plannedOut = plannedEnv + plannedDebt + plannedSav;

    return {
      income,
      loggedIncome,
      upcomingIncome,
      envSpend,
      debtSpend,
      savingsSpend,
      totalOut,
      safeToSpend,
      plannedEnv,
      plannedDebt,
      plannedSav,
      plannedOut,
      envActuals,
      debtActuals,
      savingsActuals,
      occs
    };
  }

  /* -------------------- Navigation & Sidebar Drawer -------------------- */
  function renderMonthsDrawer() {
    const drawer = document.getElementById("months-drawer");
    if (!drawer) return;
    let html = MONTHS.map((name, idx) => {
      const active = ui.view === "envelopes" && ui.month === idx ? "active" : "";
      return `<button class="sub-nav-item ${active}" data-month-nav="${idx}" type="button">${name}</button>`;
    }).join("");
    html += `<button class="sub-nav-item italic ${ui.view === "yearly" ? "active" : ""}" data-view-nav="yearly" type="button">Yearly review</button>`;
    html += `<button class="sub-nav-item italic ${ui.view === "log" ? "active" : ""}" data-view-nav="log" type="button">Transaction log</button>`;
    drawer.innerHTML = html;

    drawer.querySelectorAll("[data-month-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.month = Number(btn.dataset.monthNav);
        navigate("envelopes");
      });
    });
    drawer.querySelectorAll("[data-view-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.dataset.viewNav));
    });
  }

  function closeMobileDrawer() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("drawer-backdrop")?.classList.remove("open");
  }

  function navigate(view) {
    ui.view = view;
    if (["envelopes", "yearly", "log"].includes(view)) {
      ui.drawerOpen = true;
    }
    closeMobileDrawer();
    updateNavHighlight();
    renderView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateNavHighlight() {
    document.querySelectorAll("#main-nav > .nav-item, .nav-group > .nav-item").forEach((el) => {
      const v = el.dataset.view;
      const isEnvGroup = v === "envelopes" && ["envelopes", "yearly", "log"].includes(ui.view);
      el.classList.toggle("active", v === ui.view || isEnvGroup);
    });
    document.querySelector(".nav-group")?.classList.toggle("open", ui.drawerOpen);
    renderMonthsDrawer();
  }

  function renderSubViewBar() {
    return `
      <div class="view-toggle" style="margin-bottom:16px">
        <button type="button" data-subview="envelopes" class="${ui.view === "envelopes" ? "active" : ""}">Monthly envelopes</button>
        <button type="button" data-subview="yearly" class="${ui.view === "yearly" ? "active" : ""}">Yearly review</button>
        <button type="button" data-subview="log" class="${ui.view === "log" ? "active" : ""}">Transaction log</button>
      </div>
    `;
  }

  function bindSubViewBar(root) {
    root.querySelectorAll("[data-subview]").forEach((b) => {
      b.addEventListener("click", () => navigate(b.dataset.subview));
    });
  }

  /* -------------------- Tooltip Helpers -------------------- */
  const tooltipEl = document.getElementById("chart-tooltip");
  function bindTooltips(container) {
    container.querySelectorAll("[data-tip]").forEach((el) => {
      const show = (e) => {
        tooltipEl.textContent = el.dataset.tip;
        tooltipEl.classList.add("visible");
        const x = (e.clientX || (e.touches && e.touches[0].clientX) || 120) + 12;
        const y = (e.clientY || (e.touches && e.touches[0].clientY) || 120) - 28;
        tooltipEl.style.left = `${Math.min(window.innerWidth - 190, x)}px`;
        tooltipEl.style.top = `${Math.max(8, y)}px`;
      };
      const hide = () => tooltipEl.classList.remove("visible");
      el.addEventListener("mousemove", show);
      el.addEventListener("mouseleave", hide);
      el.addEventListener("touchstart", show, { passive: true });
      el.addEventListener("touchend", hide);
    });
  }

  /* -------------------- Modal Helpers -------------------- */
  function openModal(title, bodyHtml, onMount) {
    document.getElementById("modal-title").textContent = title;
    const body = document.getElementById("modal-body");
    body.innerHTML = bodyHtml;
    document.getElementById("modal-backdrop").classList.add("open");
    document.getElementById("modal-backdrop").setAttribute("aria-hidden", "false");
    if (onMount) onMount(body);
  }

  function closeModal() {
    document.getElementById("modal-backdrop").classList.remove("open");
    document.getElementById("modal-backdrop").setAttribute("aria-hidden", "true");
  }

  function openTrackModal(presetType = "envelope", presetTarget = "") {
    const buildTargetOptions = (type) => {
      if (type === "envelope") {
        return state.envelopes
          .map((e) => `<option value="${e.id}" ${e.id === presetTarget ? "selected" : ""}>${esc(e.name)}</option>`)
          .join("");
      }
      if (type === "debt") {
        return state.debts
          .map((d) => `<option value="${d.id}" ${d.id === presetTarget ? "selected" : ""}>${esc(d.name)}</option>`)
          .join("");
      }
      if (type === "savings") {
        return state.funds
          .map((f) => `<option value="${f.id}" ${f.id === presetTarget ? "selected" : ""}>${esc(f.name)}</option>`)
          .join("");
      }
      return "";
    };

    openModal(
      "Track a spend",
      `
      <form id="track-form">
        <div class="field">
          <label>Category</label>
          <select id="tr-type">
            <option value="envelope" ${presetType === "envelope" ? "selected" : ""}>Envelope spend</option>
            <option value="debt" ${presetType === "debt" ? "selected" : ""}>Debt payment</option>
            <option value="savings" ${presetType === "savings" ? "selected" : ""}>Savings contribution</option>
            <option value="income" ${presetType === "income" ? "selected" : ""}>Income</option>
          </select>
        </div>
        <div class="field" id="tr-target-wrap">
          <label id="tr-target-label">Envelope</label>
          <select id="tr-target">${buildTargetOptions(presetType)}</select>
        </div>
        <div class="field">
          <label>Name (optional)</label>
          <input type="text" id="tr-name" placeholder="e.g. Trader Joe's, Paycheck..." />
        </div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field">
            <label>Amount</label>
            <input type="number" step="0.01" min="0.01" id="tr-amt" required placeholder="0.00" />
          </div>
          <div class="field">
            <label>Date</label>
            <input type="date" id="tr-date" value="${TODAY_ISO}" required />
          </div>
        </div>
        <div class="field">
          <label>Notes (optional)</label>
          <input type="text" id="tr-notes" placeholder="Any quick context for future you" />
        </div>
        <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap">
          <button type="button" class="btn" id="tr-pause-btn" title="Cool down for 24 hours before buying">Pause 24h instead</button>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn" id="tr-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Add</button>
          </div>
        </div>
      </form>
      `,
      (body) => {
        const typeSel = body.querySelector("#tr-type");
        const targetWrap = body.querySelector("#tr-target-wrap");
        const targetLbl = body.querySelector("#tr-target-label");
        const targetSel = body.querySelector("#tr-target");
        const pauseBtn = body.querySelector("#tr-pause-btn");

        const syncTarget = () => {
          const t = typeSel.value;
          pauseBtn.style.display = t === "envelope" ? "inline-flex" : "none";
          if (t === "income") {
            targetWrap.style.display = "none";
          } else {
            targetWrap.style.display = "flex";
            targetLbl.textContent = t === "envelope" ? "Envelope" : t === "debt" ? "Debt" : "Savings fund";
            targetSel.innerHTML = buildTargetOptions(t);
          }
        };
        syncTarget();
        typeSel.addEventListener("change", syncTarget);
        body.querySelector("#tr-cancel").addEventListener("click", closeModal);

        pauseBtn.addEventListener("click", () => {
          const amount = parseFloat(body.querySelector("#tr-amt").value) || 0;
          const title = body.querySelector("#tr-name").value.trim() || "Impulse item";
          if (!amount) {
            body.querySelector("#tr-amt").focus();
            return;
          }
          state.impulsePause = state.impulsePause || [];
          state.impulsePause.unshift({
            id: uid(),
            title,
            amount,
            envelopeId: targetSel.value,
            createdAt: Date.now()
          });
          saveState();
          closeModal();
          renderView();
        });

        body.querySelector("#track-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const type = typeSel.value;
          const targetId = type === "income" ? "" : targetSel.value;
          const amount = parseFloat(body.querySelector("#tr-amt").value) || 0;
          const date = body.querySelector("#tr-date").value || TODAY_ISO;
          const name = body.querySelector("#tr-name").value.trim() || (type === "income" ? "Income" : "Tracked entry");
          const notes = body.querySelector("#tr-notes").value.trim();

          const d = parseISO(date);
          const md = ensureMonth(d.getFullYear(), d.getMonth());
          md.transactions.push({ id: uid(), type, targetId, name, amount, date, notes });

          if (type === "savings") {
            const f = state.funds.find((x) => x.id === targetId);
            if (f) f.saved = Math.max(0, (Number(f.saved) || 0) + amount);
          } else if (type === "debt") {
            const db = state.debts.find((x) => x.id === targetId);
            if (db) db.balance = Math.max(0, (Number(db.balance) || 0) - amount);
          }

          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  /* -------------------- Shared Components -------------------- */
  function renderDateControls(withModeToggle = false) {
    const pills = MONTHS_SHORT.map(
      (m, i) => `<button class="pill-tab ${ui.month === i ? "active" : ""}" data-m="${i}" type="button">${m}</button>`
    ).join("");
    return `
      <div class="date-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <div class="year-switch">
            <button type="button" id="yr-prev" aria-label="Previous year">←</button>
            <strong class="num">${ui.year}</strong>
            <button type="button" id="yr-next" aria-label="Next year">→</button>
          </div>
          ${
            withModeToggle
              ? `<div class="view-toggle">
                  <button type="button" data-mode="actual" class="${ui.envMode === "actual" ? "active" : ""}">Actual</button>
                  <button type="button" data-mode="budgeted" class="${ui.envMode === "budgeted" ? "active" : ""}">Budgeted</button>
                </div>`
              : ""
          }
        </div>
        <div class="month-pills">${pills}</div>
      </div>
    `;
  }

  function bindDateControls(root) {
    root.querySelector("#yr-prev")?.addEventListener("click", () => {
      ui.year--;
      renderView();
    });
    root.querySelector("#yr-next")?.addEventListener("click", () => {
      ui.year++;
      renderView();
    });
    root.querySelectorAll(".pill-tab[data-m]").forEach((b) => {
      b.addEventListener("click", () => {
        ui.month = Number(b.dataset.m);
        renderView();
      });
    });
    root.querySelectorAll(".view-toggle button[data-mode]").forEach((b) => {
      b.addEventListener("click", () => {
        ui.envMode = b.dataset.mode;
        renderView();
      });
    });
  }

  function renderNotesCard() {
    const md = ensureMonth(ui.year, ui.month);
    return `
      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Notes for ${MONTHS[ui.month]}</h3>
          <span class="muted">Brain-dump anything money-related — auto-saved</span>
        </div>
        <textarea class="notes-box" id="month-notes-box" placeholder="Jot down reminders, upcoming gifts, or little wins...">${esc(md.notes || "")}</textarea>
      </div>
    `;
  }

  function bindNotesCard(root) {
    const box = root.querySelector("#month-notes-box");
    if (!box) return;
    box.addEventListener("input", () => {
      const md = ensureMonth(ui.year, ui.month);
      md.notes = box.value;
      saveState();
    });
  }

  /* -------------------- View 1: TODAY (Bento + Impulse Pause) -------------------- */
  function openImpulseModal() {
    openModal(
      "24-Hour Impulse Pause",
      `
      <form id="impulse-form">
        <p class="muted" style="margin-top:0">Drop something you feel tempted to buy. Wait 24 hours—if you still want it, log it; if not, celebrate the savings!</p>
        <div class="field"><label>What is it?</label><input type="text" id="imp-title" required placeholder="e.g. Cozy desk lamp, Sneakers..." /></div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field"><label>Price</label><input type="number" step="0.01" min="0.01" id="imp-amt" required placeholder="0.00" /></div>
          <div class="field"><label>Envelope</label>
            <select id="imp-env">${state.envelopes.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" id="imp-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Start 24h pause</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector("#imp-cancel").addEventListener("click", closeModal);
        body.querySelector("#impulse-form").addEventListener("submit", (e) => {
          e.preventDefault();
          state.impulsePause = state.impulsePause || [];
          state.impulsePause.unshift({
            id: uid(),
            title: body.querySelector("#imp-title").value.trim(),
            amount: parseFloat(body.querySelector("#imp-amt").value) || 0,
            envelopeId: body.querySelector("#imp-env").value,
            createdAt: Date.now()
          });
          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  function renderToday(root) {
    const sum = getMonthSummary(ui.year, ui.month);
    const totalSaved = state.funds.reduce((a, f) => a + (Number(f.saved) || 0), 0);
    const totalFundTarget = state.funds.reduce((a, f) => a + (Number(f.target) || 0), 0);
    const totalDebt = state.debts.reduce((a, d) => a + (Number(d.balance) || 0), 0);
    const totalMins = state.debts.reduce((a, d) => a + (Number(d.minPayment) || 0), 0);
    const activeGoals = state.goals.filter((g) => g.status !== "done");
    const inProgressCount = state.goals.filter((g) => g.status === "in-progress").length;
    const upcoming = getUpcomingOccurrences(5);
    const pauses = state.impulsePause || [];
    const savedTotal = Number(state.impulseSavedTotal) || 0;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Hello, ${esc(state.settings.name || "friend")}</h1>
          <p class="page-sub">Your calm daily money space — one clear number, zero overwhelm.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="today-pause-btn" type="button">+ 24h Impulse Pause</button>
          <button class="btn btn-primary" id="today-track-btn" type="button">+ Track spending</button>
        </div>
      </div>

      ${
        !STORAGE_OK
          ? `<div class="stat-card amber" style="margin-bottom:18px">
              <strong>Temporary session — saving is blocked by this viewer.</strong>
              <div class="muted" style="margin-top:3px">Open this app via your web link or desktop browser so your data saves automatically, or use <strong>Settings → Download a backup (JSON)</strong> before closing.</div>
            </div>`
          : ""
      }

      <div class="bento-hero">
        <div class="hero-card">
          <div>
            <div class="stat-label">${MONTHS[ui.month]} safe to spend</div>
            <div class="hero-val">${fmtHero(sum.safeToSpend)}</div>
            <div class="stat-cap">${sum.upcomingIncome > 0 ? `Includes ${fmtMoney(sum.upcomingIncome)} in upcoming paychecks` : "Based on logged & due items"}</div>
          </div>
          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:1px solid var(--line);font-size:13px">
            <span>Income: <strong class="num">${fmtMoney(sum.income)}</strong></span>
            <span>Out so far: <strong class="num">${fmtMoney(sum.totalOut)}</strong></span>
            <span>Debt mins: <strong class="num">${fmtMoney(totalMins)}/mo</strong></span>
          </div>
        </div>

        <div class="bento-stack">
          <div class="stat-card calm" style="flex:1;display:flex;flex-direction:column;justify-content:center">
            <div class="stat-label">Saved across every fund</div>
            <div class="stat-val">${fmtMoney(totalSaved)}</div>
            <div class="stat-cap">across ${state.funds.length} funds, toward ${fmtMoney(totalFundTarget)}</div>
          </div>
          <div class="stat-card warm" style="flex:1;display:flex;flex-direction:column;justify-content:center">
            <div class="stat-label">Still owed</div>
            <div class="stat-val">${fmtMoney(totalDebt)}</div>
            <div class="stat-cap">across ${state.debts.length} debts · ${inProgressCount} goals in progress</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="section-title">24-Hour Impulse Pause</h3>
            <span class="muted">Cool-down list before buying — saved <strong class="num" style="color:var(--success)">${fmtMoney(savedTotal)}</strong> by skipping impulses</span>
          </div>
          <button class="btn btn-sm" id="add-impulse-btn" type="button">+ Pause a buy</button>
        </div>
        <div class="row-list">
          ${
            pauses.length
              ? pauses
                  .map((p) => {
                    const elapsedHrs = (Date.now() - p.createdAt) / (1000 * 60 * 60);
                    const leftMins = Math.max(0, Math.round((24 - elapsedHrs) * 60));
                    const pct = Math.min(100, Math.round((elapsedHrs / 24) * 100));
                    const ready = leftMins <= 0;
                    const timeLabel = ready
                      ? "24h complete — ready to decide!"
                      : `${Math.floor(leftMins / 60)}h ${leftMins % 60}m left`;
                    return `
                    <div class="list-row" style="flex-wrap:wrap">
                      <div style="flex:1;min-width:200px">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                          <strong>${esc(p.title)}</strong>
                          <span class="num muted">${fmtMoney(p.amount)}</span>
                          <span class="chip ${ready ? "done" : "in-progress"}">${timeLabel}</span>
                        </div>
                        <div class="progress-track" style="height:6px;margin:6px 0 0"><div class="progress-fill ${ready ? "success" : "warning"}" style="width:${pct}%"></div></div>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-sm btn-primary" data-imp-skip="${p.id}" type="button">Skipped it!</button>
                        <button class="btn btn-sm" data-imp-buy="${p.id}" type="button">Log spend</button>
                      </div>
                    </div>`;
                  })
                  .join("")
              : `<p class="muted">Nothing in cool-down right now. Next time an impulse hits, park it here for 24 hours!</p>`
          }
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="margin-bottom:0">
          <div class="card-head">
            <h3 class="section-title">Coming up</h3>
            <button class="text-btn" id="today-open-cal" type="button">Open calendar →</button>
          </div>
          <div class="row-list">
            ${
              upcoming.length
                ? upcoming
                    .map(
                      (u) => `
                  <div class="list-row">
                    <div class="list-row-left">
                      <span class="dot ${u.type}"></span>
                      <span class="date-tag">${fmtShortDate(u.occDate)}</span>
                      <span>${esc(u.title)}</span>
                    </div>
                    <strong class="num">${u.amount ? fmtMoney(u.amount) : "Note"}</strong>
                  </div>`
                    )
                    .join("")
                : `<p class="muted">Nothing scheduled soon. Tap Calendar to add bills or paydays.</p>`
            }
          </div>
        </div>

        <div class="card" style="margin-bottom:0">
          <div class="card-head">
            <h3 class="section-title">Goals in motion</h3>
            <button class="text-btn" id="today-open-goals" type="button">Open goals →</button>
          </div>
          <div class="row-list">
            ${
              activeGoals.length
                ? activeGoals
                    .slice(0, 4)
                    .map((g) => {
                      const label = g.status === "in-progress" ? "In progress" : "Not started";
                      return `
                      <div class="list-row">
                        <div class="list-row-left">
                          <button class="chip ${g.status}" data-cycle-goal="${g.id}" title="Tap to cycle status" type="button">${label}</button>
                          <span>${esc(g.title)}</span>
                        </div>
                        <span class="muted">${g.targetDate ? fmtShortDate(g.targetDate) : ""}</span>
                      </div>`;
                    })
                    .join("")
                : `<p class="muted">Every goal is marked done! Add a new one whenever you're ready.</p>`
            }
          </div>
        </div>
      </div>

      <div style="margin-top:18px">${renderNotesCard()}</div>
    `;

    root.querySelector("#today-pause-btn").addEventListener("click", openImpulseModal);
    root.querySelector("#add-impulse-btn").addEventListener("click", openImpulseModal);
    root.querySelector("#today-track-btn").addEventListener("click", () => openTrackModal());
    root.querySelector("#today-open-cal").addEventListener("click", () => navigate("calendar"));
    root.querySelector("#today-open-goals").addEventListener("click", () => navigate("goals"));
    root.querySelectorAll("[data-cycle-goal]").forEach((btn) => {
      btn.addEventListener("click", () => cycleGoalStatus(btn.dataset.cycleGoal));
    });
    root.querySelectorAll("[data-imp-skip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (state.impulsePause || []).find((x) => x.id === btn.dataset.impSkip);
        if (item) {
          state.impulseSavedTotal = (Number(state.impulseSavedTotal) || 0) + (Number(item.amount) || 0);
          state.impulsePause = state.impulsePause.filter((x) => x.id !== item.id);
          saveState();
          renderView();
        }
      });
    });
    root.querySelectorAll("[data-imp-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (state.impulsePause || []).find((x) => x.id === btn.dataset.impBuy);
        if (item) {
          const md = ensureMonth(now.getFullYear(), now.getMonth());
          md.transactions.push({
            id: uid(),
            type: "envelope",
            targetId: item.envelopeId || state.envelopes[0]?.id || "",
            name: item.title,
            amount: Number(item.amount) || 0,
            date: TODAY_ISO,
            notes: "After 24h pause"
          });
          state.impulsePause = state.impulsePause.filter((x) => x.id !== item.id);
          saveState();
          renderView();
        }
      });
    });
    bindNotesCard(root);
  }

  /* -------------------- View 2: HOME -------------------- */
  function renderHome(root) {
    const sum = getMonthSummary(ui.year, ui.month);
    const md = ensureMonth(ui.year, ui.month);
    const bills = sum.occs.filter((o) => o.type === "bill" || o.type === "debt" || o.type === "savings");

    // Budget vs actuals rows
    const bvaRows = state.envelopes
      .map((env) => {
        const planned = Number(md.budgets[env.id]) || 0;
        const actual = sum.envActuals[env.id] || 0;
        if (!planned && !actual) return "";
        const maxVal = Math.max(planned, actual, 1);
        const plannedPct = Math.min(100, (planned / maxVal) * 100);
        const actualPct = Math.min(100, (actual / maxVal) * 100);
        const over = planned > 0 && actual > planned;
        return `
        <div class="bva-row">
          <div>${esc(env.name)}</div>
          <div class="bva-bars" data-tip="${esc(env.name)}: ${fmtMoney(actual)} spent of ${fmtMoney(planned)} planned">
            <div class="bva-planned" style="width:${plannedPct}%"></div>
            <div class="bva-actual ${over ? "over" : ""}" style="width:${actualPct}%"></div>
          </div>
          <div class="num" style="text-align:right;font-size:12.5px;${over ? "color:var(--danger);font-weight:700" : ""}">
            ${fmtMoney(planned)} / ${fmtMoney(actual)}
          </div>
        </div>`;
      })
      .join("");

    // SVG Donut chart
    const donutPalette = ["#4F9A7E", "#8FC9B2", "#6B93BD", "#D99E4E", "#D16B7A", "#9EB2E6", "#C5A8DF", "#A4B8A8"];
    const catTotals = state.envelopes
      .map((e) => ({ name: e.name, val: sum.envActuals[e.id] || 0 }))
      .filter((x) => x.val > 0)
      .sort((a, b) => b.val - a.val);
    const totalEnvSpend = catTotals.reduce((a, b) => a + b.val, 0) || 1;

    let cumPct = 0;
    const radius = 54;
    const circ = 2 * Math.PI * radius;
    const slices = catTotals.slice(0, 6).map((item, idx) => {
      const pct = item.val / totalEnvSpend;
      const dash = pct * circ;
      const offset = -cumPct * circ;
      cumPct += pct;
      const color = donutPalette[idx % donutPalette.length];
      return { ...item, pct, dash, offset, color };
    });

    const svgSlices = slices
      .map(
        (s) => `
      <circle r="${radius}" cx="70" cy="70" fill="transparent"
        stroke="${s.color}" stroke-width="22"
        stroke-dasharray="${s.dash} ${circ - s.dash}"
        stroke-dashoffset="${s.offset}"
        data-tip="${esc(s.name)}: ${fmtMoney(s.val)} (${Math.round(s.pct * 100)}%)"
        style="cursor:pointer;transform:rotate(-90deg);transform-origin:70px 70px" />`
      )
      .join("");

    // Left to spend stacked bar
    const totalPool = Math.max(sum.income, sum.totalOut, 1);
    const pEnv = Math.min(100, (sum.envSpend / totalPool) * 100);
    const pDebt = Math.min(100 - pEnv, (sum.debtSpend / totalPool) * 100);
    const pSav = Math.min(100 - pEnv - pDebt, (sum.savingsSpend / totalPool) * 100);
    const pSafe = Math.max(0, 100 - pEnv - pDebt - pSav);

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Home</h1>
          <p class="page-sub">A calm glance at ${MONTHS[ui.month]} — the numbers and the charts behind them.</p>
        </div>
      </div>

      ${renderDateControls(false)}

      <div class="grid-3">
        <div class="stat-card calm">
          <div class="stat-label">Income</div>
          <div class="stat-val">${fmtMoney(sum.income)}</div>
          ${sum.upcomingIncome > 0 ? `<div class="stat-cap">Includes ${fmtMoney(sum.upcomingIncome)} in upcoming paychecks</div>` : ""}
        </div>
        <div class="stat-card warm">
          <div class="stat-label">Total spending</div>
          <div class="stat-val">${fmtMoney(sum.totalOut)}</div>
        </div>
        <div class="stat-card calm">
          <div class="stat-label">Safe to spend</div>
          <div class="stat-val">${fmtMoney(sum.safeToSpend)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Upcoming bills &amp; transfers this month</h3>
          <span class="muted">Tick to count early</span>
        </div>
        <div class="row-list">
          ${
            bills.length
              ? bills
                  .map(
                    (b) => `
              <label class="list-row" style="cursor:pointer">
                <div class="list-row-left">
                  <input type="checkbox" data-toggle-paid="${b.id}|${b.occDate}" ${b.isPaid ? "checked" : ""} />
                  <span class="date-tag">${fmtShortDate(b.occDate)}</span>
                  <span>${esc(b.title)}</span>
                </div>
                <strong class="num">${fmtMoney(b.amount)}</strong>
              </label>`
                  )
                  .join("")
              : `<p class="muted">No scheduled bills or transfers in ${MONTHS[ui.month]}.</p>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Budget vs. actuals — ${MONTHS[ui.month]}</h3>
          <span class="muted">Planned / Actual</span>
        </div>
        ${bvaRows || `<p class="muted">No envelope budgets or spending logged for this month yet.</p>`}
      </div>

      <div class="grid-2">
        <div class="card" style="margin-bottom:0">
          <div class="card-head"><h3 class="section-title">Spending distribution</h3></div>
          ${
            slices.length
              ? `<div class="donut-wrap">
                  <svg width="140" height="140" viewBox="0 0 140 140">${svgSlices}</svg>
                  <div class="donut-legend">
                    ${slices
                      .map(
                        (s) => `
                      <div class="legend-item">
                        <div style="display:flex;align-items:center;gap:7px">
                          <span class="legend-swatch" style="background:${s.color}"></span>
                          <span>${esc(s.name)}</span>
                        </div>
                        <span class="num">${fmtMoney(s.val)} · ${Math.round(s.pct * 100)}%</span>
                      </div>`
                      )
                      .join("")}
                  </div>
                </div>`
              : `<p class="muted">Log an envelope spend to see your breakdown.</p>`
          }
        </div>

        <div class="card" style="margin-bottom:0">
          <div class="card-head"><h3 class="section-title">Where the money goes</h3></div>
          <div class="stat-val">${fmtMoney(sum.safeToSpend)} <span class="muted" style="font-family:var(--font-ui);font-weight:600">safe to spend</span></div>
          <div class="stacked-bar">
            <div class="stacked-seg" style="width:${pEnv}%;background:var(--primary-strong)" data-tip="Envelopes: ${fmtMoney(sum.envSpend)}"></div>
            <div class="stacked-seg" style="width:${pDebt}%;background:var(--info)" data-tip="Debt: ${fmtMoney(sum.debtSpend)}"></div>
            <div class="stacked-seg" style="width:${pSav}%;background:var(--warning)" data-tip="Savings: ${fmtMoney(sum.savingsSpend)}"></div>
            <div class="stacked-seg" style="width:${pSafe}%;background:var(--success)" data-tip="Safe to spend: ${fmtMoney(Math.max(0, sum.safeToSpend))}"></div>
          </div>
          <div class="donut-legend">
            <div class="legend-item"><span><span class="legend-swatch" style="display:inline-block;background:var(--primary-strong);margin-right:6px"></span>Envelopes</span><strong class="num">${fmtMoney(sum.envSpend)}</strong></div>
            <div class="legend-item"><span><span class="legend-swatch" style="display:inline-block;background:var(--info);margin-right:6px"></span>Debt</span><strong class="num">${fmtMoney(sum.debtSpend)}</strong></div>
            <div class="legend-item"><span><span class="legend-swatch" style="display:inline-block;background:var(--warning);margin-right:6px"></span>Savings</span><strong class="num">${fmtMoney(sum.savingsSpend)}</strong></div>
            <div class="legend-item"><span><span class="legend-swatch" style="display:inline-block;background:var(--success);margin-right:6px"></span>Safe to spend</span><strong class="num">${fmtMoney(sum.safeToSpend)}</strong></div>
          </div>
        </div>
      </div>

      <div style="margin-top:18px">${renderNotesCard()}</div>
    `;

    bindDateControls(root);
    bindSubViewBar(root);
    bindNotesCard(root);
    bindTooltips(root);
    root.querySelectorAll("[data-toggle-paid]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const [evId, occDate] = cb.dataset.togglePaid.split("|");
        toggleEventPaid(evId, occDate);
      });
    });
  }

  function toggleEventPaid(evId, occDate) {
    const ev = state.calendarEvents.find((x) => x.id === evId);
    if (!ev) return;
    ev.paidDates = ev.paidDates || [];
    if (ev.paidDates.includes(occDate)) {
      ev.paidDates = ev.paidDates.filter((d) => d !== occDate);
    } else {
      ev.paidDates.push(occDate);
    }
    saveState();
    renderView();
  }

  /* -------------------- View 3: CALENDAR -------------------- */
  function renderCalendar(root) {
    const y = ui.calYear;
    const m = ui.calMonth;
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
    const occs = getOccurrencesForMonth(y, m);

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(`<div class="cal-cell other-month"></div>`);
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const iso = toISO(new Date(y, m, d));
      const dayOccs = occs.filter((o) => o.occDate === iso);
      const isToday = iso === TODAY_ISO ? "today" : "";
      const dots = dayOccs.map((o) => `<span class="dot ${o.type}" title="${esc(o.title)}"></span>`).join("");
      cells.push(`
        <button class="cal-cell ${isToday}" data-cal-day="${iso}" type="button">
          <span class="cal-day-num">${d}</span>
          <div class="dots">${dots}</div>
        </button>
      `);
    }

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Calendar</h1>
          <p class="page-sub">Bills, paydays, and gentle reminders — tap any day to add one.</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button class="btn" id="cal-prev" type="button">‹</button>
          <strong class="num" style="min-width:130px;text-align:center">${MONTHS[m]} ${y}</strong>
          <button class="btn" id="cal-next" type="button">›</button>
          <button class="btn btn-primary" id="cal-today" type="button">Today</button>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:14px;font-size:12.5px">
          <span><span class="dot bill" style="display:inline-block;margin-right:5px"></span>Bill due</span>
          <span><span class="dot payday" style="display:inline-block;margin-right:5px"></span>Payday</span>
          <span><span class="dot savings" style="display:inline-block;margin-right:5px"></span>Savings</span>
          <span><span class="dot debt" style="display:inline-block;margin-right:5px"></span>Debt</span>
          <span><span class="dot note" style="display:inline-block;margin-right:5px"></span>Note</span>
        </div>
        <div class="cal-weekdays">
          <div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>
        </div>
        <div class="cal-grid">${cells.join("")}</div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Scheduled in ${MONTHS[m]}</h3>
        </div>
        <div class="row-list">
          ${
            occs.length
              ? occs
                  .map(
                    (o) => `
              <div class="list-row">
                <div class="list-row-left">
                  ${
                    o.mapKind && o.mapKind !== "none" && o.mapKind !== "income"
                      ? `<input type="checkbox" data-toggle-paid="${o.id}|${o.occDate}" ${o.isPaid ? "checked" : ""} title="Mark paid" />`
                      : `<span class="dot ${o.type}"></span>`
                  }
                  <span class="date-tag">${fmtShortDate(o.occDate)}</span>
                  <span>${esc(o.title)}</span>
                  ${o.repeat !== "none" ? `<span class="chip not-started">↻ ${o.repeat}</span>` : ""}
                </div>
                <strong class="num">${o.amount ? fmtMoney(o.amount) : "—"}</strong>
              </div>`
                  )
                  .join("")
              : `<p class="muted">Nothing on the calendar for ${MONTHS[m]} yet.</p>`
          }
        </div>
      </div>
    `;

    root.querySelector("#cal-prev").addEventListener("click", () => {
      ui.calMonth--;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear--; }
      renderView();
    });
    root.querySelector("#cal-next").addEventListener("click", () => {
      ui.calMonth++;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear++; }
      renderView();
    });
    root.querySelector("#cal-today").addEventListener("click", () => {
      ui.calYear = now.getFullYear();
      ui.calMonth = now.getMonth();
      renderView();
    });
    root.querySelectorAll("[data-cal-day]").forEach((cell) => {
      cell.addEventListener("click", () => openCalendarDayModal(cell.dataset.calDay));
    });
    root.querySelectorAll("[data-toggle-paid]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const [evId, occDate] = cb.dataset.togglePaid.split("|");
        toggleEventPaid(evId, occDate);
      });
    });
  }

  function openCalendarDayModal(iso) {
    const d = parseISO(iso);
    const dayOccs = getOccurrencesForMonth(d.getFullYear(), d.getMonth()).filter((o) => o.occDate === iso);

    const mapOptions = `
      <option value="none">Don't add it</option>
      <option value="income">Income</option>
      <optgroup label="Envelope">
        ${state.envelopes.map((e) => `<option value="envelope:${e.id}">${esc(e.name)}</option>`).join("")}
      </optgroup>
      <optgroup label="Debt">
        ${state.debts.map((db) => `<option value="debt:${db.id}">${esc(db.name)}</option>`).join("")}
      </optgroup>
      <optgroup label="Savings">
        ${state.funds.map((f) => `<option value="savings:${f.id}">${esc(f.name)}</option>`).join("")}
      </optgroup>
    `;

    openModal(
      fmtLongDate(iso),
      `
      <div class="row-list" style="margin-bottom:16px">
        ${
          dayOccs.length
            ? dayOccs
                .map(
                  (o) => `
            <div class="list-row">
              <div>
                <strong>${esc(o.title)}</strong> ${o.amount ? `· <span class="num">${fmtMoney(o.amount)}</span>` : ""}
                ${o.repeat !== "none" ? `<div class="muted">↻ repeats ${o.repeat}</div>` : ""}
              </div>
              <div style="display:flex;gap:4px">
                <button class="text-btn danger" data-rm-one="${o.id}" type="button">Remove one</button>
                ${o.repeat !== "none" ? `<button class="text-btn danger" data-rm-series="${o.id}" type="button">Whole series</button>` : ""}
              </div>
            </div>`
                )
                .join("")
            : `<p class="muted">Nothing on this day yet.</p>`
        }
      </div>

      <h4 style="margin:0 0 10px">Add to this day</h4>
      <form id="cal-add-form">
        <div class="grid-2" style="margin-bottom:0">
          <div class="field">
            <label>Type</label>
            <select id="ca-type">
              <option value="note">Note</option>
              <option value="bill">Bill due</option>
              <option value="payday">Payday</option>
              <option value="debt">Debt payment</option>
              <option value="savings">Savings</option>
            </select>
          </div>
          <div class="field">
            <label>Fixed amount (optional)</label>
            <input type="number" step="0.01" min="0" id="ca-amt" placeholder="0.00" />
          </div>
        </div>
        <div class="field">
          <label>What is it?</label>
          <input type="text" id="ca-title" required placeholder="e.g. Internet bill, Paycheck..." />
        </div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field">
            <label>Counts in monthly tabs as</label>
            <select id="ca-map">${mapOptions}</select>
          </div>
          <div class="field">
            <label>Repeat</label>
            <select id="ca-repeat">
              <option value="none">Doesn't repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly (every 2 weeks)</option>
              <option value="semimonthly">Semimonthly (twice a month)</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>
        <p class="muted" style="font-size:12px;margin:4px 0 12px">
          Paychecks count toward the month right away. Amounts sent to an envelope, debt, or fund count once their date arrives, or sooner if ticked paid.
        </p>
        <div class="modal-footer">
          <button type="button" class="btn" id="ca-close">Close</button>
          <button type="submit" class="btn btn-primary">Add to day</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector("#ca-close").addEventListener("click", closeModal);
        body.querySelectorAll("[data-rm-one]").forEach((b) => {
          b.addEventListener("click", () => {
            const ev = state.calendarEvents.find((x) => x.id === b.dataset.rmOne);
            if (ev) {
              if (!ev.repeat || ev.repeat === "none") {
                state.calendarEvents = state.calendarEvents.filter((x) => x.id !== ev.id);
              } else {
                ev.excludedDates = ev.excludedDates || [];
                ev.excludedDates.push(iso);
              }
              saveState();
              closeModal();
              renderView();
            }
          });
        });
        body.querySelectorAll("[data-rm-series]").forEach((b) => {
          b.addEventListener("click", () => {
            state.calendarEvents = state.calendarEvents.filter((x) => x.id !== b.dataset.rmSeries);
            saveState();
            closeModal();
            renderView();
          });
        });
        body.querySelector("#cal-add-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const mapRaw = body.querySelector("#ca-map").value;
          let mapKind = "none";
          let mapTargetId = "";
          if (mapRaw === "income") mapKind = "income";
          else if (mapRaw.includes(":")) {
            [mapKind, mapTargetId] = mapRaw.split(":");
          }

          state.calendarEvents.push({
            id: uid(),
            date: iso,
            type: body.querySelector("#ca-type").value,
            title: body.querySelector("#ca-title").value.trim(),
            amount: parseFloat(body.querySelector("#ca-amt").value) || 0,
            mapKind,
            mapTargetId,
            repeat: body.querySelector("#ca-repeat").value,
            paidDates: []
          });
          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  /* -------------------- View 4: GOALS -------------------- */
  function cycleGoalStatus(id) {
    const g = state.goals.find((x) => x.id === id);
    if (!g) return;
    const order = ["not-started", "in-progress", "done"];
    g.status = order[(order.indexOf(g.status) + 1) % order.length];
    saveState();
    renderView();
  }

  function renderGoals(root) {
    const cNot = state.goals.filter((g) => g.status === "not-started").length;
    const cProg = state.goals.filter((g) => g.status === "in-progress").length;
    const cDone = state.goals.filter((g) => g.status === "done").length;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Goals</h1>
          <p class="page-sub">The bigger picture — what all this gentle planning is working toward.</p>
        </div>
        <button class="btn btn-primary" id="new-goal-btn" type="button">+ New goal</button>
      </div>

      <div class="grid-3">
        <div class="stat-card"><div class="stat-label">Not started</div><div class="stat-val">${cNot}</div></div>
        <div class="stat-card amber"><div class="stat-label">In progress</div><div class="stat-val">${cProg}</div></div>
        <div class="stat-card calm"><div class="stat-label">Done</div><div class="stat-val">${cDone}</div></div>
      </div>

      ${state.goals
        .map((g) => {
          const lbl = g.status === "done" ? "Done" : g.status === "in-progress" ? "In progress" : "Not started";
          return `
          <div class="entity-card">
            <div class="entity-head">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <button class="chip ${g.status}" data-cycle="${g.id}" title="Tap to change status" type="button">${lbl}</button>
                <h3 class="entity-title">${esc(g.title)}</h3>
              </div>
              <div class="entity-actions">
                <button class="text-btn" data-edit-goal="${g.id}" type="button">Edit</button>
                <button class="text-btn danger" data-del-goal="${g.id}" type="button">Delete</button>
              </div>
            </div>
            ${g.targetDate ? `<div class="muted" style="margin-top:6px">Target: by ${fmtShortDate(g.targetDate)} (${g.targetDate})</div>` : ""}
            ${g.notes ? `<p style="margin:8px 0 0;font-size:13.5px">${esc(g.notes)}</p>` : ""}
          </div>`;
        })
        .join("")}
    `;

    root.querySelector("#new-goal-btn").addEventListener("click", () => openGoalModal());
    root.querySelectorAll("[data-cycle]").forEach((b) => b.addEventListener("click", () => cycleGoalStatus(b.dataset.cycle)));
    root.querySelectorAll("[data-edit-goal]").forEach((b) => {
      b.addEventListener("click", () => openGoalModal(state.goals.find((x) => x.id === b.dataset.editGoal)));
    });
    root.querySelectorAll("[data-del-goal]").forEach((b) => {
      b.addEventListener("click", () => {
        state.goals = state.goals.filter((x) => x.id !== b.dataset.delGoal);
        saveState();
        renderView();
      });
    });
  }

  function openGoalModal(goal = null) {
    openModal(
      goal ? "Edit goal" : "New goal",
      `
      <form id="goal-form">
        <div class="field"><label>What's the goal?</label><input type="text" id="gf-title" required value="${esc(goal?.title || "")}" /></div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field"><label>Target date (optional)</label><input type="date" id="gf-date" value="${esc(goal?.targetDate || "")}" /></div>
          <div class="field"><label>Status</label>
            <select id="gf-status">
              <option value="not-started" ${goal?.status === "not-started" ? "selected" : ""}>Not started</option>
              <option value="in-progress" ${!goal || goal?.status === "in-progress" ? "selected" : ""}>In progress</option>
              <option value="done" ${goal?.status === "done" ? "selected" : ""}>Done</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Notes (optional)</label><textarea id="gf-notes">${esc(goal?.notes || "")}</textarea></div>
        <div class="modal-footer">
          <button type="button" class="btn" id="gf-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${goal ? "Save" : "Add goal"}</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector("#gf-cancel").addEventListener("click", closeModal);
        body.querySelector("#goal-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const data = {
            title: body.querySelector("#gf-title").value.trim(),
            targetDate: body.querySelector("#gf-date").value,
            status: body.querySelector("#gf-status").value,
            notes: body.querySelector("#gf-notes").value.trim()
          };
          if (goal) Object.assign(goal, data);
          else state.goals.push({ id: uid(), ...data });
          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  /* -------------------- View 5: SAVINGS -------------------- */
  function renderSavings(root) {
    const totalSaved = state.funds.reduce((a, f) => a + (Number(f.saved) || 0), 0);
    const totalTarget = state.funds.reduce((a, f) => a + (Number(f.target) || 0), 0);
    const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Savings</h1>
          <p class="page-sub">Sinking funds &amp; cushions — watch each one grow at your own pace.</p>
        </div>
        <button class="btn btn-primary" id="new-fund-btn" type="button">+ New fund</button>
      </div>

      <div class="grid-3">
        <div class="stat-card calm"><div class="stat-label">Saved so far</div><div class="stat-val">${fmtMoney(totalSaved)}</div></div>
        <div class="stat-card"><div class="stat-label">Combined target</div><div class="stat-val">${fmtMoney(totalTarget)}</div></div>
        <div class="stat-card amber"><div class="stat-label">Overall progress</div><div class="stat-val">${overallPct}%</div></div>
      </div>

      ${state.funds
        .map((f) => {
          const pct = f.target > 0 ? Math.min(100, Math.round((f.saved / f.target) * 100)) : 0;
          const left = Math.max(0, f.target - f.saved);
          let paceText = "";
          if (f.targetDate && left > 0) {
            const td = parseISO(f.targetDate);
            const monthsLeft = Math.max(1, (td.getFullYear() - now.getFullYear()) * 12 + (td.getMonth() - now.getMonth()));
            paceText = `About ${fmtMoney(left / monthsLeft)}/mo to reach it by ${MONTHS_SHORT[td.getMonth()]} ${td.getFullYear()}`;
          }
          return `
          <div class="entity-card">
            <div class="entity-head">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <h3 class="entity-title">${esc(f.name)}</h3>
                ${f.targetDate ? `<span class="chip in-progress">Target ${f.targetDate}</span>` : ""}
              </div>
              <div class="entity-actions">
                <button class="btn btn-sm btn-primary" data-add-fund="${f.id}" type="button">+ Add money</button>
                <button class="text-btn" data-edit-fund="${f.id}" type="button">Edit</button>
                <button class="text-btn danger" data-del-fund="${f.id}" type="button">Delete</button>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:13.5px">
              <strong class="num">${fmtMoney(f.saved)} saved</strong>
              <span class="muted num">of ${fmtMoney(f.target)}</span>
            </div>
            <div class="progress-track"><div class="progress-fill success" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12.5px" class="muted">
              <span>${pct}% there · ${fmtMoney(left)} to go</span>
              <span>${paceText}</span>
            </div>
          </div>`;
        })
        .join("")}
    `;

    root.querySelector("#new-fund-btn").addEventListener("click", () => openFundModal());
    root.querySelectorAll("[data-add-fund]").forEach((b) => {
      b.addEventListener("click", () => openTrackModal("savings", b.dataset.addFund));
    });
    root.querySelectorAll("[data-edit-fund]").forEach((b) => {
      b.addEventListener("click", () => openFundModal(state.funds.find((x) => x.id === b.dataset.editFund)));
    });
    root.querySelectorAll("[data-del-fund]").forEach((b) => {
      b.addEventListener("click", () => {
        state.funds = state.funds.filter((x) => x.id !== b.dataset.delFund);
        saveState();
        renderView();
      });
    });
  }

  function openFundModal(fund = null) {
    openModal(
      fund ? "Edit fund" : "New savings fund",
      `
      <form id="fund-form">
        <div class="field"><label>What's it for?</label><input type="text" id="ff-name" required value="${esc(fund?.name || "")}" /></div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field"><label>Target amount</label><input type="number" step="0.01" min="1" id="ff-target" required value="${fund?.target ?? ""}" /></div>
          <div class="field"><label>Already saved</label><input type="number" step="0.01" min="0" id="ff-saved" value="${fund?.saved ?? 0}" /></div>
        </div>
        <div class="field"><label>Target date (optional)</label><input type="date" id="ff-date" value="${esc(fund?.targetDate || "")}" /></div>
        <div class="modal-footer">
          <button type="button" class="btn" id="ff-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${fund ? "Save" : "Create fund"}</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector("#ff-cancel").addEventListener("click", closeModal);
        body.querySelector("#fund-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const data = {
            name: body.querySelector("#ff-name").value.trim(),
            target: parseFloat(body.querySelector("#ff-target").value) || 0,
            saved: parseFloat(body.querySelector("#ff-saved").value) || 0,
            targetDate: body.querySelector("#ff-date").value
          };
          if (fund) Object.assign(fund, data);
          else state.funds.push({ id: uid(), ...data });
          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  /* -------------------- View 6: DEBT -------------------- */
  function estimatePayoffMonths(balance, apr, payment) {
    if (balance <= 0) return 0;
    const r = (apr / 100) / 12;
    if (payment <= balance * r) return 999;
    if (r === 0) return Math.ceil(balance / Math.max(1, payment));
    return Math.ceil(-Math.log(1 - (balance * r) / payment) / Math.log(1 + r));
  }

  function renderDebt(root) {
    const totalOwed = state.debts.reduce((a, d) => a + (Number(d.balance) || 0), 0);
    const totalMins = state.debts.reduce((a, d) => a + (Number(d.minPayment) || 0), 0);
    const avgApr = state.debts.length
      ? (state.debts.reduce((a, d) => a + (Number(d.apr) || 0), 0) / state.debts.length).toFixed(1)
      : "0.0";

    const strategy = state.settings.debtStrategy || "avalanche";
    const sorted = [...state.debts].sort((a, b) =>
      strategy === "avalanche" ? b.apr - a.apr : a.balance - b.balance
    );
    const focusId = sorted.find((d) => d.balance > 0)?.id;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Debt</h1>
          <p class="page-sub">Paying it down — every balance, and roughly when it will be gone.</p>
        </div>
        <button class="btn btn-primary" id="new-debt-btn" type="button">+ New debt</button>
      </div>

      <div class="grid-3">
        <div class="stat-card warm"><div class="stat-label">Total still owed</div><div class="stat-val">${fmtMoney(totalOwed)}</div></div>
        <div class="stat-card"><div class="stat-label">Minimums due monthly</div><div class="stat-val">${fmtMoney(totalMins)}</div></div>
        <div class="stat-card"><div class="stat-label">Average interest rate</div><div class="stat-val">${avgApr}%</div></div>
      </div>

      <div class="card">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
          <div>
            <strong>Focus order</strong>
            <div class="muted">Pick which debt gets extra payments first.</div>
          </div>
          <div class="view-toggle">
            <button type="button" data-strat="avalanche" class="${strategy === "avalanche" ? "active" : ""}">Highest interest first</button>
            <button type="button" data-strat="snowball" class="${strategy === "snowball" ? "active" : ""}">Smallest balance first</button>
          </div>
        </div>
      </div>

      ${sorted
        .map((d) => {
          const orig = Math.max(d.initialBalance || d.balance, d.balance, 1);
          const paidPct = Math.max(0, Math.min(100, Math.round(((orig - d.balance) / orig) * 100)));
          const mos = estimatePayoffMonths(d.balance, d.apr, d.minPayment);
          const clearDate = new Date(now.getFullYear(), now.getMonth() + mos, 1);
          const clearStr = mos >= 999 ? "Increase payment to clear" : `Clear by ${MONTHS_SHORT[clearDate.getMonth()]} ${clearDate.getFullYear()}`;
          return `
          <div class="entity-card">
            <div class="entity-head">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <h3 class="entity-title">${esc(d.name)}</h3>
                ${d.id === focusId ? `<span class="chip focus">Focus first</span>` : ""}
                <span class="chip info">${d.apr}% APR</span>
              </div>
              <div class="entity-actions">
                <button class="btn btn-sm btn-primary" data-pay-debt="${d.id}" type="button">+ Payment</button>
                <button class="text-btn" data-edit-debt="${d.id}" type="button">Edit</button>
                <button class="text-btn danger" data-del-debt="${d.id}" type="button">Delete</button>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:13.5px">
              <strong class="num">${fmtMoney(d.balance)} owed</strong>
              <span class="muted num">${fmtMoney(d.minPayment)}/mo minimum</span>
            </div>
            <div class="progress-track"><div class="progress-fill info" style="width:${paidPct}%"></div></div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px" class="muted">
              <span>${paidPct}% paid off</span>
              <span>${clearStr}</span>
            </div>
          </div>`;
        })
        .join("")}
    `;

    root.querySelector("#new-debt-btn").addEventListener("click", () => openDebtModal());
    root.querySelectorAll("[data-strat]").forEach((b) => {
      b.addEventListener("click", () => {
        state.settings.debtStrategy = b.dataset.strat;
        saveState();
        renderView();
      });
    });
    root.querySelectorAll("[data-pay-debt]").forEach((b) => {
      b.addEventListener("click", () => openTrackModal("debt", b.dataset.payDebt));
    });
    root.querySelectorAll("[data-edit-debt]").forEach((b) => {
      b.addEventListener("click", () => openDebtModal(state.debts.find((x) => x.id === b.dataset.editDebt)));
    });
    root.querySelectorAll("[data-del-debt]").forEach((b) => {
      b.addEventListener("click", () => {
        state.debts = state.debts.filter((x) => x.id !== b.dataset.delDebt);
        saveState();
        renderView();
      });
    });
  }

  function openDebtModal(debt = null) {
    openModal(
      debt ? "Edit debt" : "New debt",
      `
      <form id="debt-form">
        <div class="field"><label>Who or what is it?</label><input type="text" id="df-name" required value="${esc(debt?.name || "")}" /></div>
        <div class="grid-3" style="margin-bottom:0">
          <div class="field"><label>Balance owed</label><input type="number" step="0.01" min="0" id="df-bal" required value="${debt?.balance ?? ""}" /></div>
          <div class="field"><label>APR %</label><input type="number" step="0.1" min="0" id="df-apr" value="${debt?.apr ?? 0}" /></div>
          <div class="field"><label>Monthly min</label><input type="number" step="0.01" min="0" id="df-min" value="${debt?.minPayment ?? 0}" /></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" id="df-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${debt ? "Save" : "Add debt"}</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector("#df-cancel").addEventListener("click", closeModal);
        body.querySelector("#debt-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const bal = parseFloat(body.querySelector("#df-bal").value) || 0;
          const data = {
            name: body.querySelector("#df-name").value.trim(),
            balance: bal,
            initialBalance: debt ? Math.max(debt.initialBalance || bal, bal) : bal,
            apr: parseFloat(body.querySelector("#df-apr").value) || 0,
            minPayment: parseFloat(body.querySelector("#df-min").value) || 0
          };
          if (debt) Object.assign(debt, data);
          else state.debts.push({ id: uid(), ...data });
          saveState();
          closeModal();
          renderView();
        });
      }
    );
  }

  /* -------------------- View 7: ENVELOPES (Monthly) -------------------- */
  function renderEnvelopes(root) {
    const md = ensureMonth(ui.year, ui.month);
    const sum = getMonthSummary(ui.year, ui.month);

    const kpiIncome = ui.envMode === "actual" ? sum.income : (Number(md.expectedIncome) || 0);
    const kpiOut = ui.envMode === "actual" ? sum.totalOut : sum.plannedOut;
    const kpiSafe = kpiIncome - kpiOut;
    const leftToBudget = (Number(md.expectedIncome) || 0) - sum.plannedOut;

    const totalEnvBudget = sum.plannedEnv;
    const totalEnvLeft = totalEnvBudget - sum.envSpend;
    const envLeftPct = totalEnvBudget > 0 ? Math.round((totalEnvLeft / totalEnvBudget) * 100) : 0;

    const incomeRows = md.transactions
      .filter((t) => t.type === "income")
      .map(
        (t) => `
        <div class="tx-mini-row">
          <span>${fmtShortDate(t.date)} · ${esc(t.name)}</span>
          <div style="display:flex;align-items:center;gap:8px">
            <strong class="num">${fmtMoney(t.amount)}</strong>
            <button class="text-btn danger" data-del-tx="${t.id}" type="button">×</button>
          </div>
        </div>`
      )
      .join("");

    const envCards = state.envelopes
      .map((env) => {
        const budget = Number(md.budgets[env.id]) || 0;
        const spent = sum.envActuals[env.id] || 0;
        const diff = budget - spent;
        const over = diff < 0;
        const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : spent > 0 ? 100 : 0;

        const txRows = md.transactions
          .filter((t) => t.type === "envelope" && t.targetId === env.id)
          .map(
            (t) => `
          <div class="tx-mini-row">
            <span>${fmtShortDate(t.date)} · ${esc(t.name)}</span>
            <div style="display:flex;align-items:center;gap:8px">
              <strong class="num">${fmtMoney(t.amount)}</strong>
              <button class="text-btn danger" data-del-tx="${t.id}" type="button">×</button>
            </div>
          </div>`
          )
          .join("");

        const schedRows = sum.occs
          .filter((o) => o.mapKind === "envelope" && o.mapTargetId === env.id && o.occDate > TODAY_ISO && !o.isPaid)
          .map(
            (o) => `
          <div class="tx-mini-row" style="opacity:0.78">
            <span>Scheduled for ${fmtShortDate(o.occDate)} · ${esc(o.title)} <em class="muted">(counts once due)</em></span>
            <strong class="num">${fmtMoney(o.amount)}</strong>
          </div>`
          )
          .join("");

        return `
        <div class="entity-card">
          <div class="entity-head">
            <h4 class="entity-title">${esc(env.name)}</h4>
            <div class="entity-actions">
              <span class="muted" style="font-size:12px">Budget:</span>
              <input type="number" step="1" min="0" class="inline-input" data-env-budget="${env.id}" value="${budget}" />
              <button class="btn btn-sm" data-quick-env="${env.id}" type="button">+ Spend</button>
              <button class="text-btn" data-ren-env="${env.id}" type="button">Rename</button>
              <button class="text-btn danger" data-del-env="${env.id}" type="button">Delete</button>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill ${over ? "danger" : ""}" style="width:${pct}%"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:13px">
            <span class="num">${fmtMoney(spent)} spent</span>
            <strong class="num" style="color:${over ? "var(--danger)" : "var(--success)"}">
              ${over ? `${fmtMoney(Math.abs(diff))} over` : `${fmtMoney(diff)} left`}
            </strong>
          </div>
          ${txRows || schedRows ? `<div class="tx-mini-list">${txRows}${schedRows}</div>` : ""}
        </div>`;
      })
      .join("");

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">${MONTHS[ui.month]} Envelopes</h1>
          <p class="page-sub">Give every dollar a calm home without overthinking it.</p>
        </div>
        ${renderSubViewBar()}
      </div>

      ${renderDateControls(true)}

      <div class="grid-3">
        <div class="stat-card calm"><div class="stat-label">${ui.envMode === "actual" ? "Income" : "Expected income"}</div><div class="stat-val">${fmtMoney(kpiIncome)}</div></div>
        <div class="stat-card warm"><div class="stat-label">${ui.envMode === "actual" ? "Total spending" : "Total budgeted"}</div><div class="stat-val">${fmtMoney(kpiOut)}</div></div>
        <div class="stat-card calm"><div class="stat-label">${ui.envMode === "actual" ? "Safe to spend" : "Left to budget"}</div><div class="stat-val">${fmtMoney(kpiSafe)}</div></div>
      </div>

      <div class="card">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
          <div>
            <strong>Income, expected this month</strong>
            <div class="muted num">${leftToBudget >= 0 ? `${fmtMoney(leftToBudget)} left to budget` : `${fmtMoney(Math.abs(leftToBudget))} budgeted over expected`}</div>
          </div>
          <input type="number" step="1" min="0" id="expected-income-inp" class="inline-input" style="width:140px!important" value="${md.expectedIncome || 0}" />
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3 class="section-title">Quick add for ${MONTHS[ui.month]}</h3></div>
        <div class="quick-add-grid">
          <form class="quick-box" id="qa-income-form">
            <h4>Add income</h4>
            <div class="quick-row">
              <input type="text" id="qai-name" placeholder="Name (e.g. Freelance)" required />
              <input type="number" step="0.01" min="0.01" id="qai-amt" placeholder="Amount" required />
              <button type="submit" class="btn btn-primary">+ Income</button>
            </div>
          </form>
          <form class="quick-box" id="qa-spend-form">
            <h4>Add spending</h4>
            <div class="quick-row">
              <select id="qas-env">${state.envelopes.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select>
              <input type="text" id="qas-name" placeholder="Name (optional)" />
              <input type="number" step="0.01" min="0.01" id="qas-amt" placeholder="Amount" required />
              <button type="submit" class="btn btn-primary">+ Spend</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Income</h3>
          <button class="btn btn-sm" id="add-inc-btn" type="button">+ Add</button>
        </div>
        <div class="tx-mini-list">${incomeRows || `<p class="muted">No income logged yet for ${MONTHS[ui.month]}.</p>`}</div>
      </div>

      <div class="card-head" style="margin-top:22px">
        <div>
          <h3 class="section-title">Spending by category</h3>
          <span class="muted num">${fmtMoney(totalEnvLeft)} left across envelopes (${envLeftPct}% left)</span>
        </div>
        <button class="btn btn-primary btn-sm" id="new-env-btn" type="button">+ New category</button>
      </div>
      ${envCards}

      <div class="card" style="margin-top:20px">
        <div class="card-head"><h3 class="section-title">Debt &amp; Savings this month</h3></div>
        <div class="grid-2" style="margin-bottom:0">
          <div>
            <h4 style="margin:0 0 8px">Debt</h4>
            ${state.debts
              .map(
                (d) => `
              <div class="list-row" style="margin-bottom:6px">
                <span>${esc(d.name)}</span>
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="num muted">${fmtMoney(sum.debtActuals[d.id] || 0)} paid</span>
                  <input type="number" class="inline-input" data-debt-budget="${d.id}" value="${md.debtBudgets[d.id] ?? d.minPayment}" />
                </div>
              </div>`
              )
              .join("")}
          </div>
          <div>
            <h4 style="margin:0 0 8px">Savings</h4>
            ${state.funds
              .map(
                (f) => `
              <div class="list-row" style="margin-bottom:6px">
                <span>${esc(f.name)}</span>
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="num muted">${fmtMoney(sum.savingsActuals[f.id] || 0)} saved</span>
                  <input type="number" class="inline-input" data-sav-budget="${f.id}" value="${md.savingsBudgets[f.id] ?? 0}" />
                </div>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <div style="margin-top:18px">${renderNotesCard()}</div>
    `;

    bindDateControls(root);
    bindSubViewBar(root);
    bindNotesCard(root);

    root.querySelector("#expected-income-inp").addEventListener("change", (e) => {
      md.expectedIncome = parseFloat(e.target.value) || 0;
      saveState();
      renderView();
    });

    root.querySelector("#qa-income-form").addEventListener("submit", (e) => {
      e.preventDefault();
      md.transactions.push({
        id: uid(),
        type: "income",
        targetId: "",
        name: root.querySelector("#qai-name").value.trim(),
        amount: parseFloat(root.querySelector("#qai-amt").value) || 0,
        date: toISO(new Date(ui.year, ui.month, Math.min(now.getDate(), 28))),
        notes: ""
      });
      saveState();
      renderView();
    });

    root.querySelector("#qa-spend-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const targetId = root.querySelector("#qas-env").value;
      const envName = state.envelopes.find((x) => x.id === targetId)?.name || "Spend";
      md.transactions.push({
        id: uid(),
        type: "envelope",
        targetId,
        name: root.querySelector("#qas-name").value.trim() || envName,
        amount: parseFloat(root.querySelector("#qas-amt").value) || 0,
        date: toISO(new Date(ui.year, ui.month, Math.min(now.getDate(), 28))),
        notes: ""
      });
      saveState();
      renderView();
    });

    root.querySelector("#add-inc-btn").addEventListener("click", () => openTrackModal("income"));
    root.querySelector("#new-env-btn").addEventListener("click", () => {
      const name = prompt("New envelope category name:");
      if (name && name.trim()) {
        state.envelopes.push({ id: uid(), name: name.trim() });
        saveState();
        renderView();
      }
    });

    root.querySelectorAll("[data-env-budget]").forEach((inp) => {
      inp.addEventListener("change", () => {
        md.budgets[inp.dataset.envBudget] = parseFloat(inp.value) || 0;
        saveState();
        renderView();
      });
    });
    root.querySelectorAll("[data-debt-budget]").forEach((inp) => {
      inp.addEventListener("change", () => {
        md.debtBudgets[inp.dataset.debtBudget] = parseFloat(inp.value) || 0;
        saveState();
        renderView();
      });
    });
    root.querySelectorAll("[data-sav-budget]").forEach((inp) => {
      inp.addEventListener("change", () => {
        md.savingsBudgets[inp.dataset.savBudget] = parseFloat(inp.value) || 0;
        saveState();
        renderView();
      });
    });
    root.querySelectorAll("[data-quick-env]").forEach((b) => {
      b.addEventListener("click", () => openTrackModal("envelope", b.dataset.quickEnv));
    });
    root.querySelectorAll("[data-ren-env]").forEach((b) => {
      b.addEventListener("click", () => {
        const env = state.envelopes.find((x) => x.id === b.dataset.renEnv);
        if (!env) return;
        const next = prompt("Rename envelope:", env.name);
        if (next && next.trim()) {
          env.name = next.trim();
          saveState();
          renderView();
        }
      });
    });
    root.querySelectorAll("[data-del-env]").forEach((b) => {
      b.addEventListener("click", () => {
        state.envelopes = state.envelopes.filter((x) => x.id !== b.dataset.delEnv);
        saveState();
        renderView();
      });
    });
    root.querySelectorAll("[data-del-tx]").forEach((b) => {
      b.addEventListener("click", () => {
        md.transactions = md.transactions.filter((t) => t.id !== b.dataset.delTx);
        saveState();
        renderView();
      });
    });
  }

  /* -------------------- View 8: YEARLY REVIEW -------------------- */
  function renderYearly(root) {
    const monthly = MONTHS.map((name, i) => ({ name, short: MONTHS_SHORT[i], ...getMonthSummary(ui.year, i) }));
    const totIn = monthly.reduce((a, m) => a + m.income, 0);
    const totOut = monthly.reduce((a, m) => a + m.totalOut, 0);
    const net = totIn - totOut;
    const maxBar = Math.max(...monthly.map((m) => Math.max(m.income, m.totalOut)), 1);

    const totalSaved = state.funds.reduce((a, f) => a + (Number(f.saved) || 0), 0);
    const totalTarget = state.funds.reduce((a, f) => a + (Number(f.target) || 0), 0);
    const savPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

    const totalDebt = state.debts.reduce((a, d) => a + (Number(d.balance) || 0), 0);
    const totalMins = state.debts.reduce((a, d) => a + (Number(d.minPayment) || 0), 0);
    const roughInterest = state.debts.reduce((a, d) => a + (d.balance * (d.apr / 100)), 0);

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Yearly review — ${ui.year}</h1>
          <p class="page-sub">Zoom out and see the full rhythm of your year.</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          ${renderSubViewBar()}
          <div class="year-switch">
            <button type="button" id="yr-prev">←</button>
            <strong class="num">${ui.year}</strong>
            <button type="button" id="yr-next">→</button>
          </div>
        </div>
      </div>

      <div class="grid-3">
        <div class="stat-card calm"><div class="stat-label">Total income</div><div class="stat-val">${fmtMoney(totIn)}</div></div>
        <div class="stat-card warm"><div class="stat-label">Total money out</div><div class="stat-val">${fmtMoney(totOut)}</div></div>
        <div class="stat-card"><div class="stat-label">Net for the year</div><div class="stat-val">${fmtMoney(net, true)}</div></div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Month by month</h3>
          <span class="muted">Income (green) vs. Money out</span>
        </div>
        <div class="yearly-chart">
          ${monthly
            .map(
              (m) => `
            <div class="yr-col">
              <div class="yr-bars">
                <div class="yr-bar in" style="height:${Math.round((m.income / maxBar) * 100)}%" data-tip="${m.name} In: ${fmtMoney(m.income)}"></div>
                <div class="yr-bar out" style="height:${Math.round((m.totalOut / maxBar) * 100)}%" data-tip="${m.name} Out: ${fmtMoney(m.totalOut)}"></div>
              </div>
              <div class="yr-lbl">${m.short}</div>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="card" style="overflow-x:auto">
        <div class="card-head"><h3 class="section-title">Income &amp; spending, in full</h3></div>
        <table class="clean-table">
          <thead><tr><th>Month</th><th>In</th><th>Out</th><th>Net</th></tr></thead>
          <tbody>
            ${monthly
              .map(
                (m) => `
              <tr>
                <td>${m.name}</td>
                <td class="num">${fmtMoney(m.income)}</td>
                <td class="num">${fmtMoney(m.totalOut)}</td>
                <td class="num" style="color:${m.safeToSpend >= 0 ? "var(--success)" : "var(--danger)"}">${fmtMoney(m.safeToSpend, true)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>

      <div class="grid-2">
        <div class="card" style="margin-bottom:0">
          <div class="card-head"><h3 class="section-title">Savings, year to date</h3></div>
          <div class="stat-val">${savPct}% there</div>
          <div class="progress-track"><div class="progress-fill success" style="width:${savPct}%"></div></div>
          <p class="muted">${fmtMoney(Math.max(0, totalTarget - totalSaved))} left across ${state.funds.length} funds</p>
        </div>
        <div class="card" style="margin-bottom:0">
          <div class="card-head"><h3 class="section-title">Debt, year to date</h3></div>
          <div class="list-row" style="margin-bottom:6px"><span>Still owed</span><strong class="num">${fmtMoney(totalDebt)}</strong></div>
          <div class="list-row" style="margin-bottom:6px"><span>Paid yearly (minimums)</span><strong class="num">${fmtMoney(totalMins * 12)}</strong></div>
          <div class="list-row"><span>Rough annual interest cost</span><strong class="num">${fmtMoney(roughInterest)}</strong></div>
        </div>
      </div>
    `;

    bindDateControls(root);
    bindSubViewBar(root);
    bindTooltips(root);
  }

  /* -------------------- View 9: TRANSACTION LOG -------------------- */
  function renderLog(root) {
    const md = ensureMonth(ui.year, ui.month);
    const txs = [...md.transactions].sort((a, b) => b.date.localeCompare(a.date));
    const total = txs.reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const avg = txs.length ? total / txs.length : 0;

    const badgeFor = (t) => {
      if (t.type === "income") return `<span class="chip done">Income</span>`;
      if (t.type === "debt") {
        const d = state.debts.find((x) => x.id === t.targetId);
        return `<span class="chip info">${esc(d?.name || "Debt")}</span>`;
      }
      if (t.type === "savings") {
        const f = state.funds.find((x) => x.id === t.targetId);
        return `<span class="chip in-progress">${esc(f?.name || "Savings")}</span>`;
      }
      const e = state.envelopes.find((x) => x.id === t.targetId);
      return `<span class="chip not-started">${esc(e?.name || "Envelope")}</span>`;
    };

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Transaction log</h1>
          <p class="page-sub">Every logged entry for ${MONTHS[ui.month]} ${ui.year}.</p>
        </div>
        ${renderSubViewBar()}
      </div>

      ${renderDateControls(false)}

      <div class="grid-3">
        <div class="stat-card"><div class="stat-label">Transactions in ${MONTHS[ui.month]}</div><div class="stat-val">${txs.length}</div></div>
        <div class="stat-card"><div class="stat-label">Total tracked</div><div class="stat-val">${fmtMoney(total)}</div></div>
        <div class="stat-card"><div class="stat-label">Average per transaction</div><div class="stat-val">${fmtMoney(avg)}</div></div>
      </div>

      <div class="card">
        <div class="row-list">
          ${
            txs.length
              ? txs
                  .map(
                    (t) => `
              <div class="list-row">
                <div class="list-row-left">
                  <span class="date-tag">${fmtShortDate(t.date)}</span>
                  ${badgeFor(t)}
                  <span>${esc(t.name)}</span>
                </div>
                <strong class="num" style="color:${t.type === "income" ? "var(--success)" : "var(--ink)"}">
                  ${t.type === "income" ? fmtMoney(t.amount, true) : fmtMoney(t.amount)}
                </strong>
              </div>`
                  )
                  .join("")
              : `<p class="muted">No transactions logged in ${MONTHS[ui.month]} yet.</p>`
          }
        </div>
      </div>
    `;

    bindDateControls(root);
    bindSubViewBar(root);
  }

  /* -------------------- View 10: SETUP -------------------- */
  function renderSetup(root) {
    const guide = [
      ["Today", "Your calm daily anchor: safe-to-spend, upcoming bills, and goals in motion."],
      ["Home", "Monthly overview with Budget vs. Actuals bars and a spending donut chart."],
      ["Calendar", "Tap any date to schedule bills, paydays, debt payments, savings, or notes."],
      ["Goals", "Big-picture milestones with one-tap status cycling."],
      ["Savings", "Sinking funds with progress bars and automatic monthly pace estimates."],
      ["Debt", "Payoff tracker with Avalanche vs. Snowball focus order and payoff dates."],
      ["Envelopes", "12 monthly tabs, quick-add forms, Yearly review, and Transaction log."],
      ["Settings", "Name, pastel colorways, night mode, JSON backups, and yearly archives."]
    ];

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Getting started</h1>
          <p class="page-sub">Set your currency, starting cushion, and rollover preference.</p>
        </div>
        <button class="btn btn-primary" id="setup-tour-btn" type="button">✨ Take a two-minute tour</button>
      </div>

      <div class="stat-card calm" style="margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div>
          <strong>Take a two-minute tour</strong>
          <div class="muted">Six short stops that show where everything lives.</div>
        </div>
        <button class="btn btn-sm btn-primary" id="setup-tour-btn-2" type="button">Start tour →</button>
      </div>

      <div class="card">
        <div class="grid-2" style="margin-bottom:0">
          <div class="field">
            <label>Your currency</label>
            <select id="setup-currency">
              ${CURRENCIES.map((c) => `<option value="${c.code}" ${state.settings.currency === c.code ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Starting balance (added to first month)</label>
            <input type="number" step="0.01" id="setup-start-bal" value="${state.settings.startingBalance || 0}" />
          </div>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Roll over leftover money</strong>
            <div class="muted">Automatically carry positive unspent month-end balance into next month's income.</div>
          </div>
          <button class="toggle-switch ${state.settings.rollover ? "on" : ""}" id="setup-rollover" type="button" aria-label="Toggle rollover"></button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3 class="section-title">How each section works</h3></div>
        ${guide
          .map(
            ([t, d]) => `
          <div class="guide-item">
            <strong>${t}</strong>
            <div class="muted">${d}</div>
          </div>`
          )
          .join("")}
      </div>
    `;

    root.querySelector("#setup-tour-btn")?.addEventListener("click", () => startTour(0));
    root.querySelector("#setup-tour-btn-2")?.addEventListener("click", () => startTour(0));
    root.querySelector("#setup-currency").addEventListener("change", (e) => {
      state.settings.currency = e.target.value;
      saveState();
    });
    root.querySelector("#setup-start-bal").addEventListener("change", (e) => {
      state.settings.startingBalance = parseFloat(e.target.value) || 0;
      saveState();
    });
    root.querySelector("#setup-rollover").addEventListener("click", () => {
      state.settings.rollover = !state.settings.rollover;
      saveState();
      renderView();
    });
  }

  /* -------------------- View 11: SETTINGS -------------------- */
  function renderSettings(root) {
    const swatches = Object.entries(COLORWAYS)
      .map(
        ([key, cw]) => `
      <button class="swatch-btn ${state.settings.colorway === key ? "active" : ""}" data-cw="${key}" type="button">
        <span class="swatch-dot" style="background:${cw.primary}"></span>
        <span>${cw.label}</span>
      </button>`
      )
      .join("");

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-sub">Make Mindful Pocket feel like your space.</p>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3 class="section-title">Personalization</h3></div>
        <div class="grid-2" style="margin-bottom:0">
          <div class="field">
            <label>Your name</label>
            <input type="text" id="set-name" value="${esc(state.settings.name || "")}" />
          </div>
          <div class="field">
            <label>Your currency (${CURRENCIES.length} world currencies)</label>
            <select id="set-currency">
              ${CURRENCIES.map((c) => `<option value="${c.code}" ${state.settings.currency === c.code ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="field">
          <label>Pastel colorway</label>
          <div class="swatch-grid">
            ${swatches}
            <label class="swatch-btn ${state.settings.colorway === "custom" ? "active" : ""}" style="cursor:pointer">
              <input type="color" id="set-custom-color" value="${state.settings.customColor || "#8FC9B2"}" style="border:none;width:20px;height:20px;padding:0;background:none" />
              <span>Custom</span>
            </label>
          </div>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Night mode</strong>
            <div class="muted">Gentle low-glare palette for late-night check-ins.</div>
          </div>
          <button class="toggle-switch ${state.settings.nightMode ? "on" : ""}" id="set-night" type="button"></button>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Your data</h3>
          <span class="chip in-progress">Full version only</span>
        </div>
        <p class="muted" style="margin-top:0">Backups, restore, and blank fresh-start reset are unlocked in the full Etsy version.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;opacity:0.65">
          <button class="btn" id="btn-export" type="button">Download a backup (JSON)</button>
          <button class="btn" id="btn-import-lock" type="button">Restore from a backup</button>
          <button class="btn btn-danger" id="btn-reset" type="button">Erase everything &amp; start fresh</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="section-title">Yearly archive</h3>
          <span class="chip in-progress">Full version only</span>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;opacity:0.65">
          <input type="text" id="arc-label" placeholder="e.g. 2026 Snapshot" style="max-width:260px" disabled />
          <button class="btn btn-primary" id="btn-archive" type="button">Archive &amp; start fresh</button>
        </div>
        <p class="muted">No archived years yet.</p>
      </div>
    `;

    root.querySelector("#set-name").addEventListener("input", (e) => {
      state.settings.name = e.target.value;
      saveState();
      applyTheme();
    });
    root.querySelector("#set-currency").addEventListener("change", (e) => {
      state.settings.currency = e.target.value;
      saveState();
      renderView();
    });
    root.querySelectorAll("[data-cw]").forEach((b) => {
      b.addEventListener("click", () => {
        state.settings.colorway = b.dataset.cw;
        saveState();
        applyTheme();
        renderView();
      });
    });
    root.querySelector("#set-custom-color").addEventListener("input", (e) => {
      state.settings.colorway = "custom";
      state.settings.customColor = e.target.value;
      saveState();
      applyTheme();
    });
    root.querySelector("#set-night").addEventListener("click", () => {
      state.settings.nightMode = !state.settings.nightMode;
      saveState();
      applyTheme();
      renderView();
    });
    ["#btn-export", "#btn-import-lock", "#btn-reset", "#btn-archive"].forEach((sel) => {
      root.querySelector(sel)?.addEventListener("click", openDemoLimitModal);
    });
    return;
    root.querySelector("#btn-export").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `mindful-pocket-backup-${TODAY_ISO}.json`;
      a.click();
    });
    root.querySelector("#inp-import").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (parsed && parsed.settings && parsed.months) {
            state = parsed;
            saveState();
            applyTheme();
            renderView();
          }
        } catch {
          alert("Could not read that backup file.");
        }
      };
      reader.readAsText(file);
    });
    root.querySelector("#btn-demo").addEventListener("click", () => {
      if (confirm("Replace current data with the sample demo data?")) {
        state = window.createInitialState();
        saveState();
        applyTheme();
        renderView();
      }
    });
    root.querySelector("#btn-reset").addEventListener("click", () => {
      if (confirm("Erase all transactions, funds, debts, goals, and calendar items to start completely fresh?")) {
        state = window.createBlankState(state.settings);
        saveState();
        applyTheme();
        renderView();
      }
    });
    root.querySelector("#btn-archive").addEventListener("click", () => {
      const label = root.querySelector("#arc-label").value.trim() || `${ui.year} Archive`;
      const prevArchives = state.archives || [];
      const snapshot = { label, createdAt: TODAY_ISO, data: state };
      state = window.createBlankState(state.settings);
      state.archives = [...prevArchives, { label: snapshot.label, createdAt: snapshot.createdAt }];
      saveState();
      renderView();
    });
  }

  /* -------------------- Main Render Router -------------------- */
  function renderView() {
    const root = document.getElementById("view-root");
    root.classList.remove("active");
    void root.offsetWidth; // trigger fade animation
    root.classList.add("active");

    switch (ui.view) {
      case "setup": renderSetup(root); break;
      case "home": renderHome(root); break;
      case "today": renderToday(root); break;
      case "calendar": renderCalendar(root); break;
      case "goals": renderGoals(root); break;
      case "savings": renderSavings(root); break;
      case "debt": renderDebt(root); break;
      case "envelopes": renderEnvelopes(root); break;
      case "yearly": renderYearly(root); break;
      case "log": renderLog(root); break;
      case "settings": renderSettings(root); break;
      default: renderToday(root);
    }
  }

  /* -------------------- Quick Command Palette (Ctrl+K / Cmd+K) -------------------- */
  function openCommandPalette() {
    const bd = document.getElementById("cmd-backdrop");
    const inp = document.getElementById("cmd-input");
    bd.classList.add("open");
    bd.setAttribute("aria-hidden", "false");
    inp.value = "";
    renderCommandResults("");
    setTimeout(() => inp.focus(), 30);
  }

  function closeCommandPalette() {
    const bd = document.getElementById("cmd-backdrop");
    bd.classList.remove("open");
    bd.setAttribute("aria-hidden", "true");
  }

  function renderCommandResults(q) {
    const query = q.trim().toLowerCase();
    const items = [
      { label: "✨ Take a two-minute tour (6 stops)", hint: "Guide", act: () => startTour(0) },
      { label: "+ Track spending", hint: "Action", act: () => openTrackModal() },
      { label: "+ 24h Impulse Pause", hint: "Action", act: () => openImpulseModal() },
      { label: "Toggle Night mode", hint: "Theme", act: () => { state.settings.nightMode = !state.settings.nightMode; saveState(); applyTheme(); renderView(); } },
      { label: "Go to Today", hint: "View", act: () => navigate("today") },
      { label: "Go to Home (Charts)", hint: "View", act: () => navigate("home") },
      { label: "Go to Envelopes", hint: "View", act: () => navigate("envelopes") },
      { label: "Go to Yearly review", hint: "View", act: () => navigate("yearly") },
      { label: "Go to Transaction log", hint: "View", act: () => navigate("log") },
      { label: "Go to Calendar", hint: "View", act: () => navigate("calendar") },
      { label: "Go to Savings", hint: "View", act: () => navigate("savings") },
      { label: "Go to Debt", hint: "View", act: () => navigate("debt") },
      { label: "Go to Goals", hint: "View", act: () => navigate("goals") },
      { label: "Go to Setup", hint: "View", act: () => navigate("setup") },
      { label: "Go to Settings", hint: "View", act: () => navigate("settings") }
    ];

    state.envelopes.forEach((e) =>
      items.push({ label: `Envelope: ${e.name}`, hint: "Category", act: () => navigate("envelopes") })
    );
    state.funds.forEach((f) =>
      items.push({ label: `Savings: ${f.name} (${fmtMoney(f.saved)})`, hint: "Fund", act: () => navigate("savings") })
    );
    state.debts.forEach((d) =>
      items.push({ label: `Debt: ${d.name} (${fmtMoney(d.balance)})`, hint: "Debt", act: () => navigate("debt") })
    );
    const md = ensureMonth(ui.year, ui.month);
    md.transactions.forEach((t) =>
      items.push({ label: `${t.name} · ${fmtMoney(t.amount)}`, hint: fmtShortDate(t.date), act: () => navigate("log") })
    );

    const filtered = query ? items.filter((x) => x.label.toLowerCase().includes(query)) : items.slice(0, 10);
    const container = document.getElementById("cmd-results");
    container.innerHTML = filtered.length
      ? filtered
          .slice(0, 12)
          .map(
            (x, idx) => `
          <button class="cmd-item" data-cmd-idx="${idx}" type="button">
            <span>${esc(x.label)}</span>
            <span class="muted">${esc(x.hint)}</span>
          </button>`
          )
          .join("")
      : `<div class="muted" style="padding:12px">No matches for "${esc(q)}"</div>`;

    container.querySelectorAll("[data-cmd-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = filtered[Number(btn.dataset.cmdIdx)];
        closeCommandPalette();
        if (picked) picked.act();
      });
    });
  }

  /* -------------------- Interactive 6-Stop Guided Tour -------------------- */
  const TOUR_STOPS = [
    {
      view: "today",
      title: "1. Today — Your Safe-to-Spend Anchor",
      body: "Start here each day. See one clear Safe to Spend number, park tempting buys in the 24-Hour Impulse Pause, and check upcoming bills."
    },
    {
      view: "envelopes",
      title: "2. Envelopes — Simple Monthly Jars",
      body: "Give each category a monthly budget and use Quick Add to log a spend or income in 3 seconds—also includes Yearly review & Transaction log."
    },
    {
      view: "calendar",
      title: "3. Calendar — Bills & Paydays",
      body: "Tap any date to add repeating paydays (green) or bills (pink). Paydays count right away; bills wait until they're due."
    },
    {
      view: "home",
      title: "4. Home — Visual Monthly Charts",
      body: "See Budget vs. Actuals bars and your Spending Donut chart at a glance—no spreadsheet formulas needed."
    },
    {
      view: "savings",
      title: "5. Savings, Debt & Goals",
      body: "Track sinking funds with automatic monthly pace estimates, prioritize debt payoff (Avalanche or Snowball), and tap Goal badges to update progress."
    },
    {
      view: "settings",
      title: "6. Settings & Quick Search (⌘K)",
      body: "Pick from 5 pastel themes, toggle Night mode, press Ctrl+K / ⌘K to jump anywhere, or click Erase everything & start fresh when you're ready!"
    }
  ];

  let tourIdx = 0;

  function renderTourStep() {
    const card = document.getElementById("tour-card");
    const stop = TOUR_STOPS[tourIdx];
    if (!card || !stop) return;
    navigate(stop.view);
    document.getElementById("tour-kicker").textContent = `Take a two-minute tour · Stop ${tourIdx + 1} of ${TOUR_STOPS.length}`;
    document.getElementById("tour-title").textContent = stop.title;
    document.getElementById("tour-body").textContent = stop.body;
    document.getElementById("tour-dots").innerHTML = TOUR_STOPS.map(
      (_, i) => `<span class="tour-dot ${i === tourIdx ? "active" : ""}"></span>`
    ).join("");
    document.getElementById("tour-prev").style.display = tourIdx === 0 ? "none" : "inline-flex";
    document.getElementById("tour-next").textContent =
      tourIdx === TOUR_STOPS.length - 1 ? "Finish tour ✓" : "Next stop →";
    card.hidden = false;
  }

  function startTour(idx = 0) {
    tourIdx = idx;
    renderTourStep();
  }

  function closeTour() {
    const card = document.getElementById("tour-card");
    if (card) card.hidden = true;
  }

  /* -------------------- Bootstrap -------------------- */
  document.querySelectorAll("#main-nav > .nav-item, .nav-group > .nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      if (view === "envelopes" && ["envelopes", "yearly", "log"].includes(ui.view)) {
        ui.drawerOpen = !ui.drawerOpen;
        updateNavHighlight();
        return;
      }
      navigate(view);
    });
  });
  document.getElementById("brand-home").addEventListener("click", () => navigate("today"));

  document.getElementById("global-track-btn").addEventListener("click", () => openTrackModal());
  document.getElementById("mobile-quick-add").addEventListener("click", () => openTrackModal());
  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
    document.getElementById("drawer-backdrop").classList.toggle("open");
  });
  document.getElementById("drawer-backdrop").addEventListener("click", closeMobileDrawer);

  document.getElementById("cmd-open-btn").addEventListener("click", openCommandPalette);
  document.getElementById("cmd-close").addEventListener("click", closeCommandPalette);
  document.getElementById("cmd-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "cmd-backdrop") closeCommandPalette();
  });
  document.getElementById("cmd-input").addEventListener("input", (e) => renderCommandResults(e.target.value));

  document.getElementById("tour-open-btn")?.addEventListener("click", () => startTour(0));
  document.getElementById("tour-close")?.addEventListener("click", closeTour);
  document.getElementById("tour-prev")?.addEventListener("click", () => {
    if (tourIdx > 0) { tourIdx--; renderTourStep(); }
  });
  document.getElementById("tour-next")?.addEventListener("click", () => {
    if (tourIdx < TOUR_STOPS.length - 1) { tourIdx++; renderTourStep(); }
    else closeTour();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCommandPalette();
    } else if (e.key === "Escape") {
      closeCommandPalette();
      closeModal();
      closeTour();
    }
  });

  applyTheme();
  updateDemoBanner();
  updateNavHighlight();
  renderView();
})();
