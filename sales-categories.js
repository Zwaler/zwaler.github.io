(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const toggle = document.getElementById('editGameCategories');
    const sort = document.getElementById('salesSort');
    const tbody = document.getElementById('salesTable');
    if (!toggle || !sort || !tbody) return;

    const categoryNames = { pokemon: 'Pokémon', magic: 'Magic' };
    const gameCategories = new Map();
    const shipmentFrom = row => row.querySelector('summary')?.textContent?.match(/Shipment\s+([^\s·]+)/i)?.[1];
    const displayDate = value => {
      const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
      return match ? `${match[3]}-${match[2]}-${match[1].slice(-2)}` : value;
    };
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

    function updateRow(row, sales, shipments) {
      const shipment = shipmentFrom(row);
      if (!shipment) return;

      const orderSales = sales.filter(sale => String(sale.shipment || sale.shipmentId || sale.orderId || '') === shipment);
      const cardSales = orderSales.filter(sale => !sale.shippingLine);
      const order = shipments.find(item => String(item.shipment) === shipment);
      if (row.cells[3]) {
        const amount = order?.total != null
          ? Number(order.total)
          : orderSales.reduce((total, sale) => total + Number(sale.revenue || 0), 0);
        const text = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(amount);
        if (row.cells[3].textContent !== text) row.cells[3].textContent = text;
      }
      const summary = row.querySelector('summary');
      if (summary) {
        const count = cardSales.reduce((total, sale) => total + Number(sale.qty || 0), 0);
        const text = `Shipment ${shipment} · ${count} kaarten · Land: ${order?.country || 'niet herkend'}`;
        if (summary.textContent !== text) summary.textContent = text;
      }
      const dateCell = row.cells[0];
      if (dateCell) {
        dateCell.dataset.isoDate ??= dateCell.textContent.trim();
        const text = displayDate(dateCell.dataset.isoDate);
        if (dateCell.textContent !== text) dateCell.textContent = text;
      }
      const details = row.querySelector('details');
      let customer = details?.querySelector('[data-shipment-customer]');
      if (details && order && (order.buyer || order.country)) {
        if (!customer) {
          customer = document.createElement('p');
          customer.dataset.shipmentCustomer = '';
          details.append(customer);
        }
        const text = [order.buyer && `Koper: ${order.buyer}`, order.country && `Land: ${order.country}`]
          .filter(Boolean).join(' · ');
        if (customer.textContent !== text) customer.textContent = text;
      } else customer?.remove();

      let categoryCell = row.querySelector('[data-game-category-summary]');
      if (!categoryCell) {
        categoryCell = document.createElement('td');
        categoryCell.dataset.gameCategorySummary = '';
        row.insertBefore(categoryCell, row.lastElementChild);
      }
      const categories = [...new Set(cardSales.map(sale => sale.gameCategory).filter(Boolean))];
      let select = categoryCell.querySelector('[data-game-category-order]');
      if (!toggle.checked) {
        const text = categories.length > 1
          ? 'Meerdere categorieën'
          : categoryNames[categories[0]] || 'Niet ingedeeld';
        if (categoryCell.textContent !== text) categoryCell.textContent = text;
        return;
      }
      if (!select) {
        select = document.createElement('select');
        select.dataset.gameCategoryOrder = shipment;
        select.setAttribute('aria-label', `Spelcategorie voor bestelling ${shipment}`);
        select.innerHTML = '<option value="">Kies een categorie</option><option value="pokemon">Pokémon</option><option value="magic">Magic: The Gathering</option>';
      }
      if (select.parentElement !== categoryCell) categoryCell.replaceChildren(select);
      const value = categories.length === 1 ? categories[0] : '';
      if (select.value !== value) select.value = value;
    }

    function refresh() {
      const data = TCG.load();
      const sales = data.sales || [];
      const shipments = data.shipments || [];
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
      tbody.querySelectorAll('tr').forEach(row => updateRow(row, sales, shipments));
      sortRows();
    }

    function sortRows() {
      const rows = [...tbody.querySelectorAll('tr')];
      const [field, direction] = sort.value.split('-');
      const multiplier = direction === 'desc' ? -1 : 1;
      const value = row => field === 'date'
        ? row.cells[0]?.dataset.isoDate || ''
        : row.querySelector('[data-game-category-summary]')?.textContent.trim() || '';
      const sorted = rows
        .map((row, index) => ({ row, index }))
        .sort((a, b) => multiplier * value(a.row).localeCompare(value(b.row), 'nl') || a.index - b.index)
        .map(item => item.row);
      if (rows.some((row, index) => row !== sorted[index])) tbody.append(...sorted);
    }

    toggle.addEventListener('change', refresh);
    sort.addEventListener('change', sortRows);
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
