/* ==========================================================================
   Mindful Pocket — Currencies, Pastel Themes & Original Demo Dataset
   ========================================================================== */

window.MP_CONSTANTS = {
  MONTHS: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ],
  MONTHS_SHORT: [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ],
  CURRENCIES: [
    { code: "USD", name: "US Dollar ($)" },
    { code: "EUR", name: "Euro (€)" },
    { code: "GBP", name: "British Pound (£)" },
    { code: "JPY", name: "Japanese Yen (¥)" },
    { code: "CAD", name: "Canadian Dollar (CA$)" },
    { code: "AUD", name: "Australian Dollar (A$)" },
    { code: "NZD", name: "New Zealand Dollar (NZ$)" },
    { code: "CHF", name: "Swiss Franc (CHF)" },
    { code: "CNY", name: "Chinese Yuan (¥)" },
    { code: "HKD", name: "Hong Kong Dollar (HK$)" },
    { code: "SGD", name: "Singapore Dollar (S$)" },
    { code: "INR", name: "Indian Rupee (₹)" },
    { code: "KRW", name: "South Korean Won (₩)" },
    { code: "MXN", name: "Mexican Peso (MX$)" },
    { code: "BRL", name: "Brazilian Real (R$)" },
    { code: "ZAR", name: "South African Rand (R)" },
    { code: "SEK", name: "Swedish Krona (kr)" },
    { code: "NOK", name: "Norwegian Krone (kr)" },
    { code: "DKK", name: "Danish Krone (kr)" },
    { code: "PLN", name: "Polish Zloty (zł)" },
    { code: "TRY", name: "Turkish Lira (₺)" },
    { code: "AED", name: "UAE Dirham (AED)" },
    { code: "SAR", name: "Saudi Riyal (SAR)" },
    { code: "THB", name: "Thai Baht (฿)" },
    { code: "IDR", name: "Indonesian Rupiah (Rp)" },
    { code: "MYR", name: "Malaysian Ringgit (RM)" },
    { code: "PHP", name: "Philippine Peso (₱)" },
    { code: "VND", name: "Vietnamese Dong (₫)" },
    { code: "ILS", name: "Israeli Shekel (₪)" },
    { code: "EGP", name: "Egyptian Pound (E£)" },
    { code: "NGN", name: "Nigerian Naira (₦)" },
    { code: "ARS", name: "Argentine Peso (ARS)" },
    { code: "CLP", name: "Chilean Peso (CLP)" },
    { code: "COP", name: "Colombian Peso (COP)" },
    { code: "CZK", name: "Czech Koruna (Kč)" },
    { code: "HUF", name: "Hungarian Forint (Ft)" },
    { code: "RON", name: "Romanian Leu (lei)" },
    { code: "PKR", name: "Pakistani Rupee (Rs)" },
    { code: "BDT", name: "Bangladeshi Taka (৳)" }
  ],
  COLORWAYS: {
    mint: {
      label: "Seafoam & Coral",
      primary: "#3AA88E",
      primaryStrong: "#1E7E68",
      bg: "#E6F0EC",
      surfaceAlt: "#D5EAE1",
      line: "#B3D4C6",
      ink: "#162B24",
      inkSoft: "#4E6E63"
    },
    peach: {
      label: "Sunset Peach",
      primary: "#EE8C6E",
      primaryStrong: "#C85535",
      bg: "#F8EAE4",
      surfaceAlt: "#F3D9CE",
      line: "#E3BBA9",
      ink: "#361E17",
      inkSoft: "#7A554A"
    },
    periwinkle: {
      label: "Iris Blue",
      primary: "#738FE2",
      primaryStrong: "#4461BA",
      bg: "#E8ECF9",
      surfaceAlt: "#D7DFF5",
      line: "#B8C6EA",
      ink: "#1B233D",
      inkSoft: "#525F87"
    },
    buttercup: {
      label: "Warm Honey",
      primary: "#DFAF3B",
      primaryStrong: "#A87710",
      bg: "#F6EFE0",
      surfaceAlt: "#EFE1C3",
      line: "#DEC89A",
      ink: "#332810",
      inkSoft: "#78643A"
    },
    lilac: {
      label: "Berry Lilac",
      primary: "#AC7ED6",
      primaryStrong: "#7A47AB",
      bg: "#EFE8F7",
      surfaceAlt: "#E2D5F2",
      line: "#CBB5E6",
      ink: "#2A1B3D",
      inkSoft: "#6A5385"
    }
  },
  DEFAULT_ENVELOPES: [
    "Rent / Home",
    "Utilities & Wi-Fi",
    "Groceries",
    "Dining Out",
    "Cafe & Treats",
    "Transit & Fuel",
    "Wardrobe",
    "Fun & Hobbies",
    "Subscriptions",
    "Self-Care",
    "Wellness & Gym",
    "Weekend Trips",
    "Gifts & Kindness",
    "Buffer / Misc"
  ]
};

window.createInitialState = function () {
  const uid = () => Math.random().toString(36).slice(2, 10);
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-11
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (yr, mo, day) => `${yr}-${pad(mo + 1)}-${pad(day)}`;

  const envelopes = window.MP_CONSTANTS.DEFAULT_ENVELOPES.map((name, idx) => ({
    id: `env_${idx + 1}`,
    name
  }));

  const defaultBudgets = {
    env_1: 1380,
    env_2: 145,
    env_3: 420,
    env_4: 160,
    env_5: 55,
    env_6: 130,
    env_7: 70,
    env_8: 90,
    env_9: 52,
    env_10: 65,
    env_11: 60,
    env_12: 100,
    env_13: 50,
    env_14: 80
  };

  const funds = [
    {
      id: "fund_1",
      name: "Rainy Day Cushion",
      target: 10000,
      saved: 4200,
      targetDate: `${y + 1}-09-01`
    },
    {
      id: "fund_2",
      name: "Kyoto Autumn Trip",
      target: 4500,
      saved: 1850,
      targetDate: `${y + 1}-10-15`
    },
    {
      id: "fund_3",
      name: "Studio & Home Fund",
      target: 12000,
      saved: 3100,
      targetDate: `${y + 2}-05-01`
    }
  ];

  const debts = [
    {
      id: "debt_1",
      name: "Emerald Rewards Card",
      balance: 2650,
      initialBalance: 4200,
      apr: 18.4,
      minPayment: 120
    },
    {
      id: "debt_2",
      name: "Hybrid Auto Loan",
      balance: 8900,
      initialBalance: 13500,
      apr: 5.9,
      minPayment: 270
    },
    {
      id: "debt_3",
      name: "Education Loan",
      balance: 11200,
      initialBalance: 14000,
      apr: 4.5,
      minPayment: 190
    }
  ];

  const goals = [
    {
      id: uid(),
      title: "Build a 3-month calm cushion",
      targetDate: `${y + 1}-09-01`,
      status: "in-progress",
      notes: "Auto-transferring $200 every second Friday."
    },
    {
      id: uid(),
      title: "Clear Emerald Rewards Card",
      targetDate: `${y + 1}-04-01`,
      status: "in-progress",
      notes: "Putting any freelance bonus straight here."
    },
    {
      id: uid(),
      title: "Book Kyoto flights with savings",
      targetDate: `${y + 1}-06-15`,
      status: "not-started",
      notes: "Wait for spring fare drop."
    },
    {
      id: uid(),
      title: "Cancel two unused streaming trials",
      targetDate: iso(y, m, 22),
      status: "in-progress",
      notes: "Check Subscriptions envelope before renewal."
    },
    {
      id: uid(),
      title: "Set up separate bills-only checking",
      targetDate: iso(y, Math.max(0, m - 1), 10),
      status: "done",
      notes: "No more accidental bill overlap!"
    }
  ];

  // Build 12 months for current year
  const monthsData = {};
  for (let mo = 0; mo < 12; mo++) {
    const key = `${y}-${pad(mo + 1)}`;
    const isPastOrCurrent = mo <= m;
    const tx = [];

    if (isPastOrCurrent) {
      // Paychecks
      tx.push({
        id: uid(),
        type: "income",
        name: "Studio Paycheck #1",
        amount: 2150,
        date: iso(y, mo, 1),
        notes: ""
      });
      if (mo < m || now.getDate() >= 15) {
        tx.push({
          id: uid(),
          type: "income",
          name: "Studio Paycheck #2",
          amount: 2150,
          date: iso(y, mo, 15),
          notes: ""
        });
      }

      // Envelope spends
      tx.push(
        { id: uid(), type: "envelope", targetId: "env_1", name: "Apartment Rent", amount: 1380, date: iso(y, mo, 1), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_2", name: "Fiber Internet", amount: 65, date: iso(y, mo, 4), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_3", name: "Weekly Market Run", amount: 164, date: iso(y, mo, 3), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_3", name: "Fresh Produce & Pantry", amount: 188, date: iso(y, mo, 10), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_4", name: "Noodle Spot with Friends", amount: 48, date: iso(y, mo, 6), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_5", name: "Matcha & Croissant", amount: 18, date: iso(y, mo, 8), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_6", name: "Metro Pass", amount: 75, date: iso(y, mo, 2), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_9", name: "Cloud & Music", amount: 26, date: iso(y, mo, 5), notes: "" },
        { id: uid(), type: "envelope", targetId: "env_11", name: "Climbing Gym", amount: 60, date: iso(y, mo, 3), notes: "" }
      );

      if (mo === m) {
        tx.push({
          id: uid(),
          type: "envelope",
          targetId: "env_13",
          name: "Birthday Gift for Sam",
          amount: 115,
          date: iso(y, mo, 7),
          notes: "Went a little over — totally okay!"
        });
      }

      // Debt & Savings logged for past months
      if (mo < m) {
        tx.push(
          { id: uid(), type: "debt", targetId: "debt_1", name: "Emerald Card Payment", amount: 120, date: iso(y, mo, 18), notes: "" },
          { id: uid(), type: "debt", targetId: "debt_2", name: "Auto Loan Payment", amount: 270, date: iso(y, mo, 20), notes: "" },
          { id: uid(), type: "debt", targetId: "debt_3", name: "Education Loan Payment", amount: 190, date: iso(y, mo, 22), notes: "" },
          { id: uid(), type: "savings", targetId: "fund_1", name: "Cushion Transfer", amount: 200, date: iso(y, mo, 16), notes: "" }
        );
      }
    }

    monthsData[key] = {
      expectedIncome: 4300,
      budgets: { ...defaultBudgets },
      debtBudgets: { debt_1: 120, debt_2: 270, debt_3: 190 },
      savingsBudgets: { fund_1: 200, fund_2: 125, fund_3: 150 },
      transactions: tx,
      notes:
        mo === m
          ? "Remember: groceries + utilities are covered. Keep a little wiggle room for Sam's dinner next week."
          : ""
    };
  }

  // Calendar events (recurring & upcoming in current month)
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowIso = iso(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());

  const calendarEvents = [
    {
      id: uid(),
      date: tomorrowIso,
      type: "bill",
      title: "Mobile & Data Bill",
      amount: 45,
      mapKind: "envelope",
      mapTargetId: "env_2",
      repeat: "monthly",
      paidDates: []
    },
    {
      id: uid(),
      date: iso(y, m, 15),
      type: "payday",
      title: "Studio Paycheck #2",
      amount: 2150,
      mapKind: "income",
      mapTargetId: "",
      repeat: "monthly",
      paidDates: []
    },
    {
      id: uid(),
      date: iso(y, m, 16),
      type: "savings",
      title: "Rainy Day Cushion Transfer",
      amount: 200,
      mapKind: "savings",
      mapTargetId: "fund_1",
      repeat: "monthly",
      paidDates: []
    },
    {
      id: uid(),
      date: iso(y, m, 20),
      type: "debt",
      title: "Hybrid Auto Loan",
      amount: 270,
      mapKind: "debt",
      mapTargetId: "debt_2",
      repeat: "monthly",
      paidDates: []
    },
    {
      id: uid(),
      date: iso(y, m, 24),
      type: "note",
      title: "Check holiday gift list",
      amount: 0,
      mapKind: "none",
      mapTargetId: "",
      repeat: "none",
      paidDates: []
    }
  ];

  return {
    settings: {
      name: "Maya",
      currency: "USD",
      startingBalance: 0,
      rollover: false,
      colorway: "mint",
      customColor: "#8FC9B2",
      nightMode: false,
      debtStrategy: "avalanche"
    },
    envelopes,
    funds,
    debts,
    goals,
    months: monthsData,
    calendarEvents,
    impulsePause: [
      {
        id: uid(),
        title: "Wireless Mechanical Keyboard",
        amount: 115,
        envelopeId: "env_8",
        createdAt: Date.now() - 1000 * 60 * 60 * 18 // 18h ago (6h left)
      },
      {
        id: uid(),
        title: "Linen Desk Lamp",
        amount: 64,
        envelopeId: "env_1",
        createdAt: Date.now() - 1000 * 60 * 60 * 26 // 26h ago (ready!)
      }
    ],
    impulseSavedTotal: 145,
    archives: []
  };
};

window.createBlankState = function (preserveSettings = {}) {
  const envelopes = window.MP_CONSTANTS.DEFAULT_ENVELOPES.map((name, idx) => ({
    id: `env_${idx + 1}`,
    name
  }));
  return {
    settings: {
      name: preserveSettings.name || "Friend",
      currency: preserveSettings.currency || "USD",
      startingBalance: 0,
      rollover: false,
      colorway: preserveSettings.colorway || "mint",
      customColor: preserveSettings.customColor || "#8FC9B2",
      nightMode: Boolean(preserveSettings.nightMode),
      debtStrategy: "avalanche"
    },
    envelopes,
    funds: [],
    debts: [],
    goals: [],
    months: {},
    calendarEvents: [],
    impulsePause: [],
    impulseSavedTotal: 0,
    archives: []
  };
};
