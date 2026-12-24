"""Who the people are: weights of MakeHuman targets."""
from mh import young, both

PLAYER = {
    **young('female', {'caucasian': 0.72, 'african': 0.14, 'asian': 0.14}, height=0.0, ideal=0.9),
    'head/head-oval': 0.7,
    'head/head-fat-decr': 0.15,
    **both('eyes/*-eye-scale-incr', 0.5),
    **both('eyes/*-eye-height2-incr', 0.25),
    **both('eyes/*-eye-corner2-up', 0.25),
    'nose/nose-scale-horiz-decr': 0.45,
    'nose/nose-scale-vert-decr': 0.15,
    'mouth/mouth-scale-horiz-decr': 0.25,
    'mouth/mouth-lowerlip-volume-incr': 0.2,
    'mouth/mouth-upperlip-volume-incr': 0.2,
    'mouth/mouth-angles-up': 0.35,
    'chin/chin-width-decr': 0.6,
    'chin/chin-jaw-drop-decr': 0.2,
}

WOMAN_2 = {
    **young('female', {'caucasian': 0.55, 'african': 0.25, 'asian': 0.20}, height=0.15, ideal=0.8),
    'head/head-round': 0.35,
    **both('eyes/*-eye-scale-incr', 0.3),
    'nose/nose-scale-horiz-incr': 0.15,
    'chin/chin-width-decr': 0.3,
    'mouth/mouth-lowerlip-volume-incr': 0.2,
}

MAN = {
    **young('male', {'caucasian': 0.68, 'african': 0.18, 'asian': 0.14}, height=0.0, ideal=0.7),
    'head/head-rectangular': 0.25,
    **both('eyes/*-eye-scale-incr', 0.15),
}
