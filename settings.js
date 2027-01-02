(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const checkbox = document.getElementById('historicalSalesEnabled');
    if (!checkbox) return;
    const status = document.getElementById('settingsStatus');
    const data = TCG.load();
    checkbox.checked = data.settings?.historicalSalesEnabled !== false;

    checkbox.addEventListener('change', async () => {
      const next = TCG.load();
      next.settings ??= {};
      next.settings.historicalSalesEnabled = checkbox.checked;
      checkbox.disabled = true;
      status.textContent = '';
      try {
        await TCG.save(next);
        status.textContent = 'Instelling opgeslagen.';
      } catch (error) {
        status.textContent = `Instelling lokaal opgeslagen, cloud opslaan mislukt: ${error.message}`;
      } finally {
        checkbox.disabled = false;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
