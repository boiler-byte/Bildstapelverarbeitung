# Delta v5 – animierte WebP-Dateien beim Import entpacken

## Installation

1. Bestehende modulare Installation inklusive Delta v2, v3 und v4 verwenden.
2. Inhalt von `Bildstapelverarbeitung_delta_v5.zip` ins Projektverzeichnis kopieren.
3. Vorhandene Dateien überschreiben; neue `js/core/webp-demux.js` übernehmen.
4. App über HTTPS oder `http://localhost` öffnen und bei bestehender PWA ggf. einmal online neu laden, damit der v5-Service-Worker die neue Datei zwischenspeichert.

Es sind **keine ES-Module** und keine neuen externen Bibliotheken nötig.

## Änderungen

- `js/core/webp-demux.js` (neu): animierte RIFF-WebP-Dateien (ANIM/ANMF) lesen, Einzel-Frames mit korrekter Blend- und Disposal-Behandlung zusammensetzen und als statische PNGs bereitstellen.
- `js/ui/import.js`: erkannte animierte WebP-Dateien vor der Galerieaufnahme entpacken. Die Originaldatei nicht einfügen; Einzelbilder der Reihe nach mit Suffix `-frame-001` usw. übernehmen. Statisches WebP unverändert importieren.
- `index.html`: klassisches Script in korrekter Lade-Reihenfolge sowie Beschreibung im Hilfe-Modal.
- `service-worker.js`: Cache-Version v5 und neue WebP-Demux-Datei in der Offline-App-Shell.
- `readme.md`: Modulstruktur und Importverhalten dokumentieren.

## Importbeispiel

`animation.webp` (3 Frames) → `animation-frame-001`, `animation-frame-002`, `animation-frame-003`.

Diese drei Bilder können separat sortiert, bearbeitet oder exportiert werden. `animation.webp` erscheint nicht als eigener Galerieeintrag.

Der Import funktioniert für Dateiauswahl, Datei-Drop und WebP aus der Zwischenablage. Bei manueller Sortierung entspricht die Einfügereihenfolge der Abspielreihenfolge. Bei alphabetischer Sortierung werden die Bilder entsprechend dem gewählten Sortiermodus angezeigt.

## Technische Hinweise

- Für Frames, die nur einen Ausschnitt der Animationsfläche enthalten, wird die sichtbare gesamte Canvas-Situation als Einzelbild exportiert.
- Transparentes WebP bleibt bei der PNG-Zwischenrepräsentation transparent.
- Die Anzeigedauer der Animation wird nicht auf die Einzelbilder übertragen, da die Galerie Einzelbilder ohne Zeitinformation verwaltet.
- Bei beschädigten bzw. nicht decodierbaren Animationen erscheint eine Fehlermeldung; ein nicht zerlegbares animiertes WebP wird nicht ersatzweise als Einzelbild übernommen.
