(() => {
  'use strict';

  const stats = document.getElementById('materialStats');
  const source = document.getElementById('stats');
  if (!stats || !source) return;

  const money = value => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(value);

  function render() {
    const materials = window.TCG?.load?.().materials || [];
    const value = materials.reduce((total, material) => {
      if (material.type !== 'sales' || material.isShippingLabel) return total;
      const qty = Number(material.qty || 0);
      const unitCost = Number(material.unitCost || 0);
      return total + (Number.isFinite(qty) && Number.isFinite(unitCost) ? qty * unitCost : 0);
    }, 0);
    stats.innerHTML = `<div class="card"><small>Voorraadwaarde materialen</small><strong>${money(value)}</strong></div>`;
  }

  new MutationObserver(render).observe(source, { childList: true });
  render();
})();
