(() => {
  'use strict';

  window.ensureHistoricalCollection = db => {
    db.collections ??= [];
    db.sales ??= [];
    db.items ??= [];
    let changed = false;
    let collection = db.collections.find(item => item.isHistorical === true);

    if (!collection) {
      collection = {
        id: crypto.randomUUID(),
        name: 'Historische verkopen',
        cost: 0,
        isBulk: false,
        isHistorical: true
      };
      db.collections.push(collection);
      changed = true;
    }

    const duplicates = db.collections.filter(item =>
      item.isHistorical === true && item !== collection
    );
    for (const duplicate of duplicates) {
      for (const sale of db.sales) {
        if (String(sale.collection) === String(duplicate.id)) sale.collection = collection.id;
      }
      for (const item of db.items) {
        if (String(item.collection) === String(duplicate.id)) item.collection = collection.id;
      }
      collection.cost = (
        Math.round(Number(collection.cost || 0) * 100) +
        Math.round(Number(duplicate.cost || 0) * 100)
      ) / 100;
    }
    if (duplicates.length) {
      db.collections = db.collections.filter(item => !duplicates.includes(item));
      changed = true;
    }

    for (const sale of db.sales) {
      if (sale.historical === true && String(sale.collection) !== String(collection.id)) {
        sale.collection = collection.id;
        changed = true;
      }
    }

    return { collection, changed };
  };
})();
