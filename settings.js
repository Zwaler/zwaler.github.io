(() => {
  'use strict';

  async function init() {
    await window.mtgReady;
    const checkbox = document.getElementById('historicalSalesEnabled');
    if (!checkbox) return;
    const status = document.getElementById('settingsStatus');
    const prefixForm = document.getElementById('locationPrefixForm');
    const prefixStatus = document.getElementById('locationPrefixStatus');
    const magicPrefix = document.getElementById('magicLocationPrefix');
    const pokemonPrefix = document.getElementById('pokemonLocationPrefix');
    const data = TCG.load();
    checkbox.checked = data.settings?.historicalSalesEnabled !== false;
    magicPrefix.value = data.settings?.locationPrefixes?.magic ?? 'M-';
    pokemonPrefix.value = data.settings?.locationPrefixes?.pokemon ?? 'P-';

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

    prefixForm.addEventListener('submit', async event => {
      event.preventDefault();
      const magic = magicPrefix.value.trim();
      const pokemon = pokemonPrefix.value.trim();
      if (magic && pokemon && magic.toLowerCase() === pokemon.toLowerCase()) {
        prefixStatus.textContent = 'Magic en Pokémon moeten verschillende prefixen hebben.';
        return;
      }

      const next = TCG.load();
      next.settings ??= {};
      next.settings.locationPrefixes = {magic, pokemon};
      const button = prefixForm.querySelector('button[type="submit"]');
      button.disabled = true;
      prefixStatus.textContent = '';
      try {
        await TCG.save(next);
        magicPrefix.value = magic;
        pokemonPrefix.value = pokemon;
        prefixStatus.textContent = 'Prefixen opgeslagen.';
      } catch (error) {
        prefixStatus.textContent = `Instelling lokaal opgeslagen, cloud opslaan mislukt: ${error.message}`;
      } finally {
        button.disabled = false;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
