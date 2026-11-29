# Cashflow

Persönliche Ausgaben-App als installierbare Web-App (PWA): Ausgaben in Sekunden erfassen,
Monat und Jahr auswerten, Budgets pro Rubrik. Kein Framework, kein Build-Schritt.

**Dieses Repository enthält keine Finanzdaten.** Die Daten liegen in einer eigenen Datei `cashflow.json`:

- **PC (Edge/Chrome):** liest und schreibt `cashflow.json` direkt im gewählten OneDrive-Ordner und
  übernimmt Exporte vom Handy (`cashflow-handy-….json`, danach in den Unterordner «Handy-Importe» verschoben).
- **Handy:** Daten im Gerätespeicher (offline). «Datei laden» holt den neuesten Stand,
  «Sichern» schickt Änderungen als Datei in den OneDrive-Ordner.
- **Optional automatischer Abgleich** über ein privates GitHub-Repository (Fine-grained Token mit
  «Contents: Read and write», nur im Browser des Geräts gespeichert). Zusammenführen pro Buchung,
  neuere Änderung gewinnt, Löschungen bleiben gelöscht.
- **Backup:** Knopf in der Kopfzeile lädt `cashflow.json` herunter.

Veröffentlicht über GitHub Pages (Branch `main`, Ordner `/`).
Lokal testen: `npx serve .` (Service Worker braucht `http://localhost` oder `https`).
