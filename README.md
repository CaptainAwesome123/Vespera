# Vespera

Anno 1927, Stadt des Abendsterns: eine Art-Deco-Metropole bei Nacht, als Browserspiel mit three.js.
Man spielt Alexander, der Vespera für die Elite im Krater eines Meteoriten am Nordpol erbaut hat. Der Kristall aus dem
Kern des Meteoriten hat nur ihm Kräfte gegeben: er fliegt, bewegt Dinge und Wagen mit Telekinese und ist unverwundbar
(seit V33, `src/powers.js`). Ihm gehören die Bergvilla, das Belmont und ein großes privates Luftschiff.
Alles (Stadt, Menschen, Autos, Luftschiffe, Wasser) wird prozedural erzeugt.

**Spielen:** https://captainawesome123.github.io/Vespera/

## Ordnerstruktur

```
index.html          Seite: HUD, Menü, Stile, importmap für three.js und der Modul-Einstieg src/boot.js
assets/             echte Modelle und Texturen (siehe "Echte Modelle einbauen")
  manifest.json       Verzeichnis aller Dateien, Platzierungen in Weltkoordinaten
  models/             glTF/GLB-Modelle: lantern.glb (Khronos/Microsoft, CC0, seit V27 nur noch in ?demo=props), kenney-bench.glb, kenney-trashcan.glb (Kenney, CC0), deco-bollard.glb (Beispiel)
  textures/           Fototexturen (512 px JPG): Backstein (three.js, MIT), schwarzer Marmor und Gold (ambientCG, CC0)
  people/             Menschen (V22): MakeHuman-Körper, Kleidung, Haare als GLB, Haut/Stoff-Atlas als WebP (CC0)
  LICENSES.md         Herkunft und Lizenz jeder Datei
src/                der Spielcode als ES-Module, ein Abschnitt pro Datei
  boot.js             Einstieg: legt die Ladereihenfolge fest, startet nach dem Laden der Schriften
  core.js             Zufall mit festem Startwert, Renderer, Szene, MOBILE-Schalter, Hilfsfunktionen, `shared`
  chunks.js           Welt-Chunks: Zellen werden um den Spieler herum gebaut und wieder freigegeben (Streaming, LOD)
  assets.js           Asset-Pipeline: Manifest, glTF-Loader (mit KTX2), Textur-Loader, Zwischenspeicher
  props.js            Chunk-Schichten 'lamps', 'furniture', 'props', 'goods': Laternen, Stadtmobiliar, freie Platzierungen (V21) und Waren in Läden und Lokalen (V23) aus echten Modellen
  people-model.js     Menschen: Köpfe, Haar, Kleidung (V17)
  people-skeleton.js  Skelett im Shader, Gang, Laufen, Tanzen, Sitzen (V18); Gelenkmaße je Körper (HRIG, V22)
  people-mh.js        Menschen aus MakeHuman (V22): lädt assets/people, setzt die Figuren je Kleidungsart zusammen; V39: Frisur-Sets je Art, echte Fedoras, Pelzmantel
  facade-shader.js    Fassaden: Fenster, Goldbänder, Ladenzeilen, Flutlicht; V96 Innenleben hinter den Fenstern (Bewohner gehen, Schatten auf Jalousien, Kaminfeuer, Säle hinter Bogenfenstern), ?innen=aus; V100 Nahdetails (Steinkorn, ausgebrochene Kanten, Reif in Fugen, Salzrand am Sockel, gravierte Goldbänder), ?nah=aus; V101 Fensterglas spiegelt Polarlicht, Sterne, Mond und Stadtsilhouette, ?glasspiegel=aus; Labor ?lab=fassade Ansichten fenster/saal
  stadtbild.js        Stadtbild (V76): Turmkronen (Sonnenkrone, Leuchtlaterne, Ankermast, Stufenkrone), Lisenen, Lichtbänder, Leuchtpylone; Labor ?lab=turm (lab-turm.js)
  deco.js             Fassadenschmuck als Chunk-Schicht (V38): Sonnenfächer, Goldfriese, Zinnen, Kapitelle, beleuchtete Vordächer, Laternen, Türen der Ringhäuser, Dachreklame, Wandreklame; Fassaden-Labor ?lab=fassade
  island.js           Stadtplan und Insel mit Ringstraße
  building-forms.js   Erker, Balkone, Arkaden, Haustüren (V19)
  shops.js            44 begehbare Läden (V19); ihre Meshes sind die erste Chunk-Schicht
  entrances.js        Eingänge mit Stufen und Glastüren
  belmont.js          The Belmont: Turm, Lobby, Ballsaal, Drehtür
  plaza.js            Belmont-Platz: Pflaster im Shader (V27)
  fountain.js         Brunnen auf dem Belmont-Platz: Schalen, Bogenstrahlen, Wellen, Spritzer, Gischt (V27)
  decolamp.js         Art-Déco-Kandelaber für die Straßen (V27)
  dance.js            Tanzpaare im Ballsaal
  water.js            Wellen (Gerstner, acht Wellenzüge), Spiegelung, Gischt am Kai
  harbour.js          Kai, Jachthafen, Fähre, Luftschiffhafen
  serpentine.js       Bergstraße zur Villa, Villa außen, Garten, Fest, Berge
  lab-figur.js        Figuren-Schau (V79): wenige Figuren ganz nah, Labor ?lab=figur (Licht, Handlung, Auswahl; Maus dreht, Rad zoomt)
  krater.js           Krater außerhalb der Stadt (V78): altes Expeditionslager, zwei Gletscherhöhlen, zwölf Fundstücke; Labor ?lab=krater
  landscape.js        Landschaft um den Krater (V44): feines Netz für die Felswand am See, Wasserfälle mit Bachbett, Gischt und Eiszapfen, zwei Gletscher, Eissaum, Eisschollen, Schären; Labor ?lab=landschaft, Vergleich ?ohnelandschaft
  villa.js            Innenräume der Villa auf drei Ebenen: Halle, Ballsaal, Salon, Speisesaal, Küche, OG, Keller, Schwimmhalle (V28)
  ragdoll.js          Gliederpuppen-Physik
  sky.js              Himmel der Polarnacht: drehender Sternhimmel, Mond mit Phase, Polarlicht (V25)
  atmosphere.js       Wetter (Taste N), Nebeldichte, Regen, Schnee, Eisglitzern, Nässe, Schneedecke, Mondschatten (V25); V97: Schnee auch auf Fassadenschmuck, Stadtmobiliar, Bahndamm, Eingängen, Arbeiterhäusern, Glitzern aus der Nähe, angewehter Schnee an der Wetterseite (core.js snowyNeu, ?schnee=aus)
                      Qualitätsstufe hoch/niedrig: core.js QUALITY (?qualitaet=niedrig, Taste K, Knopf im Startbild) (V38)
  airships.js         Luftschiffe, Lichtsäulen, Bodennebel, Dunstschichten zwischen den Türmen und Scheinwerfer-Lichtfleck (V38); V103 Lichterketten, Warnleuchte, Rauchfahnen, Sternschnuppen (?himmel=aus)
  carlight.js         Scheinwerferkegel und Lichtteppich der nächsten Automobile (V38)
  lichtschatten.js    Weiche Schatten von Laternen und Scheinwerfern (V102): Leute, Alexander und Wagen werfen Schatten aufs Pflaster, ?lichtschatten=aus
  cars.js             Autos mit Innenraum und Insassen
  traffic.js          Verkehr auf dem Straßennetz
  player.js           Spieler: Gehen, Schwerkraft, Fliegen
  powers.js           Alexanders Kräfte (V33): Flug (F, Doppelsprung), Telekinese (T / rechte Maustaste), Unverwundbarkeit, Superlandung
  venues.js           Brass Lantern (V46: Arbeiterkneipe am Kneipenplatz) und Restaurant Aurora
  workers.js          Arbeiterviertel (V46): Kneipenplatz mit Werkstatt, Mietshäusern, Feuertreppe, Kiosk; Feuertonnen; Wäsche, Rohre und Kisten in den Gassen (Chunk-Schicht 'arbeiter'); Labor ?lab=arbeiter
  eating.js           Essen aus der Ich-Sicht
  particles.js        Rauch, Staub, Gischt
  driving.js          Fahrphysik
  wind.js             Wind und Böen
  boat.js             Boot fahren
  music.js            Jazzband im Ballsaal über Web Audio, Fahrstühle und Benutzen (E)
  audio.js            Klang (V38): gemeinsames Mischpult, Stadt, Straßenbahn, Stimmen, Wetter, Schritte je Boden, Salonmusik in Villa und Penthouse, Luftschiff, Flug, Landung, Telekinese; Taste M
  bloom.js            Nachleuchten (EffectComposer aus three/addons); V98: Regentropfen auf der Kamera im Flug (uLens), Tropfen auch an Autoscheiben (cars.js) und Fenstern (facade-shader.js), ?regenglas=aus; V99 Kino-Look: weicherer Lichthof, Filmkorn, Tiefenschärfe im Gespräch (uDof), Farbstimmung je Viertel (uMood, performance.js moodFor), ?kino=aus
  input.js            Tastatur, Maus, Touch
  main.js             Aufbau der Welt und Spielschleife
  performance.js      Lichter-Pool, Sichtweiten, adaptive Auflösung, Bildschleife
single/
  vespera-v19.html    V19 als eine einzige Datei (Stand der Übernahme, unverändert)
  vespera-v20.html    V20 als eine einzige Datei
  vespera-v21.html    V21 als eine einzige Datei (gebaut mit tools/build-single.py, für das claude.ai-Artefakt)
tools/
  build-single.py     bündelt index.html + src/ + assets/ zu einer Einzeldatei (nur Python, kein npm nötig)
  check-modules.js    prüft die Modulreihenfolge auf "Cannot access ... before initialization" (braucht acorn)
  sound-test.js       Klangprobe (V38): Orte durchgehen, Pegel des Mischpults auslesen
  test.js             Headless-Test mit Messwerten (Playwright): Fehler, Draw Calls, Speicher, Bildzeit
  make-example-asset.py  erzeugt das Beispielmodell deco-bollard.glb
```

## Wie der Code zusammenhängt

Die Dateien in `src/` sind ES-Module: Jede Datei exportiert alles, was auf oberster Ebene steht, und importiert,
was sie aus anderen Dateien braucht. three.js kommt als Modul vom CDN (importmap in `index.html`, `three` und
`three/addons/`). Regeln:

- Jeder Name auf oberster Ebene gibt es nur einmal im ganzen Spiel (das braucht `tools/build-single.py`, das
  alle Module in einen Gültigkeitsbereich legt, und es hält die Suche nach einer Funktion einfach).
- Eine neue Datei bekommt eine Zeile `import './neu.js';` in `src/boot.js` an der passenden Stelle. Die Reihenfolge
  dort ist die alte Skript-Reihenfolge; weil sich die Module gegenseitig importieren, wertet der Browser sie
  aber in einer anderen, festen Reihenfolge aus. Darum gilt: Code, der **beim Laden sofort** läuft (Top-Level),
  darf aus anderen Dateien nur Funktionen benutzen, keine `const`/`let`-Werte. Alles andere gehört in eine
  Funktion, die später aus `build()` oder der Spielschleife aufgerufen wird. `node tools/check-modules.js .`
  findet Verstöße, im Browser heißen sie "Cannot access ... before initialization".
- Variablen, die mehrere Dateien **schreiben**, liegen im Objekt `shared` aus `core.js` (z. B.
  `shared.parkedTimer`), weil importierte Bindungen schreibgeschützt sind. Lesen geht direkt per Import.
- `window.vespera` ist ein Handgriff für Konsole und Tests (renderer, scene, camera, player, chunkStats ...).

Ein Build-Schritt ist nicht nötig: GitHub Pages liefert die Module direkt aus.

## Welt-Chunks (Streaming)

`src/chunks.js` teilt die Welt in Zellen. Eine Inhaltsschicht meldet sich mit `registerLayer({ name, size,
radius, lods, build, dispose })` an; `build(cx, cz, lod, ctx)` liefert das Object3D einer Zelle (oder `null`),
`ctx.rng` ist ein Zufall mit festem Startwert je Zelle und Schicht, damit die Welt deterministisch bleibt, egal
in welcher Reihenfolge Zellen entstehen. Die Spielschleife ruft `updateChunks(dt)` auf: Zellen im Laderadius
werden mit Zeitbudget je Bild gebaut (nächste zuerst), Zellen außerhalb von `radius + UNLOAD_MARGIN` werden aus
der Szene genommen und vom Grafikspeicher gelöst. `lods` sind Entfernungen, ab denen eine Zelle in geringerer
Stufe neu gebaut wird (`build` bekommt die Stufe). `primeChunks()` baut vor dem ersten Bild alles im Umkreis.

Erste Schichten: `shops` (die 44 Läden, Zellen von 500 m, Sichtweite 650 m plus Flughöhe wie bisher) und
`props` (Requisiten aus echten Modellen, Zellen von 250 m, ab 260 m ausgeblendet). Die restliche Stadt wird
noch wie bisher beim Start komplett gebaut; sie kann Schicht für Schicht nachziehen (Kandidaten: Schilder und
Zierrat aus `collectDetails`, Bäume und Laternen, Außenbezirke, Serpentine).

## Echte Modelle einbauen

1. Datei nach `assets/models/` (glTF/GLB; Texturen als PNG/JPG oder KTX2 im Modell) bzw. `assets/textures/`.
2. Eintrag in `assets/manifest.json` unter `models` (`url`, optional `scale`) oder `textures` (`url`, optional
   `repeat`, `srgb`).
3. Entweder Platzierungen unter `placements` (`model, x, y, z, ry, scale`) – sie erscheinen über die Schicht
   `props` – oder im Code `await loadModel('name')` / `instanceModel('name')` bzw. `await loadTexture('name')`.
4. `?demo=props` an die Adresse hängen zeigt alle Modelle in einer Reihe vor dem Belmont (Platzierungen unter `demo`).

**Modelle hundertfach (V21):** `bakeModel('name', { colors, height, center })` in `src/assets.js` backt ein geladenes
Modell zu einer einzigen Geometrie mit Farbattribut, die eine `InstancedMesh` tragen kann. `MODEL_USE` in
`src/props.js` sagt, welches Modell für Laternen (`lamp`), Bänke (`bench`) und Papierkörbe (`bin`) steht und wie
es umgefärbt wird (`colors` je Materialname des Modells, `[1,1,1]` nimmt die Instanzfarbe). Fehlt ein Modell oder
lädt es noch, stehen die gezeichneten Formen aus `serpentine.js`; danach werden die Zellen einmal neu gebaut.
Ein eigenes 1920er-Auto wäre der nächste Kandidat: Eintrag im Manifest, dann in `traffic.js` die Geometrie aus
`bakeModel` statt `carGeoHi()` nehmen (Achsen: Fahrtrichtung +x, Räder bei x = ±1.55, z = ±0.86).

**Fototexturen (V21):** `wantTexture(material, { map, normalMap, roughnessMap, repeat, ... })` meldet ein Material
an; `applyTextures()` (aus `setupProps`) lädt die Dateien aus dem Manifest und hängt sie ein. So bekommen die
Belmont-Lobby ihren schwarzen Marmor und das Gold, die Fassaden den Backstein (`uBrick` im Fassaden-Shader).
Pflasterstein-Fotos fehlen noch (keine erreichbare CC0-Quelle), die Straße bleibt gezeichnet.

**Menschen (V22):** `tools/make-people.mjs` baut aus den MakeHuman-Daten (CC0) zwei Körper (Mann, Frau), Anzüge,
Arbeitskleidung, Damenkostüm, Schuhe, je drei Frisuren, Brauen, Wimpern und Augen, stellt sie in die Ruhehaltung
des Spiels und schreibt `assets/people/`. Aufruf: `node tools/make-people.mjs <makehuman>/makehuman/data
<makehuman-data>/public/data [makehuman-py3-assets/base] [vorschau-ordner]` (npm: `meshoptimizer`, `@gltf-transform/core`,
`@gltf-transform/extensions`, `@gltf-transform/functions`, `sharp`). Im Spiel setzt `mhPersonGeo` in
`src/people-mh.js` die Figuren für die nahen und mittleren Stufen zusammen (Tabelle `MH_KIND`: Teile,
Atlasbild, Farbe, welche gebauten Teile wie Hüte, Mäntel, Kleider und Werkzeuge bleiben); ferne Figuren
bleiben die gebauten. Lädt `assets/people` nicht, läuft alles wie in V21.
*V56:* alle Haut-, Kleidungs- und Haarbilder kommen aus den 2048er-Originalen der MakeHuman-Auslieferung
(Spiegel `dmaugis/makehuman-py3-assets`, Ordner `base`, Dateien über `media.githubusercontent.com`); der Atlas ist
2048 x 9216 (Köpfe 512 x 1024, Anzüge, Kostüm, Latzhose und Flapperkleid 1024 px; Handys die halbe Fassung).
Neue Arten: `dbl` (Zweireiher mit Kreidestreifen), `braces` (Hemdsärmel mit Hosenträgern), `jacket` (Tweedjacke),
`flapper` (Flapperkleid mit Perlenmieder, Fransen, Trägern, langen Handschuhen); Damen tragen Cloche-Hüte, der Anzug
hat eine Weste. Labor: `?lab=menschen`, Ansichten `zwanziger`, `zwanzigerl`, `weste`, `zweireiher`, `hosentraeger`,
`jacke`, `flapper`, `cloche`, `clochedame`.

**Hände und Smoking (V32):** Die Finger der MakeHuman-Körper haben je drei Gelenke. `fingerPose` in
`tools/people/fit.mjs` legt die Hände entspannt an (leicht gebeugt, Finger beisammen, Daumen neben dem
Zeigefinger) und schreibt je Finger und Gelenk Lage und Beugeachse nach `people.json` (`rig.m.hand`, `rig.f.hand`).
Welche Ecke zu welchem Finger gehört, steht negativ in `aOpt` (Finger·32768 + Anteile hinter Grund-, Mittel- und
Endgelenk, je 0…31), weil der Figuren-Shader schon 15 der 16 Attributplätze belegt. Im Shader beugt `fgC` die
Finger weiter bis zur Faust oder streckt sie, `fgP` streckt den Zeigefinger (Zeigen). Smoking, Kellner und Spieler
tragen statt der Krawatte die glatte Hemdbrust `shirt-m` (Biesen, Onyxknöpfe) und eine Satinfliege (`bowWing`
in `src/people-mh.js`). Mit Vorschau-Ordner schreibt `make-people.mjs` auch Bilder der Hände (entspannt, Faust, offen).

**Gesichter, Hände, Augen (V44):** Die MakeHuman-Hautbilder haben 512 px; der Kopf belegt darin nur 180 × 342, eine
Hand 99 × 95 Texel. `make-people.mjs` legt Kopf- und Handinseln der UV deshalb in eigene Kacheln (Kopf 512 px, Hand
256 px, Reihen 7 bis 9 des Atlas, je Hautbild eine Spalte wie bei der Körperhaut; der Shader bleibt gleich), rechnet
das Quellbild hoch, schärft nach und malt mit `skinDetail` dazu, was das Quellbild nicht hat: Poren und Hautflecken im
Raum gerechnet (ohne Nähte), Lippenlinien, Krähenfüße mit dem Alter, Knöchel- und Beugefalten an den Fingergelenken
aus `rig.*.hand`. Die Höhe der Details steht im Alphakanal (128 = eben); der Figuren-Shader macht daraus das Relief
statt wie bisher Poren als Rauschen je Bildpunkt zu rechnen. Die Augen nehmen das Quellbild in voller Größe (1024 px
statt 256). Alexanders Gesichtskachel bekommt dieselben Details, seine Hände die neue Handkachel. Der Atlas ist jetzt
2048 × 5120 px (WebP mit `alphaQuality` 65, 1,7 MB); hält die Grafik das nicht, lädt auch der PC die halbe Fassung.
Labor: `?lab=menschen&view=herrnah|damenah|altnah|handnah|spielernah|spielerhand`.

**V23: Gebäude, Waren, Böden.**
- *Flackern:* Bauteile eines Hauses überlappen nicht mehr mit gleichen Flächen (Ecken als Mittelstück plus
  Endkappen, Gesimse mit `bandC()` leicht vor der Wand, doppelte Teile entfernt `dedupeSegs()`); innen liegende
  Flächen blendet das Attribut `aFlag` aus (`FL` in `facade-shader.js`). Die Kamera rückt ihre Nahebene je nach
  Abstand zu Gebäuden nach vorn (`updateNearPlane` in `performance.js`), das gibt dem Tiefenpuffer Genauigkeit.
- *Schriftzüge:* `placeSign` (`entrances.js`) sucht Seite, Höhe und Ausrichtung, an denen kein Bauteil vor dem
  Schild steht; nur Schmuckteile (`deco`-Gruppen: Erker, Balkone, Lisenen) dürfen dafür weichen.
- *Neue Hausformen:* `blade` (schmale Scheibe), `tiara` (Krone aus Bögen), `clock` (Uhrturm, `CLOCKS`), `zigtop`
  (Zikkurat-Spitze), `row` (Reihe aus 2–5 schmalen Häusern verschiedener Höhe, `rowHouses`); Schieferdächer.
- *Straßen:* Eine Nordstraße verbindet die Enden des Rings mit den Avenuen; die Kante `via` führt von dort über das
  Viadukt zum Tunnel (`island.js`), auf ihr fahren die Autos des Straßennetzes. Am Viadukt steht ein Stadttor.
- *Villa:* Eingang mit Vordach, Säulen, Glastüren und rotem Teppich zur Parkplatzseite (`VILLA_DOOR`).
- *Waren:* `goodsAt()`/`ware()` melden Stücke aus `kenney-goods.glb` (Kenney Food Kit, CC0: Flaschen, Gläser,
  Torten, Käse, Schinken, Brot, Obst); die Schicht `goods` (`props.js`) zeigt sie in der Nähe. Läden (Café, Bar,
  Feinkost), The Brass Lantern und Restaurant Aurora sind damit bestückt.
- *Fotos:* Ladenböden aus Fliesen oder Parkett (Kit-Materialien `tile`, `parquet`), Brass-Lantern-Parkett,
  Fischgrät-Tanzfläche im Belmont-Ballsaal, Naturstein-Fassaden mit Foto-Gestein (`uStone`) als Feinstruktur.

**V25: Polarnacht und Wetter.** Vespera liegt am Nordpol, es bleibt immer Nacht (kein Tag-Nacht-Wechsel).
- *Himmel (`sky.js`):* Sterne drehen sich in 24 Spielstunden um den Zenit, der Polarstern steht senkrecht oben,
  Milchstraße; der Mond zieht flach um den Horizont und zeigt die echte Phase von heute, danach läuft sie mit den
  Spieltagen weiter; Polarlicht in Vorhängen; ein ganz schwacher Dämmerschimmer im Süden.
- *Wetter (`atmosphere.js`):* klar, Polarlicht, türkiser Dunst, dichter Nebel, Regen, Schnee, Eisnebel; wechselt alle
  3–6 Minuten von selbst, `N` (am Handy WETTER) legt eine Lage fest. URL: `?wetter=regen`, `?mond=0.5`, `?ohneSchatten`.
- *V54 Wetter:* drei neue Lagen: `nordlicht` (großes Polarlicht mit Krone im Zenit, rosa Saum, drittem Vorhang, tanzt
  schneller über die eigene Uhr `uAuroraT`), `sturm` (Schneesturm: Sturmwind, waagerecht fliegende Flocken als Striche,
  weißes Treiben, Heulen), `nass` (nach dem Regen: klarer Himmel, mehr Pfützen, kräftigere Spiegelung). Eisblumen auf allen
  Fenstern (`uIce`, Fassadenshader; nah mit Struktur, fern als Schleier). Lichtsäulen der Laternen auf nassem Pflaster.
  Wind wird aufsummiert (`uDrift`, `uGustRun`), damit Flocken, Fahnen und Gras beim Auffrischen nicht springen.
  Labor: `?lab=wetter&wetter=sturm&view=strasse|pfuetze|fenster|fensternah|himmel|zenit|turm|uebersicht`.
- *Nebel:* Zum Dunst kommt ein Bodennebel, der unten dicht ist und nach oben dünner wird; gilt über gepatchte
  Fog-Chunks für alle eingebauten Materialien und über `vespFog()` (`FOG_GLSL` in `core.js`) für die eigenen Shader.
  Leuchtende Flächen bekommen `FOG_ADD` und verblassen im Nebel. Unter Dächern (Dachkarte `ROOF`) fast kein Nebel.
  Nebelbänke über dem See, mehr türkiser Nebel zwischen den Häusern, Lichtkegel und Lichtsäulen dichter bei Nebel.
- *Niederschlag:* Regenfäden und Schneeflocken auf der GPU in einem Kasten um die Kamera; unter Dächern trocken.
- *Straße:* Nässe und Schneedecke folgen dem Wetter träge (`uWet`, `uSnowCover`); Pfützen wachsen, Regenringe in
  Pfützen und auf dem Wasser; am PC spiegelt sich die Stadt bei Nässe echt im Pflaster (`renderReflection` mit
  Ebene auf Straßenhöhe), auf dem Handy bleiben Himmel, Nebel und die Lichtbahnen der Laternen.
- *Schatten (PC):* Der Mond wirft lange Schatten der Häuser und Autos auf Straße und Gehweg.

**V27: Grafik.**
- *Belmont-Platz (`plaza.js`):* Das Pflaster ist keine Leinwand mehr (vorher etwa 10 Pixel je Meter), der Shader
  rechnet es aus der Weltlage: Strahlenkranz aus zwei Graniten mit radial verlegten Platten, Messingringe und
  -strahlen, Fächer (Muschel) um den Brunnen, Randband im Läuferverband, Fugen als Relief, Glimmer und Körnung,
  dazu Nässe, Pfützen und Spiegelung aus `streetDetail` (Modus `'plaza'`).
- *Brunnen (`fountain.js`):* drei Schalen auf gestuftem Pfeiler mit Wasserschleiern über die Ränder, 16 Bogenstrahlen
  vom Beckenrand, hohe Mittelfontäne; Ringwellen von Schleier und Aufschlägen (gleiche Formel im Vertex- und
  Fragment-Shader), weißes Wasser, Kaustik, Unterwasserlicht. Tropfen, Spritzer und Sprühnebel sind Teilchen, deren
  Flugbahn ganz im Shader aus der Zeit entsteht (keine Arbeit je Bild auf der CPU).
- *See (`water.js`):* acht statt sechs Wellenzüge, lange Dünung, etwa 50 % höher (Boote schaukeln mit, gleiche
  Formel auf der CPU); Brandungslinien und Gischt an Kai und Ufer (`shoreSpray`), Licht scheint durch die Kämme,
  Schaumstreifen in Windrichtung.
- *Laternen (`decolamp.js`):* Art-Déco-Kandelaber statt der Khronos-Laterne: gestufter Sockel, kannelierte Trommel
  und Schaft mit Messingmanschetten, Milchglaslaterne mit Bronzerippen, Zikkurat-Haube mit Goldfinnen.
- *Fassaden (`facade-shader.js`):* Fugen und Terrakotta-Ornamente als echtes Relief (Normale aus der Fugenhöhe),
  Rustika im Erdgeschoss, Fenstergewände mit Sturz und Schlussstein, Zahnschnitt unter der Traufe, Gurtgesims,
  kupferne Fallrohre mit Schellen.
- *Autos (`cars.js`, `carGeoHi` in `serpentine.js`):* Karosserie aus Querschnitten (`carLoft`) mit gewölbter Haube
  und rundem Heck, Kotflügel als bombiertes Blech entlang des Rades (`carSweep`), 16-Speichen-Räder mit Nabenkappe,
  Reserveräder in den Kotflügeln, Geschossscheinwerfer, runde Stoßstangen mit Hörnern, Türgriffe, Kühlerfigur.
- *Nebel und Leistung:* Bodennebel dichter (`FOG_K` 12, Skalenhöhe 14 m), gleichmäßiger Dunst schwächer (`FOG_E2`),
  dadurch bleiben Türme und Silhouette so sichtbar wie vorher. Der Nebel rechnet jetzt mit dem echten Abstand statt
  der Bildtiefe. `fogHideDist()` (`core.js`) sagt, ab wo etwas einer bestimmten Höhe ganz im Nebel liegt;
  `updateFogCull` (`performance.js`) blendet dort Laternen-, Möbel-, Waren- und Laden-Zellen aus, Menschen, Autos
  und Bäume zeichnen nur bis dahin (`FOGVIS`). Dichter Nebel spart nur so Arbeit, nicht von allein.

**V28: Die Luxusvilla.** Die Bergvilla gehört dem Spieler, dem reichsten Mann von Vespera. `villa.js` baut alle
Innenräume im lokalen Hausraster der Villa (lx quer, +lz zur Stadt, y über `VILLA.y`), `serpentine.js` behält
Außenhaut, Garten, Terrassen und das Fest.
- *Erdgeschoss:* Eingangshalle über zwei Geschosse mit Imperialtreppe (Mittellauf zum Podest, zwei Seitenläufe zur
  Galerie), Säulen, Kronleuchter, Randolf am Fuß der Treppe (E: ansprechen); Salon mit Kamin, Flügel und Sofas;
  Herrenzimmer mit Bar, Spiegelwand, Billard und Clubsesseln; Speisesaal mit 14-m-Tafel, 22 Stühlen, Kandelabern
  und Speisen; Küche mit Herdblock, Kupfertöpfen und Vorräten; Ballsaal (9,6 m hoch) mit Parkett, Spiegeln, Säulen,
  Bühne und Band, acht Tanzpaaren, Buffet und Gartentüren.
- *Obergeschoss:* Galerie um die Halle mit Balustraden, Seitengalerien mit Türen zur Loggia-Terrasse, Flure;
  Arbeitszimmer mit Schreibtisch, Globus und Kamin, Bibliothek mit Leiter; Wintergarten mit Glasdach, Palmen und
  Brunnen; Schlafzimmer mit Himmelbett und Balkon; Badezimmer mit freistehender Wanne; Ankleide mit Schränken,
  Insel und Smoking; drei Gästezimmer und Gästebad.
- *Keller:* Gewölbeflur, Dienstbotenküche, Gesindestube, vier Zimmer der Bediensteten, Randolfs Zimmer (Bett,
  Schreibtisch, Bücher, Livree, Bild des Hausherrn), Silberkammer, Tresorraum mit runder Stahltür und Goldbarren,
  Waschküche, Vorratskammer, Kesselraum, Weinkeller, Schwimmhalle mit türkisem Becken, Säulen, Liegen und Dampf.
  Zwei Dienstbotentreppen (aus der Halle und aus der Küche) führen hinunter.
- *Technik:* Räume sind Zonen (`eg`, `og`, `kel`), je Zone und Material ein Netz; `updateVillaZones` blendet ein,
  was vom Standort aus sichtbar sein kann (Keller nur unten, OG nur oben oder von der Halle aus, alles nur in der
  Nähe; Handy: 120 m). Türen sind eigene Netze und schwingen auf, wenn der Spieler nahe kommt. Kollision über die
  Villa-Quader (`VILLA.boxes`); im Keller zählt der Hang nicht als Boden (`inVillaCellar`). In der Villa kein
  Regen und kein Bodennebel (`inVillaHouse`). Raumnamen erscheinen beim Betreten als Hinweis.

**V29: Leistung.** Gleiche Bilder, gleiche Funktionen, weniger Arbeit für Grafikkarte, Prozessor und Speicher.
- *Netze mit Index:* `mergeGeos` (`core.js`) zerlegt die Teile nicht mehr in lose Dreiecke, sondern behält ihren
  Index; Bausätze (`kit`), `mergeColored`, Villa, Autoscheiben und gebackene Modelle ebenso. Jede Ecke wird nur
  einmal gespeichert und im Vertex-Shader nur einmal gerechnet. Wer nach dem Zusammenfügen Werte je Teil setzt,
  zählt wie bisher mit `position.count` des Teils. `geoView(g)` ist eine Hülle um dieselben Puffer, damit beim
  Ergänzen von Attributen das (vielleicht mehrfach benutzte) Original unverändert bleibt.
- *Weniger Draw Calls:* `bakeGroup(grp)` (`core.js`) verschmilzt feste, undurchsichtige Teile einer Gruppe je
  Material; die Luftschiffe nutzen es (rund 50 Teile je Schiff werden zu etwa fünf Netzen). Boote im Hafen werden
  wie Laternen und Bäume ab der Nebelgrenze ihrer Masthöhe nicht mehr gezeichnet (`updatePort`).
- *Prozessor:* Passanten setzen ihre Matrix direkt aus Gierwinkel und Neigung (`Crowd.set`), wer still steht,
  rechnet gar nicht; Rundwege ganz außerhalb der Sichtweite laufen nur in `t` weiter (`loopDist2`); die Türsuche
  prüft nur Türen im Fenster des Schritts (`doorNear`). Der Lichter-Pool sucht die nächsten vier ohne Zwischenlisten.
  `Object3D.updateMatrix` rechnet nur, wenn sich Lage, Drehung oder Größe geändert haben (`core.js`, bitgleich).
  HUD-Texte werden nur bei Änderung geschrieben (`hudSet`), die Nebel-Prüfung für Leuchtmaterialien merkt sich
  geprüfte Materialien.
- *Speicher:* Chunk-Zellen geben ihre Instanzpuffer beim Abbau sofort frei (`disposeChunk`). Die Leinwand hat kein
  eigenes Antialiasing mehr (der Composer glättet schon in seinem Ziel). Normalenkarten aus Höhenbildern werden
  ohne Modulo je Pixel gerechnet (`texSet`). Toter Code (alte V15-Fahrphysik, alte Ufer- und Autobauten) ist entfernt.
- *Messen:* `tools/profile.js` misst ohne Zeichnen Ladezeit, JS-Zeit je Bild mit den teuersten Funktionen,
  Objekte im Blickfeld mit Dreiecken und JS-Speicher an festen Aussichtspunkten.

**V57: Leistung nach den großen Updates.** Gleiche Inhalte, weniger Arbeit je Bild.
- *Leistungsanzeige:* Taste `P` oder `?leistung` zeigt Bilder pro Sekunde, Bildzeit, Auflösungsstufe und für jeden
  Durchgang (Bild, Spiegelbild, Mondschatten) Zeichenaufrufe und Dreiecke (`PERF` in `performance.js`).
- *Laternen:* feine Kandelaber nur noch bis 130 m, gemessen bis zum nächsten Zellrand (`lodEdge`, `lodHyst` in
  `chunks.js`); vorher galt 330 m ab Zellmitte, also bis über 500 m (rund eine Million Dreiecke je Bild).
- *Schatten:* Pierce Arrows weiter als 210 m werfen keinen Mondschatten mehr (dritte Stufe in `lodCompactor`);
  die Schattenkarte reicht ohnehin nur rund 150 m um den Blickpunkt.
- *Ampeln:* die 246 Masten werden nur noch bis zur Nebelgrenze gezeichnet (`cullTrafficMasts`, `traffic.js`).
- *Nebel:* Kleinkram (`clutter`) und Gassen im Arbeiterviertel (`arbeiter`) verschwinden im dichten Nebel wie Möbel.
- *Auflösung:* am PC Start mit der echten Bildschirmauflösung statt 1,3-fach, Stufe tiefer schon unter 49 Bildern
  pro Sekunde (vorher 42). Bei knapper Bildrate entsteht das Spiegelbild nur jedes zweite Bild (`REFL.half`).
- *Aufgeräumt:* Feuerwerk, Lichtsäulen aus den Kronen und Suchscheinwerfer des Belmont (seit V33/V42 aus) entfernt.

**V114: Leistungsrunde und Aufräumen** (PC und Handy, gleiches Bild).
- *Fassaden-Shader* (`facade-shader.js`): die Schatten der Bewohner auf Jalousien (V96) werden nur noch gerechnet, wo eine
  Jalousie unten ist, Lampenschein und Umrisse der mittleren Entfernung nur, wo sie einblenden; Salzrand und Abrieb (V100)
  nur am Sockel statt mit drei Rauschwerten für jeden Fassadenpunkt. Gleiches Ergebnis, weniger Arbeit je Bildpunkt.
- *Villa aus der Ferne* (`serpentine.js`, `performance.js`): Garten- und Terrassennetze haben wieder eine Sichtprüfung
  (vorher immer gezeichnet, auch mit dem Rücken zum Berg); Rosen, Orangenbäumchen, Polster, Teppiche und Eisen nur unter
  650 m (Handy 450 m), wie die Statuen.
- *Bewohner-Takt*: Reaktionen, Gespräche, Abläufe, Ereignisse, Gruppen und Plaudern rechneten alle im selben Bild (alle
  0,5 s); jetzt versetzt, damit kein Bild alles auf einmal trägt.
- *Lichtschatten* (`lichtschatten.js`): Zahl statt Zeichenkette als Rasterschlüssel (keine neuen Texte je Bild).
- *Aufgeräumt*: acht nie benutzte Funktionen entfernt, rund 70 ungenutzte Importe gestrichen (Ladereihenfolge der Module
  unverändert, `tools/check-modules.js` ohne Befund).

**V115: Texturen-Update** (`src/texturen.js`, aus mit `?texturen=aus`).
- *Verwitterungstextur* (`assets/textures/verwitterung.jpg`, gerechnet von `tools/make-verwitterung.py`, frei von Rechten):
  Risse und Haarrisse (Rot), Schmutz und Laufspuren (Grün), Feinstruktur mit Abplatzern (Blau); am PC 2048 px, am Handy 1024 px.
  Sie hängt als `U.uWear` an allen Shadern, die sie brauchen, kommt nach dem Start nach und wird ohne Neuübersetzen eingehängt.
- *verwittert(mat, art)*: Putz, Stein, Marmor, Eisen und Holz bekommen ohne UV-Koordinaten Risse, Relief (nur aus der Nähe),
  Schmutz, Rost an Metall und einen dunklen Fuß, wo sie auf dem Boden stehen. Benutzt von der Villa (Wände, Decken, Marmor,
  Fliesen, Steinböden, Holz, Balustraden, Säulen, Brunnen, Statuen), Stützmauern und Viadukt, Arbeiterhäusern, Laternen,
  Kiosken, Litfaßsäulen, Uhren, Bänken, Papierkörben und dem Pierce Arrow.
- *Fassaden* (`facade-shader.js`): aus der Nähe Risse, Haarrisse und Flecken, je Haus versetzt und nicht überall.
- *Kuppeln und Kupferdächer*: Grünspan mit Laufspuren, blanken Kupferstellen, Stehfalzen und goldenen Rippen (`patina()`);
  das Drahtgitter über den Kuppeln fällt weg. Labor `?lab=turm&view=kuppel`.
- *Wagen*: Straßenstaub, Spritzschmutz unten, Rostblüten an Schwellern, staubige Reifen, fleckiger Chrom.
- *Höhere Auflösung*: Marmor, Gold, Fliesen und Parkett am PC in 1024 px (`assets/textures/hd/`, Manifest-Feld `hd`);
  Handy und Qualitätsstufe niedrig laden weiter die kleinen Dateien.

**V78: Der Krater außerhalb der Stadt** (`src/krater.js`, Labor `?lab=krater`, Prüfung `tools/krater-test.js`). Am westlichen
Kraterrand, hinter der Felswand über dem See:
- *Das alte Expeditionslager* (Lager Nordstern, 1919): Zelte, Schlitten, Vorratsschuppen mit Kartentisch, Fahnenmast,
  Steinmann mit der Gedenktafel des Polarclubs, am Felsrand der Claim-Pflock. Der Platz wird beim Planen der Landschaft
  gesucht und sanft geebnet (`LAND.planHooks`), dort wachsen keine Bäume.
- *Zwei Gletscherhöhlen* in den Gletschertälern: die Blaue Grotte (Eisdom, gefrorener Wasserfall) und die Kristallspalte
  (enger Riss, Splitterkammer). E am Eistor führt hinein, E am Ausgang hinaus. Die Höhlen liegen 60 m unter dem Tor,
  werden erst beim ersten Betreten gebaut und hängen am selben Haken wie die Verstecke (`UNTER`).
- *Zwölf Fundstücke* der fünf Expeditionsmitglieder und drei Meteoritensplitter (glimmen, geben aber keine Kraft). Inventar
  Umschalt+I, Reiter Krater (`INV_EXTRA`); sind alle gefunden, entscheidet Alexander am Steinmann: Stadtmuseum,
  Vitrine im Penthouse oder Polarclub (Ruf und Kurier reagieren). Lager und Höhlen stehen auf der Stadtkarte
  (`KARTE.placeHooks`) mit Schnellreise.
- *Leistung:* ein neues Material (Eis), Lampen über den Lampen-Pool, Lager bis 900 m, Tore bis 800 m, Funde bis 160 m sichtbar.

**V77: Leistung, Grundsanierung.** Gleiche Stadt, gleiches Bild, weniger Arbeit je Bild (Handy, iPad und PC). Mit `?alt`
läuft zum Vergleich das alte Verhalten.
- *Szenenbaum* (`core.js`): unsichtbare Äste (rund 2500 von 3500 Objekten) werden beim Aktualisieren der Lage übersprungen
  und erst wieder gerechnet, wenn sie sichtbar werden.
- *Durchsichtiges in einem Zug* (`core.js`): Lichtscheine und flache Leuchtflächen (doppelseitig, ohne Tiefenschreiben)
  zeichnete three.js zweimal und suchte dabei jedes Mal das Programm neu; jetzt ein Aufruf. `boot.js` übersetzt die
  passende Programmvariante schon beim Laden vor.
- *Passanten* (`ragdoll.js`): von rund 4400 sind meist keine 800 in Sichtweite. Wer außerhalb steht, kommt nur jedes achte
  Bild an die Reihe und bekommt die aufgelaufene Zeit; sichtbare ferne Figuren jedes zweite oder vierte Bild. Staunende,
  Kellner, Händler und Kundgebung laufen immer voll. Stoßen und Anrempeln sehen nur noch die nahe Liste durch (`pedsNear`).
- *Blickfeld* (`serpentine.js`, `traffic.js`, `performance.js`): Figuren, fahrende Wagen und Stadtzellen außerhalb des
  Blickfelds gehen nicht mehr an die Grafikkarte (im Umkreis von 40 m bzw. 60 m bleibt alles wie bisher).
- *Laternenlicht* (`serpentine.js`): Streifen und Lichtkegel bekommen nur die Laternen im Umkreis von 280 m statt aller 9000.
- *Belmont* (`belmont.js`): Lobby und Ballsaal sind getrennte Gruppen; von außen wird nur gezeichnet, was man durch das
  Portal sehen kann.
- *Reihenfolge*: Himmel, Berge und Kraterrand kommen zuletzt (die Stadt verdeckt sie großteils); Instanz-Materialien sind
  von den Einzel-Materialien getrennt, damit das Programm nicht ständig wechselt.
- *Laden*: jede Möbelform wird nur einmal gebaut (`entrances.js`), Instanzpuffer laden nur den belegten Teil hoch.
- Gemessen (iPad-Nachbildung, ohne Rasterung): Rechenzeit je Bild an sechs Orten von 10 bis 14 ms auf 6 bis 9 ms,
  Dreiecke rund 20 % weniger, Laden rund 3 s kürzer.

**V76: Stadtbild** (`src/stadtbild.js`, Haken in `entrances.js`; der Stadtplan, Höhen, Läden und Eingänge bleiben gleich,
gewürfelt wird nur mit einem eigenen Zufall je Turm).
- *Kronen* für Türme über 70 m: Sonnenkrone (goldene Pyramide mit je vier gestaffelten Bögen und leuchtenden
  Dreiecksfenstern), Leuchtlaterne (drei achteckige Glastrommeln mit Goldflossen), Ankermast, Stufenkrone. Bögen und
  Trommeln sind zwei Sammelnetze mit einem kleinen Programm ohne Licht, alles andere nutzt vorhandene Bauteile.
- *Schäfte:* Lisenen an den oberen Stufen, die als kleine Zinnen über die Brüstung ragen; bei 40 % der Türme ein Lichtband
  aus hohen Bogenfenstern in der Mitte jeder Seite; Leuchtpylone auf den Ecken der Rücksprünge.
- *Licht:* die Stufen über dem Sockel werden bei 80 % der hohen Türme angestrahlt; Türme mit Lichtrippen in deren Farbe
  (eine Zeile im Fassaden-Shader). Unter einer neuen Krone bleiben die Lichtflossen am Dachrand niedrig.
- *Innenräume:* Vespera-Bank mit Petrol-Marmor (Kassetten im Goldrahmen, Sockel, Schachbrett), Zickzackfries,
  Goldkanneluren und Bodenstern; Foyer des Varieté Metropol mit Lackfeldern, Strahlenfächern und Fries (alles im Bausatz).
- Labor: `?lab=turm` (Ansichten `alle`, `flug`, `fern`, je Turm `sonne|laterne|mast|stufen|blade|strom|zig` mit den
  Endungen `nah`, `stufe`, `unten`), z. B. `LAB=turm node tools/lab-shot.js URL out/t alle,sonnenah`.

**V75: Leistung am Handy und iPad.** Am PC bleibt alles, wie es war (bis auf die Villa-Statuen, siehe unten).
Gemessen auf einem nachgebildeten iPad (Safari-Kennung, echte Zähler von `renderer.info`, Zeichnen abgeschaltet).
- *Laternen:* am Handy/iPad Zellen von 125 statt 250 m (`LAMP_CELL`, `props.js`), feine Kandelaber nur bis 35 m vom Zellrand,
  dahinter die einfache Form und ab 150 m eine ganz schlichte dritte (rund 90 Dreiecke, `decoLampGeo` Stufe 2). Am Belmont-Platz
  standen vorher 284 feine Kandelaber im Bild (650 000 Dreiecke), jetzt rund 40.
- *Parkende Autos:* Pierce Arrows ab 80 m als schlichte Limousine (1 000 statt 4 300 Dreiecke, `CARM.modelFar2`), volle Fassung
  bis 35 m, eigene Limousinen fein bis 50 m (`LOD_CAR2`), Parkreihen bis 260 m (vorher 420 m).
- *Bäume:* die Fernform ist am Handy/iPad eine einzige Krone statt aller Laubballen (rund 90 statt 1 100 Dreiecke), und im Flug
  zählt für die feine Form auch die Höhe. Im Flug über den Parks waren das vorher 1,3 Mio. Dreiecke.
- *Einzelteile* (Leuchtschilder, Zierrat, jedes ein eigener Zeichenaufruf): am Handy/iPad nur bis rund 170 m; Kleinkram-Zellen
  (Zierrat, Bänke, Waren, Gerümpel) laden bis 80 % der Weite.
- *Menschen:* feine Figuren bis 20 m (vorher 25), im Sparmodus 16 und 12 m.
- *Sparwächter* (`handy.js`): spart schon ab Auflösung 0,7 Inhalt (Sichtweite, Menge, Nachleuchten, Einzelteile), statt erst
  bei 0,5; die Auflösung fällt erst in der sparsamsten Stufe unter 0,7 (`PR_FLOOR`, `performance.js`). Vorher wurde das Bild
  zuerst matschig und ruckelte trotzdem.
- *Überall:* die Marmorstatuen der Villa (110 000 Dreiecke) werden nur noch bis 600 m Abstand gezeichnet, vorher bis in die Stadt.
- Ergebnis iPad (Dreiecke je Bild, vorher → nachher): Belmont-Platz 5,8 → 3,9 Mio., Kneipenplatz 4,4 → 3,2 Mio., Flug 5,1 → 2,8 Mio.
- Die Neuerungen V72 bis V74 (Händler, Kundgebung, Stadtklang, Autotüren) kosten am Handy wenig: im CPU-Profil steht keine ihrer
  Funktionen unter den 20 teuersten, die Mengen waren dort schon verkleinert.

**V73: Musik und Stadtklang** (`src/klang.js`, alles live erzeugt, keine neue Datei, keine Ladezeit).
- *Band im Ballsaal* (`music.js`): vier Stücke (Belmont Swing, Ballade der Polarnacht mit Saxophon und Besen, Charleston
  am Kratersee mit Klarinette, Mitternacht im Krater mit gedämpfter Trompete). Jedes mit festem Thema am Anfang und Ende,
  Soli dazwischen (Bläser, dann Klavier), Wirbel vor jedem Chorus, Schlussakkord, Beifall im Saal, kurze Pause.
- *Wetter:* im Schneesturm Heulen, Grollen, Böen, klappernde Läden, knarrendes Holz; Schnee und Frostnebel schlucken die
  Höhen der Stadt (Dämpfer `SND.mix.fog`); Nebelhorn vom Leuchtfeuer bei Nebel; leiser gläserner Klang unter dem
  Polarlicht; Zischen bei Sternschnuppen.
- *Stadt und Orte:* Schienenstöße von Straßenbahn und Hochbahn, Brunnen auf dem Belmont-Platz, Glockenboje und Taue am Hafen,
  Fabrikpfeife im Arbeiterviertel, Lachen in der Menge, Rezeptionsglocke und Fahrstuhlgong in der Lobby, Standuhr in der
  (jetzt leiseren) Villa, Wind am Glas im Penthouse. Die Turmuhr des Belmont schlägt zur Viertelstunde (Uhr des Rechners).
- *Mischpult:* Pausenmenü „Klang“ oder Shift+M: Gesamt, Musik, Stadt und Wetter, Effekte, Stimmen (`SND_VOL`, gespeichert
  unter `vespera-mix`). Im Hintergrund-Tab angehalten, nach einer Unterbrechung am Handy beim nächsten Tippen wieder an.

**V72: Lebendigere Stadt** (`src/strasse.js`, Haken in `life.js`).
- *Straßenhändler* an Hauswänden und am Belmont-Platz (16 am PC, 7 am Handy): Maronenröster mit Glut, Würstchenwagen,
  Punschstand mit Samowar, Suppenwagen im Arbeiterviertel, Blumenfrau, Schuhputzerjunge, Zigarettenmädchen. Sie rufen ihre
  Ware aus, Kunden essen und trinken davor. E am Stand: kaufen, eine Runde spendieren oder großzügig zahlen (Kontor, Ruf);
  Begrüßung und Dank hängen von der Haltung ab. Alle Stände sind ein Netz.
- *Kundgebung am Kneipenplatz:* Redner auf der Kiste vor einem Transparent, Arbeiter mit Schildern, zwei Polizisten.
  Arbeiter-Ruf ab 62: ruhig; darunter klein; unter 35 oder bei Streik (Kontor-Ereignis) groß, dazu ein Demonstrationszug
  mit Transparent um den Block. Rede und Sprechchor im Wechsel, Rufe an Alexander je nach Ruf. E beim Redner: Löhne
  versprechen, spenden, Rede halten oder räumen lassen (Ruf, Kurier). Schilder: ein Netz mit einer Leinwand, die Schilder
  der Gehenden rechnet die CPU nur in der Nähe nach. `?kundgebung=0|1|2` erzwingt die Stufe.
- *Haltung „feindselig“* (`hass`) bei schlechtem Ruf in der eigenen Gruppe: kalter Blick, abwenden, eigene Sätze; bei
  Bewunderung ab 70 klatschen manche im Vorbeigehen. Test: `tools/strasse-test.js`.

**V71: Ballsaal-Wand und Handy-Leistung.**
- *Unsichtbare Wand vor dem Ballsaal:* die Bahnwagen-Innenräume (V63, `bahn.js`), die gerade keinem Zug gehören, standen
  unsichtbar am Ursprung, also mitten in der Belmont-Lobby vor dem Ballsaaltor, und hielten Alexander auf (am PC genauso).
  Unbenutzte Wagen sind jetzt aus (`pf.off`, `player.js` überspringt sie); auch der Geisterwagen dort, wo ein Zug zuletzt war, ist weg.
- *Handy:* Menschen als feines Modell nur bis 25 m (vorher 45 m; am Ballsaaltor 1,1 statt 3,4 Mio. Dreiecke), der Sparmodus
  senkt das weiter auf 19 und 15 m (`HQ.hi2`); keine Lichtkegel unter den Laternen (auch nicht in der niedrigen Stufe), eine
  Nebelbank statt zwei.
- *Allgemein:* aus dem Belmont heraus werden auch Laternen, Läden, Möbel und Zierrat nur bis zur Sichtweite durchs Portal
  gezeichnet (Lobby 180 m, Ballsaal 110 m).

**V67 bis V70: Grafik-Update aus dem Spielvideo** (Vorschlag „Vespera Grafik-Update“, ohne die teure Stufe „Ultra“).
Regel wie immer: keine großen neuen Shader, keine Verzweigungen im Menschen-Shader, lieber beim Laden rechnen.
- *V67 Licht innen* (`src/raumlicht.js`): weiche Flecken aus einem kleinen Bildatlas, beim Laden je Raumgruppe in zwei Netze
  gefasst (Schatten normal gemischt, Licht addiert). Kontaktschatten unter allen Möbeln aus `placeFurn` (bewegliche Möbel:
  der Fleck gehört zum Stück und verschwindet beim Anheben mit, `furnHide`), dunklere Boden- und Deckenkanten an den Wänden
  (Belmont, Penthouse über `wall()`, Villa über `wall()` je Geschoss), Säulenfüße, Tische, Tresen, Bühne, weiche Dunkelheit
  unter den Galerien; warme Lichtflecken unter Kronleuchtern und auf Tischtüchern, Lichtfächer an den Penthouse-Leuchten,
  Lichtvouten unter der Salondecke. Böden mit Rauheitskarte (`roughTex`) statt spiegelglatt: keine grellen Lichtellipsen.
  Teppichläufer auf beiden Galerien, größere Galerie-Wandleuchten, Sonnenfächer weniger überstrahlt. Tonkurve (`bloom.js`):
  in Belmont und Penthouse etwas heller belichtet und die tiefsten Schatten leicht angehoben (`U.uInside`).
- *V68 Fassaden*: Fensterblöcke (3 Fenster x 2 Geschosse) haben eine eigene Belegung, nah und fern gleich (dunkle
  Wohnungen, helle, einzelne kühl beleuchtete Büros), die Türme sind keine gleichförmigen Raster mehr. Belmont-Vordach von
  unten beleuchtet (Kassetten mit Sonnenfächer), Glühbirnenkante rundum, Lichtfleck auf dem Pflaster. Goldleisten der
  Kronen mit Glanzverlauf (oben heller, Seiten matter, `serpentine.js` Neon-Shader).
- *V69 Atmosphäre*: aufgewirbelter Schnee bläulich und dünn statt grauer Flecken, weiche Teilchen dicht vor der Kamera
  ausgeblendet. Schwache Lichtkegel unter den nahen Laternen (bis 130 m, ein Netz je Zelle, `props.js`). Schnee auf der
  Mondseite der Berge weniger grell, ferne Hänge bläulich gestaffelt.
- *V70 Menschen und Möbel*: Samtschein an den Rändern von Polstern und Vorhängen (`addSheen`, eine Zeile im Standard-
  Shader) in Belmont, Penthouse, Villa und Luftschiff; sechs weitere Abendkleidfarben; Fugen und Schubladen an den
  Küchenschränken des Penthouse.

**V66: Kanon Alexander.** Alexander ist kein strahlender Held, sondern ein reicher Kapitalist, der seine Stadt aufbaut:
nicht böse, aber auch kein Heiliger. Die Leute bewundern, fürchten, beneiden oder hassen ihn; der Widerstand hat Gründe.
Nur Texte und Daten, keine Shader, keine Modelle. Der Kanon steht in `vespera-spiel/kanon.md`.
- *Ruf (Ö):* keine Heldentitel mehr („Held der Bürger“, „Vergöttert“, „Wohltäter“, „Vater der Stadt“), sondern Macht und
  Ansehen (Magnat, Patron, Baumeister, Legende). Start etwas kühler (Presse 58, Bewunderung 66). Auch bei bestem Ruf bewundert
  ihn nie die ganze Stadt: immer ein Anteil Neid und Kritik (`rufAttP`, `attOf`). Neue Sätze je Rang, Presse-Kommentare mit
  Vorbehalt, Drohbrief mit dritter Antwort („Ich höre zu, ohne Dynamit“).
- *Stimmen:* rund 60 neue Zurufe und Antworten mit Neid, Spott, Furcht und offener Ablehnung, Wechselreden mit Widerspruch,
  Randolf und Konrad berichten auch Unfreundliches (`stimmen.js`, V66-Block).
- *Gegner und Kasimir:* Parolen mit Anliegen („Brot und Kohle statt Kronleuchter“), Kasimir mit Vorgeschichte (Kesselschmied,
  Bruder beim Viaduktbau verunglückt), Zuschauer nicht nur jubelnd.
- *Zeitung (U):* Zeugen auch kritisch, Leserbriefe in jeder Ausgabe, neue Meldungen (Mieten, Gewerkschaft, Unfall in der
  Gießerei, Leitartikel „Wem gehört Vespera?“, Schweigemarsch, Kabarett), Gala-Bericht mit Blick vor die Tür.
- *Nebenfiguren:* neue Themen bei Kröger (Warum hört man Kasimir zu? Was halten Sie von mir?), Margot (Leserbriefe),
  Brenner (Macht), Margots Interview mit vierter Frage zu den Löhnen; Porträt und Stiftungs-Wettstreit ohne Heldenton.
- *Aufgaben, Kontor, Gala, Wetter:* neue Bürgermeister-Aufgabe „Neue Ventile für die Gießerei“, drei Kontor-Ereignisse
  (Hafenstreik, Leitartikel, Lohnforderung), gemischter Beifall auf der Gala, Wetterberichte ohne „Retter“ und „Held“.

**V65: Korrekturen aus dem Spielvideo.**
- *Penthouse-Wendeltreppe:* oben endet die Treppe nach Norden, das Austrittspodest war aber nur 1,5 m lang; wer der Treppe
  weiter folgte, fiel durchs Treppenauge zurück in den Salon. Jetzt liegt ein Podest über dem ganzen Nordostviertel des
  Treppenauges, das Geländer davor ist offen, man geht geradeaus in die Bibliothek (`penthouse.js`).
- *Ballsaal:* zwei Treppen von der ersten zur zweiten Galerie an der Trennwand, zur Mitte hin steigend, oben ein gemeinsames
  Podest (`GAL.stair`, `belmont.js`). Erste Galerie mit 14 gedeckten Tischen und Gästen, zweite Galerie mit sechs VIP-Logen
  je Seite (Trennwände, Samtvorhänge, Sessel, Sofa, Champagnerkübel, Gang an der Wand). Lichtpool auch auf den Galerien.
- *Hochstraße abgerissen (Kanon):* keine Hochstraßen, Rampen und kein Verkehr darauf mehr (`island.js`, `traffic.js`,
  `driving.js`, `player.js`, Stadtkarte). Die Autos fahren unten, oben fährt nur die Hochbahn.
- *Schriftzug THE BELMONT:* passt jetzt auf seine Leinwand (vorher fehlte das erste T, das letzte halb).
- *Spiegel:* im Penthouse und im Ballsaal mit eigenem Silberschein statt schwarzer Tafeln.

**V64: Leistungsrunde nach V57 bis V63.** Gleiche Inhalte, weniger Arbeit je Bild, weniger Speicher.
- *Fehler im Startbild:* die Straßenbahn (V63) legte im Startbild und in der Pause jedes Bild drei neue Hindernisse für den
  Verkehr an, ohne die alten zu entfernen; nach einer Minute im Menü prüfte jeder Wagen über 20 000 davon (25 ms je Bild und
  steigend). `bahnObstacles` (`bahn.js`) ersetzt jetzt nur noch die eigenen Einträge.
- *Menge in der Ferne:* vierte Stufe `fa` in `Crowd` (`serpentine.js`) ab 140 m (`LOD_PERSON_FAR2`) mit halb so vielen
  Segmenten (`personGeo(kind, true)`, rund 320 statt 790 Dreiecke je Figur, gleiche Haarfarbe wie die mittlere Stufe).
- *Blockabfragen:* `blockAt` (`island.js`) sucht über ein 64-m-Raster statt durch alle Blöcke (gleiches Ergebnis, geprüft
  an 200 000 Zufallspunkten); läuft jedes Bild tausendfach für Bordsteinhöhe und Laub.
- *Zeichenaufrufe:* Büfett der Villa (34 Teller und Gläser) nur noch bis 220 m (`VILLA.buffet`), die Sonnenfächer in der
  Belmont-Halle als ein Netz, Münzen der Medaillen nur bis 160 m (der Schein bleibt), feste Lichterketten an Booten und
  Schiffen (`makeGlowPoints`) werden außerhalb des Blickfelds nicht gezeichnet.
- *Speicher:* Leinwände der Leucht- und Ladenschilder und der Bodenstoffe (`texSet`) werden nach dem Hochladen freigegeben
  (`freeAfterUpload`, `core.js`, jetzt auch am PC); die Grafikkarte behält ihre eigene Kopie.
- *Laden:* `sharpen` ohne innere Kanalschleife (gleiches Ergebnis, rund 40 % schneller), Leinwände zum Auslesen mit
  `willReadFrequently`, Bildschirmmarken (Aufgaben, Bekanntschaften, Wegpunkt) setzen Stil nur bei Änderung (`markPos`).

Große Modelle: Draco/Meshopt sind noch nicht eingebunden; KTX2 braucht die Transcoder-Dateien vom CDN
(`THREE_CDN` in `assets.js`). Die Einzeldatei bettet `assets/` als Daten-URLs ein; ab einigen MB lohnt sich das
nicht mehr, dann bleibt das Artefakt ohne die großen Dateien und nur GitHub Pages zeigt sie.

## Prüfen und bauen

**Neuaufbau Schritt 8: Aufräumen.** `serpentine.js` (vorher rund 3000 Zeilen) ist aufgeteilt: Stadttexturen und
UV-Hilfen in `src/stadt-texturen.js`, Auto- und Figurengeometrie in `src/figuren-geo.js`, Passanten (Menge, Stufen,
Sichtprüfung) in `src/passanten.js`. `serpentine.js` reicht deren Exporte weiter, alte Importe funktionieren also
unverändert. `tools/check-modules.js` meldet jetzt auch fehlende Exporte (`missing exports`), damit ein Import ins
Leere nicht erst im Browser auffällt.

**Neuaufbau Schritt 7: Laternenlicht und Kanon.** `src/lampenlicht.js` backt beim Aufbau ein Raster (4 m) mit dem Licht
aller Laternen (`bauLampenlicht(lamps, segs)` in `main.js`, rund 50 ms). Der Fassaden-Shader liest es mit
`lampenlicht(vWorld)` (ein Texturzugriff, 1 = Mittel an den Hauswänden): Lichtinseln an den Laternen, dunklere Wand
dazwischen, im Mittel gleich hell. Ohne Raster (Labore) bleibt alles wie vorher. Kanon: das Penthouse-Gemälde zeigt
den Goldfächer über der nächtlichen Stadt statt eines Sonnenaufgangs.

**Neuaufbau Schritt 6: Tasten und Fenster.**
- `data/tasten.json` + `src/tasten.js`: jede Spielaktion (Bewegung, Kräfte, Stadt, Einstellungen) mit Standardtaste. Im
  Pausenmenü („Tastenbelegung“) lässt sie sich umlegen; `tasten.js` übersetzt den Druck im Spiel vor allen anderen Lauschern
  in die Standardtaste, die Module bleiben unverändert. Neue Aktion: Eintrag in `tasten.json` (code und Zeichen).
- `src/fenster.js`: ein Fensterstapel. Fenster melden sich in `boot.js` mit `fensterMelden(id, offen, zu)` an; Esc
  schließt immer das zuletzt geöffnete und pausiert nicht nebenbei. `fenster.js` und `tasten.js` lädt `boot.js` zuerst.

**Neuaufbau Schritt 5: Spielstände und Daten.**
- `src/spielstand.js`: drei Spielstände (Pausenmenü, Gruppe „Spielstände“). Die Module speichern wie bisher unter ihren
  Schlüsseln (`SPIELSTAND_SCHLUESSEL`); der aktive Platz `vespera.spielstand.N` wird jede Minute und beim Verlassen der
  Seite nachgeführt. Laden schreibt die Schlüssel des Platzes zurück und lädt neu; zu Fuß draußen gesicherte Stände beginnen
  am gesicherten Ort. Neuer Fortschritt: Schlüssel in die Liste eintragen, seltene Speicher mit `spielstandSichern(fn)` melden
  (Kontor, Ruf, Gedächtnis, Kasimir in `boot.js`). Einstellungen gehören nicht zum Spielstand.
- `data/`: Tabellen zum Bearbeiten ohne Code, als JSON-Module geladen (`import X from '../data/x.json' with { type: 'json' }`):
  `waren.json` (Kontor), `funde.json` (Krater), `sparten.json` (Imperium).

**Neuaufbau Schritt 4: Sichtbarkeit.** Messung je Objekt: Häuser sind schon ein einziger Aufruf; die Last liegt im zweiten
Durchgang für das Spiegelbild (Wasser, nasses Pflaster). Das Spiegelbild zeigt jetzt nur große Formen: `spiegelKlein(o)` in
`water.js` lässt Figuren, geparkte Autos (`carmodel`), ferne Baumkronen (`userData.spiegelKlein`), Einzelteile unter 2,5 m
Radius und die ferne Stufe von Laternen und Stadtmöbeln weg. Mondschatten werden wieder nur jedes zweite Bild neu gezeichnet.

**Neuaufbau Schritt 3: three.js 0.187.** three.js liegt jetzt im Repo unter `vendor/three/` (nur die Dateien, die das
Spiel lädt) und kommt nicht mehr vom CDN. `?three=alt` lädt wie früher 0.147.0 von jsdelivr, zum Vergleich.
- Versionsunterschiede fängt `core.js` an einer Stelle ab: `THREE_REV`, `srgb()`/`linear()` (statt `encoding`),
  `OUT_CHUNK` (`opaque_fragment` statt `output_fragment`), `uvSetzen()`/`uvVerschieben()` (eigene UV je Karte ab r151),
  `teilUpload()` (statt `updateRange`). Eigene Shader benutzen diese Helfer, nie die Chunk-Namen direkt.
- Damit das Bild gleich bleibt: Farbmanagement aus, Ausgabe linear wie bisher; ab r155 werden die Licht-Chunks so
  angepasst, dass Lichter wie im alten Modus wirken (Farben mal PI, alte Abschwächung, ohne die neue Energieerhaltung).
- Schatten: `PCFSoftShadowMap` gibt es nicht mehr, ab r180 `PCFShadowMap`.
- Die Prüfwerkzeuge laden three aus `node_modules` (0.147.0); für 0.187 reicht der Ordner `vendor/three`.

**Neuaufbau Schritt 2: Systeme und Einstellungen.**
- `src/systeme.js`: jedes Bild läuft als Liste von Systemen `system(name, fn, { prio, takt })`. `frame()` in
  `performance.js` belegt `welt` 100, `bewegung` 200, `kamera` 300, `spielermodell` 400, `atmosphaere` 500,
  `innenraeume` 600, `streaming` 700, `leben` 800, `bildlook` 850, `hud` 950. Dazwischen: `wetterlage` 870,
  `kontor` 880 (mit allen `KT.hooks`), `karte` 890, `handy` 895, `stimmen` 905 (4/s), `zeitung` 906 (4/s),
  `unterhaltung-abstand` 907 (1/s). Neue Module melden sich so an, statt eigene Schleifen oder Timer zu starten.
  Ein Fehler in einem System wird gemeldet, hält das Spiel aber nicht an. Taste P zeigt die teuersten Systeme,
  `vespera.systeme.kosten()` in der Konsole ebenso.
- `src/einstellungen.js`: Qualitätsstufe Niedrig/Mittel/Hoch (Taste K im Kreis, `?qualitaet=`), alle Merkmal-Schalter
  in `MERKMALE` mit `an(name)`. Adresse (`?kino=aus`) vor eigener Wahl im Pausenmenü (Gruppe „Grafik und Leben im
  Einzelnen“) vor der Stufe. Mittel lässt Glas-Spiegelung, weiche Lichtschatten, Lichtkegel, Nebelschwaden,
  Nordlicht im Wasser und Raumspiegel weg; Hoch und Niedrig bauen wie vorher.

**Neuaufbau Schritt 1: Messlatte.** Ein Befehl für alle Prüfungen, ohne zweites Terminal (der Server läuft im Prozess,
three.js kommt aus `node_modules`):

```
npm install                        # einmal: acorn + three 0.147.0 für die Tests
npm test -- --nur-module           # nur die Modulprüfung (Sekunden)
npm test -- kontor bahn            # einzelne Tests aus tools/*-test.js; ohne Namen alle (dauert im Software-Renderer Stunden)
npm run messen                     # PC: 6 feste Orte, Vergleich mit tools/budget.json, Code 1 bei Überschreitung
npm run messen:handy               # dasselbe im Handy-Modus (MOBILE)
npm run messen -- --festlegen      # aktuelle Werte als Budget speichern (nur bewusst, im PR begründen)
```

Geprüft werden Zeichenaufrufe, Dreiecke, Geometrien, Texturen, Shader-Programme, Speicher und (grob) die Ladezeit.
`spielMs` ist die Zeit für Spiel-JavaScript je Bild vor dem Zeichnen (`vespera.shared.spielMs`, gesetzt in `frame()`);
sie hängt von der Maschine ab und wird nur angezeigt, zum Vergleich zweier Stände nacheinander auf derselben Maschine.
Ergebnisse liegen in `out/` (`mess-pc.json`, `mess-handy.json`, `testlauf.json`, `test-<name>.log`).

Ältere Einzelaufrufe:

```
python3 -m http.server 8765                      # dann http://localhost:8765/
node tools/test.js http://localhost:8765/ out/desk          # Desktop; Messwerte in out/desk.json
node tools/test.js http://localhost:8765/ out/mobil mobile  # iPhone-Modus (MOBILE-Schalter)
node tools/check-modules.js .                    # Modulreihenfolge prüfen
node tools/profile.js http://localhost:8765/ out/prof.json  # V29: JS-Zeit je Bild, Draw Calls, Ladeprofil (ohne Zeichnen)
python3 tools/build-single.py single/vespera-v21.html       # Einzeldatei (seit V22 nicht mehr gepflegt, nur GitHub Pages)
```

`tools/test.js` braucht Playwright mit Chromium; `THREE_DIR=/pfad/zu/node_modules/three` bedient das CDN lokal.

**V76: Lebende Stadt mit Tagesabläufen** (`src/alltag.js`, Haken in `ragdoll.js`, `life.js`, `eating.js`).
- Die Stadtuhr gibt den Takt (eine echte Sekunde ist eine Spielminute, oben rechts mit Tagesabschnitt).
- Schichtarbeiter: jede Fabrik hat Früh-, Spät- und Nachtschicht (6, 14, 22 Uhr). Die Arbeiter wohnen hinter echten Haustüren,
  kommen kurz vor der Sirene durchs Werkstor und gehen danach in ihre Stammkneipe oder nach Hause. Dazu Leute vom Kneipenplatz.
- Stadtpuls: Passanten, Grüppchen vor Lokalen und Terrassengäste sind je nach Stunde und Viertel da (gewechselt wird außer Sicht);
  von 19 bis 21 Uhr ist die Stadt so voll wie bisher. Brass Lantern, Aurora und Café Kranich füllen sich nach der Uhr.
- Streik (Kontor-Ereignis oder Ruf bei den Arbeitern unter 30): Streikposten und Transparent am Werkstor, leere Höfe.
  E am Werkstor: zum Schichtwechsel mit den Arbeitern reden, bei Streik verhandeln. Empfang am Tor und in der Kneipe je nach Ruf.
- Pausenmenü „Stadt und Leute“: Stadtuhr eine Stunde vorstellen, bis zum Schichtwechsel warten. `?uhr=13:50`, `?streik=1`.
  Test: `tools/alltag-test.js`.

**V79: Figuren von vorne bis hinten** (`tools/make-people.mjs`, `src/people-skeleton.js`, `src/people-mh.js`, Labor `?lab=figur`).
- Gesichter: Kopfkacheln aus den 2048er-Hautbildern, um das Gesicht gedehnt (Augen, Nase, Mund mit doppelt so vielen Texeln);
  freundlichere Kopfformen (Mundwinkel, Wangenknochen, schlankere Wangen), Brauen und Wimpern in 512 px, helle Augen mit
  Glanzpunkt, Lippen und Lidstrich in die Haut gemalt. Das alte gemalte Gesicht (`FACE_ATLAS`) liegt nicht mehr über den
  MakeHuman-Köpfen. Alexander: saubere junge Haut statt der Zeichnung aus dem Foto.
- Haut: weniger Orange (Sättigung der Hautbilder zurück, milderes Durchscheinen, Eigenleuchten folgt der Hautfarbe); der dunkle
  Hautton ist aufgehellt.
- Haar: Kopfhaut unter dem Haar in Haarfarbe (je Frisur ein Gewicht je Schädelecke, als Eckenfarbe des Körpers), Glanzband statt
  Randleuchten, Tolle der Frisur D aus der Stirn. Haar unter Hüten wird stärker zusammengedrückt.
- Kleidung: enger Glockenhut (Ei um den Kopf, Normalen nach außen), Kleidträger enden an der Schulter, Damenschuhe mit glatter
  Kappe statt Zehen, Pelzbesatz mit Strähnen statt Rauschen, Diadem und Turban entfallen an den neuen Köpfen.
- Handlungen (aGait.y): 44 anstoßen und trinken, 45 Tasse mit Untertasse, 46 Messer und Gabel (Sitz), 47 Taschenuhr, 48 Hut
  ziehen, 49 Zeitung lesen; Nachkommateil über 0,5 = im Sitzen (44, 45). Neue Requisiten aOpt 47 bis 49 (Tasse, Untertasse,
  Zeitung). Eingebaut im Ballsaal, bei Tisch (alltag.js), bei der Gala und beim Grüßen (awe.js).
- Atlas jetzt 2048 x 10240 (zwei Reihen mehr), Größe der Dateien fast gleich. Bauen wie bisher mit drei Ordnern.


**V80: Alexanders Frisur neu, lebendigere Gesten** (`src/people-mh.js`, `src/people-skeleton.js`, Labor `?lab=figur`).
- Alexanders Haar ist keine MakeHuman-Haarkarte mehr (die begann drei Zentimeter hinter dem Ansatz: nackte Stirn, darüber eine
  schwebende Haube). `playerHairGeo` baut beim Laden eine Haarschale aus seinem Schädel: Strahlen aus der Kopfmitte treffen die
  Kopfhaut, der Haaransatz ist eine Linie je Richtung (`PH_LINE`: Stirn, Schläfen, Koteletten, über und hinter dem Ohr, Nacken).
  Am Ansatz liegt die Schale 0,25 mm über der Haut, dahinter wächst die Fülle: flache zurückgekämmte Welle über der Stirn, oben
  voll, Seiten und Nacken kurz, Scheitel links als schmale Furche, feine Kammrillen. Strähnen laufen auf Kreisen um die Achse
  Stirn-Wirbel nach hinten (Haar-Shader der gebauten Frisuren, keine Textur); Farbe goldblond. Rund 4800 Ecken, nur der Spieler.
- Winken (Handlung 3) neu: Arm per IK, Oberarm zuerst, Unterarm und Hand schwingen verzögert im Ellbogen und Handgelenk;
  Gewicht aufs andere Bein, Oberkörper neigt sich, Kopf schief, Lächeln. Vier Arten je Figur (freundlich, begeistert über dem
  Kopf, höflich klein vor der Brust, damenhaft mit drehender Hand), gut ein Fünftel winkt mit links.
- Kleine Handlungen im Stand (poseIdle): überlappend (Blick, Schulter, Ellbogen, Hand nacheinander, Ellbogen schwingt nach),
  24 statt 15: neu in die Hände hauchen, frösteln und Oberarme reiben, sich umsehen, Taschen abklopfen, Fussel von der Schulter,
  Rücken strecken, mit dem Fuß wippen, Manschetten richten, Gewicht auf ein Bein mit Hand in der Hüfte.
- Reden (poseTalk): 10 statt 5 Gesten (neu Achselzucken, an den Fingern abzählen, Handkante, beschwichtigen, kreisende Hand),
  betonte Silben als kurzer Schlag mit weichem Rücklauf, Kopf nickt mit.
- Wer etwas trägt (Aktentasche, Stock, Schirm links; Handtasche, Zeitung rechts), gestikuliert nur mit der freien Hand.
- In allen anderen Handlungen bewegen sich Arme, Handgelenke und Kopf leicht weiter (nie ganz starr).

**V81: Frisur nachgebessert, Sonnenbrille** (`src/people-mh.js`, `src/people-skeleton.js`).
- Haaransatz vorn gut 1 cm tiefer (4 cm über den Brauen), Schläfen entsprechend; über den Ohren reicht das Haar bis an die
  Ohrwurzel, Seiten voller (7 mm statt 4,6 mm), Rand an Seiten und Nacken mit sichtbarer Haarkante.
- Mehr Strähnen: Rillen in drei Breiten, die entlang der Strähne leicht wandern; im Shader (nur Spieler) feinere Strähnen,
  mehr Kontrast und helle Lichtsträhnen.
- Alexander trägt eine runde, dunkel getönte Sonnenbrille mit dünnem Goldrand (extraParts, immer sichtbar).

**V82: Strähnen mit Schwung, Nasenzwicker** (`src/people-mh.js`, `src/people-skeleton.js`).
- Über Alexanders Haarschale liegen 340 einzelne Strähnen (gewölbte Bänder, Ränder auf der Schale, Mitte bis 2,5 mm darüber),
  die vom Ansatz auf Großkreisen zum Wirbel laufen, sich sanft wellen und nach hinten dünner werden. Die Furchen zwischen ihnen
  sind dunkler (Eckenfarbe, im Shader nur beim Spieler). Die Welle über der Stirn steigt auf gut 1,5 cm und rollt nach hinten aus.
- Statt der Sonnenbrille mit Bügeln ein Nasenzwicker: zwei kleine ovale, fast schwarze Gläser auf der Nasenwurzel, federnder
  Bügel über der Nase, Klemmplättchen, keine Bügel zu den Ohren.

### V83: Frisur komplett neu nach Referenzbild (Seitenscheitel mit Volumen)
- Alexanders Haar ist neu gebaut: Seitenscheitel auf seiner rechten Kopfseite (von vorn gesehen links), das Deckhaar steigt
  aus der Stirn, wölbt sich zu einer weichen Tolle von knapp 3 cm und fällt in großem Bogen zur anderen Seite und nach hinten;
  Seiten und Nacken kurz, die Scheitelseite flach gekämmt (`phVol`, `phFlow` in src/people-mh.js).
- Statt dünner Rillen-Strähnen liegen rund 230 breite, weich gewölbte Locken (0,6 bis 1,4 cm) auf dem Unterbau und folgen dem
  Kämmstrich; jede hat ihre eigene Helligkeit, die Spitzen heben sich oben leicht ab.
- Farbe honigblond wie im Referenzbild, matter, weniger Rillen-Relief im Shader.
- Fehler behoben: Eckenfarben mit Summe >= 2,97 ersetzt der Menschen-Shader durch die Instanzfarbe (Anzug). Die hellsten
  Strähnen in V82 wurden dadurch schwarz (die dunklen Kratzer). Die Haarschale speichert ihre Helligkeit jetzt geteilt durch 1,25.
- Laborbilder: `?lab=figur&wer=player`.

### V84: Tolle niedriger, mehr Haar hinter dem Ohr
- Die Tolle über der Stirn ist rund 6 mm niedriger (`phVol`, Zuschlag vorn 0,0085 statt 0,0145).
- Hinter dem Ohr beginnt das Haar tiefer (`PH_LINE` 104 bis 160 Grad) und ist dort 3 mm voller.

### V85: Haar direkt hinter dem Ohr, keine Kante über dem Ohr
- Der Haaransatz läuft jetzt (wie vom Spieler markiert) vom oberen Ohrrand senkrecht hinter dem Ohr bis unter das Ohrläppchen
  und dann zum Nacken (`PH_LINE` 98 bis 116 Grad).
- Locken werden in zwei Schritten gebaut (erst der Weg, dann das Band), so laufen auch Locken spitz aus, die vorzeitig am
  Haaransatz enden; vorher brachen sie dort in voller Breite ab (kantige dunkle Platte über dem Ohr).
- Haar über dem Ohr flacher, Ansatz an den Seiten weicher, Unterbau zwischen den Locken etwas heller.

### V86: Haar bis an den Ohrrand
- Über und hinter dem Ohr reicht das Haar jetzt bis an den Ohrrand, der Hautstreifen dazwischen ist weg (`PH_LINE` 82 bis 104 Grad
  um 1 bis 3 cm tiefer, der Ansatz liegt unter der Ohrmuschel).
- Dort liegen Unterbau und Locken flach an, damit nichts durch die Ohrmuschel sticht.
