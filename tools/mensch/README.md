# MO und NIA

Rendert die beiden Trainingsfiguren MO und NIA für Übungen, Trainingsbilder und Körperkarte. Kostenlos, ohne Online-Dienst. Beide sind erfunden und stellen keine echten Personen dar.

Beide nutzen dasselbe Skelett und dieselben Abläufe aus `tools/anatomie`. Eine neue Übung gilt damit sofort für beide. Welche Figur gerendert wird, steht in `MENSCH`, ohne Angabe ist es MO:

```sh
export MENSCH='{"figur":"nia"}'
```

- **Körper, Gesicht, Haut und Haare:** MakeHuman-Daten, Lizenz [CC0](https://creativecommons.org/publicdomain/zero/1.0/), aus dem npm-Paket `ara3d-data`. Keine Namensnennung nötig.
- **Haltungen, Lage und Relief der Muskeln:** aus `tools/anatomie` (BodyParts3D, © The Database Center for Life Science, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Die Namensnennung steht in der App unten im Profil und muss dort bleiben.
- Die Figur ist eine Illustration für Fitness, keine medizinische Darstellung.

| Datei | Aufgabe |
| --- | --- |
| `pk.py` | liest die MakeHuman-Daten |
| `figuren.py` | Körperform, Haare, Haut und Kleidung von MO und NIA |
| `mesh.py` | formt den Körper, ordnet jedem Hautpunkt einen Muskel zu, schließt die Hände |
| `render.py` | überträgt die Haltung, Material, Kleidung, Schuhe, Bilder. Trainierte Muskeln sind rot |
| `karte.py` | Körperkarte mit Muskelgruppe je Bildpunkt |
| `app.py` | macht aus den Renderbildern Videos und Bilder für die App |
| `zeiten.js` | Dauer einer Wiederholung je Übung, aus `src/lib/moves.ts` |

```sh
npm pack ara3d-data && tar xzf ara3d-data-*.tgz -C mensch-daten      # -> mensch-daten/package/assets
export MENSCH_DATEN=mensch-daten/package/assets
R="python3 ../anatomie/anatomie.py --model package/model --bewegung bew.py --out x"   # package/model und moves.json: siehe ../anatomie/README.md
```

Alles kommt je Figur in eigene Ordner, hier für MO unter `bilder/`. Abläufe (30 Bilder je Übung, `frames` von 0 bis 1). Die Wadenübungen `mob_calf` und `office_calf` mit `--cam=-3.95,0.6,1.0`:

```sh
BEWEGUNG='{"moves":"moves.json","dir":"bilder/v_mo","px":720,"frames":[0,0.0345,...,1],"only":["bw_squat"]}' \
  $R --cam=-2.2,-3.55,1.0 --aim=0,0,.95 --ortho 2.2 --light hero --samples 12
```

Start und Ende aus drei Richtungen: `"frames":[0,1]`, `"px":380`, Ziel `bilder/an_mo/vorne` mit `--cam=0,-4.1,1.0`, `seite` mit `--cam=-4.1,0,1.0`, `hinten` mit `--cam=0,4.1,1.0`. Bei `mob_calf` steht die Wand vor der Kamera, darum die Vorderansicht mit `OHNE_WAND=1` rendern.

Trainingsbilder: `"frames":[0.7]`, `"px":1100`, Ziel `bilder/held_mo`, `--cam=-2.0,-3.6,1.0 --samples 16`. Dazu im selben Ordner `willkommen_00.png` (`goblet_squat` mit `"frames":[0]`, 1900 px) und `ruhe_00.png` (ruhiger Stand von vorn für die Auswahl).

Körperkarte (`front` mit `--cam=0,-4,.86`, `back` mit `--cam=0,4,.86`) nach `bilder/k_mo`:

```sh
BEWEGUNG='{"moves":"moves.json","dir":"bilder/k_mo","karte":"bilder/k_mo/M_front.png","frames":[],"only":[]}' \
  $R --cam=0,-4,.86 --aim=0,0,.86 --ortho 1.8 --w 640 --h 1408 --light map --samples 32
```

Sind beide Figuren fertig, alles in die App übernehmen (braucht `ffmpeg`):

```sh
npm test && node zeiten.js > zeiten.json
python3 app.py bilder zeiten.json
```
