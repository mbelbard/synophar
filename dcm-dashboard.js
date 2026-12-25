(() => {
  let orderMonth = localISODate().slice(0, 7);
  let exampleMonth = '2026-12';
  let showExamples = new URLSearchParams(location.search).get('dcm') === 'exemples';
  let dmpCustomRange = null;
  let rangePickerOpen = false;
  let pendingRangeStart = null;
  let calendarMonth = showExamples ? exampleMonth : orderMonth;
  const dcmClientCategories = ['Grossiste', 'Pharmacie', 'B2B', 'B2C', 'Export'];
  let selectedClientCategory = dcmClientCategories[0];

  // Dashboard Clients – état du calendrier de période
  let clientsCustomRange = null;
  let clientsRangePickerOpen = false;
  let clientsPendingRangeStart = null;
  let clientsCalendarMonth = '2026-12';
  const clientsDefaultRange = { start: '2026-12-01', end: '2026-12-31' };

  // Dashboard Clients – filtres
  let clientsDmpFilter = '';
  let clientsSearchQuery = '';
  let clientsSortCol = 'realized';
  let clientsSortDir = -1; // -1 = desc

  const exampleCutoff = '2026-12-31';
  const objectivesStorageKey = 'synophar-dcm-objectives-v1';
  const dmpObjectivesStorageKey = 'synophar-dcm-dmp-objectives-v1';

  function sampleOrder(date, status, price = 0, dcmDelegate = '') {
    return { date, status, dcmDelegate, lines: [{ qty: 1, price, discount: 0 }] };
  }

  const dmpRoster = [
    { name: 'LAFHAL Khalil',      share: 0.11, monthlyDefault: 3000 },
    { name: 'BOUCHENNAFA Ahmed',  share: 0.09, monthlyDefault: 2500 },
    { name: 'BENAMMI Ismail',     share: 0.08, monthlyDefault: 2200 },
    { name: 'BAKHLIFA Samir',     share: 0.07, monthlyDefault: 2000 },
    { name: 'ARHZAF Safouane',    share: 0.10, monthlyDefault: 2800 },
    { name: 'FATH Nassima',       share: 0.12, monthlyDefault: 3500 },
    { name: 'ZERROU Othmane',     share: 0.09, monthlyDefault: 2500 },
    { name: 'LABKER Othman',      share: 0.12, monthlyDefault: 4000 },
    { name: 'GHABRAOUI Oumaima',  share: 0.06, monthlyDefault: 1800 },
    { name: 'LAMINE Ismail',      share: 0.09, monthlyDefault: 3000 },
    { name: 'SBEROU Tarik',       share: 0.07, monthlyDefault: 2500 },
  ];

  const dmpAliases = new Map([
    ['khalil',      'OUELD LAFHAL Khalil'],
    ['a.bouchenafa','BOUCHENNAFA Ahmed'],
    ['ismail.b',    'BENAMMI Ismail'],
    ['safoine',     'ARHZAF Safouane Mohammed'],
    ['nassima',     'FATH Nassima'],
    ['othmane',     'othmane zerrou'],
    ['o.h.l',       'LABKER Othman Hassan'],
    ['ismail .l',   'LAMINE Ismail'],
    ['tarik',       'SBEROU TARIK'],
    ...dmpRoster.map(entry => [entry.name.toLocaleLowerCase('fr-MA'), entry.name]),
  ]);

  function normalizeDmpName(raw) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return '';
    return dmpAliases.get(trimmed.toLocaleLowerCase('fr-MA')) || trimmed;
  }

  // Monthly realized CA totals, open order counts [processed-uninvoiced, ongoing, blocked], and CA target.
  const exampleMonths = [
    { realized:  85000, open: [1, 3, 1], target:  90000 },
    { realized: 105000, open: [2, 4, 1], target: 100000 },
    { realized: 122000, open: [1, 5, 2], target: 115000 },
    { realized:  98000, open: [2, 3, 1], target: 120000 },
    { realized: 134000, open: [2, 5, 2], target: 125000 },
    { realized: 148000, open: [3, 6, 1], target: 140000 },
    { realized: 132000, open: [1, 4, 2], target: 145000 },
    { realized: 118000, open: [2, 5, 1], target: 130000 },
    { realized: 166000, open: [3, 4, 2], target: 155000 },
    { realized: 192000, open: [2, 6, 3], target: 180000 },
    { realized: 215000, open: [2, 5, 2], target: 205000 },
    { realized: 198000, open: [3, 6, 2], target: 220000 },
  ];

  const defaultLiveObjectives = {
    '2026-01':  8000, '2026-02':  9500, '2026-03': 11000,
    '2026-04': 10500, '2026-05': 12500, '2026-06': 14000,
    '2026-07': 13000, '2026-08': 11500, '2026-09': 15000,
    '2026-10': 17000, '2026-11': 18000, '2026-12': 20000,
  };

  const defaultDmpMonthlyTargets = Object.fromEntries(
    dmpRoster.map(entry => [entry.name.toLocaleLowerCase('fr-MA'), entry.monthlyDefault])
  );

  const exampleTargets = Object.fromEntries(
    exampleMonths.map((entry, index) => [`2026-${String(index + 1).padStart(2, '0')}`, entry.target])
  );

  const exampleOrders = exampleMonths.flatMap(({ realized, open }, monthIndex) => {
    const month = `2026-${String(monthIndex + 1).padStart(2, '0')}`;
    let assigned = 0;
    const billed = dmpRoster.flatMap((entry, delegateIndex) => {
      const revenue = delegateIndex === dmpRoster.length - 1
        ? realized - assigned
        : Math.round(realized * entry.share);
      assigned += revenue;
      const firstHalf  = Math.round(revenue * 0.45);
      const secondHalf = revenue - firstHalf;
      const day1 = String(2  + delegateIndex).padStart(2, '0');
      const day2 = String(15 + delegateIndex).padStart(2, '0');
      return [
        sampleOrder(`${month}-${day1}`, [8, 7, 9][delegateIndex % 3],       firstHalf,  entry.name),
        sampleOrder(`${month}-${day2}`, [7, 8, 9][(delegateIndex + 1) % 3], secondHalf, entry.name),
      ];
    });
    const otherOrders = open.flatMap((count, index) =>
      Array.from({ length: count }, () => sampleOrder(`${month}-${26 + index}`, [6, 1, 2][index])));
    return [...billed, ...otherOrders];
  });

  // ─── Données de démonstration : 24 pharmacies fictives ───────────────────────
  // Réparties entre les DMP du roster. Identifiées explicitement comme démo.
  const demoPharmacies = [
    { code: 'PHA-D01', name: 'Pharmacie Al Amal',         city: 'Casablanca',  dmp: 'FATH Nassima',             ca: 42000, objective: 45000, orderCount: 18, ytd: 420000 },
    { code: 'PHA-D02', name: 'Pharmacie Al Wafaa',         city: 'Rabat',       dmp: 'FATH Nassima',             ca: 38500, objective: 40000, orderCount: 15, ytd: 385000 },
    { code: 'PHA-D03', name: 'Pharmacie Atlas',            city: 'Casablanca',  dmp: 'LABKER Othman Hassan',     ca: 51000, objective: 50000, orderCount: 22, ytd: 510000 },
    { code: 'PHA-D04', name: 'Pharmacie du Parc',          city: 'Marrakech',   dmp: 'OUELD LAFHAL Khalil',      ca: 29000, objective: 35000, orderCount: 12, ytd: 290000 },
    { code: 'PHA-D05', name: 'Pharmacie Chems',            city: 'Fès',         dmp: 'LAMINE Ismail',            ca: 33500, objective: 32000, orderCount: 14, ytd: 335000 },
    { code: 'PHA-D06', name: 'Pharmacie Al Hikma',         city: 'Meknès',      dmp: 'LAMINE Ismail',            ca: 27000, objective: 30000, orderCount: 11, ytd: 270000 },
    { code: 'PHA-D07', name: 'Pharmacie Gharnata',         city: 'Marrakech',   dmp: 'OUELD LAFHAL Khalil',      ca: 44500, objective: 42000, orderCount: 19, ytd: 445000 },
    { code: 'PHA-D08', name: 'Pharmacie Nour',             city: 'Agadir',      dmp: 'SBEROU TARIK',             ca: 36000, objective: 38000, orderCount: 16, ytd: 360000 },
    { code: 'PHA-D09', name: 'Pharmacie Souss',            city: 'Agadir',      dmp: 'SBEROU TARIK',             ca: 31000, objective: 33000, orderCount: 13, ytd: 310000 },
    { code: 'PHA-D10', name: 'Pharmacie Zitoun',           city: 'Meknès',      dmp: 'BENAMMI Ismail',           ca: 25500, objective: 28000, orderCount: 10, ytd: 255000 },
    { code: 'PHA-D11', name: 'Pharmacie Al Farah',         city: 'Oujda',       dmp: 'ARHZAF Safouane Mohammed', ca: 22000, objective: 25000, orderCount:  9, ytd: 220000 },
    { code: 'PHA-D12', name: 'Pharmacie Al Majd',          city: 'Oujda',       dmp: 'ARHZAF Safouane Mohammed', ca: 19500, objective: 22000, orderCount:  8, ytd: 195000 },
    { code: 'PHA-D13', name: 'Pharmacie Badr',             city: 'Tanger',      dmp: 'othmane zerrou',           ca: 48000, objective: 48000, orderCount: 20, ytd: 480000 },
    { code: 'PHA-D14', name: 'Pharmacie Al Riyad',         city: 'Tanger',      dmp: 'othmane zerrou',           ca: 41000, objective: 43000, orderCount: 17, ytd: 410000 },
    { code: 'PHA-D15', name: 'Pharmacie Al Warda',         city: 'Tétouan',     dmp: 'othmane zerrou',           ca: 18000, objective: 20000, orderCount:  7, ytd: 180000 },
    { code: 'PHA-D16', name: 'Pharmacie Rachad',           city: 'Salé',        dmp: 'BOUCHENNAFA Ahmed',        ca: 26500, objective: 27000, orderCount: 11, ytd: 265000 },
    { code: 'PHA-D17', name: 'Pharmacie Al Qods',          city: 'Salé',        dmp: 'BOUCHENNAFA Ahmed',        ca: 23000, objective: 25000, orderCount: 10, ytd: 230000 },
    { code: 'PHA-D18', name: 'Pharmacie Al Hana',          city: 'Kénitra',     dmp: 'BOUCHENNAFA Ahmed',        ca: 20500, objective: 22000, orderCount:  9, ytd: 205000 },
    { code: 'PHA-D19', name: 'Pharmacie Al Moustakbal',    city: 'Casablanca',  dmp: 'GHABRAOUI Oumaima',        ca: 55000, objective: 52000, orderCount: 24, ytd: 550000 },
    { code: 'PHA-D20', name: 'Pharmacie Al Afia',          city: 'Rabat',       dmp: 'GHABRAOUI Oumaima',        ca: 39000, objective: 40000, orderCount: 16, ytd: 390000 },
    { code: 'PHA-D21', name: 'Pharmacie Bab Doukkala',     city: 'Marrakech',   dmp: 'GHABRAOUI Oumaima',        ca: 34000, objective: 35000, orderCount: 14, ytd: 340000 },
    { code: 'PHA-D22', name: 'Pharmacie Al Ittihad',       city: 'Casablanca',  dmp: 'BAKHLIFA Samir',           ca: 28000, objective: 30000, orderCount: 12, ytd: 280000 },
    { code: 'PHA-D23', name: 'Pharmacie Al Ferdaous',      city: 'Fès',         dmp: 'BAKHLIFA Samir',           ca: 21000, objective: 23000, orderCount:  9, ytd: 210000 },
    { code: 'PHA-D24', name: 'Pharmacie Al Kawthar',       city: 'Béni Mellal', dmp: 'BAKHLIFA Samir',           ca: 17000, objective: 19000, orderCount:  7, ytd: 170000 },
  ];
  // Note : ces 24 pharmacies sont des données de démonstration fictives.

  // ─── Données de démonstration : 38 grossistes ────────────────────────────────
  // Les DMP sont ceux renseignés dans le fichier importé (app.js).
  // Les indicateurs commerciaux sont fictifs et clairement identifiés comme tels.
  const demoWholesalers = [
    // code,       name,                        city,          dmp,                           ca,      objective, orderCount, ytd
    { code:'GR-001', name:'BUMAGECO',                       city:'TANGER',       dmp:'othmane zerrou',           ca:198000, objective:210000, orderCount:38, ytd:1980000 },
    { code:'GR-005', name:'COOPER ORIENTAL',                city:'OUJDA',        dmp:'ARHZAF Safouane Mohammed', ca:172000, objective:180000, orderCount:33, ytd:1720000 },
    { code:'GR-006', name:'COOPER PHARMA',                  city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:245000, objective:240000, orderCount:47, ytd:2450000 },
    { code:'GR-007', name:'COOPER SOPHADET',                city:'TANGER',       dmp:'othmane zerrou',           ca:187000, objective:200000, orderCount:36, ytd:1870000 },
    { code:'GR-008', name:'COOPER TENSIFT',                 city:'MARRAKECH',    dmp:'OUELD LAFHAL Khalil',      ca:163000, objective:170000, orderCount:31, ytd:1630000 },
    { code:'GR-010', name:'CPM',                            city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:231000, objective:225000, orderCount:44, ytd:2310000 },
    { code:'GR-011', name:'CPRE',                           city:'FES',          dmp:'LAMINE Ismail',            ca:142000, objective:155000, orderCount:27, ytd:1420000 },
    { code:'GR-012', name:'DIPHARM',                        city:'CASABLANCA',   dmp:'FATH Nassima',             ca:219000, objective:220000, orderCount:42, ytd:2190000 },
    { code:'GR-016', name:'GIPHAR',                         city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:258000, objective:250000, orderCount:50, ytd:2580000 },
    { code:'GR-017', name:'GLOBALDIS',                      city:'MARRAKECH',    dmp:'OUELD LAFHAL Khalil',      ca:178000, objective:185000, orderCount:34, ytd:1780000 },
    { code:'GR-018', name:'GPF',                            city:'FES',          dmp:'LAMINE Ismail',            ca:134000, objective:140000, orderCount:26, ytd:1340000 },
    { code:'GR-019', name:'GPM',                            city:'CASABLANCA',   dmp:'FATH Nassima',             ca:207000, objective:210000, orderCount:40, ytd:2070000 },
    { code:'GR-020', name:'KENIPHARMA',                     city:'KENITRA',      dmp:'BOUCHENNAFA Ahmed',        ca:148000, objective:150000, orderCount:28, ytd:1480000 },
    { code:'GR-021', name:'LODIMED',                        city:'MARRAKECH',    dmp:'OUELD LAFHAL Khalil',      ca:191000, objective:195000, orderCount:37, ytd:1910000 },
    { code:'GR-022', name:'MAROCPHAGRO',                    city:'RABAT',        dmp:'BENAMMI Ismail',           ca:156000, objective:160000, orderCount:30, ytd:1560000 },
    { code:'GR-023', name:'MD5',                            city:'CASABLANCA',   dmp:'FATH Nassima',             ca:224000, objective:230000, orderCount:43, ytd:2240000 },
    { code:'GR-025', name:'MEDIREP',                        city:'AGADIR',       dmp:'SBEROU TARIK',             ca:167000, objective:175000, orderCount:32, ytd:1670000 },
    { code:'GR-026', name:'ORP',                            city:'SALE',         dmp:'BOUCHENNAFA Ahmed',        ca:145000, objective:148000, orderCount:28, ytd:1450000 },
    { code:'GR-027', name:'PHARMA EST',                     city:'OUJDA',        dmp:'ARHZAF Safouane Mohammed', ca:159000, objective:165000, orderCount:30, ytd:1590000 },
    { code:'GR-028', name:'PHARMACOOP',                     city:'RABAT',        dmp:'BENAMMI Ismail',           ca:138000, objective:145000, orderCount:26, ytd:1380000 },
    { code:'GR-030', name:'PHARMANORD',                     city:'TANGER',       dmp:'othmane zerrou',           ca:176000, objective:180000, orderCount:34, ytd:1760000 },
    { code:'GR-032', name:'RECAMED',                        city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:213000, objective:215000, orderCount:41, ytd:2130000 },
    { code:'GR-035', name:'REPHAR',                         city:'FES',          dmp:'LAMINE Ismail',            ca:128000, objective:135000, orderCount:25, ytd:1280000 },
    { code:'GR-036', name:'SARP',                           city:'TANGER',       dmp:'othmane zerrou',           ca:183000, objective:190000, orderCount:35, ytd:1830000 },
    { code:'GR-037', name:'SERP',                           city:'MARRAKECH',    dmp:'OUELD LAFHAL Khalil',      ca:169000, objective:172000, orderCount:32, ytd:1690000 },
    { code:'GR-038', name:'SOPHACA',                        city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:238000, objective:235000, orderCount:46, ytd:2380000 },
    { code:'GR-039', name:'SOPHACENTRE',                    city:'RABAT',        dmp:'BENAMMI Ismail',           ca:162000, objective:168000, orderCount:31, ytd:1620000 },
    { code:'GR-040', name:'SOPHACHARK',                     city:'OUJDA',        dmp:'ARHZAF Safouane Mohammed', ca:154000, objective:160000, orderCount:29, ytd:1540000 },
    { code:'GR-041', name:'SOPHADIM',                       city:'CASABLANCA',   dmp:'LABKER Othman Hassan',     ca:226000, objective:228000, orderCount:43, ytd:2260000 },
    { code:'GR-042', name:'SOPHAFAS',                       city:'FES',          dmp:'LAMINE Ismail',            ca:139000, objective:143000, orderCount:27, ytd:1390000 },
    { code:'GR-046', name:'SOPHASAIS',                      city:'FES',          dmp:'LAMINE Ismail',            ca:131000, objective:138000, orderCount:25, ytd:1310000 },
    { code:'GR-047', name:'SOPHASALE',                      city:'SALE',         dmp:'BOUCHENNAFA Ahmed',        ca:147000, objective:152000, orderCount:28, ytd:1470000 },
    { code:'GR-049', name:'SOREMED',                        city:'AGADIR',       dmp:'SBEROU TARIK',             ca:174000, objective:180000, orderCount:33, ytd:1740000 },
    { code:'GR-050', name:'SOREPHA',                        city:'AGADIR',       dmp:'SBEROU TARIK',             ca:161000, objective:168000, orderCount:31, ytd:1610000 },
    { code:'GR-053', name:'UGP',                            city:'CASABLANCA',   dmp:'FATH Nassima',             ca:243000, objective:245000, orderCount:47, ytd:2430000 },
    { code:'GR-056', name:'UPM',                            city:'RABAT',        dmp:'BENAMMI Ismail',           ca:151000, objective:158000, orderCount:29, ytd:1510000 },
    { code:'GR-058', name:'Gidis',                          city:'AGADIR',       dmp:'SBEROU TARIK',             ca:157000, objective:163000, orderCount:30, ytd:1570000 },
    { code:'GR-059', name:'DAWA',                           city:'RABAT',        dmp:'BENAMMI Ismail',           ca:144000, objective:150000, orderCount:28, ytd:1440000 },
  ];
  // Note : les indicateurs commerciaux de ces 38 grossistes sont des données fictives de démonstration.

  const monthFormat      = new Intl.DateTimeFormat('fr-MA', { month: 'long',  year: 'numeric', timeZone: 'UTC' });
  const shortMonthFormat = new Intl.DateTimeFormat('fr-MA', { month: 'short',                  timeZone: 'UTC' });
  const monthOnlyFormat  = new Intl.DateTimeFormat('fr-MA', { month: 'long',                   timeZone: 'UTC' });
  const longDateFormat   = new Intl.DateTimeFormat('fr-MA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthDate  = month => new Date(month + '-01T00:00:00Z');
  const isoDate    = date  => new Date(date  + 'T00:00:00Z');
  const capitalize = text  => text ? text[0].toLocaleUpperCase('fr-MA') + text.slice(1) : '';
  const billedStatuses = new Set([7, 8, 9]);
  const delegate = order => normalizeDmpName(order?.dcmDelegate ?? clients[order?.client]?.dmp ?? '');
  const amount   = list  => list.reduce((sum, order) => sum + Math.round(total(order) * 100), 0) / 100;

  let activeSeries = [];

  function daysInMonth(monthKey) {
    const [year, month] = monthKey.split('-').map(Number);
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function monthBounds(monthKey) {
    const lastDay = daysInMonth(monthKey);
    return { start: `${monthKey}-01`, end: `${monthKey}-${String(lastDay).padStart(2, '0')}` };
  }

  function shiftMonth(monthKey, delta) {
    const d = monthDate(monthKey);
    d.setUTCMonth(d.getUTCMonth() + delta);
    return d.toISOString().slice(0, 7);
  }

  // Format court pour les dates du calendrier : JJ/MM/AAAA
  function formatDateRangeShort(start, end) {
    const fmt = d => {
      const [y, m, day] = d.split('-');
      return `${Number(day)}/${Number(m)}/${y}`;
    };
    if (start === end) return fmt(start);
    return `${fmt(start)} – ${fmt(end)}`;
  }

  function formatDateRange(start, end) {
    return formatDateRangeShort(start, end);
  }

  function activeDmpRange(selectedMonth) {
    return dmpCustomRange || monthBounds(selectedMonth);
  }

  function activeClientsRange() {
    return clientsCustomRange || clientsDefaultRange;
  }

  function proratedObjectiveForRange(startDate, endDate, monthlyTargetFn) {
    let cursor = startDate.slice(0, 7);
    const endMonth = endDate.slice(0, 7);
    let totalTarget = 0;
    while (cursor <= endMonth) {
      const totalDays = daysInMonth(cursor);
      const bounds    = monthBounds(cursor);
      const overlapStart = startDate > bounds.start ? startDate : bounds.start;
      const overlapEnd   = endDate   < bounds.end   ? endDate   : bounds.end;
      const overlapDays  = Math.floor((isoDate(overlapEnd) - isoDate(overlapStart)) / 86400000) + 1;
      const monthlyTarget = monthlyTargetFn(cursor);
      if (Number.isFinite(monthlyTarget) && monthlyTarget > 0 && overlapDays > 0) {
        totalTarget += monthlyTarget * (overlapDays / totalDays);
      }
      cursor = shiftMonth(cursor, 1);
    }
    return Math.round(totalTarget * 100) / 100;
  }

  function readObjectives() {
    const clean = { ...defaultLiveObjectives };
    try {
      const saved = JSON.parse(localStorage.getItem(objectivesStorageKey));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return clean;
      for (const [key, value] of Object.entries(saved)) {
        if (/^\d{4}-\d{2}$/.test(key) && Number.isFinite(value) && value >= 0) clean[key] = value;
      }
      return clean;
    } catch { return clean; }
  }

  function saveObjectives(next) {
    try {
      localStorage.setItem(objectivesStorageKey, JSON.stringify(next));
      return true;
    } catch {
      toast('Stockage indisponible : les objectifs restent dans cette session.');
      return false;
    }
  }

  function readDmpObjectives() {
    const clean = { ...defaultDmpMonthlyTargets };
    try {
      const saved = JSON.parse(localStorage.getItem(dmpObjectivesStorageKey));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return clean;
      for (const [key, value] of Object.entries(saved)) {
        if (typeof key === 'string' && Number.isFinite(value) && value >= 0)
          clean[key.toLocaleLowerCase('fr-MA')] = value;
      }
      return clean;
    } catch { return clean; }
  }

  function saveDmpObjectives(next) {
    try {
      localStorage.setItem(dmpObjectivesStorageKey, JSON.stringify(next));
      return true;
    } catch {
      toast('Stockage indisponible : les objectifs DMP restent dans cette session.');
      return false;
    }
  }

  function knownSiteDmps() {
    const seen = new Map();
    for (const entry of dmpRoster) seen.set(entry.name.toLocaleLowerCase('fr-MA'), entry.name);
    for (const client of clients) {
      const name = normalizeDmpName(client?.dmp);
      if (!name) continue;
      const key = name.toLocaleLowerCase('fr-MA');
      if (!seen.has(key)) seen.set(key, name);
    }
    return [...seen.values()];
  }

  function buildDmpRows(today, startDate, endDate, sourceOrders, isExampleMode) {
    const rangeBilled = sourceOrders.filter(order =>
      billedStatuses.has(order.status) &&
      order.date >= startDate &&
      order.date <= endDate &&
      order.date <= today
    );
    const groups = new Map();
    const dmpMonthlyOverrides = isExampleMode ? null : readDmpObjectives();

    if (isExampleMode) {
      dmpRoster.forEach(entry => {
        const key = entry.name.toLocaleLowerCase('fr-MA');
        const clientMatch = clients.find(c => normalizeDmpName(c.dmp) === entry.name);
        groups.set(key, {
          name: entry.name,
          city: clientMatch?.city || '—',
          orders: [],
          target: proratedObjectiveForRange(startDate, endDate,
            monthKey => Math.round((exampleTargets[monthKey] || 0) * entry.share)),
        });
      });
    } else {
      for (const name of knownSiteDmps()) {
        const key = name.toLocaleLowerCase('fr-MA');
        const monthly = Number.isFinite(dmpMonthlyOverrides[key]) ? dmpMonthlyOverrides[key] : 2000;
        const clientMatch = clients.find(c => normalizeDmpName(c.dmp) === name);
        groups.set(key, { name, city: clientMatch?.city || '—', orders: [], target: proratedObjectiveForRange(startDate, endDate, () => monthly) });
      }
    }

    for (const order of rangeBilled) {
      const rawName     = delegate(order);
      const displayName = rawName || 'Non attribué';
      const key = displayName.toLocaleLowerCase('fr-MA');
      if (!groups.has(key)) {
        const monthly = !isExampleMode && rawName
          ? (Number.isFinite(dmpMonthlyOverrides[key]) ? dmpMonthlyOverrides[key] : 2000)
          : 0;
        groups.set(key, {
          name: displayName,
          orders: [],
          target: monthly > 0 ? proratedObjectiveForRange(startDate, endDate, () => monthly) : 0,
        });
      }
      groups.get(key).orders.push(order);
    }

    const dmpRows = [...groups.values()]
      .map(row => ({ name: row.name, count: row.orders.length, target: row.target, realized: amount(row.orders) }))
      .sort((a, b) => b.realized - a.realized || b.target - a.target || a.name.localeCompare(b.name, 'fr'));

    return { dmpRows, rangeBilled };
  }

  function overview(today, month, sourceOrders = orders, targets = {}, dmpRange = monthBounds(month), isExampleMode = false) {
    const year = month.slice(0, 4);
    const currentMonthKey = today.slice(0, 7);
    const throughMonth = sourceOrders.filter(order =>
      order.date.startsWith(year + '-') && order.date.slice(0, 7) <= month && order.date <= today);
    const received      = throughMonth.filter(order => order.date.startsWith(month + '-'));
    const billed        = throughMonth.filter(order => billedStatuses.has(order.status));
    const monthlyBilled = billed.filter(order => order.date.startsWith(month + '-'));
    const yearBilled    = sourceOrders.filter(order =>
      billedStatuses.has(order.status) && order.date.startsWith(year + '-') && order.date <= today);

    const monthlySeries = Array.from({ length: 12 }, (_, index) => {
      const key = year + '-' + String(index + 1).padStart(2, '0');
      const isFuture = key > currentMonthKey;
      const realized = isFuture ? 0 : amount(yearBilled.filter(order => order.date.startsWith(key + '-')));
      const targetValue = targets[key];
      const target = Number.isFinite(targetValue) && targetValue >= 0 ? targetValue : 0;
      const date = monthDate(key);
      return { key, shortLabel: shortMonthFormat.format(date), fullLabel: monthFormat.format(date), realized, target, isFuture };
    });

    const { dmpRows, rangeBilled } = buildDmpRows(today, dmpRange.start, dmpRange.end, sourceOrders, isExampleMode);

    return {
      received, monthlySeries, monthlyBilled, dmpRows, rangeBilled,
      monthlyRevenue: amount(monthlyBilled),
      ytdRevenue:     amount(billed),
    };
  }

  function yAxisScale(rawMax) {
    if (rawMax <= 0) return { max: 4000, ticks: [0, 1000, 2000, 3000, 4000] };
    const roughStep = rawMax / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const residual  = roughStep / magnitude;
    const niceResidual = residual <= 1 ? 1 : residual <= 1.5 ? 1.5 : residual <= 2 ? 2
      : residual <= 2.5 ? 2.5 : residual <= 3 ? 3 : residual <= 5 ? 5 : residual <= 7.5 ? 7.5 : 10;
    const step = niceResidual * magnitude;
    return { max: step * 4, ticks: [0, step, step * 2, step * 3, step * 4] };
  }

  function renderGridAndAxes(scale, width, padLeft, padRight, padTop, plotHeight) {
    const baseY  = padTop + plotHeight;
    const rightX = width - padRight;
    return scale.ticks.map(tick => {
      const y = baseY - (tick / scale.max) * plotHeight;
      const lineClass = tick === 0 ? 'dcm-axis-line' : 'dcm-grid-line';
      return `<line class="${lineClass}" x1="${padLeft}" y1="${y.toFixed(2)}" x2="${rightX}" y2="${y.toFixed(2)}"></line>
        <text class="dcm-axis-label" x="${padLeft - 10}" y="${(y + 4).toFixed(2)}" text-anchor="end">${escapeHTML(money(tick))}</text>`;
    }).join('');
  }

  function renderGroupedBarChart(series) {
    const width = 960, height = 280, padLeft = 104, padRight = 20, padTop = 20, padBottom = 38;
    const plotWidth = width - padLeft - padRight, plotHeight = height - padTop - padBottom;
    const baseY = padTop + plotHeight, colWidth = plotWidth / series.length;
    const barWidth = 18, barGap = 5;
    const scale = yAxisScale(Math.max(0, ...series.flatMap(item => [item.realized, item.target])));

    const columns = series.map((item, index) => {
      const cx = padLeft + (index + 0.5) * colWidth;
      const realizedH = item.realized > 0 ? Math.max(2, (item.realized / scale.max) * plotHeight) : 0;
      const targetH   = item.target   > 0 ? Math.max(2, (item.target   / scale.max) * plotHeight) : 0;
      const realizedX = cx - barWidth - barGap / 2;
      const targetX   = cx + barGap / 2;
      const colX = padLeft + index * colWidth;
      const futureNote = item.isFuture ? ' (mois à venir)' : '';
      const label = `${capitalize(item.fullLabel)}${futureNote} — CA Réalisé : ${money(item.realized)} · CA Objectif : ${money(item.target)}`;
      const groupClass       = item.isFuture ? 'dcm-chart-hit dcm-chart-hit--future' : 'dcm-chart-hit';
      const barRealizedClass = item.isFuture ? 'dcm-bar-realized dcm-bar--future' : 'dcm-bar-realized';
      const barTargetClass   = item.isFuture ? 'dcm-bar-target dcm-bar--future'   : 'dcm-bar-target';
      const labelClass       = item.isFuture ? 'dcm-month-label dcm-month-label--future' : 'dcm-month-label';
      const futureBarH    = 3;
      const displayRealizedH = item.isFuture ? futureBarH : realizedH;
      const displayTargetH   = item.isFuture ? futureBarH : targetH;
      const displayRealizedY = baseY - displayRealizedH;
      const displayTargetY   = baseY - displayTargetH;

      return `<g class="${groupClass}" tabindex="0" role="img" aria-label="${escapeHTML(label)}" data-chart-tip="bar" data-month-index="${index}">
        <rect class="dcm-hover-band" x="${colX.toFixed(2)}" y="${padTop}" width="${colWidth.toFixed(2)}" height="${plotHeight}" rx="6"></rect>
        <rect class="${barRealizedClass}" x="${realizedX.toFixed(2)}" y="${displayRealizedY.toFixed(2)}" width="${barWidth}" height="${displayRealizedH.toFixed(2)}" rx="3"></rect>
        <rect class="${barTargetClass}"   x="${targetX.toFixed(2)}"   y="${displayTargetY.toFixed(2)}"   width="${barWidth}" height="${displayTargetH.toFixed(2)}"   rx="3"></rect>
        <text class="${labelClass}" x="${cx.toFixed(2)}" y="${baseY + 23}" text-anchor="middle">${escapeHTML(item.shortLabel)}</text>
        <title>${escapeHTML(label)}</title>
      </g>`;
    }).join('');

    return `<div class="dcm-ca-block">
      <div class="dcm-ca-block-head">
        <h3>CA mensuelle</h3>
        <div class="dcm-chart-legend" aria-label="Légende du diagramme en barres">
          <span class="dcm-legend-item"><i class="dcm-swatch dcm-swatch-realized" aria-hidden="true"></i>CA Réalisé</span>
          <span class="dcm-legend-item"><i class="dcm-swatch dcm-swatch-target"   aria-hidden="true"></i>CA Objectif</span>
          <span class="dcm-legend-item"><i class="dcm-swatch dcm-swatch-future"   aria-hidden="true"></i>Mois à venir</span>
        </div>
      </div>
      <div class="dcm-chart-stage">
        <div class="dcm-chart-scroll">
          <svg class="dcm-chart-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Diagramme en barres groupées du CA Réalisé et du CA Objectif par mois">
            ${renderGridAndAxes(scale, width, padLeft, padRight, padTop, plotHeight)}
            ${columns}
          </svg>
        </div>
        <div class="dcm-chart-tooltip" role="status" hidden></div>
      </div>
    </div>`;
  }

  function renderLineChart(series) {
    const width = 960, height = 280, padLeft = 104, padRight = 20, padTop = 20, padBottom = 38;
    const plotWidth = width - padLeft - padRight, plotHeight = height - padTop - padBottom;
    const baseY = padTop + plotHeight, colWidth = plotWidth / series.length;
    const scale = yAxisScale(Math.max(0, ...series.flatMap(item => [item.realized, item.target])));

    const points = series.map((item, index) => {
      const x        = padLeft + (index + 0.5) * colWidth;
      const yRealized = baseY - (Math.max(0, item.realized) / scale.max) * plotHeight;
      const yTarget   = baseY - (Math.max(0, item.target)   / scale.max) * plotHeight;
      return { ...item, index, x, yRealized, yTarget };
    });

    const firstFutureIndex = points.findIndex(p => p.isFuture);
    const pastPoints   = firstFutureIndex === -1 ? points : points.slice(0, firstFutureIndex + 1);
    const futurePoints = firstFutureIndex === -1 ? []     : points.slice(firstFutureIndex);

    // CA Réalisé – trait plein puis pointillé
    const solidPath = pastPoints.length > 1
      ? `M ${pastPoints.map(p => `${p.x.toFixed(2)} ${p.yRealized.toFixed(2)}`).join(' L ')}`
      : pastPoints.length === 1 ? `M ${pastPoints[0].x.toFixed(2)} ${pastPoints[0].yRealized.toFixed(2)}` : '';
    const dashedPts  = firstFutureIndex > 0 ? [points[firstFutureIndex - 1], ...futurePoints] : futurePoints;
    const dashedPath = dashedPts.length > 1
      ? `M ${dashedPts.map(p => `${p.x.toFixed(2)} ${p.yRealized.toFixed(2)}`).join(' L ')}` : '';

    // CA Objectif – trait plein bleu puis pointillé bleu
    const targetPastPts  = firstFutureIndex === -1 ? points : points.slice(0, firstFutureIndex + 1);
    const targetSolidPath = targetPastPts.length > 1
      ? `M ${targetPastPts.map(p => `${p.x.toFixed(2)} ${p.yTarget.toFixed(2)}`).join(' L ')}` : '';
    const targetDashedPts = firstFutureIndex > 0 ? [points[firstFutureIndex - 1], ...futurePoints] : futurePoints;
    const targetDashedPath = targetDashedPts.length > 1
      ? `M ${targetDashedPts.map(p => `${p.x.toFixed(2)} ${p.yTarget.toFixed(2)}`).join(' L ')}` : '';

    const hitPoints = points.map(point => {
      const colX = padLeft + point.index * colWidth;
      const futureNote = point.isFuture ? ' (mois à venir)' : '';
      const label = `${capitalize(point.fullLabel)}${futureNote} — CA Réalisé : ${money(point.realized)} · CA Objectif : ${money(point.target)}`;
      const groupClass       = point.isFuture ? 'dcm-chart-hit dcm-chart-hit--future' : 'dcm-chart-hit';
      const ptRealizedClass  = point.isFuture ? 'dcm-line-point dcm-line-point--future'                        : 'dcm-line-point';
      const ptTargetClass    = point.isFuture ? 'dcm-line-point dcm-line-point-target dcm-line-point--future'  : 'dcm-line-point dcm-line-point-target';
      const labelClass       = point.isFuture ? 'dcm-month-label dcm-month-label--future' : 'dcm-month-label';
      return `<g class="${groupClass}" tabindex="0" role="img" aria-label="${escapeHTML(label)}" data-chart-tip="line" data-month-index="${point.index}">
        <rect class="dcm-hover-band" x="${colX.toFixed(2)}" y="${padTop}" width="${colWidth.toFixed(2)}" height="${plotHeight}" rx="6"></rect>
        <circle class="${ptTargetClass}"   cx="${point.x.toFixed(2)}" cy="${point.yTarget.toFixed(2)}"   r="4" data-point-index="${point.index}" data-line="target"></circle>
        <circle class="${ptRealizedClass}" cx="${point.x.toFixed(2)}" cy="${point.yRealized.toFixed(2)}" r="5" data-point-index="${point.index}" data-line="realized"></circle>
        <text class="${labelClass}" x="${point.x.toFixed(2)}" y="${baseY + 23}" text-anchor="middle">${escapeHTML(point.shortLabel)}</text>
        <title>${escapeHTML(label)}</title>
      </g>`;
    }).join('');

    return `<div class="dcm-ca-block">
      <div class="dcm-ca-block-head">
        <h3>Évol mensuelle</h3>
        <div class="dcm-chart-legend" aria-label="Légende du diagramme en courbe">
          <span class="dcm-legend-item"><i class="dcm-swatch-line" aria-hidden="true"></i>CA Réalisé</span>
          <span class="dcm-legend-item"><i class="dcm-swatch-line dcm-swatch-line--target" aria-hidden="true"></i>CA Objectif</span>
          ${futurePoints.length ? '<span class="dcm-legend-item"><i class="dcm-swatch-line dcm-swatch-line--future" aria-hidden="true"></i>Mois à venir</span>' : ''}
        </div>
      </div>
      <div class="dcm-chart-stage">
        <div class="dcm-chart-scroll">
          <svg class="dcm-chart-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Courbes du CA Réalisé et du CA Objectif par mois">
            ${renderGridAndAxes(scale, width, padLeft, padRight, padTop, plotHeight)}
            ${targetSolidPath  ? `<path class="dcm-line-path dcm-line-path--target" d="${targetSolidPath}"></path>` : ''}
            ${targetDashedPath ? `<path class="dcm-line-path dcm-line-path--target dcm-line-path--future" d="${targetDashedPath}"></path>` : ''}
            ${solidPath  ? `<path class="dcm-line-path" d="${solidPath}"></path>`  : ''}
            ${dashedPath ? `<path class="dcm-line-path dcm-line-path--future" d="${dashedPath}"></path>` : ''}
            ${hitPoints}
          </svg>
        </div>
        <div class="dcm-chart-tooltip" role="status" hidden></div>
      </div>
    </div>`;
  }

  // ─── Calendrier Range Picker générique ────────────────────────────────────────
  function renderCalendarMonthGeneric(monthKey, today, activeStart, activeEnd, pendingStart, prefix) {
    const first = monthDate(monthKey);
    const leadingBlanks = (first.getUTCDay() + 6) % 7;
    const totalDays = daysInMonth(monthKey);
    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push('<span></span>');
    for (let day = 1; day <= totalDays; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      const cls = ['dcm-cal-day'];
      if (pendingStart) {
        if (iso === pendingStart) cls.push('is-range-start');
      } else {
        if (iso === activeStart) cls.push('is-range-start');
        if (iso === activeEnd)   cls.push('is-range-end');
        if (iso > activeStart && iso < activeEnd) cls.push('is-in-range');
      }
      if (iso === today) cls.push('is-today');
      cells.push(`<button type="button" class="${cls.join(' ')}" data-${prefix}-cal-date="${iso}" aria-label="${escapeHTML(longDateFormat.format(isoDate(iso)))}">${day}</button>`);
    }
    return `<div class="dcm-cal-month">
      <div class="dcm-cal-month-title">${escapeHTML(monthFormat.format(first))}</div>
      <div class="dcm-cal-weekdays" aria-hidden="true"><span>Lu</span><span>Ma</span><span>Me</span><span>Je</span><span>Ve</span><span>Sa</span><span>Di</span></div>
      <div class="dcm-cal-days">${cells.join('')}</div>
    </div>`;
  }

  function renderRangePopoverGeneric(today, calMo, activeStart, activeEnd, pendingStart, prefix, year) {
    const statusText = pendingStart
      ? `Début : <strong>${escapeHTML(longDateFormat.format(isoDate(pendingStart)))}</strong><br>Choisissez la fin`
      : `<strong>${escapeHTML(formatDateRange(activeStart, activeEnd))}</strong>`;
    return `<div class="dcm-range-popover" id="${prefix}-range-popover" role="dialog" aria-label="Choisir une période">
      <div class="dcm-cal-top">
        <div class="dcm-cal-nav">
          <button type="button" id="${prefix}-cal-prev" aria-label="Mois précédent">‹</button>
          <button type="button" id="${prefix}-cal-next" aria-label="Mois suivant">›</button>
        </div>
        <div class="dcm-cal-status">${statusText}</div>
      </div>
      <div class="dcm-cal-months">${renderCalendarMonthGeneric(calMo, today, activeStart, activeEnd, pendingStart, prefix)}</div>
      <div class="dcm-cal-foot">
        <div class="dcm-cal-presets">
          <button type="button" data-${prefix}-preset="month">Ce mois</button>
          <button type="button" data-${prefix}-preset="prev-month">Mois préc.</button>
          <button type="button" data-${prefix}-preset="year">${escapeHTML(year)}</button>
        </div>
        <button type="button" class="secondary" id="${prefix}-cal-close">Fermer</button>
      </div>
    </div>`;
  }

  // ─── Calendrier DMP (prefix = dcm) ────────────────────────────────────────────
  function renderCalendarMonth(monthKey, today, activeStart, activeEnd) {
    return renderCalendarMonthGeneric(monthKey, today, activeStart, activeEnd, pendingRangeStart, 'dcm');
  }

  function renderRangePopover(today, selectedMonth, activeStart, activeEnd) {
    const year = selectedMonth.slice(0, 4);
    return renderRangePopoverGeneric(today, calendarMonth, activeStart, activeEnd, pendingRangeStart, 'dcm', year);
  }

  // ─── Icônes métriques ─────────────────────────────────────────────────────────
  function metric(label, value, detail = '', iconSvg = '') {
    return `<article class="card analysis-metric">${iconSvg ? `<span class="dcm-metric-icon">${iconSvg}</span>` : ''}<span>${label}</span><strong>${value}</strong>${detail ? `<small>${detail}</small>` : ''}</article>`;
  }

  function metricCompact(label, value, iconSvg = '') {
    return `<article class="card analysis-metric dcm-metric-compact">${iconSvg ? `<span class="dcm-metric-icon">${iconSvg}</span>` : ''}<span>${label}</span><strong>${value}</strong></article>`;
  }

  const metricIcons = {
    processed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    ongoing:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
    blocked:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 10 18H2z"/><path d="M12 9v5M12 17h.01"/></svg>',
    monthly:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17 9 11l4 4 8-8"/><path d="M14 7h6v6"/></svg>',
    ytd:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>',
  };

  // ─── Page Analyses DCM ────────────────────────────────────────────────────────
  analyticsPage = () => {
    const today         = showExamples ? exampleCutoff : localISODate();
    const selectedMonth = showExamples ? exampleMonth  : orderMonth;
    const targets       = showExamples ? exampleTargets : readObjectives();
    const dmpRange      = activeDmpRange(selectedMonth);
    const data          = overview(today, selectedMonth, showExamples ? exampleOrders : orders, targets, dmpRange, showExamples);
    activeSeries        = data.monthlySeries;

    const monthLabel  = monthFormat.format(monthDate(selectedMonth));
    const year        = selectedMonth.slice(0, 4);
    const calendarIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>';

    return `<div class="analysis-toolbar dcm-analysis-toolbar">
      <div class="dcm-toolbar-left">
        <input type="month" id="dcm-month" aria-label="Mois analysé" min="${showExamples ? '2026-01' : '1900-01'}" max="${today.slice(0, 7)}" value="${selectedMonth}">
        ${showExamples ? '<span class="badge amber" role="status">Exemples fictifs</span>' : ''}
      </div>
      <div class="dcm-toolbar-right">
        <button type="button" class="secondary" id="dcm-examples">${showExamples ? 'Revenir aux données du site' : 'Voir les exemples'}</button>
      </div>
      </div>
      <section class="analysis-metrics dcm-order-metrics" aria-label="Statuts des commandes">
        ${[['Commandes traitées', 'processed', metricIcons.processed], ['Commandes en cours', 'ongoing', metricIcons.ongoing], ['Commandes bloquées', '2', metricIcons.blocked]]
          .map(([label, status, ico]) => metricCompact(label, data.received.filter(order => matchesOrderStatus(order, status)).length, ico)).join('')}
      </section>
      <section class="analysis-metrics dcm-sales-metrics" aria-label="Indicateurs de chiffre d'affaires">
        ${metric('Chiffre d\u2019affaires mensuel HT',         money(data.monthlyRevenue), monthLabel,                      metricIcons.monthly)}
        ${metric('Chiffre d\u2019affaires cumulé HT (YTD)',   money(data.ytdRevenue),     'De janvier à ' + monthLabel,    metricIcons.ytd)}
      </section>
      <section class="card analysis-evolution dcm-ca-section">
        <div class="card-head dcm-ca-head">
          <div class="dcm-ca-actions">
            <span class="micro">${year} · DH HT</span>
            ${!showExamples ? '<button type="button" class="secondary" id="dcm-objectives">Définir les objectifs</button>' : ''}
          </div>
        </div>
        ${renderGroupedBarChart(data.monthlySeries)}
        ${renderLineChart(data.monthlySeries)}
      </section>
      <section class="card">
        <div class="card-head dcm-delegate-head">
          <h2>Chiffre d\u2019affaires par DMP</h2>
          <div class="dcm-ca-actions">
            ${!showExamples ? '<button type="button" class="secondary" id="dcm-dmp-objectives">Objectifs DMP</button>' : ''}
            ${!showExamples && data.rangeBilled.length ? '<button type="button" class="secondary" id="dcm-assign">Associer un délégué</button>' : ''}
          </div>
        </div>
        <div class="dcm-dmp-toolbar">
          <div class="dcm-range-picker" id="dcm-range-picker">
            <span class="dcm-range-label">Période sélectionnée</span>
            <button type="button" class="dcm-range-trigger" id="dcm-range-trigger" aria-expanded="${rangePickerOpen ? 'true' : 'false'}" aria-haspopup="dialog">
              ${calendarIcon}
              <span>${escapeHTML(formatDateRange(dmpRange.start, dmpRange.end))}</span>
              <span class="dcm-range-chevron" aria-hidden="true">▾</span>
            </button>
            ${rangePickerOpen ? renderRangePopover(today, selectedMonth, dmpRange.start, dmpRange.end) : ''}
          </div>
          <span class="micro">${data.rangeBilled.length} commande${data.rangeBilled.length > 1 ? 's' : ''} facturée${data.rangeBilled.length > 1 ? 's' : ''} ou livrée${data.rangeBilled.length > 1 ? 's' : ''}</span>
        </div>
        <div class="table-wrap"><table>
          <thead>
            <tr>
              <th>DMP</th>
              <th>Ville</th>
              <th class="col-num">Réalisée</th>
              <th class="col-num">Objectifs</th>
              <th class="col-num">R/O</th>
              <th class="col-num">CA cumulée</th>
              <th class="col-num">CTR</th>
            </tr>
          </thead>
          <tbody>${(() => {
            if (!data.dmpRows.length) return '<tr><td colspan="7" class="empty">Aucune donnée sur la période sélectionnée.</td></tr>';
            const totalRealized = data.dmpRows.reduce((s, r) => s + r.realized, 0);
            // Estimer la CA cumulée annuelle : réalisé × (12 / nb mois de la période)
            const rangeMs     = isoDate(dmpRange.end) - isoDate(dmpRange.start);
            const rangeMonths = Math.max(1, rangeMs / (86400000 * 30.44));
            return data.dmpRows.map(row => {
              const ro       = row.target > 0 ? Math.round((row.realized / row.target) * 100) : null;
              const roClass  = ro === null ? '' : ro >= 100 ? 'dcm-ro dcm-ro--ok' : ro >= 80 ? 'dcm-ro dcm-ro--warn' : 'dcm-ro dcm-ro--low';
              const ctr      = totalRealized > 0 ? (row.realized / totalRealized * 100).toFixed(1) + '\u202f%' : '—';
              const caCum    = Math.round(row.realized * (12 / rangeMonths));
              return `<tr>
                <td><strong>${escapeHTML(row.name)}</strong></td>
                <td>${escapeHTML(row.city)}</td>
                <td class="col-num"><strong>${money(row.realized)}</strong></td>
                <td class="col-num">${money(row.target)}</td>
                <td class="col-num"><span class="${roClass}">${ro !== null ? ro + '\u202f%' : '—'}</span></td>
                <td class="col-num">${money(caCum)}</td>
                <td class="col-num">${ctr}</td>
              </tr>`;
            }).join('');
          })()}</tbody>
        </table></div>
      </section>`;
  };

  // ─── Page Dashboard Clients ───────────────────────────────────────────────────
  dcmClientsPage = () => {
    const today   = showExamples ? exampleCutoff : localISODate();
    const range   = activeClientsRange();
    const calYear = range.start.slice(0, 4);
    const calendarIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>';

    // Construire les lignes selon la catégorie
    let baseRows = [];
    const sourceOrders = showExamples ? exampleOrders : orders;

    if (selectedClientCategory === 'Pharmacie') {
      // Utiliser les données de démo pharmacies
      baseRows = demoPharmacies.map(ph => {
        // Proratiser CA et objectif selon la période sélectionnée
        const rangeDays  = Math.max(1, Math.floor((isoDate(range.end) - isoDate(range.start)) / 86400000) + 1);
        const monthDays  = daysInMonth(range.start.slice(0, 7));
        const ratio      = Math.min(1, rangeDays / monthDays);
        const ca         = Math.round(ph.ca * ratio);
        const objective  = Math.round(ph.objective * ratio);
        const orderCount = Math.max(1, Math.round(ph.orderCount * ratio));
        return {
          code:        ph.code,
          name:        ph.name,
          city:        ph.city,
          dmp:         ph.dmp,
          orderCount,
          realized:    ca,
          objective,
          caAvg:       orderCount > 0 ? Math.round(ca / orderCount) : 0,
          ytd:         ph.ytd,
          outstanding: '—',
          credit:      '—',
          overdue:     '—',
          isDemo:      true,
        };
      });
    } else if (selectedClientCategory === 'Grossiste') {
      // Utiliser les données de démo grossistes (38 entrées avec DMP réels)
      const rangeDays = Math.max(1, Math.floor((isoDate(range.end) - isoDate(range.start)) / 86400000) + 1);
      const monthDays = daysInMonth(range.start.slice(0, 7));
      const ratio     = Math.min(1, rangeDays / monthDays);
      baseRows = demoWholesalers.map(w => {
        const ca         = Math.round(w.ca * ratio);
        const objective  = Math.round(w.objective * ratio);
        const orderCount = Math.max(1, Math.round(w.orderCount * ratio));
        return {
          code:        w.code,
          name:        w.name,
          city:        w.city,
          dmp:         w.dmp,
          orderCount,
          realized:    ca,
          objective,
          caAvg:       orderCount > 0 ? Math.round(ca / orderCount) : 0,
          ytd:         w.ytd,
          outstanding: '—',
          credit:      '—',
          overdue:     '—',
          isDemo:      true,
        };
      });
    } else {
      baseRows = clients
        .map((client, index) => ({ client, index }))
        .filter(({ client }) => client.type === selectedClientCategory)
        .map(({ client, index }) => {
          const clientOrders = sourceOrders.filter(o =>
            o.client === index && o.date >= range.start && o.date <= range.end && o.date <= today);
          const billed    = clientOrders.filter(o => billedStatuses.has(o.status));
          const realized  = amount(billed);
          const ytdOrders = sourceOrders.filter(o =>
            billedStatuses.has(o.status) && o.client === index &&
            o.date.startsWith(range.start.slice(0, 4) + '-') && o.date <= today);
          const ytd        = amount(ytdOrders);
          const orderCount = clientOrders.length;
          const caAvg      = orderCount > 0 ? Math.round(realized / orderCount) : 0;
          const dmpMonthly = readDmpObjectives();
          const dmpKey     = normalizeDmpName(client.dmp || '').toLocaleLowerCase('fr-MA');
          const monthlyObj = Number.isFinite(dmpMonthly[dmpKey]) ? dmpMonthly[dmpKey] : 0;
          const objective  = monthlyObj > 0
            ? proratedObjectiveForRange(range.start, range.end, () => monthlyObj)
            : 0;
          return {
            code:  client.code,
            name:  client.name,
            city:  client.city || '—',
            dmp:   normalizeDmpName(client.dmp) || '—',
            orderCount,
            realized,
            objective,
            caAvg,
            ytd,
            outstanding: client.financialDataMissing ? '—' : money(client.outstanding),
            credit:      client.financialDataMissing ? '—' : money(client.credit),
            overdue:     client.financialDataMissing ? '—' : (client.overdue ? `<span class="badge red">${money(client.overdue)}</span>` : money(0)),
            isDemo: false,
          };
        });
    }

    // Filtre DMP
    const allDmps = [...new Set(baseRows.map(r => r.dmp).filter(d => d && d !== '—'))].sort((a, b) => a.localeCompare(b, 'fr'));
    let rows = clientsDmpFilter ? baseRows.filter(r => r.dmp === clientsDmpFilter) : baseRows;

    // Filtre recherche
    if (clientsSearchQuery) {
      const q = clientsSearchQuery.toLowerCase();
      rows = rows.filter(r => [r.code, r.name, r.city, r.dmp].join(' ').toLowerCase().includes(q));
    }

    // Tri
    rows = [...rows].sort((a, b) => {
      const v = clientsSortCol === 'realized'  ? (b.realized  - a.realized)  * clientsSortDir
              : clientsSortCol === 'objective' ? (b.objective - a.objective) * clientsSortDir
              : clientsSortCol === 'ytd'       ? (b.ytd       - a.ytd)       * clientsSortDir
              : clientsSortCol === 'caAvg'     ? (b.caAvg     - a.caAvg)     * clientsSortDir
              : a.name.localeCompare(b.name, 'fr');
      return v || a.name.localeCompare(b.name, 'fr');
    });

    const totalRealized  = rows.reduce((sum, r) => sum + Math.round(r.realized  * 100), 0) / 100;
    const totalYtd       = rows.reduce((sum, r) => sum + Math.round(r.ytd       * 100), 0) / 100;
    const totalObjective = rows.reduce((sum, r) => sum + Math.round(r.objective * 100), 0) / 100;
    const totalOrders    = rows.reduce((sum, r) => sum + r.orderCount, 0);
    const totalCaAvg     = totalOrders > 0 ? Math.round(totalRealized / totalOrders) : 0;
    const totalRo        = totalObjective > 0 ? Math.round((totalRealized / totalObjective) * 100) : null;
    const totalRoClass   = totalRo === null ? '' : totalRo >= 100 ? 'dcm-ro dcm-ro--ok' : totalRo >= 80 ? 'dcm-ro dcm-ro--warn' : 'dcm-ro dcm-ro--low';
    // CTR : part du YTD de chaque ligne dans le YTD total (sur les lignes filtrées)
    const isDemo = selectedClientCategory === 'Grossiste' || selectedClientCategory === 'Pharmacie';

    function sortIcon(col) {
      if (clientsSortCol !== col) return '<span class="dcm-sort-icon">⇅</span>';
      return clientsSortDir === -1 ? '<span class="dcm-sort-icon active">↓</span>' : '<span class="dcm-sort-icon active">↑</span>';
    }

    return `<div class="dcm-clients-toolbar">
        <label class="field">Type de client
          <select id="dcm-client-type" aria-label="Type de client">
            ${dcmClientCategories.map(cat => `<option value="${escapeHTML(cat)}" ${selectedClientCategory === cat ? 'selected' : ''}>${escapeHTML(cat)}</option>`).join('')}
          </select>
        </label>
      </div>

      <section class="card">
        <div class="card-head dcm-clients-head">
          <div>
            <h2>Analyse des clients · ${escapeHTML(selectedClientCategory)}</h2>
            ${(selectedClientCategory === 'Pharmacie' || selectedClientCategory === 'Grossiste') ? '<span class="badge amber" style="margin-left:8px">Données de démonstration</span>' : ''}
          </div>
          <div class="dcm-ca-actions">
            <button type="button" class="secondary" id="dcm-top10">Top 10 clients</button>
            <button type="button" class="secondary" id="dcm-export-excel">Exporter Excel</button>
          </div>
        </div>

        <div class="dcm-clients-filters">
          <div class="dcm-range-picker" id="clients-range-picker">
            <span class="dcm-range-label">Période</span>
            <button type="button" class="dcm-range-trigger" id="clients-range-trigger"
              aria-expanded="${clientsRangePickerOpen ? 'true' : 'false'}" aria-haspopup="dialog">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>
              <span>${escapeHTML(formatDateRange(range.start, range.end))}</span>
              <span class="dcm-range-chevron" aria-hidden="true">▾</span>
            </button>
            ${clientsRangePickerOpen ? renderRangePopoverGeneric(today, clientsCalendarMonth, range.start, range.end, clientsPendingRangeStart, 'clients', calYear) : ''}
          </div>

          <label class="field dcm-filter-dmp">
            <span>DMP</span>
            <select id="dcm-filter-dmp" aria-label="Filtrer par DMP">
              <option value="">Tous les DMP</option>
              ${allDmps.map(d => `<option value="${escapeHTML(d)}" ${clientsDmpFilter === d ? 'selected' : ''}>${escapeHTML(d)}</option>`).join('')}
            </select>
          </label>

          <label class="field dcm-filter-search">
            <span>Recherche</span>
            <input type="search" id="dcm-clients-search" placeholder="Nom, code, ville…" value="${escapeHTML(clientsSearchQuery)}">
          </label>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code / Client</th>
                <th>Ville</th>
                <th>DMP</th>
                <th class="col-num sortable" data-sort-col="realized">CA Réalisé HT ${sortIcon('realized')}</th>
                <th class="col-num sortable" data-sort-col="objective">CA Objectif HT ${sortIcon('objective')}</th>
                <th class="col-num">R/O</th>
                <th class="col-num sortable" data-sort-col="ytd">YTD ${sortIcon('ytd')}</th>
                <th class="col-num">CTR %</th>
                <th class="col-num">NBR Cmd</th>
                <th class="col-num sortable" data-sort-col="caAvg">CA Moyen ${sortIcon('caAvg')}</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map(row => {
                const ro = row.objective > 0 ? Math.round((row.realized / row.objective) * 100) : null;
                const roClass = ro === null ? '' : ro >= 100 ? 'dcm-ro dcm-ro--ok' : ro >= 80 ? 'dcm-ro dcm-ro--warn' : 'dcm-ro dcm-ro--low';
                const ctr = totalYtd > 0 ? (row.ytd / totalYtd * 100).toFixed(1) : '—';
                return `<tr>
                  <td><strong>${escapeHTML(row.code)}</strong><small>${escapeHTML(row.name)}</small></td>
                  <td>${escapeHTML(row.city)}</td>
                  <td>${escapeHTML(row.dmp)}</td>
                  <td class="col-num"><strong>${money(row.realized)}</strong></td>
                  <td class="col-num">${money(row.objective)}</td>
                  <td class="col-num"><span class="${roClass}">${ro !== null ? ro + ' %' : '—'}</span></td>
                  <td class="col-num">${money(row.ytd)}</td>
                  <td class="col-num">${typeof ctr === 'string' ? ctr : ctr + ' %'}</td>
                  <td class="col-num">${row.orderCount}</td>
                  <td class="col-num">${money(row.caAvg)}</td>
                </tr>`;
              }).join('') : '<tr><td colspan="10" class="empty">Aucun client ne correspond aux filtres sélectionnés.</td></tr>'}
            </tbody>
            ${rows.length ? `<tfoot>
              <tr class="dcm-table-total">
                <td colspan="3"><strong>Total (${rows.length} client${rows.length > 1 ? 's' : ''})</strong></td>
                <td class="col-num"><strong>${money(totalRealized)}</strong></td>
                <td class="col-num"><strong>${money(totalObjective)}</strong></td>
                <td class="col-num"><span class="${totalRoClass}">${totalRo !== null ? totalRo + ' %' : '—'}</span></td>
                <td class="col-num"><strong>${money(totalYtd)}</strong></td>
                <td class="col-num">100 %</td>
                <td class="col-num">${totalOrders}</td>
                <td class="col-num">${money(totalCaAvg)}</td>
              </tr>
            </tfoot>` : ''}
          </table>
        </div>
        <div class="table-foot">
          <span>${rows.length} client${rows.length > 1 ? 's' : ''} · ${escapeHTML(selectedClientCategory)}${isDemo ? ' · Données de démonstration' : ''}</span>
          <span>CA Réalisé : ${money(totalRealized)} · YTD : ${money(totalYtd)}</span>
        </div>
      </section>`;
  };

  // ─── Top 10 Clients ───────────────────────────────────────────────────────────
  function showTop10() {
    const today  = showExamples ? exampleCutoff : localISODate();
    const range  = activeClientsRange();
    const source = showExamples ? exampleOrders : orders;

    const medals = ['🥇', '🥈', '🥉'];

    // Construire un pool selon la catégorie active et les filtres
    const all = [];

    const rangeDays = Math.max(1, Math.floor((isoDate(range.end) - isoDate(range.start)) / 86400000) + 1);
    const monthDays = daysInMonth(range.start.slice(0, 7));
    const ratio     = Math.min(1, rangeDays / monthDays);

    if (selectedClientCategory === 'Grossiste') {
      demoWholesalers.forEach(w => {
        // Appliquer filtre DMP
        if (clientsDmpFilter && w.dmp !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![w.code, w.name, w.city, w.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const ca         = Math.round(w.ca * ratio);
        const objective  = Math.round(w.objective * ratio);
        const orderCount = Math.max(1, Math.round(w.orderCount * ratio));
        all.push({
          name:        w.name,
          dmp:         w.dmp,
          type:        'Grossiste',
          realized:    ca,
          objective,
          orderCount,
          caAvg:       orderCount > 0 ? Math.round(ca / orderCount) : 0,
          isDemo:      true,
        });
      });
    } else if (selectedClientCategory === 'Pharmacie') {
      demoPharmacies.forEach(ph => {
        if (clientsDmpFilter && ph.dmp !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![ph.code, ph.name, ph.city, ph.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const ca         = Math.round(ph.ca * ratio);
        const objective  = Math.round(ph.objective * ratio);
        const orderCount = Math.max(1, Math.round(ph.orderCount * ratio));
        all.push({
          name:        ph.name,
          dmp:         ph.dmp,
          type:        'Pharmacie',
          realized:    ca,
          objective,
          orderCount,
          caAvg:       orderCount > 0 ? Math.round(ca / orderCount) : 0,
          isDemo:      true,
        });
      });
    } else {
      clients.forEach((client, index) => {
        if (client.type !== selectedClientCategory) return;
        if (clientsDmpFilter && normalizeDmpName(client.dmp) !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![client.code, client.name, client.city, client.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const billed = source.filter(o =>
          o.client === index && billedStatuses.has(o.status) &&
          o.date >= range.start && o.date <= range.end && o.date <= today);
        const realized   = amount(billed);
        const orderCount = billed.length;
        const dmpMonthly = readDmpObjectives();
        const dmpKey     = normalizeDmpName(client.dmp || '').toLocaleLowerCase('fr-MA');
        const monthlyObj = Number.isFinite(dmpMonthly[dmpKey]) ? dmpMonthly[dmpKey] : 0;
        const objective  = monthlyObj > 0 ? proratedObjectiveForRange(range.start, range.end, () => monthlyObj) : 0;
        all.push({
          name:        client.name,
          dmp:         normalizeDmpName(client.dmp) || '—',
          type:        client.type,
          realized,
          objective,
          orderCount,
          caAvg:       orderCount > 0 ? Math.round(realized / orderCount) : 0,
          isDemo:      false,
        });
      });
    }

    const top10 = all.filter(r => r.realized > 0).sort((a, b) => b.realized - a.realized).slice(0, 10);

    const rows = top10.map((r, i) => {
      const podium = i < 3 ? `<span class="dcm-top-medal">${medals[i]}</span>` : `<span class="dcm-top-rank">${i + 1}</span>`;
      const rowClass = i < 3 ? `dcm-top-row dcm-top-row--${['gold','silver','bronze'][i]}` : 'dcm-top-row';
      const ro = r.objective > 0 ? Math.round((r.realized / r.objective) * 100) : null;
      const roClass = ro === null ? '' : ro >= 100 ? 'dcm-ro dcm-ro--ok' : ro >= 80 ? 'dcm-ro dcm-ro--warn' : 'dcm-ro dcm-ro--low';
      return `<tr class="${rowClass}">
        <td>${podium}</td>
        <td><strong>${escapeHTML(r.name)}</strong><small>${escapeHTML(r.type)}</small></td>
        <td>${escapeHTML(r.dmp)}</td>
        <td class="col-num"><strong>${money(r.realized)}</strong></td>
        <td class="col-num">${money(r.objective)}</td>
        <td class="col-num"><span class="${roClass}">${ro !== null ? ro + ' %' : '—'}</span></td>
        <td class="col-num">${r.orderCount}</td>
        <td class="col-num">${money(r.caAvg)}</td>
      </tr>`;
    }).join('');

    modal(`Top 10 · ${escapeHTML(selectedClientCategory)} · ${formatDateRange(range.start, range.end)}`,
      `<div class="table-wrap"><table>
        <thead><tr><th>#</th><th>Client</th><th>DMP</th><th class="col-num">CA Réalisé HT</th><th class="col-num">CA Objectif HT</th><th class="col-num">R/O</th><th class="col-num">NBR Cmd</th><th class="col-num">CA Moyen</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="empty">Aucune donnée sur la période.</td></tr>'}</tbody>
      </table></div>
      ${all.some(r => r.isDemo) ? '<p class="micro" style="margin-top:10px">Données de démonstration fictives</p>' : ''}`
    );
  }

  // ─── Export Excel (CSV téléchargeable) ────────────────────────────────────────
  function exportClientsExcel() {
    const range  = activeClientsRange();
    const today  = showExamples ? exampleCutoff : localISODate();
    const source = showExamples ? exampleOrders : orders;

    const rangeDays = Math.max(1, Math.floor((isoDate(range.end) - isoDate(range.start)) / 86400000) + 1);
    const monthDays = daysInMonth(range.start.slice(0, 7));
    const ratio     = Math.min(1, rangeDays / monthDays);

    let exportRows = [];
    let totalYtdExport = 0;

    // Calculer le YTD total d'abord pour le CTR
    if (selectedClientCategory === 'Grossiste') {
      totalYtdExport = demoWholesalers
        .filter(w => !clientsDmpFilter || w.dmp === clientsDmpFilter)
        .reduce((s, w) => s + w.ytd, 0);
    } else if (selectedClientCategory === 'Pharmacie') {
      totalYtdExport = demoPharmacies
        .filter(ph => !clientsDmpFilter || ph.dmp === clientsDmpFilter)
        .reduce((s, ph) => s + ph.ytd, 0);
    }

    if (selectedClientCategory === 'Grossiste') {
      demoWholesalers.forEach(w => {
        if (clientsDmpFilter && w.dmp !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![w.code, w.name, w.city, w.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const ca         = Math.round(w.ca * ratio);
        const objective  = Math.round(w.objective * ratio);
        const orderCount = Math.max(1, Math.round(w.orderCount * ratio));
        const caAvg      = orderCount > 0 ? Math.round(ca / orderCount) : 0;
        const ro         = objective > 0 ? Math.round((ca / objective) * 100) + ' %' : '—';
        const ctr        = totalYtdExport > 0 ? (w.ytd / totalYtdExport * 100).toFixed(1) + ' %' : '—';
        exportRows.push([w.code, w.name, w.city, w.dmp, ca, objective, ro, w.ytd, ctr, orderCount, caAvg, '(démo)']);
      });
    } else if (selectedClientCategory === 'Pharmacie') {
      demoPharmacies.forEach(ph => {
        if (clientsDmpFilter && ph.dmp !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![ph.code, ph.name, ph.city, ph.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const ca         = Math.round(ph.ca * ratio);
        const objective  = Math.round(ph.objective * ratio);
        const orderCount = Math.max(1, Math.round(ph.orderCount * ratio));
        const caAvg      = orderCount > 0 ? Math.round(ca / orderCount) : 0;
        const ro         = objective > 0 ? Math.round((ca / objective) * 100) + ' %' : '—';
        const ctr        = totalYtdExport > 0 ? (ph.ytd / totalYtdExport * 100).toFixed(1) + ' %' : '—';
        exportRows.push([ph.code, ph.name, ph.city, ph.dmp, ca, objective, ro, ph.ytd, ctr, orderCount, caAvg, '(démo)']);
      });
    } else {
      clients.forEach((client, index) => {
        if (client.type !== selectedClientCategory) return;
        if (clientsDmpFilter && normalizeDmpName(client.dmp) !== clientsDmpFilter) return;
        if (clientsSearchQuery) {
          const q = clientsSearchQuery.toLowerCase();
          if (![client.code, client.name, client.city, client.dmp].join(' ').toLowerCase().includes(q)) return;
        }
        const billed     = source.filter(o => o.client === index && billedStatuses.has(o.status) && o.date >= range.start && o.date <= range.end && o.date <= today);
        const realized   = amount(billed);
        const ytdOrders  = source.filter(o => billedStatuses.has(o.status) && o.client === index && o.date.startsWith(range.start.slice(0, 4) + '-') && o.date <= today);
        const ytd        = amount(ytdOrders);
        const orderCount = billed.length;
        const caAvg      = orderCount > 0 ? Math.round(realized / orderCount) : 0;
        const dmpMonthly = readDmpObjectives();
        const dmpKey     = normalizeDmpName(client.dmp || '').toLocaleLowerCase('fr-MA');
        const monthlyObj = Number.isFinite(dmpMonthly[dmpKey]) ? dmpMonthly[dmpKey] : 0;
        const objective  = monthlyObj > 0 ? proratedObjectiveForRange(range.start, range.end, () => monthlyObj) : 0;
        const ro         = objective > 0 ? Math.round((realized / objective) * 100) + ' %' : '—';
        exportRows.push([client.code, client.name, client.city || '', normalizeDmpName(client.dmp) || '', realized, objective, ro, ytd, '—', orderCount, caAvg]);
      });
    }

    const headers = ['Code', 'Client', 'Ville', 'DMP', 'CA Réalisé HT', 'CA Objectif HT', 'R/O', 'YTD', 'CTR %', 'NBR Commande', 'CA Moyen'];
    if (selectedClientCategory === 'Grossiste' || selectedClientCategory === 'Pharmacie') headers.push('Note');

    const sep = ';';
    const csvLines = [
      `Synophar · Dashboard Clients · ${selectedClientCategory} · ${formatDateRange(range.start, range.end)}`,
      '',
      headers.join(sep),
      ...exportRows.map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(sep)),
    ];
    const bom  = '\uFEFF';
    const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `synophar-clients-${selectedClientCategory.toLowerCase()}-${range.start}-${range.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Export CSV téléchargé.');
  }

  // ─── Formulaires objectifs ────────────────────────────────────────────────────
  function editObjectives() {
    const year  = orderMonth.slice(0, 4);
    const saved = readObjectives();
    const fields = Array.from({ length: 12 }, (_, index) => {
      const key   = `${year}-${String(index + 1).padStart(2, '0')}`;
      const label = capitalize(monthOnlyFormat.format(monthDate(key)));
      const value = Number.isFinite(saved[key]) ? saved[key] : '';
      return `<label class="field">${escapeHTML(label)}<input type="number" name="${key}" min="0" step="any" inputmode="decimal" placeholder="0" value="${value}"></label>`;
    }).join('');

    modal(`Objectifs CA · ${year}`, `<form id="dcm-objectives-form">
      <p>Saisissez l'objectif de chiffre d'affaires HT pour chaque mois de ${escapeHTML(year)} (en DH). Les mois vides affichent 0 DH.</p>
      <div class="dcm-objectives-grid">${fields}</div>
      <div class="form-actions">
        <button type="button" class="secondary" id="dcm-cancel-objectives">Annuler</button>
        <button class="primary" type="submit">Enregistrer</button>
      </div>
    </form>`);

    $('#dcm-cancel-objectives').onclick = () => $('#modal').close();
    $('#dcm-objectives-form').onsubmit = event => {
      event.preventDefault();
      const form = event.currentTarget;
      const next = { ...readObjectives() };
      for (const input of form.querySelectorAll('input[name]')) {
        const raw = input.value.trim();
        if (!raw) { next[input.name] = 0; continue; }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) { input.reportValidity(); return; }
        next[input.name] = parsed;
      }
      if (!saveObjectives(next)) return;
      $('#modal').close(); render(); toast('Objectifs CA enregistrés.');
    };
  }

  function editDmpObjectives() {
    const names = knownSiteDmps().sort((a, b) => a.localeCompare(b, 'fr'));
    const saved = readDmpObjectives();
    const fields = names.map(name => {
      const key   = name.toLocaleLowerCase('fr-MA');
      const value = Number.isFinite(saved[key]) ? saved[key] : 2000;
      return `<label class="field">${escapeHTML(name)}<input type="number" data-dmp-key="${escapeHTML(key)}" min="0" step="any" inputmode="decimal" placeholder="0" value="${value}"></label>`;
    }).join('');

    modal('Objectifs CA HT par DMP (mensuel)', `<form id="dcm-dmp-objectives-form">
      <p>Définissez l'objectif mensuel de référence pour chaque DMP (en DH HT). Il est automatiquement proratisé selon la période sélectionnée dans le calendrier.</p>
      <div class="dcm-dmp-objectives-grid">${fields}</div>
      <div class="form-actions">
        <button type="button" class="secondary" id="dcm-cancel-dmp-objectives">Annuler</button>
        <button class="primary" type="submit">Enregistrer</button>
      </div>
    </form>`);

    $('#dcm-cancel-dmp-objectives').onclick = () => $('#modal').close();
    $('#dcm-dmp-objectives-form').onsubmit = event => {
      event.preventDefault();
      const next = { ...readDmpObjectives() };
      for (const input of event.currentTarget.querySelectorAll('input[data-dmp-key]')) {
        const raw = input.value.trim();
        if (!raw) { next[input.dataset.dmpKey] = 0; continue; }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) { input.reportValidity(); return; }
        next[input.dataset.dmpKey] = parsed;
      }
      if (!saveDmpObjectives(next)) return;
      $('#modal').close(); render(); toast('Objectifs DMP enregistrés.');
    };
  }

  function assignDelegate() {
    const dmpRange = activeDmpRange(orderMonth);
    const list     = overview(localISODate(), orderMonth, orders, readObjectives(), dmpRange, false).rangeBilled;
    if (!list.length) return;
    const knownDelegates = knownSiteDmps();
    modal('Associer un délégué', `<form id="dcm-delegate-form"><div class="form-grid">
      <label class="field">Commande<select id="dcm-delegate-order">${list.map(order => `<option value="${escapeHTML(order.id)}">${escapeHTML(order.id)} · ${escapeHTML(clients[order.client]?.name ?? '')}</option>`).join('')}</select></label>
      <label class="field">Délégué<input id="dcm-delegate-name" maxlength="120" list="dcm-delegate-options"></label>
      <datalist id="dcm-delegate-options">${knownDelegates.map(name => `<option value="${escapeHTML(name)}"></option>`).join('')}</datalist>
      </div><div class="form-actions"><button type="button" class="secondary" id="dcm-cancel-assign">Annuler</button><button class="primary" type="submit">Enregistrer</button></div></form>`);
    const orderField = $('#dcm-delegate-order');
    const nameField  = $('#dcm-delegate-name');
    const updateName = () => { nameField.value = delegate(list.find(order => order.id === orderField.value)); };
    updateName();
    orderField.onchange = updateName;
    $('#dcm-cancel-assign').onclick = () => $('#modal').close();
    $('#dcm-delegate-form').onsubmit = event => {
      event.preventDefault();
      const order = orders.find(item => item.id === orderField.value);
      if (!order) return;
      const previous = order.dcmDelegate;
      order.dcmDelegate = nameField.value.trim();
      if (!persist()) {
        if (previous === undefined) delete order.dcmDelegate;
        else order.dcmDelegate = previous;
        return;
      }
      $('#modal').close(); render(); toast('Délégué enregistré.');
    };
  }

  // ─── Tooltip graphique ────────────────────────────────────────────────────────
  function showChartTooltip(hit) {
    const stage = hit.closest('.dcm-chart-stage');
    const tip   = stage?.querySelector('.dcm-chart-tooltip');
    const item  = activeSeries[Number(hit.dataset.monthIndex)];
    if (!stage || !tip || !item) return;

    const kind = hit.dataset.chartTip;
    for (const point of stage.querySelectorAll('.dcm-line-point')) {
      const active = kind === 'line' && Number(point.dataset.pointIndex) === Number(hit.dataset.monthIndex);
      point.classList.toggle('is-active', active);
      point.setAttribute('r', active ? '7' : (point.classList.contains('dcm-line-point-target') ? '4' : '5'));
    }

    const rate       = item.target > 0 ? Math.round((item.realized / item.target) * 100) : null;
    const futureNote = item.isFuture ? '<div class="dcm-tooltip-future">Mois à venir · données indisponibles</div>' : '';
    tip.innerHTML =
      `<strong>${escapeHTML(capitalize(item.fullLabel))}</strong>
       ${futureNote}
       <div class="dcm-tooltip-row"><span class="dcm-tooltip-label"><i class="dcm-tooltip-dot" style="background:var(--green)"></i>CA Réalisé</span><span>${escapeHTML(money(item.realized))}</span></div>
       <div class="dcm-tooltip-row"><span class="dcm-tooltip-label"><i class="dcm-tooltip-dot" style="background:#2563eb"></i>CA Objectif</span><span>${escapeHTML(money(item.target))}</span></div>
       ${!item.isFuture && rate !== null ? `<div class="dcm-tooltip-row"><span class="dcm-tooltip-label">R/O</span><span>${rate} %</span></div>` : ''}`;

    tip.hidden = false;
    const stageRect = stage.getBoundingClientRect();
    const hitRect   = hit.getBoundingClientRect();
    const tipWidth  = tip.offsetWidth;
    const center    = hitRect.left - stageRect.left + hitRect.width / 2;
    const fitsRight = center + 14 + tipWidth <= stageRect.width - 8;
    const left      = fitsRight ? center + 14 : Math.max(8, center - tipWidth - 14);
    tip.style.left  = `${left.toFixed(1)}px`;
  }

  function hideChartTooltip(stage) {
    if (!stage) return;
    const tip = stage.querySelector('.dcm-chart-tooltip');
    if (tip) tip.hidden = true;
    for (const point of stage.querySelectorAll('.dcm-line-point')) {
      point.classList.remove('is-active');
      point.setAttribute('r', point.classList.contains('dcm-line-point-target') ? '4' : '5');
    }
  }

  // ─── Preview hover range DMP ──────────────────────────────────────────────────
  function previewHoverRange(hoverDate, prefix) {
    const pickerId = prefix === 'dcm' ? '#dcm-range-picker' : '#clients-range-picker';
    const picker   = $(pickerId);
    const pending  = prefix === 'dcm' ? pendingRangeStart : clientsPendingRangeStart;
    if (!picker || !pending) return;
    const start = hoverDate < pending ? hoverDate : pending;
    const end   = hoverDate < pending ? pending   : hoverDate;
    for (const btn of picker.querySelectorAll(`[data-${prefix}-cal-date]`)) {
      const iso = btn.dataset[`${prefix}CalDate`];
      btn.classList.toggle('is-hover-range', iso > start && iso < end);
    }
  }

  document.addEventListener('pointerover', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (hit) showChartTooltip(hit);
    for (const prefix of ['dcm', 'clients']) {
      const calDay = event.target.closest(`[data-${prefix}-cal-date]`);
      if (calDay) previewHoverRange(calDay.dataset[`${prefix}CalDate`], prefix);
    }
  });

  document.addEventListener('pointerout', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (!hit) return;
    const nextHit = event.relatedTarget?.closest?.('[data-chart-tip]');
    if (nextHit !== hit) hideChartTooltip(hit.closest('.dcm-chart-stage'));
  });

  document.addEventListener('focusin',  event => { const hit = event.target.closest('[data-chart-tip]'); if (hit) showChartTooltip(hit); });
  document.addEventListener('focusout', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (!hit) return;
    const nextHit = event.relatedTarget?.closest?.('[data-chart-tip]');
    if (nextHit !== hit) hideChartTooltip(hit.closest('.dcm-chart-stage'));
  });

  // ─── Gestionnaire de clics global ────────────────────────────────────────────
  document.addEventListener('click', event => {
    const target = event.target;

    // ── Bouton exemples
    if (target.closest('#dcm-examples')) {
      showExamples = !showExamples;
      rangePickerOpen = clientsRangePickerOpen = false;
      pendingRangeStart = clientsPendingRangeStart = null;
      dmpCustomRange = null;
      const url = new URL(location.href);
      if (showExamples) url.searchParams.set('dcm', 'exemples');
      else url.searchParams.delete('dcm');
      history.replaceState(history.state, '', url);
      render(); $('#dcm-examples')?.focus();
      return;
    }

    // ── Range Picker DMP
    if (target.closest('#dcm-range-trigger')) {
      rangePickerOpen = !rangePickerOpen;
      pendingRangeStart = null;
      if (rangePickerOpen) calendarMonth = activeDmpRange(showExamples ? exampleMonth : orderMonth).start.slice(0, 7);
      render(); return;
    }
    if (target.closest('#dcm-cal-prev'))  { calendarMonth = shiftMonth(calendarMonth, -1); render(); return; }
    if (target.closest('#dcm-cal-next'))  { calendarMonth = shiftMonth(calendarMonth,  1); render(); return; }
    if (target.closest('#dcm-cal-close')) { rangePickerOpen = false; pendingRangeStart = null; render(); return; }

    const dcmPreset = target.closest('[data-dcm-preset]');
    if (dcmPreset) {
      const selectedMonth = showExamples ? exampleMonth : orderMonth;
      const preset = dcmPreset.dataset.dcmPreset;
      if (preset === 'month')      dmpCustomRange = null;
      else if (preset === 'prev-month') dmpCustomRange = monthBounds(shiftMonth(selectedMonth, -1));
      else if (preset === 'year')  { const y = selectedMonth.slice(0, 4); dmpCustomRange = { start: `${y}-01-01`, end: `${y}-12-31` }; }
      pendingRangeStart = null; rangePickerOpen = false; render(); return;
    }

    const dcmDay = target.closest('[data-dcm-cal-date]');
    if (dcmDay) {
      const clicked = dcmDay.dataset.dcmCalDate;
      if (!pendingRangeStart) { pendingRangeStart = clicked; render(); }
      else {
        dmpCustomRange = clicked < pendingRangeStart ? { start: clicked, end: pendingRangeStart } : { start: pendingRangeStart, end: clicked };
        pendingRangeStart = null; rangePickerOpen = false; render(); $('#dcm-range-trigger')?.focus();
      }
      return;
    }

    if (rangePickerOpen && !target.closest('#dcm-range-picker')) {
      rangePickerOpen = false; pendingRangeStart = null; render(); return;
    }

    // ── Range Picker Clients
    if (target.closest('#clients-range-trigger')) {
      clientsRangePickerOpen = !clientsRangePickerOpen;
      clientsPendingRangeStart = null;
      if (clientsRangePickerOpen) clientsCalendarMonth = activeClientsRange().start.slice(0, 7);
      render(); return;
    }
    if (target.closest('#clients-cal-prev'))  { clientsCalendarMonth = shiftMonth(clientsCalendarMonth, -1); render(); return; }
    if (target.closest('#clients-cal-next'))  { clientsCalendarMonth = shiftMonth(clientsCalendarMonth,  1); render(); return; }
    if (target.closest('#clients-cal-close')) { clientsRangePickerOpen = false; clientsPendingRangeStart = null; render(); return; }

    const clientsPreset = target.closest('[data-clients-preset]');
    if (clientsPreset) {
      const preset = clientsPreset.dataset.clientsPreset;
      const curYear = activeClientsRange().start.slice(0, 4);
      if (preset === 'month')      clientsCustomRange = monthBounds(activeClientsRange().start.slice(0, 7));
      else if (preset === 'prev-month') clientsCustomRange = monthBounds(shiftMonth(activeClientsRange().start.slice(0, 7), -1));
      else if (preset === 'year')  clientsCustomRange = { start: `${curYear}-01-01`, end: `${curYear}-12-31` };
      clientsPendingRangeStart = null; clientsRangePickerOpen = false; render(); return;
    }

    const clientsDay = target.closest('[data-clients-cal-date]');
    if (clientsDay) {
      const clicked = clientsDay.dataset.clientsCalDate;
      if (!clientsPendingRangeStart) { clientsPendingRangeStart = clicked; render(); }
      else {
        clientsCustomRange = clicked < clientsPendingRangeStart
          ? { start: clicked, end: clientsPendingRangeStart }
          : { start: clientsPendingRangeStart, end: clicked };
        clientsPendingRangeStart = null; clientsRangePickerOpen = false; render(); $('#clients-range-trigger')?.focus();
      }
      return;
    }

    if (clientsRangePickerOpen && !target.closest('#clients-range-picker')) {
      clientsRangePickerOpen = false; clientsPendingRangeStart = null; render(); return;
    }

    // ── Tri colonnes tableau clients
    const sortable = target.closest('[data-sort-col]');
    if (sortable) {
      const col = sortable.dataset.sortCol;
      if (clientsSortCol === col) clientsSortDir *= -1;
      else { clientsSortCol = col; clientsSortDir = -1; }
      render(); return;
    }

    // ── Top 10
    if (target.closest('#dcm-top10')) { showTop10(); return; }

    // ── Export Excel
    if (target.closest('#dcm-export-excel')) { exportClientsExcel(); return; }

    // ── Boutons DMP / objectifs / assignation
    if (!showExamples && target.closest('#dcm-assign'))          { assignDelegate(); return; }
    if (!showExamples && target.closest('#dcm-objectives'))       { editObjectives(); return; }
    if (!showExamples && target.closest('#dcm-dmp-objectives'))   { editDmpObjectives(); return; }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (rangePickerOpen)       { rangePickerOpen       = false; pendingRangeStart        = null; render(); $('#dcm-range-trigger')?.focus(); }
      if (clientsRangePickerOpen){ clientsRangePickerOpen= false; clientsPendingRangeStart = null; render(); $('#clients-range-trigger')?.focus(); }
    }
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'dcm-client-type') {
      if (dcmClientCategories.includes(event.target.value)) {
        selectedClientCategory = event.target.value;
        clientsDmpFilter = '';
        clientsSearchQuery = '';
        render();
      }
      return;
    }
    if (event.target.id === 'dcm-filter-dmp') {
      clientsDmpFilter = event.target.value; render(); return;
    }
    if (event.target.id !== 'dcm-month' || !event.target.value || !event.target.checkValidity()) return;
    if (showExamples) exampleMonth = event.target.value;
    else              orderMonth   = event.target.value;
    render();
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'dcm-clients-search') {
      clientsSearchQuery = event.target.value.trim();
      render();
    }
  });

  window.addEventListener('storage', event => {
    if (
      (event.key === 'synophar-demo-v1' ||
       event.key === 'synophar-clients-v1' ||
       event.key === objectivesStorageKey ||
       event.key === dmpObjectivesStorageKey) &&
      (page === 'analytics' || page === 'dcm-clients')
    ) { render(); }
  });

  if (page === 'analytics' || page === 'dcm-clients') render();
})();
