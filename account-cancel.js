(() => {
  'use strict';

  const KEY = 'mtg-business-v1';
  const $ = id => document.getElementById(id);
  let busy = false;

  function db() {
    return window.TCG?.load() || JSON.parse(localStorage.getItem(KEY) || '{}');
  }

  async function init() {
    await window.mtgReady;
    const header = document.querySelector('header');
    if (header && !$('accountBox')) {
      const div = document.createElement('div');
      div.id = 'accountBox';
      div.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end';
      div.innerHTML = '<button type="button" id="accountName" title="Gebruikersnaam wijzigen"></button><button type="button" id="logoutButton">Uitloggen</button>';
      header.append(div);
      function label() {
        const currentUser = window.TCG?.getUser?.();
        $('accountName').textContent = '👤 ' + (currentUser?.user_metadata?.display_name || currentUser?.user_metadata?.username || currentUser?.email?.split('@')[0] || 'Account');
      }
      label();
      $('accountName').onclick = async () => {
        const currentUser = window.TCG?.getUser?.();
        if (!currentUser) return alert('Niet ingelogd');
        const next = prompt('Gebruikersnaam:', currentUser.user_metadata?.display_name || currentUser.email.split('@')[0]);
        if (next === null) return;
        const value = next.trim();
        if (!value || value.length > 40) return alert('Gebruik 1 tot 40 tekens');
        const { error } = await window.TCG.client.auth.updateUser({ data: { display_name: value } });
        if (error) return alert(error.message);
        $('accountName').textContent = '👤 ' + value;
      };
      $('logoutButton').onclick = async () => {
        if (!confirm('Uitloggen?')) return;
        const { error } = await window.TCG.client.auth.signOut();
        if (error) return alert(error.message);
        location.href = 'login.html';
      };
    }

    const tbody = $('salesTable');
    if (!tbody) return;
    const addButtons = () => {
      if (busy) return;
      busy = true;
      try {
        const data = db();
        const known = new Set((data.sales || []).map(s => String(s.shipment || s.shipmentId || s.orderId || '')).filter(Boolean));
        for (const row of tbody.querySelectorAll('tr')) {
          const summary = row.querySelector('summary');
          if (!summary || row.querySelector('[data-cancel]')) continue;
          const shipment = summary.textContent?.match(/Shipment\s+([^\s·]+)/i)?.[1];
          if (!shipment || !known.has(shipment)) continue;
          const cell = row.lastElementChild;
          if (!cell) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.cancel = shipment;
          button.textContent = 'Annuleren';
          button.style.marginLeft = '6px';
          cell.append(button);
        }
      } finally {
        busy = false;
      }
    };
    new MutationObserver(addButtons).observe(tbody, { childList: true, subtree: true });
    addButtons();

    tbody.addEventListener('click', async event => {
      const button = event.target.closest('[data-cancel]');
      if (!button) return;
      const shipment = button.dataset.cancel;
      const current = db();
      const sales = (current.sales || []).filter(s => String(s.shipment || s.shipmentId || s.orderId || '') === shipment);
      if (!sales.length) return alert('Geen verkoopregels gevonden');
      const shipmentInfo = (current.shipments || []).find(s => String(s.shipment) === shipment);
      const manualSale = shipment.startsWith('manual-');
      const historicalSalesEnabled = current.settings?.historicalSalesEnabled !== false;
      const cardSales = sales.filter(s => !s.shippingLine);
      const allSalesHistorical = cardSales.length > 0 && cardSales.every(s => s.historical === true);
      const legacyHistorical = historicalSalesEnabled && !manualSale && shipmentInfo?.historical == null && sales.every(s => s.historical == null)
        ? confirm('Is dit een historische verkoop? Kies OK als de kaarten niet in de actuele voorraad horen; kies Annuleren als de voorraad wel moet worden teruggezet.')
        : false;
      const historical = shipmentInfo?.historical === true || allSalesHistorical || legacyHistorical;
      const total = sales.reduce((sum, sale) => sum + Number(sale.revenue || 0), 0);
      const stockMessage = !historicalSalesEnabled
        ? 'De voorraad wordt alleen teruggezet voor gewone kaartverkopen.'
        : historical
        ? 'Dit is een historische verkoop: voorraad wordt niet aangepast.'
        : cardSales.some(s => s.historical === true)
          ? 'Historische kaarten blijven ongewijzigd; overige kaarten en gebruikte materialen worden teruggezet.'
          : 'Kaarten en gebruikte materialen worden teruggezet.';
      if (!confirm(`Shipment ${shipment} annuleren?\n\n${sales.length} verkoopregels, omzet €${total.toFixed(2)}.\n${stockMessage} Eventuele refunds en kostenregistraties worden verwijderd.\n\nDit verandert alleen jouw administratie, niet Cardmarket of de betaling.`)) return;

      const fresh = db();
      const matching = (fresh.sales || []).filter(s => String(s.shipment || s.shipmentId || s.orderId || '') === shipment);
      if (!historical) {
        const items = new Map((fresh.items || []).map(item => [String(item.id), item]));
        for (const sale of matching) {
          if (sale.historical === true || sale.shippingLine || !Number(sale.qty)) continue;
          let item = items.get(String(sale.itemId));
          if (!item) {
            item = { id: sale.itemId || crypto.randomUUID(), name: sale.name, set: sale.set, location: sale.location || '', collection: sale.collection, qty: 0, price: 0 };
            fresh.items ??= [];
            fresh.items.push(item);
            items.set(String(item.id), item);
          }
          item.qty = Number(item.qty || 0) + Number(sale.qty);
        }
        for (const expense of (fresh.orderExpenses || []).filter(x => String(x.shipment) === shipment)) {
          for (const used of expense.materials || []) {
            const material = (fresh.materials || []).find(x => String(x.id) === String(used.id));
            if (material) material.qty = Number(material.qty || 0) + Number(used.qty || 0);
          }
        }
      }
      fresh.cancelledShipments ??= [];
      fresh.cancelledShipments.push({
        shipment,
        date: new Date().toISOString(),
        sales: matching,
        expenses: (fresh.orderExpenses || []).filter(x => String(x.shipment) === shipment),
        refunds: (fresh.shipmentRefunds || []).filter(x => String(x.shipment) === shipment)
      });
      fresh.sales = (fresh.sales || []).filter(s => String(s.shipment || s.shipmentId || s.orderId || '') !== shipment);
      fresh.orderExpenses = (fresh.orderExpenses || []).filter(x => String(x.shipment) !== shipment);
      fresh.shipmentRefunds = (fresh.shipmentRefunds || []).filter(x => String(x.shipment) !== shipment);
      fresh.shipments = (fresh.shipments || []).filter(x => String(x.shipment) !== shipment);
      try {
        await window.TCG.save(fresh);
        location.reload();
      } catch (error) {
        alert('Opslaan mislukt: ' + error.message);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
