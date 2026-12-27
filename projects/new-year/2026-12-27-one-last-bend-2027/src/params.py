"""ONE LAST BEND — 2027: shared parameters and pure kinematics (mm, s). No bpy, no scipy: used by every script."""
import math
import numpy as np

FPS, DURATION = 30, 14.0
NF = int(FPS * DURATION)

# ---- wire: round stainless steel 0.020 in ---------------------------------------------------------------------
WIRE_D = 0.020 * 25.4
WR = WIRE_D / 2

# ---- Angle 139 pliers (tool frame: t = towards the tips, u = opening direction, v = hinge axis) -----------------
# Overall length 117 mm, beak 12 mm, tip ~0.7 mm: published catalogue values of 139 pliers (docs/ASSETS.md).
TIP_T, BEAK_L, TOTAL_L = 21.0, 12.0, 117.0
CONE_TIP_R, CONE_BASE_R = 0.36, 1.90
JOINT_R, JOINT_HALF_V, TONGUE_HALF_V = 6.2, 3.3, 1.5
ALPHA = math.atan((CONE_BASE_R - CONE_TIP_R) / BEAK_L)      # half angle of the cone
GRIP_D = 18.7                                                # hinge -> wire distance along the bisector
PHI_GRIP = 2 * math.asin(WR / GRIP_D)                        # jaw angle at which both beaks touch the wire exactly
APEX_T = TIP_T + CONE_TIP_R / math.tan(ALPHA)                # cone apex on the u = 0 line: a generatrix is the bite line


def cone_radius_at_grip():
    """Centre-line bend radius = distance from the gripped wire centre to the cone axis (cone jaw frame)."""
    p = np.array([GRIP_D * math.cos(PHI_GRIP / 2), GRIP_D * math.sin(PHI_GRIP / 2)])   # wire in the cone-jaw frame
    a = np.array([APEX_T, 0.0]); d = np.array([-math.cos(ALPHA), -math.sin(ALPHA)])
    q = p - a
    return abs(q[0] * d[1] - q[1] * d[0]), p, a, d


BEND_R = cone_radius_at_grip()[0]

# ---- digits ---------------------------------------------------------------------------------------------------
H, W, GAP = 14.0, 6.6, 2.7
LEG_TILT = math.radians(20)            # leg of the 7 from the vertical
THETA_END = math.pi / 2 + LEG_TILT
THETA_OVER = THETA_END + math.radians(5)   # over-bend, then elastic spring-back
BAR = W - BEND_R * 1.0                 # left end -> start of the bend
LEG = (H - BEND_R * (1 + math.sin(LEG_TILT)) ) / math.cos(LEG_TILT)
TAIL = BEND_R * THETA_END + LEG        # wire length after the bend start
GRIP_S = TAIL - 2.2                    # arc length at which plier B holds the tail


def x0(i):
    return -(4 * W + 3 * GAP) / 2 + i * (W + GAP)


BEND_POINT = np.array([x0(3) + BAR, H / 2, 0.0])   # start of the bend, final place of the 7


def seven_centreline(theta, s):
    """Centre line of the last bend. s: arc length from the bend start (s < 0 bar, s > 0 tail). Length is invariant."""
    arc = BEND_R * min(theta, THETA_OVER) if theta < THETA_OVER else BEND_R * THETA_OVER
    return _centreline(theta, s, arc)


def _centreline(theta, s, arc):
    s = np.asarray(s, float); p = np.zeros(s.shape + (2,)); a = np.zeros(s.shape)
    if theta < 1e-6:
        p[..., 0] = s; return p, a
    R = arc / theta
    m = (s > 0) & (s <= arc); a[m] = s[m] / R
    p[s <= 0, 0] = s[s <= 0]
    p[m, 0] = R * np.sin(a[m]); p[m, 1] = -R * (1 - np.cos(a[m]))
    k = s > arc; a[k] = theta; r = s[k] - arc
    p[k, 0] = R * math.sin(theta) + r * math.cos(theta); p[k, 1] = -R * (1 - math.cos(theta)) - r * math.sin(theta)
    return p, a


def wire_state(t):
    """(theta, arc length already bent) at time t. Loading: arc = R*theta on the cone; spring-back: arc constant."""
    if t <= T['bend1']:
        th = THETA_OVER * ease((t - T['bend0']) / (T['bend1'] - T['bend0'])); return th, BEND_R * th
    k = ease((t - T['bend1'] - .1) / (T['spring'] - T['bend1'] - .1))
    return THETA_OVER + (THETA_END - THETA_OVER) * k, BEND_R * THETA_OVER


def ease(x):
    x = min(1.0, max(0.0, x)); return x * x * x * (x * (6 * x - 15) + 10)


def lerp(a, b, k):
    return np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k


# ---- timeline -------------------------------------------------------------------------------------------------
T = dict(close0=.25, close1=1.45, bend0=2.05, bend1=4.85, spring=5.3, openA0=5.35, openA1=5.85, outA0=5.75,
         outA1=7.0, restA0=6.15, restA1=7.9, cam0=5.9, cam1=9.1, slide0=6.2, slide1=8.35, openB0=8.4, openB1=8.8,
         outB0=8.72, outB1=9.9)
BENCH = np.array([48.0, 0, 0])         # the 7 is bent beside the row, then placed into it by plier B


def slide(t):
    return BENCH * (1 - ease((t - T['slide0']) / (T['slide1'] - T['slide0'])))


def rot(axis, a):
    c, s = math.cos(a), math.sin(a)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]),
            'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]


def m4(R, p):
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p; return M


def hinge(a):
    """Rotation about the hinge (v axis) in the tool frame (t,u,v): positive opens towards +u."""
    return m4(rot('z', a), [0, 0, 0])


def quat(R):
    w = math.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
    if w > 1e-3:
        return np.array([w, (R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w)])
    i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3
    s = math.sqrt(1 + R[i, i] - R[j, j] - R[k, k]) * 2; q = np.zeros(4)
    q[0] = (R[k, j] - R[j, k]) / s; q[1 + i] = s / 4; q[1 + j] = (R[j, i] + R[i, j]) / s; q[1 + k] = (R[k, i] + R[i, k]) / s
    return q


def unquat(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def slerp(A, B, k):
    a, b = quat(A), quat(B); d = float(a @ b)
    if d < 0: b, d = -b, -d
    w = math.acos(min(1, d))
    return A if w < 1e-6 else unquat((math.sin((1 - k) * w) * a + math.sin(k * w) * b) / math.sin(w))


# Plier A: cone below the wire (inside of the bend), cone axis exactly parallel to Z (normal to the bend plane),
# tips towards the camera.  Tool frame -> world: t -> +Z, u -> +Y, v -> -X... built so that the cone axis is Z.
_A0 = np.array([[0, 0, -1.0], [0, 1, 0], [1, 0, 0]])            # columns: t->Z, u->Y, v->-X
REST_A = m4(np.column_stack([[-.956, .292, 0], [.292, .956, 0], [0, 0, -1]]), [-14.0, -58.5, -190.0])


REST_A[:3, :3] = REST_A[:3, :3] @ rot('x', math.radians(-13))     # three-quarter view: the flat joint faces do not mirror the light


def plier_A(t):
    """World matrices (cone jaw, pyramid jaw). The gripping pose is solved, not posed by hand."""
    # cone jaw frame: gripped wire centre p, axis tilt ALPHA -> rotate about X so that the axis is parallel to Z
    _, p, _, _ = cone_radius_at_grip()
    R = _A0 @ rot('z', -ALPHA)
    base = m4(R, BEND_POINT + BENCH - R @ np.array([p[0], p[1], 0]))
    c0 = 1 - ease((t - T['close0']) / (T['close1'] - T['close0']))
    c1 = ease((t - T['openA0']) / (T['openA1'] - T['openA0']))
    r = ease((t - T['restA0']) / (T['restA1'] - T['restA0']))
    phi_c = math.radians(6.0) * c0                                # cone jaw approaches from below
    phi_p = PHI_GRIP + math.radians(8.0) * c0 + math.radians(9.0) * c1 * (1 - .55 * r)
    base[2, 3] -= 48.0 * ease((t - T['outA0']) / (T['outA1'] - T['outA0']))
    if r > 0:
        # leaves the frame, turns to its profile below the frame, rises to the resting place
        off = ease((t - 6.15) / .75) * (1 - ease((t - 7.7) / 1.9))
        base = m4(slerp(base[:3, :3], REST_A[:3, :3], r), lerp(base[:3, 3], REST_A[:3, 3], r) + np.array([-45, -120, -20]) * off)
    return base @ hinge(-phi_c), base @ hinge(phi_p)


def plier_B(t):
    """Holds the tail across the beaks; rigidly follows the leg; places the 7; opens and leaves along its own axis."""
    th, arc = wire_state(t)
    p, a = _centreline(th, np.array([GRIP_S]), arc)
    P = BEND_POINT + slide(t) + np.array([p[0, 0], p[0, 1], 0]); a = -a[0]
    leg = np.array([math.cos(a), math.sin(a), 0]); out = np.array([-math.sin(a), math.cos(a), 0])
    o = ease((t - T['openB0']) / (T['openB1'] - T['openB0'])); e = ease((t - T['outB0']) / (T['outB1'] - T['outB0']))
    tt = -out; u = np.array([0, 0, 1.0]); R = np.column_stack([tt, u, np.cross(tt, u)])
    base = m4(R, P - tt * GRIP_D + out * 190 * e)
    f = PHI_GRIP / 2 + math.radians(4.5) * o
    return base @ hinge(-f), base @ hinge(f)


# ---- camera ---------------------------------------------------------------------------------------------------
LENS, SENSOR_W = 85.0, 24.0


def camera(t):
    """(position, target, focus point)."""
    k0 = ease(t / 6.2); k = ease((t - T['cam0']) / (T['cam1'] - T['cam0']))
    bp = BEND_POINT + BENCH
    az = math.radians(-58 + 24 * k0); el = math.radians(15 - 3 * k0); d = 50 + 16 * k0
    aim = lerp(bp + [-.6, -.4, -3.2], bp + [0.3, -3.6, 0], k0)
    az = az * (1 - k); el = el * (1 - k); d = d * (152 / 66) ** k if k0 > .999 else d + (152 - d) * k
    aim = lerp(aim, [0, 2.6, 0], k)
    d -= 4.0 * ease((t - 9.1) / 4.9 * .5 + .0) * 1.0          # last slow push-in
    pos = aim + d * np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)])
    focus = lerp(bp, [0, 0, 0], k)
    return pos, aim, focus
