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

  const exampleCutoff = '2026-12-31';
  const objectivesStorageKey = 'synophar-dcm-objectives-v1';
  const dmpObjectivesStorageKey = 'synophar-dcm-dmp-objectives-v1';

  function sampleOrder(date, status, price = 0, dcmDelegate = '') {
    return { date, status, dcmDelegate, lines: [{ qty: 1, price, discount: 0 }] };
  }

  const dmpRoster = [
    { name: 'OUELD LAFHAL Khalil', share: 0.11, monthlyDefault: 3000 },
    { name: 'BOUCHENNAFA Ahmed', share: 0.09, monthlyDefault: 2500 },
    { name: 'BENAMMI Ismail', share: 0.08, monthlyDefault: 2200 },
    { name: 'BAKHLIFA Samir', share: 0.07, monthlyDefault: 2000 },
    { name: 'ARHZAF Safouane Mohammed', share: 0.10, monthlyDefault: 2800 },
    { name: 'FATH Nassima', share: 0.12, monthlyDefault: 3500 },
    { name: 'othmane zerrou', share: 0.09, monthlyDefault: 2500 },
    { name: 'LABKER Othman Hassan', share: 0.12, monthlyDefault: 4000 },
    { name: 'GHABRAOUI Oumaima', share: 0.06, monthlyDefault: 1800 },
    { name: 'LAMINE Ismail', share: 0.09, monthlyDefault: 3000 },
    { name: 'SBEROU TARIK', share: 0.07, monthlyDefault: 2500 },
  ];

  const dmpAliases = new Map([
    ['khalil', 'OUELD LAFHAL Khalil'],
    ['a.bouchenafa', 'BOUCHENNAFA Ahmed'],
    ['ismail.b', 'BENAMMI Ismail'],
    ['safoine', 'ARHZAF Safouane Mohammed'],
    ['nassima', 'FATH Nassima'],
    ['othmane', 'othmane zerrou'],
    ['o.h.l', 'LABKER Othman Hassan'],
    ['ismail .l', 'LAMINE Ismail'],
    ['tarik', 'SBEROU TARIK'],
    ...dmpRoster.map(entry => [entry.name.toLocaleLowerCase('fr-MA'), entry.name]),
  ]);

  function normalizeDmpName(raw) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return '';
    return dmpAliases.get(trimmed.toLocaleLowerCase('fr-MA')) || trimmed;
  }

  // Monthly realized CA totals, open order counts [processed-uninvoiced, ongoing, blocked], and CA target.
  const exampleMonths = [
    { realized: 85000, open: [1, 3, 1], target: 90000 },
    { realized: 105000, open: [2, 4, 1], target: 100000 },
    { realized: 122000, open: [1, 5, 2], target: 115000 },
    { realized: 98000, open: [2, 3, 1], target: 120000 },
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
    '2026-01': 8000,
    '2026-02': 9500,
    '2026-03': 11000,
    '2026-04': 10500,
    '2026-05': 12500,
    '2026-06': 14000,
    '2026-07': 13000,
    '2026-08': 11500,
    '2026-09': 15000,
    '2026-10': 17000,
    '2026-11': 18000,
    '2026-12': 20000,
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
      const firstHalf = Math.round(revenue * 0.45);
      const secondHalf = revenue - firstHalf;
      const day1 = String(2 + delegateIndex).padStart(2, '0');
      const day2 = String(15 + delegateIndex).padStart(2, '0');
      return [
        sampleOrder(`${month}-${day1}`, [8, 7, 9][delegateIndex % 3], firstHalf, entry.name),
        sampleOrder(`${month}-${day2}`, [7, 8, 9][(delegateIndex + 1) % 3], secondHalf, entry.name),
      ];
    });
    const otherOrders = open.flatMap((count, index) =>
      Array.from({ length: count }, () => sampleOrder(`${month}-${26 + index}`, [6, 1, 2][index])));
    return [...billed, ...otherOrders];
  });

  const monthFormat = new Intl.DateTimeFormat('fr-MA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortMonthFormat = new Intl.DateTimeFormat('fr-MA', { month: 'short', timeZone: 'UTC' });
  const monthOnlyFormat = new Intl.DateTimeFormat('fr-MA', { month: 'long', timeZone: 'UTC' });
  const longDateFormat = new Intl.DateTimeFormat('fr-MA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthDate = month => new Date(month + '-01T00:00:00Z');
  const isoDate = date => new Date(date + 'T00:00:00Z');
  const capitalize = text => text ? text[0].toLocaleUpperCase('fr-MA') + text.slice(1) : '';
  const billedStatuses = new Set([7, 8, 9]);
  const delegate = order => normalizeDmpName(order?.dcmDelegate ?? clients[order?.client]?.dmp ?? '');
  const amount = list => list.reduce((sum, order) => sum + Math.round(total(order) * 100), 0) / 100;

  let activeSeries = [];

  function daysInMonth(monthKey) {
    const [year, month] = monthKey.split('-').map(Number);
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function monthBounds(monthKey) {
    const lastDay = daysInMonth(monthKey);
    return {
      start: `${monthKey}-01`,
      end: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  function shiftMonth(monthKey, delta) {
    const d = monthDate(monthKey);
    d.setUTCMonth(d.getUTCMonth() + delta);
    return d.toISOString().slice(0, 7);
  }

  function formatDateRange(start, end) {
    if (start === end) return `Le ${longDateFormat.format(isoDate(start))}`;
    return `Du ${longDateFormat.format(isoDate(start))} au ${longDateFormat.format(isoDate(end))}`;
  }

  function activeDmpRange(selectedMonth) {
    return dmpCustomRange || monthBounds(selectedMonth);
  }

  function proratedObjectiveForRange(startDate, endDate, monthlyTargetFn) {
    let cursor = startDate.slice(0, 7);
    const endMonth = endDate.slice(0, 7);
    let totalTarget = 0;

    while (cursor <= endMonth) {
      const totalDays = daysInMonth(cursor);
      const bounds = monthBounds(cursor);
      const overlapStart = startDate > bounds.start ? startDate : bounds.start;
      const overlapEnd = endDate < bounds.end ? endDate : bounds.end;
      const overlapDays = Math.floor((isoDate(overlapEnd) - isoDate(overlapStart)) / 86400000) + 1;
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
        if (/^\d{4}-\d{2}$/.test(key) && Number.isFinite(value) && value >= 0) {
          clean[key] = value;
        }
      }
      return clean;
    } catch {
      return clean;
    }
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
        if (typeof key === 'string' && Number.isFinite(value) && value >= 0) {
          clean[key.toLocaleLowerCase('fr-MA')] = value;
        }
      }
      return clean;
    } catch {
      return clean;
    }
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
    for (const entry of dmpRoster) {
      seen.set(entry.name.toLocaleLowerCase('fr-MA'), entry.name);
    }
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
        groups.set(key, {
          name: entry.name,
          orders: [],
          target: proratedObjectiveForRange(startDate, endDate, monthKey => Math.round((exampleTargets[monthKey] || 0) * entry.share)),
        });
      });
    } else {
      for (const name of knownSiteDmps()) {
        const key = name.toLocaleLowerCase('fr-MA');
        const monthly = Number.isFinite(dmpMonthlyOverrides[key]) ? dmpMonthlyOverrides[key] : 2000;
        groups.set(key, {
          name,
          orders: [],
          target: proratedObjectiveForRange(startDate, endDate, () => monthly),
        });
      }
    }

    for (const order of rangeBilled) {
      const rawName = delegate(order);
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
      .map(row => ({
        name: row.name,
        count: row.orders.length,
        target: row.target,
        realized: amount(row.orders),
      }))
      .sort((a, b) => b.realized - a.realized || b.target - a.target || a.name.localeCompare(b.name, 'fr'));

    return { dmpRows, rangeBilled };
  }

  function overview(today, month, sourceOrders = orders, targets = {}, dmpRange = monthBounds(month), isExampleMode = false) {
    const year = month.slice(0, 4);
    const currentMonthKey = today.slice(0, 7);
    const throughMonth = sourceOrders.filter(order => order.date.startsWith(year + '-') && order.date.slice(0, 7) <= month && order.date <= today);
    const received = throughMonth.filter(order => order.date.startsWith(month + '-'));
    const billed = throughMonth.filter(order => billedStatuses.has(order.status));
    const monthlyBilled = billed.filter(order => order.date.startsWith(month + '-'));
    const yearBilled = sourceOrders.filter(order => billedStatuses.has(order.status) && order.date.startsWith(year + '-') && order.date <= today);

    const monthlySeries = Array.from({ length: 12 }, (_, index) => {
      const key = year + '-' + String(index + 1).padStart(2, '0');
      const isFuture = key > currentMonthKey;
      const realized = isFuture ? 0 : amount(yearBilled.filter(order => order.date.startsWith(key + '-')));
      const targetValue = targets[key];
      const target = Number.isFinite(targetValue) && targetValue >= 0 ? targetValue : 0;
      const date = monthDate(key);
      return {
        key,
        shortLabel: shortMonthFormat.format(date),
        fullLabel: monthFormat.format(date),
        realized,
        target,
        isFuture,
      };
    });

    const { dmpRows, rangeBilled } = buildDmpRows(today, dmpRange.start, dmpRange.end, sourceOrders, isExampleMode);

    return {
      received,
      monthlySeries,
      monthlyBilled,
      dmpRows,
      rangeBilled,
      monthlyRevenue: amount(monthlyBilled),
      ytdRevenue: amount(billed),
    };
  }

  function yAxisScale(rawMax) {
    if (rawMax <= 0) {
      return { max: 4000, ticks: [0, 1000, 2000, 3000, 4000] };
    }
    const roughStep = rawMax / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const residual = roughStep / magnitude;
    const niceResidual = residual <= 1 ? 1
      : residual <= 1.5 ? 1.5
      : residual <= 2 ? 2
      : residual <= 2.5 ? 2.5
      : residual <= 3 ? 3
      : residual <= 5 ? 5
      : residual <= 7.5 ? 7.5
      : 10;
    const step = niceResidual * magnitude;
    return {
      max: step * 4,
      ticks: [0, step, step * 2, step * 3, step * 4],
    };
  }

  function renderGridAndAxes(scale, width, padLeft, padRight, padTop, plotHeight) {
    const baseY = padTop + plotHeight;
    const rightX = width - padRight;
    return scale.ticks.map(tick => {
      const y = baseY - (tick / scale.max) * plotHeight;
      const lineClass = tick === 0 ? 'dcm-axis-line' : 'dcm-grid-line';
      return `<line class="${lineClass}" x1="${padLeft}" y1="${y.toFixed(2)}" x2="${rightX}" y2="${y.toFixed(2)}"></line>
        <text class="dcm-axis-label" x="${padLeft - 10}" y="${(y + 4).toFixed(2)}" text-anchor="end">${escapeHTML(money(tick))}</text>`;
    }).join('');
  }

  function renderGroupedBarChart(series) {
    const width = 960;
    const height = 280;
    const padLeft = 104;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 38;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const baseY = padTop + plotHeight;
    const colWidth = plotWidth / series.length;
    const barWidth = 18;
    const barGap = 5;
    const scale = yAxisScale(Math.max(0, ...series.flatMap(item => [item.realized, item.target])));

    const columns = series.map((item, index) => {
      const cx = padLeft + (index + 0.5) * colWidth;
      const realizedH = item.realized > 0 ? Math.max(2, (item.realized / scale.max) * plotHeight) : 0;
      const targetH = item.target > 0 ? Math.max(2, (item.target / scale.max) * plotHeight) : 0;
      const realizedY = baseY - realizedH;
      const targetY = baseY - targetH;
      const realizedX = cx - barWidth - barGap / 2;
      const targetX = cx + barGap / 2;
      const colX = padLeft + index * colWidth;
      const label = `${capitalize(item.fullLabel)} — CA Réalisé : ${money(item.realized)} · CA Objectif : ${money(item.target)}`;

      return `<g class="dcm-chart-hit" tabindex="0" role="img" aria-label="${escapeHTML(label)}" data-chart-tip="bar" data-month-index="${index}">
        <rect class="dcm-hover-band" x="${colX.toFixed(2)}" y="${padTop}" width="${colWidth.toFixed(2)}" height="${plotHeight}" rx="6"></rect>
        <rect class="dcm-bar-realized" x="${realizedX.toFixed(2)}" y="${realizedY.toFixed(2)}" width="${barWidth}" height="${realizedH.toFixed(2)}" rx="3"></rect>
        <rect class="dcm-bar-target" x="${targetX.toFixed(2)}" y="${targetY.toFixed(2)}" width="${barWidth}" height="${targetH.toFixed(2)}" rx="3"></rect>
        <text class="dcm-month-label" x="${cx.toFixed(2)}" y="${baseY + 23}" text-anchor="middle">${escapeHTML(item.shortLabel)}</text>
        <title>${escapeHTML(label)}</title>
      </g>`;
    }).join('');

    return `<div class="dcm-ca-block">
      <div class="dcm-ca-block-head">
        <h3>CA Réalisé vs CA Objectif</h3>
        <div class="dcm-chart-legend" aria-label="Légende du diagramme en barres">
          <span class="dcm-legend-item"><i class="dcm-swatch dcm-swatch-realized" aria-hidden="true"></i>CA Réalisé</span>
          <span class="dcm-legend-item"><i class="dcm-swatch dcm-swatch-target" aria-hidden="true"></i>CA Objectif</span>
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
    const width = 960;
    const height = 260;
    const padLeft = 104;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 38;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const baseY = padTop + plotHeight;
    const colWidth = plotWidth / series.length;
    const scale = yAxisScale(Math.max(0, ...series.map(item => item.realized)));

    const points = series.map((item, index) => {
      const x = padLeft + (index + 0.5) * colWidth;
      const y = baseY - (Math.max(0, item.realized) / scale.max) * plotHeight;
      return { ...item, index, x, y };
    });

    const linePath = `M ${points.map(point => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' L ')}`;

    const hitPoints = points.map(point => {
      const colX = padLeft + point.index * colWidth;
      const label = `${capitalize(point.fullLabel)} — CA Réalisé : ${money(point.realized)}`;
      return `<g class="dcm-chart-hit" tabindex="0" role="img" aria-label="${escapeHTML(label)}" data-chart-tip="line" data-month-index="${point.index}">
        <rect class="dcm-hover-band" x="${colX.toFixed(2)}" y="${padTop}" width="${colWidth.toFixed(2)}" height="${plotHeight}" rx="6"></rect>
        <circle class="dcm-line-point" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="5" data-point-index="${point.index}"></circle>
        <text class="dcm-month-label" x="${point.x.toFixed(2)}" y="${baseY + 23}" text-anchor="middle">${escapeHTML(point.shortLabel)}</text>
        <title>${escapeHTML(label)}</title>
      </g>`;
    }).join('');

    return `<div class="dcm-ca-block">
      <div class="dcm-ca-block-head">
        <h3>Évolution mensuelle du CA Réalisé</h3>
        <div class="dcm-chart-legend" aria-label="Légende du diagramme en courbe">
          <span class="dcm-legend-item"><i class="dcm-swatch-line" aria-hidden="true"></i>CA Réalisé (DH HT)</span>
        </div>
      </div>
      <div class="dcm-chart-stage">
        <div class="dcm-chart-scroll">
          <svg class="dcm-chart-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Courbe du CA Réalisé par mois">
            ${renderGridAndAxes(scale, width, padLeft, padRight, padTop, plotHeight)}
            <path class="dcm-line-path" d="${linePath}"></path>
            ${hitPoints}
          </svg>
        </div>
        <div class="dcm-chart-tooltip" role="status" hidden></div>
      </div>
    </div>`;
  }

  function renderCalendarMonth(monthKey, today, activeStart, activeEnd) {
    const first = monthDate(monthKey);
    const leadingBlanks = (first.getUTCDay() + 6) % 7;
    const totalDays = daysInMonth(monthKey);
    const cells = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push('<span></span>');
    }

    for (let day = 1; day <= totalDays; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      const classes = ['dcm-cal-day'];
      if (pendingRangeStart) {
        if (iso === pendingRangeStart) classes.push('is-range-start');
      } else {
        if (iso === activeStart) classes.push('is-range-start');
        if (iso === activeEnd) classes.push('is-range-end');
        if (iso > activeStart && iso < activeEnd) classes.push('is-in-range');
      }
      if (iso === today) classes.push('is-today');
      cells.push(`<button type="button" class="${classes.join(' ')}" data-cal-date="${iso}" aria-label="${escapeHTML(longDateFormat.format(isoDate(iso)))}">${day}</button>`);
    }

    return `<div class="dcm-cal-month">
      <div class="dcm-cal-month-title">${escapeHTML(monthFormat.format(first))}</div>
      <div class="dcm-cal-weekdays" aria-hidden="true"><span>Lu</span><span>Ma</span><span>Me</span><span>Je</span><span>Ve</span><span>Sa</span><span>Di</span></div>
      <div class="dcm-cal-days">${cells.join('')}</div>
    </div>`;
  }

  function renderRangePopover(today, selectedMonth, activeStart, activeEnd) {
    const year = selectedMonth.slice(0, 4);
    const statusText = pendingRangeStart
      ? `Début : <strong>${escapeHTML(longDateFormat.format(isoDate(pendingRangeStart)))}</strong><br>Choisissez la fin`
      : `<strong>${escapeHTML(formatDateRange(activeStart, activeEnd))}</strong>`;

    return `<div class="dcm-range-popover" id="dcm-range-popover" role="dialog" aria-label="Choisir une période">
      <div class="dcm-cal-top">
        <div class="dcm-cal-nav">
          <button type="button" id="dcm-cal-prev" aria-label="Mois précédent">‹</button>
          <button type="button" id="dcm-cal-next" aria-label="Mois suivant">›</button>
        </div>
        <div class="dcm-cal-status">${statusText}</div>
      </div>
      <div class="dcm-cal-months">
        ${renderCalendarMonth(calendarMonth, today, activeStart, activeEnd)}
      </div>
      <div class="dcm-cal-foot">
        <div class="dcm-cal-presets">
          <button type="button" data-cal-preset="month">Ce mois</button>
          <button type="button" data-cal-preset="prev-month">Mois préc.</button>
          <button type="button" data-cal-preset="year">${escapeHTML(year)}</button>
        </div>
        <button type="button" class="secondary" id="dcm-cal-close">Fermer</button>
      </div>
    </div>`;
  }

  function metric(label, value, detail = '') {
    return `<article class="card analysis-metric"><span>${label}</span><strong>${value}</strong>${detail ? `<small>${detail}</small>` : ''}</article>`;
  }

  analyticsPage = () => {
    const today = showExamples ? exampleCutoff : localISODate();
    const selectedMonth = showExamples ? exampleMonth : orderMonth;
    const targets = showExamples ? exampleTargets : readObjectives();
    const dmpRange = activeDmpRange(selectedMonth);
    const data = overview(today, selectedMonth, showExamples ? exampleOrders : orders, targets, dmpRange, showExamples);
    activeSeries = data.monthlySeries;

    const monthLabel = monthFormat.format(monthDate(selectedMonth));
    const year = selectedMonth.slice(0, 4);
    const statuses = [
      ['Commandes traitées', 'processed'], ['Commandes en cours', 'ongoing'], ['Commandes bloquées', '2'],
    ];
    const calendarIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>';

    return `<div class="analysis-toolbar">
      <div><h2>Tableau de bord DCM</h2>${showExamples ? '<span class="badge amber" role="status">Exemples fictifs</span>' : ''}</div>
      <input type="month" id="dcm-month" aria-label="Mois analysé" min="${showExamples ? '2026-01' : '1900-01'}" max="${today.slice(0, 7)}" value="${selectedMonth}">
      <button type="button" class="secondary" id="dcm-examples">${showExamples ? 'Revenir aux données du site' : 'Voir les exemples'}</button>
      </div>
      <section class="analysis-metrics dcm-order-metrics" aria-label="Statuts des commandes">
        ${statuses.map(([label, status]) => metric(label, data.received.filter(order => matchesOrderStatus(order, status)).length)).join('')}
      </section>
      <section class="analysis-metrics dcm-sales-metrics" aria-label="Indicateurs de chiffre d’affaires">
        ${metric('Chiffre d’affaires mensuel HT', money(data.monthlyRevenue), monthLabel)}
        ${metric('Chiffre d’affaires cumulé HT (YTD)', money(data.ytdRevenue), `De janvier à ${monthLabel}`)}
      </section>
      <section class="card analysis-evolution dcm-ca-section">
        <div class="card-head dcm-ca-head">
          <div>
            <h2>Chiffre d’affaires par mois</h2>
          </div>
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
          <h2>Chiffre d’affaires par DMP</h2>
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
        <div class="table-wrap"><table><thead><tr><th>DMP</th><th>Objectif CA HT</th><th>CA HT Réalisé</th></tr></thead>
        <tbody>${data.dmpRows.length ? data.dmpRows.map(row => `<tr><td><strong>${escapeHTML(row.name)}</strong></td><td>${money(row.target)}</td><td><strong>${money(row.realized)}</strong></td></tr>`).join('') : '<tr><td colspan="3" class="empty">Aucune donnée sur la période sélectionnée.</td></tr>'}</tbody></table></div>
      </section>`;
  };

  dcmClientsPage = () => {
    const today = localISODate();
    const rows = clients
      .map((client, index) => ({ client, index }))
      .filter(({ client }) => client.type === selectedClientCategory)
      .map(({ client, index }) => {
        const clientOrders = orders.filter(order => order.client === index && order.date <= today);
        const billed = clientOrders.filter(order => billedStatuses.has(order.status));
        const realized = amount(billed);
        return {
          code: client.code,
          name: client.name,
          city: client.city || '—',
          dmp: normalizeDmpName(client.dmp) || '—',
          orderCount: clientOrders.length,
          realized,
          outstanding: client.financialDataMissing ? '—' : money(client.outstanding),
          credit: client.financialDataMissing ? '—' : money(client.credit),
          overdue: client.financialDataMissing
            ? '—'
            : (client.overdue ? `<span class="badge red">${money(client.overdue)}</span>` : money(0)),
        };
      })
      .sort((a, b) => b.realized - a.realized || b.orderCount - a.orderCount || a.name.localeCompare(b.name, 'fr'));

    const totalRealized = rows.reduce((sum, row) => sum + Math.round(row.realized * 100), 0) / 100;

    return `<div class="dcm-clients-toolbar">
        <label class="field">Type de client
          <select id="dcm-client-type" aria-label="Type de client">
            ${dcmClientCategories.map(category => `<option value="${escapeHTML(category)}" ${selectedClientCategory === category ? 'selected' : ''}>${escapeHTML(category)}</option>`).join('')}
          </select>
        </label>
      </div>
      <section class="card">
        <div class="card-head">
          <h2>Analyse des clients · ${escapeHTML(selectedClientCategory)}</h2>
          <span class="micro">${rows.length} client${rows.length > 1 ? 's' : ''}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code / Client</th>
                <th>Ville</th>
                <th>DMP</th>
                <th>Commandes</th>
                <th>CA HT Réalisé</th>
                <th>Encours</th>
                <th>Plafond de crédit</th>
                <th>Échues</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length
                ? rows.map(row => `<tr>
                    <td><strong>${escapeHTML(row.code)}</strong><small>${escapeHTML(row.name)}</small></td>
                    <td>${escapeHTML(row.city)}</td>
                    <td>${escapeHTML(row.dmp)}</td>
                    <td>${row.orderCount}</td>
                    <td><strong>${money(row.realized)}</strong></td>
                    <td>${row.outstanding}</td>
                    <td>${row.credit}</td>
                    <td>${row.overdue}</td>
                  </tr>`).join('')
                : '<tr><td colspan="8" class="empty">Aucun client dans cette catégorie.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div class="table-foot">
          <span>${rows.length} client${rows.length > 1 ? 's' : ''} · ${escapeHTML(selectedClientCategory)}</span>
          <span>Total CA HT Réalisé : ${money(totalRealized)}</span>
        </div>
      </section>`;
  };

  function editObjectives() {
    const year = orderMonth.slice(0, 4);
    const saved = readObjectives();
    const fields = Array.from({ length: 12 }, (_, index) => {
      const key = `${year}-${String(index + 1).padStart(2, '0')}`;
      const label = capitalize(monthOnlyFormat.format(monthDate(key)));
      const value = Number.isFinite(saved[key]) ? saved[key] : '';
      return `<label class="field">${escapeHTML(label)}<input type="number" name="${key}" min="0" step="any" inputmode="decimal" placeholder="0" value="${value}"></label>`;
    }).join('');

    modal(`Objectifs CA · ${year}`, `<form id="dcm-objectives-form">
      <p>Saisissez l’objectif de chiffre d’affaires HT pour chaque mois de ${escapeHTML(year)} (en DH). Les mois vides affichent 0 DH.</p>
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
        if (!raw) {
          next[input.name] = 0;
          continue;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) {
          input.reportValidity();
          return;
        }
        next[input.name] = parsed;
      }
      if (!saveObjectives(next)) return;
      $('#modal').close();
      render();
      toast('Objectifs CA enregistrés.');
    };
  }

  function editDmpObjectives() {
    const names = knownSiteDmps().sort((a, b) => a.localeCompare(b, 'fr'));
    const saved = readDmpObjectives();
    const fields = names.map(name => {
      const key = name.toLocaleLowerCase('fr-MA');
      const value = Number.isFinite(saved[key]) ? saved[key] : 2000;
      return `<label class="field">${escapeHTML(name)}<input type="number" data-dmp-key="${escapeHTML(key)}" min="0" step="any" inputmode="decimal" placeholder="0" value="${value}"></label>`;
    }).join('');

    modal('Objectifs CA HT par DMP (mensuel)', `<form id="dcm-dmp-objectives-form">
      <p>Définissez l’objectif mensuel de référence pour chaque DMP (en DH HT). Il est automatiquement proratisé selon la période sélectionnée dans le calendrier.</p>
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
        if (!raw) {
          next[input.dataset.dmpKey] = 0;
          continue;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) {
          input.reportValidity();
          return;
        }
        next[input.dataset.dmpKey] = parsed;
      }
      if (!saveDmpObjectives(next)) return;
      $('#modal').close();
      render();
      toast('Objectifs DMP enregistrés.');
    };
  }

  function assignDelegate() {
    const dmpRange = activeDmpRange(orderMonth);
    const list = overview(localISODate(), orderMonth, orders, readObjectives(), dmpRange, false).rangeBilled;
    if (!list.length) return;
    const knownDelegates = knownSiteDmps();
    modal('Associer un délégué', `<form id="dcm-delegate-form"><div class="form-grid">
      <label class="field">Commande<select id="dcm-delegate-order">${list.map(order => `<option value="${escapeHTML(order.id)}">${escapeHTML(order.id)} · ${escapeHTML(clients[order.client]?.name ?? '')}</option>`).join('')}</select></label>
      <label class="field">Délégué<input id="dcm-delegate-name" maxlength="120" list="dcm-delegate-options"></label>
      <datalist id="dcm-delegate-options">${knownDelegates.map(name => `<option value="${escapeHTML(name)}"></option>`).join('')}</datalist>
      </div><div class="form-actions"><button type="button" class="secondary" id="dcm-cancel-assign">Annuler</button><button class="primary" type="submit">Enregistrer</button></div></form>`);
    const orderField = $('#dcm-delegate-order');
    const nameField = $('#dcm-delegate-name');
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
      $('#modal').close();
      render();
      toast('Délégué enregistré.');
    };
  }

  function showChartTooltip(hit) {
    const stage = hit.closest('.dcm-chart-stage');
    const tip = stage?.querySelector('.dcm-chart-tooltip');
    const item = activeSeries[Number(hit.dataset.monthIndex)];
    if (!stage || !tip || !item) return;

    const kind = hit.dataset.chartTip;
    for (const point of stage.querySelectorAll('.dcm-line-point')) {
      const active = kind === 'line' && Number(point.dataset.pointIndex) === Number(hit.dataset.monthIndex);
      point.classList.toggle('is-active', active);
      point.setAttribute('r', active ? '7' : '5');
    }

    const rate = item.target > 0 ? Math.round((item.realized / item.target) * 100) : null;
    tip.innerHTML = kind === 'bar'
      ? `<strong>${escapeHTML(capitalize(item.fullLabel))}</strong>
         <div class="dcm-tooltip-row"><span class="dcm-tooltip-label"><i class="dcm-tooltip-dot" style="background:var(--green)"></i>CA Réalisé</span><span>${escapeHTML(money(item.realized))}</span></div>
         <div class="dcm-tooltip-row"><span class="dcm-tooltip-label"><i class="dcm-tooltip-dot" style="background:#7ea8e6"></i>CA Objectif</span><span>${escapeHTML(money(item.target))}</span></div>
         ${rate !== null ? `<div class="dcm-tooltip-row"><span class="dcm-tooltip-label">Atteinte</span><span>${rate} %</span></div>` : ''}`
      : `<strong>${escapeHTML(capitalize(item.fullLabel))}</strong>
         <div class="dcm-tooltip-row"><span class="dcm-tooltip-label"><i class="dcm-tooltip-dot" style="background:var(--green)"></i>CA Réalisé</span><span>${escapeHTML(money(item.realized))}</span></div>`;

    tip.hidden = false;
    const stageRect = stage.getBoundingClientRect();
    const hitRect = hit.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const center = hitRect.left - stageRect.left + hitRect.width / 2;
    const fitsRight = center + 14 + tipWidth <= stageRect.width - 8;
    const left = fitsRight ? center + 14 : Math.max(8, center - tipWidth - 14);
    tip.style.left = `${left.toFixed(1)}px`;
  }

  function hideChartTooltip(stage) {
    if (!stage) return;
    const tip = stage.querySelector('.dcm-chart-tooltip');
    if (tip) tip.hidden = true;
    for (const point of stage.querySelectorAll('.dcm-line-point')) {
      point.classList.remove('is-active');
      point.setAttribute('r', '5');
    }
  }

  function previewHoverRange(hoverDate) {
    const picker = $('#dcm-range-picker');
    if (!picker || !pendingRangeStart) return;
    const start = hoverDate < pendingRangeStart ? hoverDate : pendingRangeStart;
    const end = hoverDate < pendingRangeStart ? pendingRangeStart : hoverDate;
    for (const btn of picker.querySelectorAll('.dcm-cal-day[data-cal-date]')) {
      const iso = btn.dataset.calDate;
      btn.classList.toggle('is-hover-range', iso > start && iso < end);
    }
  }

  document.addEventListener('pointerover', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (hit) showChartTooltip(hit);
    const calDay = event.target.closest('.dcm-cal-day[data-cal-date]');
    if (calDay && pendingRangeStart) previewHoverRange(calDay.dataset.calDate);
  });

  document.addEventListener('pointerout', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (!hit) return;
    const nextHit = event.relatedTarget?.closest?.('[data-chart-tip]');
    if (nextHit !== hit) hideChartTooltip(hit.closest('.dcm-chart-stage'));
  });

  document.addEventListener('focusin', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (hit) showChartTooltip(hit);
  });

  document.addEventListener('focusout', event => {
    const hit = event.target.closest('[data-chart-tip]');
    if (!hit) return;
    const nextHit = event.relatedTarget?.closest?.('[data-chart-tip]');
    if (nextHit !== hit) hideChartTooltip(hit.closest('.dcm-chart-stage'));
  });

  document.addEventListener('click', event => {
    const target = event.target;
    if (target.closest('#dcm-examples')) {
      showExamples = !showExamples;
      rangePickerOpen = false;
      pendingRangeStart = null;
      dmpCustomRange = null;
      const url = new URL(location.href);
      if (showExamples) url.searchParams.set('dcm', 'exemples');
      else url.searchParams.delete('dcm');
      history.replaceState(history.state, '', url);
      render();
      $('#dcm-examples').focus();
      return;
    }

    if (target.closest('#dcm-range-trigger')) {
      rangePickerOpen = !rangePickerOpen;
      pendingRangeStart = null;
      if (rangePickerOpen) {
        const selectedMonth = showExamples ? exampleMonth : orderMonth;
        calendarMonth = activeDmpRange(selectedMonth).start.slice(0, 7);
      }
      render();
      return;
    }

    if (target.closest('#dcm-cal-prev')) {
      calendarMonth = shiftMonth(calendarMonth, -1);
      render();
      return;
    }

    if (target.closest('#dcm-cal-next')) {
      calendarMonth = shiftMonth(calendarMonth, 1);
      render();
      return;
    }

    if (target.closest('#dcm-cal-close')) {
      rangePickerOpen = false;
      pendingRangeStart = null;
      render();
      return;
    }

    const presetBtn = target.closest('[data-cal-preset]');
    if (presetBtn) {
      const selectedMonth = showExamples ? exampleMonth : orderMonth;
      const preset = presetBtn.dataset.calPreset;
      if (preset === 'month') dmpCustomRange = null;
      else if (preset === 'prev-month') dmpCustomRange = monthBounds(shiftMonth(selectedMonth, -1));
      else if (preset === 'year') {
        const year = selectedMonth.slice(0, 4);
        dmpCustomRange = { start: `${year}-01-01`, end: `${year}-12-31` };
      }
      pendingRangeStart = null;
      rangePickerOpen = false;
      render();
      return;
    }

    const dayBtn = target.closest('.dcm-cal-day[data-cal-date]');
    if (dayBtn) {
      const clicked = dayBtn.dataset.calDate;
      if (!pendingRangeStart) {
        pendingRangeStart = clicked;
        render();
      } else {
        dmpCustomRange = clicked < pendingRangeStart
          ? { start: clicked, end: pendingRangeStart }
          : { start: pendingRangeStart, end: clicked };
        pendingRangeStart = null;
        rangePickerOpen = false;
        render();
        $('#dcm-range-trigger')?.focus();
      }
      return;
    }

    if (rangePickerOpen && !target.closest('#dcm-range-picker')) {
      rangePickerOpen = false;
      pendingRangeStart = null;
      render();
      return;
    }

    if (!showExamples && target.closest('#dcm-assign')) {
      assignDelegate();
    } else if (!showExamples && target.closest('#dcm-objectives')) {
      editObjectives();
    } else if (!showExamples && target.closest('#dcm-dmp-objectives')) {
      editDmpObjectives();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && rangePickerOpen) {
      rangePickerOpen = false;
      pendingRangeStart = null;
      render();
      $('#dcm-range-trigger')?.focus();
    }
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'dcm-client-type') {
      if (dcmClientCategories.includes(event.target.value)) {
        selectedClientCategory = event.target.value;
        render();
      }
      return;
    }
    if (event.target.id !== 'dcm-month' || !event.target.value || !event.target.checkValidity()) return;
    if (showExamples) exampleMonth = event.target.value;
    else orderMonth = event.target.value;
    render();
  });

  window.addEventListener('storage', event => {
    if (
      (event.key === 'synophar-demo-v1' ||
        event.key === 'synophar-clients-v1' ||
        event.key === objectivesStorageKey ||
        event.key === dmpObjectivesStorageKey) &&
      (page === 'analytics' || page === 'dcm-clients')
    ) {
      render();
    }
  });

  if (page === 'analytics' || page === 'dcm-clients') render();
})();
