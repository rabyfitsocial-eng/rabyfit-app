"""Die beiden Trainingsfiguren. Beide nutzen dasselbe Skelett und dieselben Haltungen, hier steht nur, was sie unterscheidet."""
_arm = lambda **k: {f'armslegs/{s}-{n.replace("_", "-")}-incr': w for s in 'lr' for n, w in k.items()}
FIGUREN = {
    'mo': dict(
        ziele={'macrodetails/caucasian-male-young': .62, 'macrodetails/african-male-young': .38, 'macrodetails/universal-male-young-maxmuscle-averageweight': .8, 'macrodetails/universal-male-young-averagemuscle-averageweight': .2,
               'torso/torso-muscle-pectoral-incr': .45, 'torso/torso-muscle-dorsi-incr': .5, 'torso/torso-vshape-incr': .3, 'head/head-square': .3, 'chin/chin-width-incr': .2, 'chin/chin-prominent-incr': .25, 'chin/chin-bones-incr': .3,
               'neck/neck-scale-horiz-incr': .25, 'neck/neck-scale-depth-incr': .2, 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3, 'cheek/l-cheek-volume-decr': .3, 'cheek/r-cheek-volume-decr': .3,
               **_arm(upperarm_muscle=.55, upperarm_shoulder_muscle=.5, lowerarm_muscle=.5, upperleg_muscle=.5, lowerleg_muscle=.5)},
        koerper='body_male_muscle_13290', haut=('skin_young_caucasian_male.jpg', 'skin_young_african_male.jpg', .42), haar='short04', schulter=.026, kopf=1.05, taille=0, becken=0, arm=1.0,
        masse=.62, relief=1.35, bauch=.007, brust=1, hose=dict(saum=.70, bund=1.0, weite=.0075, zug=.004, glatt=25), oberteil=False),
    'nia': dict(
        ziele={'macrodetails/caucasian-female-young': .62, 'macrodetails/african-female-young': .38, 'macrodetails/universal-female-young-maxmuscle-averageweight': .55, 'macrodetails/universal-female-young-averagemuscle-averageweight': .45,
               'breast/female-young-averagemuscle-averageweight-mincup-maxfirmness': .5, 'head/head-oval': .3, 'cheek/l-cheek-bones-incr': .25, 'cheek/r-cheek-bones-incr': .25,
               **_arm(upperarm_muscle=.3, upperarm_shoulder_muscle=.3, lowerarm_muscle=.2, upperleg_muscle=.35, lowerleg_muscle=.3)},
        koerper='body_female_muscle_13442', haut=('skin_young_caucasian_female.jpg', 'skin_young_african_female.jpg', .42), haar='ponytail01', schulter=-.006, kopf=1.02, taille=.09, becken=.03, arm=.90,
        masse=.30, relief=.95, bauch=.0035, brust=0, hose=dict(saum=.66, bund=1.045, weite=.0035, zug=0, glatt=10), oberteil=True),
}
