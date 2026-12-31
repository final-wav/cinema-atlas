# Cinema Atlas

Ein durchsuch- und filterbares Verzeichnis von Kinosälen nach **Premium-Format** —
IMAX weltweit (mit Leinwandmaßen), dazu Dolby Cinema, ScreenX, 4DX, iSense,
Dolby Atmos und D-BOX (aktuell für Deutschland). Karte + Liste synchron,
bearbeitbare Einträge, eigene Fotos, Event-/Vermietungs-Infos.

**Live:** https://final-wav.github.io/cinema-atlas/
**Anleitung:** [`anleitung.html`](anleitung.html) — Formate, Einträge bearbeiten/hinzufügen, Koordinaten, Updates.

## Architektur

Modulares Zero-Build-Frontend (`index.html` + `styles/` + `src/` als native ES-Modules + `cinema-data.js`) auf **GitHub Pages**, plus ein optionaler **Cloudflare Worker** für „Fehler melden“ und „Änderung vorschlagen“ (jeweils GitHub Issue) sowie `admin.html` zum Prüfen/Übernehmen. Neben dem Abruf von `corrections.json` nutzt die App bei expliziter Umkreissuche die Open-Meteo Geocoding API (`fetch`); Kartenkacheln kommen von OpenStreetMap (im Dark-Mode per CSS-Filter gestylt, ohne API-Key), eigene Fotos/Merkliste/Entwürfe liegen lokal im Browser (IndexedDB/localStorage).

### Neue UI/UX-Struktur
- **Activity-Rail + Vollbild-Karte** (Dark-first „Projection Booth“ & Light „Swiss Index“)
- **Leinwand-Galerie**: alle vermessenen Leinwände im optionalen 1:1-Maßstab durchsuchen & vergleichen
- **Mini-Leinwand-Silhouetten** direkt auf den Ergebnis-Karten & **Saal-Leinwand-Visualisierung** im Tab „Säle“
- **In-App Foto-Lightbox** für Event- & eigene Fotos (Pfeiltasten, Zoom, Quelle)
- **Vergleichs-Dock**: per Ein-Klick-Button auf jeder Karte 2 Leinwände sammeln und im Überlagerungs-/Nebeneinander-Modus vergleichen (`?compare=a,b`)
- **Command Palette (`Cmd/Ctrl + K`)** für schnelle Navigation & künftige Features
- **Merkliste** (lokal gespeichert) & **Leinwandbreite-Slider** im erweiterten Filter-Drawer

| Datei/Ordner | Zweck |
|---|---|
| `index.html` | die öffentliche App (Karte, Liste, Filter, Änderungen vorschlagen) — ohne jeglichen Admin-Code |
| `admin.html` | separate, nicht verlinkte Seite zum Prüfen/Übernehmen von Vorschlägen |
| `anleitung.html` | ausführliche Nutzungsanleitung |
| `cinema-data.js` | generierte Daten (von `update.py` erzeugt — nicht von Hand ändern) |
| `cinema_extra_de.csv` | gepflegte Liste der Premium-Format-Säle |
| `corrections.json` | bestätigte Korrekturen — wird sowohl live von `index.html` geladen als auch von `update.py` beim Neubauen angewendet |
| `update.py` / `update.bat` | Update-/Scrape-Skript (IMAX-Quelle, OpenStreetMap, Event-Locations) |
| `config.js` | enthält die Worker-URL für Formulare & Admin-Seite |
| `worker/` | Cloudflare Worker: Meldungen/Vorschläge → GitHub Issue, Admin-Endpunkte → `corrections.json` (siehe `worker/README.md`) |

## Datenquellen

- **IMAX weltweit** — Community-Datenbank [r-imax/imaxguide](https://github.com/r-imax/imaxguide) (Leinwandmaße, Projektortyp).
- **Alle übrigen Kinos** — [OpenStreetMap](https://www.openstreetmap.org) (Overpass API), aktuell Deutschland.
- **Premium-Formate** (Dolby Cinema, ScreenX, 4DX, iSense, Dolby Atmos, D-BOX) — recherchiert bei den großen Kinoketten (u. a. CineStar, UCI, Cineplex, Kinopolis), gepflegt in `cinema_extra_de.csv`; einzelne Kinos zusätzlich auf Anfrage recherchiert und ergänzt.
- **Event-/Vermietungsdaten** (Säle, Sitzplätze, Fotos, Datenblatt) — [red-carpet-event.de](https://www.red-carpet-event.de), soweit vorhanden.
- **Geocoding** — Stadtnamen ↔ Koordinaten über die [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) und (zur Ergänzung fehlender Stadtnamen aus OpenStreetMap) [BigDataCloud](https://www.bigdatacloud.com/reverse-geocoding-api).

## Daten aktualisieren

```bash
python update.py     # oder update.bat per Doppelklick
```
Zieht die IMAX-Community-Datenbank neu, holt alle Kinos aus OpenStreetMap,
reichert deutsche Kinos mit Event-/Vermietungsdaten an und schreibt
`cinema-data.js` neu. Details in `anleitung.html`, Abschnitt 6–7.

## Selbst hosten

1. Repository forken oder klonen.
2. **GitHub Pages** aktivieren: Repo-Settings → Pages → Source: `main` / `/ (root)`.
3. **Formulare & Admin-Prüfung** (optional): Cloudflare Worker einrichten, siehe
   [`worker/README.md`](worker/README.md). Ohne Worker läuft die Seite normal,
   nur „Fehler melden"/„Vorschlagen" sowie der Login auf `admin.html` sind inaktiv.

Beides ist im kostenlosen Tarif nutzbar (GitHub Pages + Cloudflare Workers Free).

## Lokal ansehen

`index.html` direkt im Browser öffnen (kein Build-Schritt nötig), oder z. B.:
```bash
python -m http.server 8765
```

## Mitmachen

Fehlende oder falsche Einträge lassen sich über das Meldeformular auf der Seite
melden, oder direkt als [GitHub Issue](https://github.com/final-wav/cinema-atlas/issues)
einreichen. Pull Requests für `cinema_extra_de.csv` oder Ergänzungen in
`update.py` sind willkommen.

## Lizenz

Datenquellen unterliegen ihren jeweiligen Lizenzen (u. a. OpenStreetMap: ODbL).
Der Code dieses Repos darf frei verwendet und angepasst werden.
