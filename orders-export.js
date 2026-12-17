(() => {
  const content = document.getElementById('content');
  const headers = ['Référence', 'Date de réception', 'Client', 'Type de client', 'Montant HT (MAD)', 'Statut'];

  function csvCell(value) {
    const text = String(value ?? '');
    const safeText = typeof value === 'string' && /^[\s\uFEFF]*[=+\-@＝＋－＠\t\r\n]/u.test(text)
      ? "'" + text
      : text;
    return '"' + safeText.replaceAll('"', '""') + '"';
  }

  function downloadOrders() {
    const rows = filtered().map(order => {
      const client = clients[order.client];
      return [order.id, order.date, client.name, client.type, total(order), short[order.status]];
    });
    if (!rows.length) return;

    const csv = [headers, ...rows].map(row => row.map(value => {
      if (typeof value === 'number') return String(value.toFixed(2)).replace('.', ',');
      return csvCell(value);
    }).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv, '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'synophar-commandes.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showExportButton() {
    if (!content.querySelector('#status-filter')) return;
    const heading = content.querySelector('.orders-card > .card-head');
    if (!heading || heading.querySelector('#export-orders')) return;

    const actions = document.createElement('div');
    actions.className = 'order-list-actions';
    const orderCount = heading.querySelector('.micro');
    if (orderCount) actions.append(orderCount);

    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'export-orders';
    button.className = 'secondary';
    button.textContent = 'Exporter';
    button.disabled = filtered().length === 0;
    button.addEventListener('click', downloadOrders);
    actions.append(button);
    heading.append(actions);
  }

  showExportButton();
  new MutationObserver(showExportButton).observe(content, { childList: true });
})();
