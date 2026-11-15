# Delta v2 – Bildstapel-Verarbeitung

Dieses ZIP ist ein **inkrementelles Update** fuer die bestehende
`Bildstapelverarbeitung_modular.zip` (Version 1, ohne ES-Module).
Es enthaelt nur neue oder geaenderte Dateien.

## Installation

1. Die bestehende `Bildstapelverarbeitung_modular.zip` entpacken.
2. Dieses `Bildstapelverarbeitung_delta_v2.zip` **in dasselbe Projektverzeichnis**
   entpacken und bestehende Dateien ueberschreiben.
3. Im Projektverzeichnis einen statischen HTTP-Server starten:
   `python3 -m http.server 8000`
4. Im Browser `http://localhost:8000/` aufrufen.

Keine Build-Schritte, keine ES-Module, keine neuen Bibliotheken. Alle Script-Tags
in `index.html` bleiben normale `<script src="...">`-Tags. Im Worker wird
unveraendert `importScripts()` verwendet.

## Neuerungen

- **Plus-Menue** in der Topbar: `Bilder hinzufügen` und
  `Aus Zwischenablage einfügen`.
- **Sortier-Menue** in der Topbar: manuell (Drag & Drop in der Bildergalerie,
  auch per Touch-Griff), Name aufwärts und Name abwärts.
  Bei Namenssortierung wird die Anzeige nach Import, Duplizieren oder
  Umbenennen aktualisiert. Die bisherige manuelle Reihenfolge kann wieder
  ausgewaehlt werden.
- **Escape** und **Browser-Zurück** schliessen Editor und Hilfe-Modal.
- Auf schmalen Bildschirmen (`max-width: 860px`) schliessen Escape und
  Browser-Zurück auch die Export-Sidebar.
- Schliessen per Button / Escape entfernt den von der App angelegten
  History-Eintrag. Beim schnellen erneuten Oeffnen wird eine Kollision
  mit dem noch ausstehenden Browser-Zurueck vermieden.

## Ueberschriebene Dateien

- `index.html`
- `css/app.css`
- `js/ui/gallery.js`
- `js/ui/shell.js`
- `js/editor/core.js`
- `readme.md`

## Neue Dateien

- `js/ui/toolbar.js`
- `js/ui/history.js`
- `DELTA-V2.md` (diese Anleitung)

## Ueberpruefung

In einer isolierten Chromium-Testseite (identisches HTML/CSS und Skripte in
klassischer Lade-Reihenfolge) erfolgreich getestet: Dateiimport, Topbar-Menues,
aufsteigende/absteigende Sortierung, Umschaltung zur manuellen Reihenfolge,
Drag & Drop per Maus und Touch, Editor-Schliessen, Hilfe-Schliessen,
Sidebar-Schliessen, History-Eintraege und ZIP-Bildexport. Der Test-Worker
wurde wegen der im Testbrowser gesperrten URL-Navigation per Blob eingebunden;
der ausgelieferte klassische Worker blieb unveraendert.
