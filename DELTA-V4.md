# Bildstapel-Verarbeitung – Delta v4

## Voraussetzung und Installation

1. Die ursprüngliche modulare Version **inklusive Delta v2 und Delta v3** muss vorhanden sein.
2. Den Inhalt dieser ZIP-Datei in den App-Ordner entpacken und vorhandene Dateien überschreiben.
3. Die App einmal online unter **HTTPS** oder `http://localhost` starten (z. B. mit `python3 -m http.server 8000`).
4. Im Browsermenü **App installieren** auswählen, sofern der Browser dies unterstützt.

Die ZIP-Datei ist **kein vollständiges Projekt**: unveränderte Dateien wie `jszip.min.js`,
`worker.js` und dessen Skripte liegen weiterhin in der Basisversion.

## 1. Manuelle Sortierung

**Vorher:** Beim Drag & Drop von Galeriekarten konnte die Dateiimport-Dropzone
„Bilder hier ablegen“ im Galeriebereich erscheinen.

**Jetzt:** Die Importlogik unterscheidet interne Kartenbewegungen von externen
Datei-Drags. Sie prüft sowohl den internen Sortierzustand als auch den
Drag-Datentyp `application/x-bildstapel-id`. Bereits sichtbare Import-Overlays
werden beim Beginn einer Kartensortierung geschlossen. Die externe Dateiablage
bleibt aktiv. Maus- und Touchsortierung werden berücksichtigt.

## 2. PWA-Unterstützung

- `manifest.json` – Name, Beschreibung, Icons, Startpfad, Scope und Standalone-Modus
- `icons/icon-192.png` und `icons/icon-512.png` – Installationsicons
- `icons/icon-maskable-512.png` – maskierbares Icon
- `service-worker.js` – precacht die vollständige statische App-Shell und liefert sie offline aus
- `js/pwa.js` – registriert den klassischen Service Worker nach dem Seitenaufbau
- `index.html` – Manifest, Icons, Metadaten, Registrierungs-Skript und PWA-Hilfe
- `readme.md` – Start, Installation, Verhalten und Grenzen

**Gecachte Ressourcen:** HTML, CSS, Manifest, Icons, sämtliche JavaScript-Dateien,
JSZip, `worker.js` und die von `importScripts()` geladenen Worker-Skripte.
Der Cache ist je Installationspfad getrennt und wird über den Cache-Versionsnamen
aktualisiert. Für zukünftige Releases die SW-Cache-Version erhöhen.

**Hinweise:**

- Service Worker funktionieren nur in einem sicheren Kontext (HTTPS oder localhost),
  **nicht** über `file://`.
- Offline-Verwendung ist erst möglich, nachdem der Cache beim ersten Online-Aufruf
  vollständig angelegt wurde.
- Bilder, Bearbeitungsschritte und Sortierung werden weiterhin **nicht dauerhaft**
  gespeichert; sie gehen beim Neuladen/Schließen verloren. Vorher exportieren.
- Weiterhin **keine ES-Module, kein Build-Prozess, keine neuen Laufzeit-Abhängigkeiten**.

## Enthaltene Dateien

```text
DELTA-V4.md
readme.md
index.html
js/ui/gallery.js
js/ui/import.js
js/pwa.js
manifest.json
service-worker.js
icons/icon-192.png
icons/icon-512.png
icons/icon-maskable-512.png
```

## Prüfung

- JavaScript-Syntaxprüfung für die geänderten und neuen Skripte
- Chromium-DOM-Test: native manuelle Sortierung ohne Import-Dropzone,
  Trennung interner/externer Drags, Name-A–Z und Rückkehr zur manuellen Reihenfolge
- HTTP-/Dateiprüfung: Manifest und alle PWA-Ressourcen erreichbar, PNG-Icongrößen korrekt
- Automatisierter Service-Worker-Test mit simuliertem Cache/Netzwerk: vollständige
  Installation der 32 statischen Ressourcen und Offline-Fallback für App und Worker
- Einschränkung: Der vollständige PWA-Installations-/Offline-Test in Chromium
  war in der Testumgebung durch eine verwaltete URL-Sperre nicht möglich.
