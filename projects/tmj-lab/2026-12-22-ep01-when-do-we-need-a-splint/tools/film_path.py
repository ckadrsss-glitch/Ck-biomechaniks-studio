# mirror of the splint / jaw path in src/film.js skull(); keep both in step
def splint_offset(t, C, n, ramp, smooth, eio):
    s1, s2 = ramp(t, C["dazhe"] - .2, C["ust"] + .1, eio), ramp(t, C["ust"], C["prikus"] - 2.1, eio)
    return [n[0] * -12 * (1 - s2), n[1] * -12 * (1 - s2) - 3 * (1 - s1), n[2] * -12 * (1 - s2) + 150 * (1 - s1)]
def jaw_u(t, C, s4, uS, ramp, eio):
    op, cl = ramp(t, s4 + .3, C["dazhe"] + .2, eio), ramp(t, C["prikus"] - 2.0, C["prikus"] + .1, eio)
    return .78 * op * (1 - cl) + uS * cl
