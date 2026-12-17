# NathaQuiz

Deutschsprachige Quizshow für einen Host und zwei bis vier Spieler. Alle fünf Kameras laufen im Browser. Die Spielleitung sieht die getippten Antworten privat. Für OBS gibt es pro Person einen eigenen Link zur Show.

## Lokal ausprobieren

Node.js 24 und npm reichen für die lokale Probe.

```sh
npm ci
npm run build
npm start
```

[Spiel öffnen](http://127.0.0.1:3000). Für die Entwicklung startet `npm run dev` dieselbe Anwendung mit Vite. Der Standardserver lauscht nur auf diesem Rechner. Ein QR-Code mit localhost oder 127.0.0.1 funktioniert auf einem anderen Gerät nicht.

Für eine Probe allein auf der Startseite **Testrunde mit Bots** wählen oder [direkt eine Testrunde öffnen](http://127.0.0.1:3000/?test=1). Mit **Show starten** geht es los. Du moderierst und bewertest die Antworten. Vier Bots geben nach einem festen Muster richtige und falsche Antworten und nutzen ab Runde zwei ihre Joker. Sie brauchen weder Kamera noch Mikrofon. Wer selbst mitspielen will, kann in der Lobby einen Bot entfernen und über den Raumcode in einem anderen Tab beitreten.

1. Im ersten Fenster **Eigene Show hosten** wählen. Über **Fragen** Kategorien und Lösungen bearbeiten. Über die Zeittaste die Antwortzeit und das automatische Stummschalten einstellen.
2. In weiteren unabhängigen Browserfenstern den Einladungslink aufrufen oder den sechsstelligen Raumcode und einen Namen eingeben. Ein Fenster pro Person verwenden und bestehende Spieltabs nicht duplizieren.
3. Über **Geräte** Kamera und Mikrofon auswählen. Die Vorschau ist privat. Erst **Live gehen** überträgt das Kamerabild. Kamera, Mikrofon und die optionalen Spielsounds sind anfangs aus.
4. Ab zwei verbundenen Spielern **Show starten** wählen. Bei jeder Frage antwortet eine Person verdeckt. Die Spielleitung bewertet mit **Richtig** oder **Falsch** und gibt den nächsten Zug frei.

Ein Treffer führt zur nächsten Kategorie. Nach einem Fehler bleibt die Person auf ihrer Stufe. Die Reihenfolge entspricht den Plätzen. Ab der zweiten Runde kann jeder einmal eine falsch beantwortete Frage klauen. Bei mehreren Meldungen innerhalb von fünf Sekunden entscheidet die Sitzreihenfolge nach dem aktiven Platz. Nur der ausgewählte Joker wird verbraucht. Wer richtig liegt, steigt eine Stufe auf. Wer falsch liegt, fällt eine Stufe zurück, höchstens bis zum Start. Der reguläre Zug bleibt erhalten. In Kategorie sechs gibt es keinen Joker mehr. Der erste eigene Treffer dort gewinnt.

Die Spielleitung kann pausieren, Fragen überspringen, bei leeren Kategorien Fragen nachtragen und nach einem Sieg eine Revanche vorbereiten. Aus der Pause geht es auf Wunsch zurück in die Lobby. Die Bestätigung zum Schließen des Raums in der Lobby trennt alle Teilnehmer und macht die OBS-Links ungültig.

## Stream einrichten

- **OBS** im Spiel öffnen und **OBS-Link kopieren** wählen. In OBS eine [Browserquelle](https://obsproject.com/kb/browser-source) mit 1920 × 1080 einrichten. Für eine eigene Facecam vorher **Mein Kamerafeld transparent lassen** aktivieren. Dann die Facecam in OBS unter die Browserquelle legen und in das transparente Feld einpassen.
- Die Show enthält keine privaten Eingaben, Raumcodes oder unveröffentlichten Lösungen. Die Browserquelle ist standardmäßig tonlos. Nur wenn der Spielton nicht schon im Desktop-Audio enthalten ist, die Stimmen der anderen in der Quelle aktivieren. Die eigene Stimme kommt dann weiterhin über das eigene Mikrofon in OBS. Nach Änderungen den aktualisierten Link übernehmen.
- Wenn OBS bereits auf die Kamera zugreift, bei [Virtuelle Kamera](https://obsproject.com/kb/virtual-camera-guide) als Ausgabe **Quelle** und ausschließlich die Webcam wählen. Bei Ausgabe des gesamten Programms kann eine Bildschleife entstehen. Virtuelle Kamera starten, im Spiel **Geräte** und **Nur OBS Virtual Camera** wählen, Vorschau überprüfen und live gehen. Wenn der Browser die virtuelle Kamera nicht erkennt, bricht der Versuch ab. Gegebenenfalls vorab die Kameraberechtigung in den Website-Einstellungen erteilen.
- Das Quiz steuert OBS nicht. Die automatische Stummschaltung betrifft die Mikrofonspur im Spiel. Wer parallel streamt, kann auf dem eigenen Kanal weiterhin zu hören sein. Im Zweifel zuerst eine lokale Aufnahme testen.
- Einladungen im kleinen Kreis teilen. Jeder mit dem OBS-Link kann Bild und Ton empfangen. Nur die Showquelle aufnehmen. Das Fenster der Spielleitung enthält die Lösungen, die Spielerfenster enthalten private Eingaben.

## Eigene Fragen

Das Standardset enthält 180 Fragen. Die Kategorie Insider enthält Popkultur und Internetwissen und kann durch eure eigenen Fragen ersetzt werden. **Übernehmen** speichert das Set im Raum und, falls verfügbar, im lokalen Browserspeicher des Hosts. Für eine neue Show lässt es sich über **Zuletzt gespeichert** laden. JSON-Exporte enthalten die Lösungen.

Die JSON-Datei enthält ein Array mit genau sechs Kategorien in aufsteigender Reihenfolge. Jede Kategorie braucht einen Namen mit bis zu 20 Zeichen und 1 bis 100 Fragen. Jede Frage hat die Felder `text` (bis 180 Zeichen) und `answer` (bis 150 Zeichen). Fragetexte müssen im gesamten Set eindeutig sein. Als Vorlage eignet sich der Export des Standardsets.

## Von verschiedenen Standorten spielen

Für eine Runde über das Internet eine gemeinsame HTTPS-Adresse mit gültigem Zertifikat und einen erreichbaren LiveKit-Dienst mit funktionierenden Medienports und TURN verwenden. Die Spielseite benötigt WebSocket-Unterstützung auf derselben Domain. Ein vorgeschalteter Proxy muss den ursprünglichen Host-Header und das WebSocket-Upgrade weiterleiten. Den Produktivserver mit einem Prozess und einem persistenten Datenverzeichnis betreiben. Der Entwicklungsserver ist nur für lokale Arbeit vorgesehen.

| Variable | Bedeutung |
| --- | --- |
| `HOST` | Bind-Adresse, lokal standardmäßig `127.0.0.1` |
| `PORT` | HTTP-Port, standardmäßig `3000` |
| `DATABASE_PATH` | SQLite-Datei, standardmäßig `data/rooms.sqlite` |
| `LIVEKIT_URL` | Von Browsern und Server erreichbare LiveKit-Adresse mit `wss://` |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Zugangsdaten ausschließlich im Serverprozess setzen |

Ohne die drei LiveKit-Variablen nutzt die App direkte WebRTC-Verbindungen ohne STUN oder TURN für lokale Tests. Die Teilnehmer bauen dabei direkte Netzwerkverbindungen zueinander auf. Bei einer unvollständigen Konfiguration bleibt der Videochat aus. Für externe Runden den Zugriff auf die Website auf die Gruppe begrenzen. Die App hat keine Benutzerkonten. Wer die Startseite öffnen kann, kann einen Raum erstellen.

Im selben Tab stellt ein Neuladen den Platz wieder her. Beim Verbindungsverlust des Hosts pausiert das Spiel. Den ursprünglichen Tab aufbewahren. Beim Schließen des Tabs kann die private Sitzungskennung verloren gehen. Kamera und Mikrofon nach einem Neuladen erneut freigeben. Die Datenbank enthält aktuelle Antworten und Zugangskennungen. Das Verzeichnis privat halten. Inaktive Räume verfallen nach 24 Stunden und werden stündlich bereinigt. Die App speichert keine Video- oder Audioaufnahmen.

### Cloudflare Workers

Der Worker liefert den Build aus `dist/` aus. Ein Durable Object verwaltet die Raumcodes und WebSockets aller Shows und speichert Spielstände in seiner eigenen SQLite-Datenbank. Lokale Spielstände und Geräte bleiben auf dem eigenen Rechner. Host und Spieler müssen dieselbe Website öffnen.

- Nach `npm ci` und `npm run build` startet `npx wrangler dev --local` die lokale Cloudflare-Umgebung. `npm run check:worker` prüft die Worker-Typen und das Deployment-Paket und führt die Browsertests lokal unter Workers aus.
- Für automatische Deployments auf GitHub die Actions-Secrets `CLOUDFLARE_ACCOUNT_ID` und `CLOUDFLARE_API_TOKEN` für das Zielkonto setzen. Der Workflow prüft Änderungen auf `main` und veröffentlicht den Worker nach bestandenen Tests. Ein manuelles Deployment mit eingerichtetem Wrangler ist über `npm run deploy` möglich.
- Für Video und Audio über getrennte Netze die drei LiveKit-Werte als Worker-Secrets hinterlegen. Ohne LiveKit ist der direkte Medienmodus für Tests im selben Netz gedacht. Die öffentliche Website erlaubt jedem Besucher, Räume zu erstellen. Einladungen und OBS-Links privat halten.

### Container

```sh
docker build -t nathaquiz .
docker run --rm -p 127.0.0.1:3000:3000 -v nathaquiz-data:/app/data nathaquiz
```

Für LiveKit zusätzlich vor dem Image-Namen `--env-file /pfad/zur/privaten/datei` mit den drei LiveKit-Variablen angeben. Der Host-Port bleibt lokal für den HTTPS-Proxy. `GET /health` prüft, ob der HTTP-Server antwortet.

## Prüfungen

```sh
npx playwright install chromium
npm run check
```

`npm run check` führt ESLint, TypeScript, den Produktionsbuild, Vitest und Playwright aus. Wenn Chromium bereits installiert ist, kann `CHROMIUM_PATH` auf die ausführbare Datei zeigen. Die Browsertests verwenden einen eigenen lokalen Spielserver und simulierte Mediengeräte.

Created in [T3 Code](https://t3.codes).
