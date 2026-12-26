# Wird von anatomie.py ausgeführt (--bewegung). Menschliche Figur in den Haltungen der Übungsabläufe.
import os
MENSCHDIR=os.path.dirname(os.path.abspath(A.bewegung))+'/'
TOOLS=MENSCHDIR+'../anatomie/'
_src=open(TOOLS+'bewegung.py').read(); _cut=_src.index('moves = {i: m')
exec(_src[:_cut].replace("os.path.dirname(os.path.abspath(A.bewegung))","TOOLS"))
moves = {i: m for m in json.load(open(CFG['moves'])) for i in m['ids']}
exec(open(TOOLS+'ablaeufe.py').read())
sys.path.insert(0,MENSCHDIR)
exec(open(MENSCHDIR+'mesh.py').read())
exec(open(MENSCHDIR+'render.py').read())
