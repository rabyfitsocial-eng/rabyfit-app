# Menschliche Figur

Rendert den Mann, der in der App die Übungen zeigt und auf der Körperkarte steht. Kostenlos, ohne Online-Dienst. Die Figur ist erfunden und stellt keine echte Person dar.

- **Körper, Gesicht, Haut und Haare:** MakeHuman-Daten, Lizenz [CC0](https://creativecommons.org/publicdomain/zero/1.0/), aus dem npm-Paket `ara3d-data`. Keine Namensnennung nötig.
- **Haltungen, Lage und Relief der Muskeln:** aus `tools/anatomie` (BodyParts3D, © The Database Center for Life Science, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Die Namensnennung steht in der App unten im Profil und muss dort bleiben.
- Die Figur ist eine Illustration für Fitness, keine medizinische Darstellung.

| Datei | Aufgabe |
| --- | --- |
| `pk.py` | liest die MakeHuman-Daten |
| `mesh.py` | formt den Körper, ordnet jedem Hautpunkt einen Muskel zu, schließt die Hände |
| `render.py` | überträgt die Haltung, Material, Hose, Bilder. Trainierte Muskeln sind rot |
| `karte.py` | Körperkarte mit Muskelgruppe je Bildpunkt |

```sh
npm pack ara3d-data && tar xzf ara3d-data-*.tgz -C mensch-daten      # -> mensch-daten/package/assets
export MENSCH_DATEN=mensch-daten/package/assets
R="python3 ../anatomie/anatomie.py --model package/model --bewegung bew.py --out x"   # package/model und moves.json: siehe ../anatomie/README.md
```

Abläufe (16 Bilder je Übung, `frames` von 0 bis 1), danach `python3 ../anatomie/sheets.py ablauf`:

```sh
BEWEGUNG='{"moves":"moves.json","dir":"ablauf","px":448,"frames":[0,0.0667,...,1],"only":["bw_squat"]}' \
  $R --cam=-3.6,-2.3,1.15 --aim=0,0,.95 --ortho 2.2 --light map --samples 8
```

Trainingsbilder, danach `python3 ../anatomie/helden.py held goblet_squat_2000.png`:

```sh
BEWEGUNG='{"moves":"moves.json","dir":"held","px":1100,"frames":[0.7],"only":["goblet_squat"]}' \
  $R --cam=-2.0,-3.6,1.0 --aim=0,0,.95 --ortho 2.2 --light hero --samples 16
```

Körperkarte (`front` mit `--cam=0,-4,.86`, `back` mit `--cam=0,4,.86`), danach `python3 ../anatomie/assets.py karte`:

```sh
BEWEGUNG='{"moves":"moves.json","dir":"karte","karte":"karte/M_front.png","frames":[],"only":[]}' \
  $R --cam=0,-4,.86 --aim=0,0,.86 --ortho 1.8 --w 640 --h 1408 --light map --samples 32
```
