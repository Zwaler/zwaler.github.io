(() => {
  'use strict';

  const stats = document.getElementById('materialStats');
  const source = document.getElementById('stats');
  if (!stats || !source) return;

  const money = value => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(value);

  function render() {
    const data = window.TCG?.load?.() || {};
    const materials = data.materials || [];
    const value = materials.reduce((total, material) => {
      if (material.type !== 'sales' || material.isShippingLabel) return total;
      const qty = Number(material.qty || 0);
      const unitCost = Number(material.unitCost || 0);
      return total + (Number.isFinite(qty) && Number.isFinite(unitCost) ? qty * unitCost : 0);
    }, 0);
    stats.innerHTML = `<div class="card"><small>Voorraadwaarde materialen</small><strong>${money(value)}</strong></div>`;

    const storagePurchase = (data.materialPurchases || []).reduce((total, purchase) => {
      const material = materials.find(item => String(item.id) === String(purchase.materialId));
      return material?.type === 'storage' && !material.isShippingLabel
        ? total + Number(purchase.cost || 0)
        : total;
    }, 0);
    const sales = data.sales || [];
    const bulkSales = data.bulkSales || [];
    const revenue = sales.reduce((sum, sale) => sum + Number(sale.revenue || 0), 0)
      + bulkSales.reduce((sum, sale) => sum + Number(sale.revenue || 0), 0);
    const commission = sales.reduce((sum, sale) => sum + Number(
      sale.commission != null ? sale.commission : (sale.shippingLine ? sale.fees : 0)
    ), 0);
    const other = sales.reduce((sum, sale) => sum + (sale.shippingLine ? 0 : Number(sale.fees || 0)), 0)
      + bulkSales.reduce((sum, sale) => sum + Number(sale.fees || 0), 0);
    const postage = (data.orderExpenses || []).reduce((sum, expense) => sum + Number(expense.postage || 0), 0);
    const packaging = (data.orderExpenses || []).reduce((sum, expense) => sum + Number(expense.materialCost || 0), 0);
    const refunds = (data.shipmentRefunds || []).reduce((sum, refund) => sum + Number(refund.amount || 0), 0);
    const collectionPurchase = (data.collections || []).reduce((sum, collection) => sum + Number(collection.cost || 0), 0);
    const result = revenue - refunds - commission - postage - packaging - other - collectionPurchase - storagePurchase;
    const resultCard = [...source.querySelectorAll('.card')].find(card => card.querySelector('small')?.textContent === 'Resultaat');
    if (resultCard) resultCard.querySelector('strong').textContent = money(result);
    const costSummary = document.getElementById('costSummary');
    if (costSummary) {
      let storageRow = costSummary.querySelector('[data-storage-purchase]');
      if (!storageRow) {
        storageRow = document.createElement('p');
        storageRow.dataset.storagePurchase = '';
        costSummary.append(storageRow);
      }
      storageRow.textContent = `Inkoop voorraadmaterialen ${money(storagePurchase)}`;
    }
  }

  new MutationObserver(render).observe(source, { childList: true });
  render();
})();
