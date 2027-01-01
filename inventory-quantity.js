(() => {
  'use strict';

  const tbody = document.getElementById('itemsTable');
  if (!tbody) return;

  function addQuantityInputs() {
    const items = TCG.load().items || [];
    [...tbody.rows].forEach((row, index) => {
      const cell = row.cells[3];
      const item = items[index];
      if (!cell || !item || cell.querySelector('input')) return;

      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.step = '1';
      input.value = String(item.qty);
      input.setAttribute('aria-label', `Voorraad ${item.name} (${item.set})`);
      input.style.width = '5em';
      input.addEventListener('change', async () => {
        const quantity = Number(input.value);
        if (!Number.isSafeInteger(quantity) || quantity < 0) {
          alert('Vul een geheel aantal van 0 of hoger in.');
          input.value = String(item.qty);
          return;
        }

        input.disabled = true;
        const data = TCG.load();
        const current = (data.items || []).find(candidate => String(candidate.id) === String(item.id));
        if (!current) {
          input.disabled = false;
          alert('Voorraadregel niet gevonden. Vernieuw de pagina en probeer opnieuw.');
          return;
        }

        const previous = current.qty;
        current.qty = quantity;
        try {
          await TCG.save(data);
          location.reload();
        } catch (error) {
          current.qty = previous;
          input.value = String(previous);
          let restoreError;
          try {
            await TCG.save(data);
          } catch (failure) {
            restoreError = failure;
          }
          input.disabled = false;
          alert(restoreError
            ? `Opslaan mislukt: ${error.message}. Herstellen mislukt: ${restoreError.message}`
            : `Opslaan mislukt: ${error.message}`);
        }
      });
      cell.replaceChildren(input);
    });
  }

  new MutationObserver(addQuantityInputs).observe(tbody, { childList: true });
  addQuantityInputs();
})();
