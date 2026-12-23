# Anatomische Figur

Rendert die Figuren der App. Kostenlos, ohne Online-Dienst.

- **Geometrie:** BodyParts3D, © The Database Center for Life Science, Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), aus dem npm-Paket `@dagno/anatomy-model`. Die Namensnennung steht in der App unten im Profil und muss dort bleiben.
- **Von uns geändert:** Farben, Muskelfasern und Sehnen, etwas kräftigere Muskeln, der Kopf. Der breite Rückenmuskel und der gerade Bauchmuskel fehlen im Datensatz. Den Rückenmuskel baut das Skript selbst, die Bauchmuskeln sind aufgezeichnet.
- Die Figur ist eine Illustration für Fitness, keine medizinische Darstellung.

```sh
pip install bpy pillow numpy
npm pack @dagno/anatomy-model && tar xzf dagno-anatomy-model-*.tgz
R="python3 anatomie.py --model package/model --samples 32"
$R --out bilder/H_back.png --w 1080 --h 1440
$R --out bilder/H_torso.png --w 1080 --h 1440 --cam=-1.25,-3.05,1.38 --aim=0,0,1.27 --lens 74
$R --out bilder/H_legs.png --w 1080 --h 1440 --cam=-1.5,-2.95,.75 --aim=0,0,.66
$R --out bilder/M_front.png --w 640 --h 1408 --cam=0,-4,.86 --aim=0,0,.86 --ortho 1.8 --light map --ids
$R --out bilder/M_back.png --w 640 --h 1408 --cam=0,4,.86 --aim=0,0,.86 --ortho 1.8 --light map --ids
python3 assets.py bilder
```
