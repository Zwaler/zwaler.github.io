ZWEMER TCG DASHBOARD - TESTVERSIE

1. Maak eerst een JSON-back-up van je bestaande dashboard en download ook de huidige GitHub-repository als ZIP.
2. Upload deze bestanden bij voorkeur eerst naar een aparte TEST-repository, niet direct over je werkende website.
3. Behoud je bestaande supabase-config.js met de werkende PUBLISHABLE key. Het bijgevoegde voorbeeld bevat een placeholder en mag NIET over de werkende config worden gezet.
4. Zet de HTML-, CSS- en JS-bestanden in de hoofdmap. Exacte naam: index.html, kleine i.
5. Oude scripts nav-sales.js, sales-upgrade.js, materialen-menu.js en dashboard-finance.js worden niet meer geladen door de nieuwe index.
6. Controleer inloggen, voorraad, import, handmatige verkoop, shipment, refunds, materialen en back-up met TESTGEGEVENS.
7. De code is op syntaxis gecontroleerd, maar niet live met jouw Supabase-account getest. Gebruik nog geen echte verkopen totdat de controles slagen.

BELANGRIJK: CSV-import is een basisparser; CSV met complexe aanhalingstekens/komma's in kaartnamen vraagt nog een robuustere parser. De Cardmarket parser ondersteunt de gedeelde voorbeeldopmaak. Via Gmail kun je een of meerdere Cardmarket-berichten selecteren en automatisch laten analyseren; controleer elke bestelling en bevestig het boeken in Cardmarket Import. Handmatig plakken is beschikbaar als back-up.
