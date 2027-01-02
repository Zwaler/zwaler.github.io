(() => {
  'use strict';

  const tbody = document.getElementById('itemsTable');
  if (!tbody) return;

  function displayDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : 'Onbekend';
  }

  function addDates() {
    const items = TCG.load().items || [];
    [...tbody.rows].forEach((row, index) => {
      if (row.querySelector('[data-date-added]')) return;
      const cell = row.insertCell(-1);
      cell.dataset.dateAdded = '';
      cell.textContent = displayDate(items[index]?.dateAdded);
    });
  }

  new MutationObserver(addDates).observe(tbody, { childList: true });
  addDates();
})();
