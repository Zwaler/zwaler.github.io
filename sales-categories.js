(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const toggle = document.getElementById('editGameCategories');
    const tbody = document.getElementById('salesTable');
    if (!toggle || !tbody) return;

    const categoryNames = { pokemon: 'Pokémon', magic: 'Magic' };
    const gameCategories = new Map();
    const shipmentFrom = row => row.querySelector('summary')?.textContent?.match(/Shipment\s+([^\s·]+)/i)?.[1];
    const originalSave = TCG.save.bind(TCG);
    TCG.save = data => {
      for (const sale of data.sales || []) {
        if (sale.shippingLine) continue;
        const key = String(sale.shipment || sale.shipmentId || sale.orderId || '');
        if (!gameCategories.has(key)) continue;
        if (gameCategories.get(key) === null) continue;
        if (gameCategories.get(key)) sale.gameCategory = gameCategories.get(key);
        else delete sale.gameCategory;
      }
      return originalSave(data);
    };

    function updateRow(row, sales) {
      const shipment = shipmentFrom(row);
      if (!shipment) return;

      const orderSales = sales.filter(sale => String(sale.shipment || sale.shipmentId || sale.orderId || '') === shipment);
      const cardSales = orderSales.filter(sale => !sale.shippingLine);
      let categoryCell = row.querySelector('[data-game-category-summary]');
      if (!categoryCell) {
        categoryCell = document.createElement('td');
        categoryCell.dataset.gameCategorySummary = '';
        row.insertBefore(categoryCell, row.lastElementChild);
      }
      const categories = [...new Set(cardSales.map(sale => sale.gameCategory).filter(Boolean))];
      categoryCell.textContent = categories.length > 1
        ? 'Meerdere categorieën'
        : categoryNames[categories[0]] || 'Niet ingedeeld';

      let editor = row.querySelector('[data-game-category-editor]');
      if (!toggle.checked) {
        editor?.remove();
        return;
      }
      if (!editor) {
        editor = document.createElement('div');
        editor.dataset.gameCategoryEditor = '';
        const heading = document.createElement('p');
        heading.textContent = 'Spelcategorie voor deze bestelling:';
        editor.append(heading);
        row.querySelector('details')?.append(editor);
      }
      editor.replaceChildren(editor.firstElementChild);
      const label = document.createElement('label');
      label.textContent = 'Spelcategorie';
      const select = document.createElement('select');
      select.dataset.gameCategoryOrder = shipment;
      select.setAttribute('aria-label', `Spelcategorie voor bestelling ${shipment}`);
      select.innerHTML = '<option value="">Kies een categorie</option><option value="pokemon">Pokémon</option><option value="magic">Magic</option>';
      select.value = categories.length === 1 ? categories[0] : '';
      label.append(select);
      editor.append(label);
    }

    function refresh() {
      const sales = TCG.load().sales || [];
      const orderCategories = new Map();
      for (const sale of sales) {
        const key = String(sale.shipment || sale.shipmentId || sale.orderId || '');
        if (!key || sale.shippingLine || !sale.gameCategory) continue;
        if (!orderCategories.has(key)) orderCategories.set(key, new Set());
        orderCategories.get(key).add(sale.gameCategory);
      }
      for (const [key, categories] of orderCategories) {
        if (!gameCategories.has(key)) gameCategories.set(key, categories.size === 1 ? [...categories][0] : null);
      }
      tbody.querySelectorAll('tr').forEach(row => updateRow(row, sales));
    }

    toggle.addEventListener('change', refresh);
    tbody.addEventListener('change', async event => {
      const select = event.target.closest('[data-game-category-order]');
      if (!select) return;
      const data = TCG.load();
      const shipment = select.dataset.gameCategoryOrder;
      const orderSales = (data.sales || []).filter(sale =>
        String(sale.shipment || sale.shipmentId || sale.orderId || '') === shipment && !sale.shippingLine
      );
      if (!orderSales.length) return;
      const previous = orderSales.map(sale => sale.gameCategory);
      for (const sale of orderSales) {
        if (select.value) sale.gameCategory = select.value;
        else delete sale.gameCategory;
      }
      gameCategories.set(shipment, select.value || '');
      try {
        await TCG.save(data);
        refresh();
        const status = document.getElementById('status');
        if (status) status.textContent = 'Spelcategorie opgeslagen.';
      } catch (error) {
        orderSales.forEach((sale, index) => {
          if (previous[index]) sale.gameCategory = previous[index];
          else delete sale.gameCategory;
        });
        const previousCategories = [...new Set(previous.filter(Boolean))];
        gameCategories.set(shipment, previousCategories.length === 1 ? previousCategories[0] : null);
        select.value = previousCategories.length === 1 ? previousCategories[0] : '';
        const status = document.getElementById('status');
        if (status) status.textContent = 'Opslaan mislukt: ' + error.message;
      }
    });

    new MutationObserver(refresh).observe(tbody, { childList: true });
    refresh();
  }

  init();
})();
