(() => {
  'use strict';

  function calculate(data, collectionId) {
    const sales = data.sales || [];
    const collectionSales = sales.filter(sale =>
      String(sale.collection) === String(collectionId)
    );
    const salesByShipment = new Map();
    let proceeds = collectionSales.reduce((total, sale) =>
      total + Number(sale.revenue || 0) - Number(sale.fees || 0), 0
    );

    for (const sale of sales) {
      if (sale.collection == null) continue;
      const shipment = String(sale.shipment || sale.shipmentId || sale.orderId || '');
      if (!shipment) continue;
      if (!salesByShipment.has(shipment)) salesByShipment.set(shipment, new Map());
      const byCollection = salesByShipment.get(shipment);
      const key = String(sale.collection);
      byCollection.set(key, (byCollection.get(key) || 0) +
        Number(sale.revenue || 0) - Number(sale.fees || 0));
    }

    for (const expense of data.orderExpenses || []) {
      const shipment = String(expense.shipment || '');
      const byCollection = salesByShipment.get(shipment);
      if (!shipment || !byCollection) continue;
      const collectionProceeds = [...byCollection.values()]
        .reduce((total, amount) => total + Math.max(0, amount), 0);
      const ownProceeds = Math.max(0, byCollection.get(String(collectionId)) || 0);
      if (!collectionProceeds || !ownProceeds) continue;
      const cost = Number(expense.postage || 0) + Number(expense.materialCost || 0);
      proceeds -= cost * ownProceeds / collectionProceeds;
    }

    for (const sale of data.bulkSales || []) {
      proceeds += (sale.allocations || [])
        .filter(allocation => String(allocation.collection) === String(collectionId))
        .reduce((total, allocation) => total + Number(allocation.amount || 0), 0);
    }

    return proceeds;
  }

  function init() {
    const summary = document.getElementById('collectionSummary');
    if (!summary) return;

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
      const html = (data.collections || []).map(collection => {
        const purchaseCost = Number(collection.cost || 0);
        const netProceeds = calculate(data, collection.id);
        const netResult = netProceeds - purchaseCost;
        const recovery = purchaseCost > 0
          ? `${new Intl.NumberFormat('nl-NL', {maximumFractionDigits: 1})
            .format(netProceeds / purchaseCost * 100)}%`
          : '—';
        return `<p><strong>${escapeHtml(collection.name)}</strong> · Inkoop ${money(purchaseCost)} · Netto resultaat ${money(netResult)} · Terugverdiend ${recovery}</p>`;
      }).join('') || 'Geen collecties';

      const normalized = document.createElement('div');
      normalized.innerHTML = html;
      if (summary.innerHTML !== normalized.innerHTML) summary.innerHTML = html;
    }

    new MutationObserver(render).observe(summary, {childList: true});
    render();
  }

  window.CollectionResults = {calculate};
  window.mtgReady.then(init);
})();
