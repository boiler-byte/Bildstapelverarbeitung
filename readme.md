# Bildstapel-Verarbeitung – modular, ohne ES-Module

Browser-Anwendung zur nicht-destruktiven Stapelverarbeitung von Bildern. Die vorhandenen
Funktionen bleiben erhalten: Galerie, Bearbeitung (Zuschneiden, Rotation, Farbe nach Alpha,
Resize), Zoom, Raster-Zerlegung, Kopieren, Einfügen, ZIP-/SVG-Export und Export in die Galerie.
Version 2 ergänzt die Topbar-Menüs, die Galeriesortierung und Browser-Zurück für Overlays.
Version 3 ergänzt den Export animierter WebP-Dateien mit Vorschau und Lossless-Option.
Version 4 trennt Karten-DnD vom Dateiimport und ergänzt eine installierbare Offline-PWA.
Version 5 entpackt animierte WebP-Dateien beim Import in Einzelbilder.

## Start

Einmal einen statischen lokalen HTTP-Server im Projektverzeichnis starten:

```sh
python3 -m http.server 8000
```

Danach `http://localhost:8000/` im Browser öffnen. Keine Installation, kein Build-Schritt,
kein Framework und keine ES-Module. Ein lokaler HTTP-Server ist für die Web-Worker-Nutzung
zuverlässiger als `file://`. Fuer Zwischenablage-Zugriff ist ein sicherer Kontext
(`localhost` bzw. HTTPS) notwendig.

## Struktur

```text
index.html                  HTML-Markup und klassische Script-Tags
css/app.css                 Sämtliche Styles
js/core/state.js            Globaler Namensraum und Anwendungszustand
js/core/utils.js            Hilfsfunktionen und Toasts
js/core/worker-client.js    Kommunikation mit Web-Worker
js/core/image.js            Bitmap- und Thumbnail-Funktionen
js/core/webp-demux.js       Animierte WebP-Dateien in Galerie-Einzelbilder zerlegen
js/ui/gallery.js            Galerie und Bildaktionen
js/editor/core.js           Editor-Sitzung und Speichern
js/editor/preview.js        Vorschau und Zoom
js/editor/crop.js           Crop-Auswahl und Interaktion
js/editor/grid.js           Rastervorschau und Zerlegung
js/editor/operations.js     Bearbeitungsaktionen
js/ui/batch.js              Operationen auf Stapel anwenden
js/ui/export.js             ZIP, SVG und Galerie-Export
js/ui/import.js             Dateiupload, Drag & Drop, Zwischenablage
js/ui/history.js            Overlay-History (Browser-Zurück)
js/ui/toolbar.js            Plus- und Sortier-Dropdowns
js/ui/shell.js              Hilfe, Navigation, Escape-Handling
js/main.js                  Initialisierung (vor PWA-Registrierung)
js/pwa.js                   Klassische Service-Worker-Registrierung
manifest.json               PWA-Manifest (relative Start-URL und Scope)
service-worker.js           App-Shell-Cache und Offline-Start
icons/                      Installations-Icons (192 / 512 / maskable)
worker.js                   Klassischer Worker-Einstiegspunkt
worker/operations.js        Bildverarbeitungsoperationen
worker/svg-trace.js         SVG-Tracing
jszip.min.js                Lokale JSZip-Distribution
```

## Modularisierung ohne `import` / `export`

Jede Datei enthaelt eine IIFE und verwendet ausschliesslich den Namensraum
`window.Bildstapel` (Worker: `self.BildstapelWorker`). Die HTML-Datei laedt
alle JavaScript-Dateien als normale `<script src="...">` in definierter Reihenfolge.
Im Worker werden klassische Skripte mit `importScripts(...)` geladen; dies ist
**nicht** der ES-Modul-Import. Oeffentliche Teil-APIs liegen z. B. unter
`Bildstapel.gallery`, `Bildstapel.editor`, `Bildstapel.worker` oder `Bildstapel.exporter`.

Die Reihenfolge der Script-Tags in `index.html` beibehalten: `state` zuerst,
`main` zuletzt. JSZip wird lokal eingebunden; kein CDN ist erforderlich.

## Hinweise

- Originale bleiben bei Bearbeitungen unveraendert; angewendete Operationen liegen als Liste vor.
- Fuer SVG-Vektorisierung wird der Worker verwendet; „In Galerie exportieren“ ist für SVG deaktiviert.
- Bild-Clipboard-Funktionen koennen je nach Browser Berechtigungen erfordern.
- Die JSZip-Datei und die Bildverarbeitungsalgorithmen wurden beibehalten.

Die ursprüngliche Aufgabenbeschreibung wurde unter `docs/anforderungen-original.md` archiviert.

## Delta v2

- Plus-Dropdown oben: **Bilder hinzufügen** und **Aus Zwischenablage einfügen**.
- Sortier-Dropdown: **Manuelle Sortierung** (Drag & Drop, auch mit Touch-Griff),
  **Name aufwärts** (A–Z) und **Name abwärts** (Z–A). Die manuelle Reihenfolge
  bleibt beim vorübergehenden alphabetischen Sortieren erhalten.
- **Escape** und **Browser-Zurück** schließen Editor und Hilfe-Modal.
- Auf kleinen Bildschirmen schließen sie auch die Export-Sidebar.
- Dropdowns schließen bei Klick außerhalb oder Escape.

Ein Delta-ZIP wird über die vorherige modulare Version entpackt. Unveränderte
Dateien (einschließlich JSZip und Worker-Operationen) sind nicht enthalten.

## Delta v3 – animiertes WebP

Im Export-Panel ist zusätzlich **WebP - Animiert** verfügbar. Dieses Format erzeugt
**eine einzelne animierte `.webp`-Datei** aus allen Bildern in der aktuellen
Galerie-Reihenfolge (manuell, A–Z oder Z–A). Bereits übernommene Editor-Operationen
werden pro Bild angewendet. Der bisherige ZIP-/SVG-/Galerie-Export bleibt unverändert.

Bei Auswahl dieses Formats wechselt das Export-Panel zu eigenen Einstellungen:

| Einstellung | Standard | Funktion |
| --- | --- | --- |
| Anzeigedauer | 1500 ms | Zeit pro Bild |
| Breite × Höhe | 512 × 512 px | Einheitliche Abmessungen aller Frames |
| Bildanpassung | Auf Breite skalieren – mittig zuschneiden | Behält das Seitenverhältnis bei; ist die Höhe kleiner als die Zielhöhe, wird das Bild mittig auf den Hintergrund gesetzt. Überstände werden zentriert abgeschnitten. |
| Alternativer Zuschnitt | Gesamte Fläche füllen – mittig zuschneiden | Skaliert mindestens bis zur vollständigen Abdeckung der Zielabmessungen und schneidet zentriert ab. |
| Hintergrund | Transparent | Alternativ beliebige Farbe per Farbwähler |
| Qualität | 85/100 | WebP-Qualität für verlustbehaftete Codierung |
| Wiederholungen | 0 | 0 = Endlosschleife; 1 = ein Durchlauf |
| Lossless | aus | Verlustfreie VP8L-Frames, Qualitätsregler dann ohne Wirkung |

**Vorschau** erzeugt eine WebP-Datei und spielt sie im Export-Panel ab.
**Herunterladen** erzeugt eine einzelne Datei `bildstapel-animiert.webp`.
Änderungen an Bildern, Sortierung oder Einstellungen machen eine ältere Vorschau ungültig.

Technische Umsetzung: Der Browser codiert die Einzelbilder (Canvas/WebP), die
lokalen Dateien `js/core/webp-animation.js` und `js/core/webp-mux.js` setzen
sie gemäß WebP-Animationscontainer zu einer RIFF-Datei zusammen. Kein ES-Modul,
keine weitere externe Bibliothek, kein Netz-Zugriff erforderlich. Für **Lossless**
muss der Browser tatsächlich VP8L erzeugen; falls nicht, erscheint eine
Fehlermeldung statt einer fälschlich als verlustfrei bezeichneten Datei.
Die App benötigt weiterhin `OffscreenCanvas`, wie schon für die bestehende
Bildverarbeitung.

**Installation des Deltas:** Das Delta-v3-ZIP über die bestehende modulare App
**inklusive Delta v2** entpacken und geänderte Dateien überschreiben. Die Script-
Reihenfolge in `index.html` beibehalten.

## Delta v4 – PWA und manuelles Drag & Drop

- **Karten sortieren:** Interne Galerie-Drags werden eindeutig erkannt. Dabei wird die
  Vollbild-Dropzone „Bilder hier ablegen“ nicht eingeblendet; beim Start einer
  Kartensortierung wird eine bereits sichtbare Import-Dropzone geschlossen.
  Das Importieren externer Bilddateien per Drag & Drop funktioniert unverändert.
- **Installierbare PWA:** `manifest.json` definiert Namen, Startpfad, Standalone-Modus,
  Theme und 192-/512-px-Icons (inklusive maskable). Die Links stehen in `index.html`.
- **Offline-Betrieb:** `service-worker.js` speichert nach dem ersten erfolgreichen
  Online-Aufruf alle App-Dateien einschließlich Styles, klassischem JavaScript,
  JSZip, Web-Worker und dessen `importScripts`-Abhängigkeiten im Cache. Navigation
  wird online vom Server geladen, offline aus dem gespeicherten `index.html`.
- **Ohne ES-Module:** Service Worker und Registrierungsdatei nutzen klassische Skripte.

**Installieren:** Die App über **HTTPS oder `http://localhost`** bereitstellen und im
Browsermenü „App installieren“ wählen (auf iOS: Teilen → „Zum Home-Bildschirm“).
Für die Entwicklung genügt im Projektordner `python3 -m http.server 8000`.
Ein Aufruf über `file://` unterstützt die PWA-Installation nicht. Der Offline-Start
funktioniert nach vollständig erfolgreicher erstmaliger Online-Installation des
Service-Worker-Caches und bei Browsern mit entsprechender Unterstützung.

**Wichtig:** Die PWA speichert **keine importierten Bilder, Bearbeitungen oder
Sortierungen dauerhaft**. Diese liegen nur im Arbeitsspeicher der laufenden App;
vor dem Schließen oder Neuladen müssen die Ergebnisse exportiert werden.
Bei einer künftigen Code-Version ist `CACHE_NAME` im Service Worker zu erhöhen,
damit alle statischen Dateien erneuert werden.

Delta v4 über eine **bereits mit Delta v2 und v3 aktualisierte** modulare Basis
entpacken und vorhandene Dateien überschreiben. Details in `DELTA-V4.md`.

## Delta v5 – animiertes WebP als Bildbehälter importieren

- Animierte `.webp`-Dateien werden **beim Import** in einzelne statische PNG-Frames
  zerlegt. Die originale animierte Datei gelangt **nicht** in die Galerie.
- Die Frames erhalten Namen wie `dateiname-frame-001`, `dateiname-frame-002` usw.
  und werden bei manueller Sortierung in der Reihenfolge der Animation eingefügt.
- Teilbilder mit Offset, Alphablending und Dispose-to-Background werden auf die
  volle Animationsfläche zusammengesetzt, damit die Einzelbilder wie die
  dargestellten Animationsframes aussehen. Transparenz bleibt erhalten.
- Statische WebP-Dateien und alle übrigen Bildformate werden unverändert importiert.
- Dateiauswahl, Drag & Drop und Zwischenablage verwenden denselben Importpfad.
- Alles arbeitet lokal im Browser und nach PWA-Cache-Update auch offline.
- Der Original-WebP-Container wird nur zum Entpacken eingelesen und nicht gespeichert.
  Der Import kann bei sehr großen Animationen entsprechend viel Speicher belegen.

Ein Delta-v5-ZIP ueber die Installation mit **v1 bis v4** entpacken.
