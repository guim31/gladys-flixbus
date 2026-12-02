# FlixBus

Die nächsten FlixBus-Fernbusse deiner Busbahnhöfe in Gladys: Abfahrtszeit, Countdown, Busse in der
nächsten Stunde und freie Plätze, mit einem Dashboard-Widget, Szenen-Auslösern und einer
Szenen-Aktion. Alles stammt aus der öffentlichen API der FlixBus-Website: kein Konto, kein Schlüssel.

> **Inoffizielle API.** Diese Integration liest dieselbe öffentliche API wie die FlixBus-Website. Diese
> API ist weder dokumentiert noch von FlixBus unterstützt und kann sich ohne Vorwarnung ändern. Diese
> Integration ist nicht mit FlixBus oder Flix SE verbunden.

> **Fahrplanzeiten, keine Echtzeit.** Ohne Schlüssel veröffentlicht FlixBus den Fahrplan und die
> freien Plätze, aber **weder Verspätungen noch Ausfälle**: Die Integration zeigt die geplanten
> Zeiten. Ein ausgefallener Bus verschwindet einfach aus dem Fahrplan.

## Was du bekommst

- Ein Gerät pro verfolgtem Busbahnhof, mit einer bis fünf Zielstädten: Minuten bis zum nächsten und
  zum übernächsten Bus, der nächste Bus und seine Zielhaltestelle, die Busse der nächsten Stunde und
  die freien Plätze im nächsten.
- Ein Dashboard-Widget mit den nächsten Bussen, nach freien Plätzen eingefärbt.
- Zwei Szenen-Auslöser: „Zeit zu gehen“ (ein Bus fährt in 5 bis 60 Minuten ab) und „Bus
  ausgebucht“.
- Eine Szenen-Aktion, die die nächsten Busse als Zahlen und als Satz für eine Nachricht oder einen
  Lautsprecher liefert.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Internetzugang von Gladys aus (die API ist `global.api.flixbus.com`).

## Installation

Öffne in Gladys **Integrationen → Von GitHub installieren** und füge die Adresse des Repositorys ein:
`https://github.com/guim31/gladys-flixbus`.

## Konfiguration

### Einstellungen

- **Sprache der Texte**: Sprache der Funktionsnamen (beim Anlegen eines Geräts festgelegt) und der
  Texte für deine Szenen. Standardmäßig Französisch.
- **Aktualisierungsintervall**: wie oft FlixBus gelesen wird, standardmäßig 10 Minuten (5, 10, 15
  oder 30). Die Countdowns laufen dazwischen jede Minute weiter, ohne jede Anfrage.

### Einen Bahnhof verfolgen

FlixBus listet nur die Busse einer Strecke (von einer Stadt in eine andere), nicht die ganze Anzeige
eines Bahnhofs: Jeder Bahnhof wird **in Richtung einer oder mehrerer Zielstädte** verfolgt.

1. Starte **Bahnhof suchen** mit einem Städtenamen (`Toulouse`), um ihre Busbahnhöfe aufzulisten.
2. Starte **Bahnhof verfolgen** mit dem vollständigen Namen des Bahnhofs (`Paris (Bercy Seine)`) und
   einer Zielstadt (`Lyon`). Eine Stadt mit nur einem Halt kann per Städtenamen eingegeben werden.
3. Starte **Bahnhof verfolgen** erneut mit demselben Bahnhof und einer anderen Stadt, um ein Ziel
   hinzuzufügen (höchstens fünf). Das Gerät bleibt dasselbe.
4. Lege das Gerät im Tab **Entdecken** der Integration an.

### Entfernen, Status prüfen

- **Bahnhof nicht mehr verfolgen** mit einem Ziel entfernt dieses Ziel; ohne Ziel den ganzen
  Bahnhof. Sein Gerät bleibt in Gladys, bis du es löschst.
- **Status** listet die verfolgten Bahnhöfe, ihre Ziele und die letzte Abfrage von FlixBus auf.

## Geräte

Jeder verfolgte Bahnhof ergibt ein Gerät namens `FlixBus · <Bahnhof>`:

| Funktion                     | Wert                                                   |
| ---------------------------- | ------------------------------------------------------ |
| Nächster Bus                 | Wartezeit in Minuten (1440, wenn kein Bus geplant ist) |
| Übernächster Bus             | Minuten bis zum Bus danach                             |
| Nächster Bus und Ziel        | `18:15 → Lyon (Gerland)`, in der Zeit des Bahnhofs     |
| Busse in der nächsten Stunde | Anzahl der Busse in den nächsten 60 Minuten            |
| Freie Plätze im nächsten Bus | Plätze, die FlixBus noch verkauft, 0 wenn ausgebucht   |

Alle Busse der gewählten Ziele zählen, Umstiegsverbindungen eingeschlossen. Ein Bus, der zwei deiner
Ziele bedient, zählt einmal.

## Dashboard-Widgets

**Nächste FlixBus**: die nächsten Busse eines Bahnhofs, eine Zeile pro Bus mit Uhrzeit,
Zielhaltestelle, Countdown, freien Plätzen und Umstiegen. Grün mit freien Plätzen, orange unter 5
Plätzen, rot wenn ausgebucht. Zeilenzahl, Legende und ausgebuchte Busse stellst du in den
Widget-Einstellungen ein.

## Szenen-Auslöser

- **Zeit zu gehen**: Ein Bus fährt in der gewählten Anzahl Minuten (5 bis 60) von einem verfolgten
  Bahnhof ab, einmal pro Bus und Schwelle.
- **Bus ausgebucht**: Ein Bus, der noch Plätze hatte, ist ausgebucht, einmal pro Bus.

Beide liefern als Variablen den Bahnhof, das Ziel, die Zielhaltestelle, die Abfahrtszeit, die
Wartezeit, die freien Plätze und die Umstiege. Bei der ersten Abfrage nach einem Start wird nichts
ausgelöst.

## Szenen-Aktionen

**Nächste Busse abrufen** liefert für einen verfolgten Bahnhof: einen Satz („Nächster FlixBus ab
Paris (Bercy Seine): 18:15 nach Lyon (Gerland), in 12 Min., 40 freie Plätze, danach 21:15 nach Lyon
(Gerland).“), Ziel, Zielhaltestelle und Abfahrtszeit des nächsten Busses, die Minuten bis zu ihm und
zum übernächsten, seine freien Plätze, `sold_out` (1 oder 0) und die Busse der nächsten Stunde.

## Szenen-Beispiele

- Werktags um 7:45 **Nächste Busse abrufen** und den Satz an dein Handy schicken.
- **Zeit zu gehen** bei 30 Minuten: auf einem Lautsprecher ansagen und das Flurlicht einschalten.
- **Bus ausgebucht** an deinem Abfahrtsbahnhof: eine Nachricht, um rechtzeitig ein anderes Ticket zu
  kaufen.

## Daten, Aktualisierung und Kontingente

- Eine Verbindungssuche pro Ziel bei jeder Aktualisierung (eine zweite für den nächsten Tag, wenn
  heute weniger als drei Busse übrig sind), geteilt von den Bahnhöfen derselben Stadt. Mit dem
  Standardintervall und zwei Zielen: etwa 12 Anfragen pro Stunde.
- FlixBus veröffentlicht kein Kontingent für diese API: Die Integration liest sie sparsam. Das Intervall geht
  nicht unter 5 Minuten.
- In `/data` gespeichert: nur die verfolgten Bahnhöfe und ihre Ziele. Keine persönlichen Daten, kein
  Konto.

## Fehlerbehebung

- **„Mehrere Halte passen“**: Gib den vollständigen Namen des Bahnhofs ein, wie ihn **Bahnhof
  suchen** auflistet.
- **„Kein Bus geplant“**: Heute und morgen fährt kein Bus von diesem Bahnhof zu deinen Zielen, oder
  die Strecke gibt es ab diesem Bahnhof nicht.
- **„FlixBus kann nicht gelesen werden“**: Die API ist nicht erreichbar oder antwortet mit einem
  Fehler. Die Countdowns laufen mit dem letzten Fahrplan weiter, und die Integration versucht es bei
  jeder Aktualisierung erneut.

## Grenzen

- Keine Verspätungen, keine Ausfälle: FlixBus veröffentlicht sie nur mit einem API-Schlüssel.
- Nur FlixBus: BlaBlaCar Bus hat keine eigene öffentliche API.
- Ohne Zugang zu einer offiziellen API und ohne FlixBus-Konto entwickelt: Rückmeldungen willkommen.

**Im Vergleich zur Transitous-Integration (Abfahrten)**: Transitous liest die offenen Fahrpläne
(GTFS) vieler Betreiber, darunter FlixBus und BlaBlaCar Bus, und zeigt die ganze Anzeige einer
Haltestelle mit Echtzeit, wenn der Betreiber sie liefert. Diese Integration macht nur FlixBus, pro
Strecke, und ergänzt, was Transitous nicht hat: die freien Plätze, die ausgebuchten Busse und ihren
Auslöser.

## Danksagung

Daten © FlixBus (Flix SE), gelesen aus der öffentlichen API seiner Website. Diese Integration ist
nicht mit FlixBus verbunden.
