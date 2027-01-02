(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const $ = id => document.getElementById(id);
    const pageSize = 50;
    let currentPage = 1;
    const money = amount => new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR'
    }).format(Number(amount) || 0);
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));

    function render() {
      const data = TCG.load();
      const sales = data.sales || [];
      const buckets = new Map();
      for (const sale of sales) {
        const shipment = String(sale.shipment || sale.shipmentId || sale.orderId || '');
        const key = shipment ? `ship:${shipment}` : `manual:${sale.id}`;
        if (!buckets.has(key)) buckets.set(key, {shipment, rows: [], date: sale.date, index: buckets.size});
        const bucket = buckets.get(key);
        bucket.rows.push(sale);
        if (sale.date && (!bucket.date || sale.date < bucket.date)) bucket.date = sale.date;
      }

      const from = $('salesDateFrom').value;
      const to = $('salesDateTo').value;
      const game = $('salesGameFilter').value;
      if (from && to && from > to) {
        $('salesTable').replaceChildren();
        $('salesPagination').replaceChildren();
        $('status').textContent = 'Ongeldig datumbereik: de begindatum valt na de einddatum.';
        return;
      }
      const filtered = [...buckets.values()].filter(bucket =>
        (!from || bucket.date >= from) &&
        (!to || bucket.date <= to) &&
        (!game || bucket.rows.some(sale => !sale.shippingLine &&
          (game === '__uncategorized' ? !sale.gameCategory : sale.gameCategory === game)))
      );
      $('status').textContent = '';
      const [sortField, sortDirection] = $('salesSort').value.split('-');
      const category = bucket => {
        const categories = [...new Set(bucket.rows
          .filter(sale => !sale.shippingLine)
          .map(sale => sale.gameCategory)
          .filter(Boolean))];
        return categories.length > 1 ? 'meerdere categorieën' : categories[0] || 'niet ingedeeld';
      };
      filtered.sort((a, b) => {
        const aValue = sortField === 'category' ? category(a) : a.date || '';
        const bValue = sortField === 'category' ? category(b) : b.date || '';
        const comparison = aValue.localeCompare(bValue, 'nl', {sensitivity: 'base'});
        return (sortDirection === 'desc' ? -comparison : comparison) || a.index - b.index;
      });

      const pageCount = Math.ceil(filtered.length / pageSize);
      currentPage = Math.min(currentPage, Math.max(pageCount, 1));
      const page = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
      $('salesTable').innerHTML = page.map(bucket => {
        const gross = bucket.rows.reduce((total, sale) => total + Number(sale.revenue || 0), 0);
        const fees = bucket.rows.reduce((total, sale) => total + Number(sale.fees || 0), 0);
        const refunds = (data.shipmentRefunds || [])
          .filter(refund => refund.shipment === bucket.shipment && bucket.shipment)
          .reduce((total, refund) => total + Number(refund.amount || 0), 0);
        const expense = (data.orderExpenses || [])
          .filter(item => item.shipment === bucket.shipment && bucket.shipment)
          .reduce((total, item) => total + Number(item.postage || 0) + Number(item.materialCost || 0), 0);
        const count = bucket.rows
          .filter(sale => !sale.shippingLine)
          .reduce((total, sale) => total + Number(sale.qty || 0), 0);
        const description = bucket.rows
          .filter(sale => !sale.shippingLine)
          .map(sale => `${Number(sale.qty) || 0}× ${escapeHtml(sale.name)} (${escapeHtml(sale.location)})`)
          .join('<br>');
        return `<tr>
          <td>${escapeHtml(bucket.date)}</td>
          <td><details><summary>${bucket.shipment ? `Shipment ${escapeHtml(bucket.shipment)}` : 'Handmatig'} · ${count} kaarten</summary>${description}<p>Refunds: ${money(refunds)} · Verzend- en materiaalkosten: ${money(expense)}</p></details></td>
          <td>${count}</td>
          <td>${money(gross - refunds)}</td>
          <td>${money(fees + expense)}</td>
          <td>${bucket.shipment ? `<button type="button" data-refund="${escapeHtml(bucket.shipment)}">Refund</button>` : ''}</td>
        </tr>`;
      }).join('');
      $('salesPagination').innerHTML = pageCount > 1
        ? `<button type="button" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>Vorige</button>
          <span>Pagina ${currentPage} van ${pageCount} · ${filtered.length} shipments</span>
          <button type="button" data-page="${currentPage + 1}" ${currentPage === pageCount ? 'disabled' : ''}>Volgende</button>`
        : `<span>${filtered.length} shipments${pageCount === 1 ? ' · Pagina 1 van 1' : ''}</span>`;
    }

    function updateGameFilterOptions() {
      const select = $('salesGameFilter');
      const selected = select.value;
      const sales = TCG.load().sales || [];
      const categories = new Set(sales
        .filter(sale => !sale.shippingLine)
        .map(sale => sale.gameCategory)
        .filter(Boolean));
      const names = {pokemon: 'Pokémon', magic: 'Magic: The Gathering'};
      select.innerHTML = '<option value="">Alle spellen</option>' +
        [...categories].sort((a, b) => a.localeCompare(b, 'nl')).map(value =>
          `<option value="${escapeHtml(value)}">${escapeHtml(names[value] || value)}</option>`
        ).join('') +
        (sales.some(sale => !sale.shippingLine && !sale.gameCategory)
          ? '<option value="__uncategorized">Niet ingedeeld</option>'
          : '');
      select.value = [...categories].includes(selected) || selected === '__uncategorized' ? selected : '';
    }

    function refresh() {
      updateGameFilterOptions();
      render();
    }

    function updateFilterToggle() {
      const activeFilters = Number(Boolean($('salesDateFrom').value)) +
        Number(Boolean($('salesDateTo').value)) +
        Number(Boolean($('salesGameFilter').value));
      const filtersOpen = !$('salesFilters').hidden;
      $('toggleSalesFilters').setAttribute('aria-expanded', String(filtersOpen));
      $('toggleSalesFilters').textContent =
        `${filtersOpen ? 'Filters verbergen' : 'Filters tonen'}${activeFilters ? ` (${activeFilters})` : ''}`;
    }

    $('toggleSalesFilters').addEventListener('click', () => {
      const filters = $('salesFilters');
      filters.hidden = !filters.hidden;
      updateFilterToggle();
    });
    for (const id of ['salesDateFrom', 'salesDateTo', 'salesGameFilter', 'salesSort']) {
      $(id).addEventListener('change', () => {
        updateFilterToggle();
        currentPage = 1;
        render();
      });
    }
    $('clearSalesFilters').addEventListener('click', () => {
      $('salesDateFrom').value = '';
      $('salesDateTo').value = '';
      $('salesGameFilter').value = '';
      updateFilterToggle();
      currentPage = 1;
      render();
    });
    $('salesPagination').addEventListener('click', event => {
      const button = event.target.closest('[data-page]');
      if (!button || button.disabled) return;
      currentPage = Number(button.dataset.page);
      render();
      updateFilterToggle();
    });

    $('salesTable').addEventListener('click', async event => {
      const button = event.target.closest('[data-refund]');
      if (!button) return;
      const shipment = button.dataset.refund;
      const raw = prompt(`Refundbedrag (€) voor shipment ${shipment}`);
      if (raw === null) return;
      const amount = Number(raw.replace(',', '.'));
      if (!Number.isFinite(amount) || amount <= 0) {
        alert('Ongeldig bedrag');
        return;
      }
      const reason = prompt('Reden refund') || '';
      const data = TCG.load();
      data.shipmentRefunds ??= [];
      data.shipmentRefunds.push({
        id: crypto.randomUUID(),
        shipment,
        amount,
        reason,
        date: new Date().toISOString().slice(0, 10)
      });
      try {
        await TCG.save(data);
        refresh();
        updateFilterToggle();
        $('status').textContent = 'Refund opgeslagen.';
      } catch (error) {
        $('status').textContent = `Opslaan mislukt: ${error.message}`;
      }
    });

    refresh();
    updateFilterToggle();
  }

  init();
})();
