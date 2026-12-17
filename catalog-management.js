(() => {
  const storageKey = 'synophar-catalogue-v1';
  const importedProducts = [
  {
    "code": "NRT-001",
    "name": "NUTRASYNE MAGNÉSIUM VITAMINE B6",
    "ppc": 119,
    "pphTtc": 83.3
  },
  {
    "code": "NRT-002",
    "name": "NUTRASYNE CHARBON ACTIF & FENOUIL",
    "ppc": 99.5,
    "pphTtc": 69.65
  },
  {
    "code": "NRT-003",
    "name": "NUTRASYNE CARTILAGE DE REQUIN",
    "ppc": 149,
    "pphTtc": 104.3
  },
  {
    "code": "NRT-004",
    "name": "NUTRASYNE PROPOLIS",
    "ppc": 149,
    "pphTtc": 104.3
  },
  {
    "code": "NRT-005",
    "name": "NUTRASYNE GELÉE ROYALE",
    "ppc": 159,
    "pphTtc": 111.3
  },
  {
    "code": "NRT-006",
    "name": "NUTRASYNE ASHWAGANDHA",
    "ppc": 145,
    "pphTtc": 101.5
  },
  {
    "code": "NRT-007",
    "name": "NUTRASYNE GINKGO BILOBA",
    "ppc": 128,
    "pphTtc": 89.6
  },
  {
    "code": "NRT-008",
    "name": "NUTRASYNE CHARDON MARIE",
    "ppc": 139,
    "pphTtc": 97.3
  }
];
  const availableProducts = [...importedProducts, ...products];
  const tariffs = [
    ['ppc', 'PPC'], ['pphTtc', 'PPH TTC'], ['pght', 'PGHT'], ['pfht', 'PFHT'], ['pph', 'PPH HT'],
  ];
  const normalizeCode = value => value.trim().toUpperCase();
  const emptyChanges = { added: [], removed: [] };

  function readChanges() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved?.added) && Array.isArray(saved?.removed) ? saved : emptyChanges;
    } catch {
      return emptyChanges;
    }
  }

  function catalogue(changes = readChanges()) {
    return [
      ...availableProducts.filter(product => !changes.removed.includes(normalizeCode(product.code))),
      ...changes.added,
    ];
  }

  function saveChanges(changes, error) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(changes));
    } catch {
      error.textContent = 'Impossible d’enregistrer la modification dans ce navigateur.';
      error.hidden = false;
      return false;
    }
    $('#modal').close();
    render();
    return true;
  }

  function addProduct() {
    modal('Ajouter un produit', `<form id="catalogue-product-form">
      <div class="form-grid">
        <label class="field">Référence<input name="code" maxlength="40" required></label>
        <label class="field">Désignation<input name="name" maxlength="140" required></label>
        ${tariffs.map(([key, label]) => `<label class="field">${label} (DH)<input name="${key}" type="number" min="0" step="0.01" inputmode="decimal"></label>`).join('')}
      </div>
      <p id="catalogue-product-error" role="alert" hidden></p>
      <div class="form-actions"><button type="button" class="secondary" data-catalogue-action="cancel">Annuler</button><button class="primary" type="submit">Enregistrer</button></div>
    </form>`);

    const form = $('#catalogue-product-form');
    const error = $('#catalogue-product-error');
    form.onsubmit = event => {
      event.preventDefault();
      const fields = new FormData(form);
      const code = normalizeCode(fields.get('code'));
      const name = fields.get('name').trim();
      const changes = readChanges();
      if (!code || !name || catalogue(changes).some(product => normalizeCode(product.code) === code)) {
        error.textContent = !code || !name ? 'Renseignez la référence et la désignation.' : 'Cette référence existe déjà.';
        error.hidden = false;
        return;
      }

      const product = { code, name };
      for (const [key] of tariffs) {
        const value = fields.get(key);
        if (value !== '') product[key] = Number(value);
      }
      if (saveChanges({ ...changes, added: [...changes.added, product] }, error)) toast('Produit ajouté.');
    };
  }

  function removeProduct(code) {
    const selected = catalogue().find(product => normalizeCode(product.code) === code);
    if (!selected) return;
    modal('Supprimer le produit', `<p>${escapeHTML(selected.code)} · ${escapeHTML(selected.name)}</p>
      <p id="catalogue-product-error" role="alert" hidden></p>
      <div class="form-actions"><button type="button" class="secondary" data-catalogue-action="cancel">Annuler</button><button type="button" class="danger-button" id="catalogue-confirm-delete">Supprimer</button></div>`);
    $('#catalogue-confirm-delete').onclick = () => {
      const changes = readChanges();
      const removed = new Set(changes.removed);
      if (availableProducts.some(product => normalizeCode(product.code) === code)) removed.add(code);
      const added = changes.added.filter(product => normalizeCode(product.code) !== code);
      if (saveChanges({ added, removed: [...removed] }, $('#catalogue-product-error'))) toast('Produit supprimé du catalogue.');
    };
  }

  productsPage = () => {
    const list = catalogue().filter(product => !query || `${product.code} ${product.name}`.toLowerCase().includes(query));
    return `<div class="toolbar"><button type="button" class="primary" data-catalogue-action="add">Ajouter un produit</button></div>
      ${list.length ? `<div class="catalog-grid">${list.map(product => `<article class="card">
        <span class="product-code">${escapeHTML(product.code)}</span>
        <h2>${escapeHTML(product.name)}</h2>
        <div class="product-prices">${tariffs.map(([key, label]) => `<div><small>${label}</small><strong>${Number.isFinite(product[key]) ? money(product[key]) : '—'}</strong></div>`).join('')}</div>
        <div class="form-actions"><button type="button" class="danger-button" data-catalogue-action="remove" data-catalogue-code="${escapeHTML(normalizeCode(product.code))}" aria-label="Supprimer ${escapeHTML(product.code)}">Supprimer</button></div>
      </article>`).join('')}</div>` : '<section class="card"><p>Aucun produit trouvé.</p></section>'}`;
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-catalogue-action]');
    if (!button) return;
    switch (button.dataset.catalogueAction) {
      case 'add': addProduct(); break;
      case 'remove': removeProduct(button.dataset.catalogueCode); break;
      case 'cancel': $('#modal').close(); break;
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey && page === 'products') render();
  });
  if (page === 'products') render();
})();
