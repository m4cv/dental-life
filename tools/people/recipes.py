"""Who the people are: weights of MakeHuman targets."""
from mh import young, both

PLAYER = {
    **young('female', {'caucasian': 0.72, 'african': 0.14, 'asian': 0.14}, height=0.0, ideal=0.9),
    **both('cheek/*-cheek-bones-decr', 0.13),
    **both('cheek/*-cheek-bones-incr', 0.14),
    **both('cheek/*-cheek-inner-incr', 0.46),
    **both('cheek/*-cheek-trans-up', 0.05),
    'chin/chin-height-incr': 0.2,
    'chin/chin-width-decr': 0.6,
    'eyebrows/eyebrows-trans-up': 0.35,
    **both('eyes/*-eye-corner1-up', 0.09),
    **both('eyes/*-eye-corner2-up', 0.11),
    **both('eyes/*-eye-epicanthus-out', 0.12),
    **both('eyes/*-eye-height2-decr', 0.41),
    **both('eyes/*-eye-height2-incr', 0.26),
    **both('eyes/*-eye-scale-incr', 1.0),
    **both('eyes/*-eye-trans-down', 0.28),
    **both('eyes/*-eye-trans-in', 0.22),
    **both('eyes/*-eye-trans-out', 0.19),
    'head/head-round': 0.22,
    'head/head-scale-horiz-incr': 0.32,
    'head/head-scale-vert-decr': 0.23,
    'mouth/mouth-lowerlip-width-incr': 0.3,
    'mouth/mouth-scale-horiz-decr': 0.25,
    'mouth/mouth-scale-vert-decr': 0.15,
    'mouth/mouth-upperlip-height-incr': 0.06,
    'mouth/mouth-upperlip-width-incr': 0.11,
    'nose/nose-base-down': 0.52,
    'nose/nose-base-up': 0.1,
    'nose/nose-curve-concave': 0.1,
    'nose/nose-hump-decr': 0.07,
    'nose/nose-nostrils-width-decr': 0.07,
    'nose/nose-nostrils-width-incr': 0.08,
    'nose/nose-scale-depth-decr': 0.25,
    'nose/nose-scale-depth-incr': 0.8,
    'nose/nose-scale-horiz-decr': 0.1,
    'nose/nose-scale-vert-decr': 0.05,
    'nose/nose-trans-down': 0.15,
    'nose/nose-width2-decr': 0.12,
    'nose/nose-width3-decr': 0.11,
    'nose/nose-width3-incr': 0.07,
    'nose/nose-point-width-incr': 0.4,
    'mouth/mouth-upperlip-volume-incr': 0.35,
    'mouth/mouth-lowerlip-volume-incr': 0.35,
    **both('cheek/*-cheek-volume-incr', 0.15),
}

REST_SMILE = {
    'expression/units/caucasian/mouth-corner-puller': 0.42,
    'expression/units/caucasian/mouth-retraction': 0.20,
    'expression/units/caucasian/eye-left-slit': 0.22,
    'expression/units/caucasian/eye-right-slit': 0.22,
    'mouth/mouth-dimples-in': 0.4,
    'mouth/mouth-laugh-lines-in': 0.3,
}

# the wide smile, with teeth, on top of the resting one
SMILE = {'mouth-corner-puller': 0.42, 'mouth-retraction': 0.62, 'mouth-upward-retraction': 0.34, 'mouth-depression': 0.42, 'mouth-parling': 0.45, 'eye-left-slit': 0.32, 'eye-right-slit': 0.32}

# the paint: measured from the middle of the eyes, in metres
TONE, LIPS, BROW = '#cc9680', '#9a4a4c', '#1d120e'
LOOK = {
    'blush': '#cf6558',
    'brow': [(0.0108, 0.0190, 0.0036), (0.0190, 0.0206, 0.0045), (0.0280, 0.0222, 0.0043), (0.0370, 0.0230, 0.0037), (0.0455, 0.0211, 0.0026), (0.0545, 0.0162, 0.0010)],
    'wing': 0.0065,
    'moles': [(0.0010, 0.0420, 0.0011, 0.75), (0.0395, -0.0235, 0.0009, 0.70)],
}
ABAYA = '#dc9dab'  # also HOME_DRESS in src/actions/performer.ts
SCARF_WINDOW = [(0, 0.068), (0.012, 0.0595), (0.032, 0.043), (0.049, 0.025), (0.0600, 0.006), (0.0642, -0.014), (0.0640, -0.035), (0.0590, -0.057), (0.0480, -0.078), (0.0320, -0.094), (0.016, -0.1020), (0, -0.1040)]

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
