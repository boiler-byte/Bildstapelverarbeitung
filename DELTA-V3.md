# Delta v3 – Animiertes WebP

Dieses ZIP enthält **nur neue/geänderte Dateien** gegenüber
`Bildstapelverarbeitung_modular.zip` + `Bildstapelverarbeitung_delta_v2.zip`.

## Installation

1. Bestehende modulare App mit installiertem Delta v2 verwenden.
2. Dieses Delta-v3-ZIP **im selben Projektverzeichnis entpacken** und vorhandene Dateien überschreiben.
3. Die Anwendung wie bisher über einen lokalen HTTP-Server öffnen, z. B.:

   ```bash
   python3 -m http.server 8000
   ```

4. Browser mit `http://localhost:8000` öffnen.

Keine ES-Module, kein Build-Schritt, keine neuen externen Laufzeit-Abhängigkeiten.

## Neue Funktionen

- Neues Format **WebP - Animiert** im Exportbereich.
- Exporte als **einzelne `.webp`-Datei** mit allen bearbeiteten Bildern in der **aktuellen Galerie-Reihenfolge**.
- Eigener Exportdialog mit Dauer (1500 ms), Größe (512 × 512 px), Qualität (85/100),
  Wiederholungen (0 = Endlosschleife) und Lossless (standardmäßig aus).
- **Auf Breite skalieren – mittig zuschneiden**: Seitenverhältnis beibehalten;
  Überstände zentriert beschneiden, bei geringer Höhe verbleibende Fläche mit Hintergrund füllen.
- **Gesamte Fläche füllen – mittig zuschneiden**: Bild über die volle Fläche einpassen
  (Cover), mit zentriertem Ausschnitt.
- Hintergrund **transparent** oder **frei wählbare Farbe**.
- Button **Vorschau**: erstellt eine animierte WebP-Datei und spielt sie direkt im Panel ab.
- Button **Herunterladen**: lädt `bildstapel-animiert.webp` herunter, kein ZIP.
- Vorschau wird bei Änderungen der Galerie/Sortierung/Einstellungen zurückgesetzt.
- Bisherige Einzelbild-, ZIP-, SVG- und Galerie-Exporte bleiben erhalten.

## Technische Hinweise

- `js/core/webp-animation.js` rendert jeden Frame unter Berücksichtigung der Bild-Operationen.
- `js/core/webp-mux.js` erstellt einen WebP-RIFF-Animationscontainer aus VP8/VP8L-
  Frames, inklusive Alpha, Hintergrundfarbe, Dauer und Wiederholungen.
- **Lossless** prüft, ob der Browser tatsächlich VP8L erzeugt. Ein Browser ohne
  diese Unterstützung zeigt eine Fehlermeldung statt eines irreführenden Exports.
- Die App nutzt weiterhin ausschließlich klassische `<script src="…">` und den
  Namensraum `window.Bildstapel`.

## Dateien im Delta

- `index.html` – Format-Option, Exportformular, Vorschau und Script-Einbindung
- `css/app.css` – Responsive Styling der neuen Formular- und Vorschaubereiche
- `js/core/state.js` – Standardwerte für den animierten Export
- `js/core/webp-mux.js` – **neu**, WebP-Animationscontainer
- `js/core/webp-animation.js` – **neu**, Rendering und Frame-Codierung
- `js/ui/export.js` – Umschalten des Standard-Exportdialogs
- `js/ui/webp-animated.js` – **neu**, Bedienung und Validierung
- `js/ui/gallery.js` – Button-Zustände und Vorschau-Invalidierung bei Änderungen
- `readme.md` – Dokumentation
- `DELTA-V3.md` – diese Änderungsbeschreibung

## Tests

- Chromium: Import, Vorschau, Download, transparent/farbiger Hintergrund, zwei
  Zuschnitt-Modi, verlustbehaftet und VP8L-verlustfrei, Sortierung.
- Prüfung der erzeugten WebP-Container und Decodierung aller Frames mit Pillow:
  Anzahl, Reihenfolge, Dauer, Loop und Transparenz.
- Regression: bisherige Sortierung, Drag & Drop, Editor, ZIP-Export, Modals/History.
- Mobile: Formular/Vorschau und Schließen der Sidebar per Escape oder Browser-Zurück.
