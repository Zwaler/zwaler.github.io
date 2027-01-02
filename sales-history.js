(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const $ = id => document.getElementById(id);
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
        if (!buckets.has(key)) buckets.set(key, {shipment, rows: [], date: sale.date});
        buckets.get(key).rows.push(sale);
      }

      $('salesTable').innerHTML = [...buckets.values()].reverse().map(bucket => {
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
    }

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
        render();
        $('status').textContent = 'Refund opgeslagen.';
      } catch (error) {
        $('status').textContent = `Opslaan mislukt: ${error.message}`;
      }
    });

    render();
  }

  init();
})();
