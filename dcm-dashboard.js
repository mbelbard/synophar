(() => {
  let orderMonth = localISODate().slice(0, 7);
  let exampleMonth = '2026-12';
  let showExamples = new URLSearchParams(location.search).get('dcm') === 'exemples';
  const exampleCutoff = '2026-12-31';

  function sampleOrder(date, status, price = 0, dcmDelegate = '') {
    return { date, status, dcmDelegate, lines: [{ qty: 1, price, discount: 0 }] };
  }

  const exampleDelegates = ['Délégué Casablanca', 'Délégué Rabat', 'Délégué Marrakech'];

  // Each month lists its invoiced sales by delegate [orders, MAD],
  // followed by counts of processed but uninvoiced, ongoing, and blocked orders.
  const exampleMonths = [
    { sales: [[3, 39000], [2, 27000], [1, 19000]], open: [1, 3, 1] },
    { sales: [[3, 46000], [2, 34000], [2, 25000]], open: [2, 4, 1] },
    { sales: [[4, 52000], [2, 36000], [2, 27000]], open: [1, 5, 2] },
    { sales: [[4, 53000], [3, 39000], [2, 28000]], open: [2, 3, 1] },
    { sales: [[4, 59000], [3, 42000], [2, 29000]], open: [2, 5, 2] },
    { sales: [[4, 64000], [3, 44000], [2, 32000]], open: [3, 6, 1] },
    { sales: [[4, 66000], [3, 46000], [2, 33000]], open: [1, 4, 2] },
    { sales: [[5, 71000], [3, 53000], [2, 36000]], open: [2, 5, 1] },
    { sales: [[4, 72000], [3, 51000], [2, 37000]], open: [3, 4, 2] },
    { sales: [[5, 83000], [4, 63000], [2, 44000]], open: [2, 6, 3] },
    { sales: [[5, 95000], [3, 70000], [2, 45000]], open: [2, 5, 2] },
    { sales: [[6, 105000], [4, 78000], [3, 52000]], open: [3, 6, 2] },
  ];

  const exampleOrders = exampleMonths.flatMap(({ sales, open }, monthIndex) => {
    const month = `2026-${String(monthIndex + 1).padStart(2, '0')}`;
    const billed = sales.flatMap(([count, revenue], delegateIndex) => {
      const base = Math.floor(revenue / count);
      return Array.from({ length: count }, (_, index) => {
        const day = String(2 + delegateIndex * 6 + index).padStart(2, '0');
        const price = base + (index < revenue % count ? 1 : 0);
        return sampleOrder(`${month}-${day}`, [8, 7, 9][delegateIndex], price, exampleDelegates[delegateIndex]);
      });
    });
    const otherOrders = open.flatMap((count, index) =>
      Array.from({ length: count }, () => sampleOrder(`${month}-${21 + index}`, [6, 1, 2][index])));
    return [...billed, ...otherOrders];
  });
  const monthFormat = new Intl.DateTimeFormat('fr-MA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortMonthFormat = new Intl.DateTimeFormat('fr-MA', { month: 'short', timeZone: 'UTC' });
  const monthDate = month => new Date(month + '-01T00:00:00Z');
  const billedStatuses = new Set([7, 8, 9]);
  const delegate = order => String(order?.dcmDelegate ?? clients[order?.client]?.dmp ?? '').trim();
  const amount = list => list.reduce((sum, order) => sum + Math.round(total(order) * 100), 0) / 100;

  function overview(today, month, sourceOrders = orders) {
    const year = month.slice(0, 4);
    const throughMonth = sourceOrders.filter(order => order.date.startsWith(year + '-') && order.date.slice(0, 7) <= month && order.date <= today);
    const received = throughMonth.filter(order => order.date.startsWith(month + '-'));
    const billed = throughMonth.filter(order => billedStatuses.has(order.status));
    const monthlyBilled = billed.filter(order => order.date.startsWith(month + '-'));
    const monthlyAmounts = Array.from({ length: Number(month.slice(5)) }, (_, index) => {
      const key = year + '-' + String(index + 1).padStart(2, '0');
      return { key, amount: amount(billed.filter(order => order.date.startsWith(key + '-'))) };
    });
    const delegates = new Map();
    for (const order of monthlyBilled) {
      const name = delegate(order);
      const key = name.toLocaleLowerCase('fr-MA');
      if (!delegates.has(key)) delegates.set(key, { name: name || 'Non attribué', orders: [] });
      delegates.get(key).orders.push(order);
    }
    const delegateRows = [...delegates.values()]
      .map(row => ({ name: row.name, count: row.orders.length, amount: amount(row.orders) }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
    return { received, monthlyAmounts, monthlyBilled, delegateRows, monthlyRevenue: amount(monthlyBilled), ytdRevenue: amount(billed) };
  }

  function metric(label, value, detail = '') {
    return `<article class="card analysis-metric"><span>${label}</span><strong>${value}</strong>${detail ? `<small>${detail}</small>` : ''}</article>`;
  }

  analyticsPage = () => {
    const today = showExamples ? exampleCutoff : localISODate();
    const selectedMonth = showExamples ? exampleMonth : orderMonth;
    const data = overview(today, selectedMonth, showExamples ? exampleOrders : orders);
    const monthLabel = monthFormat.format(monthDate(selectedMonth));
    const statuses = [
      ['Commandes traitées', 'processed'], ['Commandes en cours', 'ongoing'], ['Commandes bloquées', '2'],
    ];
    const maxAmount = Math.max(1, ...data.monthlyAmounts.map(item => item.amount));
    return `<div class="analysis-toolbar">
      <div><h2>Tableau de bord DCM</h2>${showExamples ? '<span class="badge amber" role="status">Exemples fictifs</span>' : ''}</div>
      <label class="field">Mois analysé<input type="month" id="dcm-month" min="${showExamples ? '2026-01' : '1900-01'}" max="${today.slice(0, 7)}" value="${selectedMonth}"></label>
      <button type="button" class="secondary" id="dcm-examples">${showExamples ? 'Revenir aux données du site' : 'Voir les exemples'}</button>
      </div>
      <section class="analysis-metrics dcm-order-metrics" aria-label="Statuts des commandes">
        ${statuses.map(([label, status]) => metric(label, data.received.filter(order => matchesOrderStatus(order, status)).length)).join('')}
      </section>
      <section class="analysis-metrics dcm-sales-metrics" aria-label="Indicateurs de chiffre d’affaires">
        ${metric('Chiffre d’affaires mensuel HT', money(data.monthlyRevenue), monthLabel)}
        ${metric('Chiffre d’affaires cumulé HT (YTD)', money(data.ytdRevenue), `De janvier à ${monthLabel}`)}
      </section>
      <section class="card analysis-evolution">
        <div class="card-head"><h2>Chiffre d’affaires par mois</h2><span class="micro">${selectedMonth.slice(0, 4)} · DH HT</span></div>
        <p class="micro">CA estimé sur les commandes facturées ou livrées, selon leur date de réception.</p>
        <div class="analysis-columns dcm-columns">${data.monthlyAmounts.map(item => `<div class="analysis-column">
          <strong>${money(item.amount)}</strong><div class="analysis-column-track" aria-hidden="true"><span style="height:${Math.max(0, item.amount) / maxAmount * 100}%"></span></div>
          <span>${shortMonthFormat.format(monthDate(item.key))}</span></div>`).join('')}</div>
      </section>
      <section class="card"><div class="card-head dcm-delegate-head"><h2>Chiffre d’affaires par délégué</h2>
        ${!showExamples && data.monthlyBilled.length ? '<button type="button" class="secondary" id="dcm-assign">Associer un délégué</button>' : ''}</div>
        <div class="table-wrap"><table><thead><tr><th>Délégué</th><th>Commandes</th><th>CA HT · ${monthLabel}</th></tr></thead>
        <tbody>${data.delegateRows.length ? data.delegateRows.map(row => `<tr><td>${escapeHTML(row.name)}</td><td>${row.count}</td><td><strong>${money(row.amount)}</strong></td></tr>`).join('') : '<tr><td colspan="3" class="empty">Aucune commande facturée ou livrée ce mois.</td></tr>'}</tbody></table></div>
      </section>`;
  };

  function assignDelegate() {
    const list = overview(localISODate(), orderMonth).monthlyBilled;
    if (!list.length) return;
    const knownDelegates = [...new Set(clients.map(client => String(client.dmp ?? '').trim()).filter(Boolean))];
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

  document.addEventListener('click', event => {
    if (event.target.closest('#dcm-examples')) {
      showExamples = !showExamples;
      const url = new URL(location.href);
      if (showExamples) url.searchParams.set('dcm', 'exemples');
      else url.searchParams.delete('dcm');
      history.replaceState(history.state, '', url);
      render();
      $('#dcm-examples').focus();
    } else if (!showExamples && event.target.closest('#dcm-assign')) {
      assignDelegate();
    }
  });
  document.addEventListener('change', event => {
    if (event.target.id !== 'dcm-month' || !event.target.value || !event.target.checkValidity()) return;
    if (showExamples) exampleMonth = event.target.value;
    else orderMonth = event.target.value;
    render();
  });

  if (page === 'analytics') render();
})();
