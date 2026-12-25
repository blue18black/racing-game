# アイテムのモデルを作って models/items/ に書き出す。
# 使い方: blender -b --factory-startup -P tools/make_items.py -- models/items [確認画像.png]
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
from math import sin, cos, pi, tau

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
mats, parts, done = {}, [], []
Q = 1.7        # 丸い部分の細かさ。大きいほどなめらかで、ポリゴンが増える

def mat(hexv, rough=0.3, metal=0.0):
    key = (hexv, rough, metal)
    if key not in mats:
        m = bpy.data.materials.new('c%06x' % hexv)
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        lin = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
        b.inputs['Base Color'].default_value = (*[lin(((hexv >> s) & 255) / 255) for s in (16, 8, 0)], 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        mats[key] = m
    return mats[key]

def add(verts, faces, color, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, bevel=0):
    me = bpy.data.meshes.new('p'); me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES', profile=0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    from mathutils import Euler
    o.matrix_world = Matrix.LocRotScale(Vector(at), Euler(rot), Vector(scale))
    me.materials.append(color); parts.append(o)
    return o

def smooth_line(pts, n=6):
    """点をなめらかにつなぐ"""
    P = [Vector(p) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        for j in range(n):
            t = j / n; a, b, c, d = P[i - 1:i + 3]
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]

def lathe(profile, color, seg=28, smooth_n=0, **k):
    """(半径, 高さ) の線を1周させた形"""
    seg = round(seg * Q); smooth_n = round(smooth_n * Q)
    p = [Vector((r, z, 0)) for r, z in profile]
    if smooth_n: p = smooth_line(p, smooth_n)
    v = [(max(0, q.x) * cos(tau * i / seg), max(0, q.x) * sin(tau * i / seg), q.y) for q in p for i in range(seg)]
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(p) - 1) for i in range(seg)]
    return add(v, f, color, **k)

def ball(r, color, at=(0, 0, 0), scale=(1, 1, 1), seg=20, rot=(0, 0, 0)):
    n = round(seg / 2 * Q)
    return lathe([(r * sin(pi * i / n), -r * cos(pi * i / n)) for i in range(n + 1)], color, seg, at=at, scale=scale, rot=rot)

def ring(R, r, color, at=(0, 0, 0), rot=(0, 0, 0), seg=32, scale=(1, 1, 1)):
    n = round(8 * Q)
    return lathe([(R + r * cos(tau * i / n), r * sin(tau * i / n)) for i in range(n + 1)], color, seg, at=at, rot=rot, scale=scale)

def sweep(pts, sizes, color, n=5, seg=10, flat=1.0, side=None):
    """線に沿って太さの変わる管。flat で平たくする"""
    n, seg = round(n * Q), round(seg * Q)
    P = smooth_line(pts, n); S = smooth_line([(s, 0, 0) for s in sizes], n); v, f = [], []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        u = Vector(side) if side else t.orthogonal().normalized()
        u = (u - t * u.dot(t)).normalized(); w = t.cross(u); r = max(0.002, S[i].x)
        v += [p + u * cos(tau * j / seg) * r + w * sin(tau * j / seg) * r * flat for j in range(seg)]
    for i in range(len(P) - 1): f += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    f += [tuple(range(seg)), tuple(range((len(P) - 1) * seg, len(P) * seg))]
    return add(v, f, color)

def plate(outline, depth, bevel, color, at=(0, 0, 0), rot=(0, 0, 0), res=3):
    """平らな絵柄に厚みと丸い角をつける。絵は XZ 面、正面は -Y"""
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    s = c.splines.new('POLY'); s.points.add(len(outline) - 1); s.use_cyclic_u = True
    for p, (x, y) in zip(s.points, outline): p.co = (x, y, 0, 1)
    c.extrude = depth; c.bevel_depth = bevel; c.bevel_resolution = res; c.offset = -bevel
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o)
    from mathutils import Euler
    o.matrix_world = Matrix.LocRotScale(Vector(at), None, None) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Rotation(pi / 2, 4, 'X')
    return to_mesh(o, color)

def to_mesh(o, color):
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    n = bpy.data.objects.new('p', me); n.matrix_world = o.matrix_world.copy(); bpy.context.collection.objects.link(n)
    bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(color)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    for e in bm.edges: e.smooth = len(e.link_faces) != 2 or e.calc_face_angle(0) < 0.7
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    parts.append(n); return n

def save(name):
    global parts
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=False)
    print('ITEM', name, sum(len(p.vertices) - 2 for p in o.data.polygons), [round(v, 2) for v in o.dimensions])
    done.append(o); parts = []

# ---------- キノコ ----------
cream, red = mat(0xfff0d2, 0.45), mat(0xf0281e, 0.18)
lathe([(0, 0), (0.24, 0), (0.35, 0.06), (0.39, 0.18), (0.375, 0.32), (0.34, 0.46), (0, 0.46)], cream, 24, 4)
cap = [(0.0, 1.15), (0.22, 1.125), (0.43, 1.03), (0.6, 0.85), (0.685, 0.62), (0.665, 0.43), (0.54, 0.34), (0.42, 0.33)]
lathe(cap, red, 32, 4)
lathe([(0.43, 0.331), (0.34, 0.36), (0, 0.4)], mat(0xffdba6, 0.5), 32, 2)
def spot(az, z, r):
    line = smooth_line([(a, b, 0) for a, b in cap], 20); i = min(range(1, len(line) - 1), key=lambda i: abs(line[i].y - z)); p = line[i]
    t = line[i + 1] - line[i - 1]; n = Vector((-t.y, t.x)).normalized() if z < 1.145 else Vector((0, 1)); n = n if n.y >= 0 or n.x > 0 else -n
    N = Vector((n.x * cos(az), n.x * sin(az), n.y)); at = Vector((p.x * cos(az), p.x * sin(az), p.y)) if z < 1.145 else Vector((0, 0, 1.15))
    ball(r, mat(0xfffaf0, 0.3), at - N * 0.015, (1, 1, 0.3), 24, N.to_track_quat('Z', 'Y').to_euler())
spot(-pi / 2, 0.93, 0.31)
spot(pi / 2, 0.93, 0.31)
for a in (0, pi): spot(a, 0.66, 0.24)
save('mushroom')

# ---------- バナナの皮 ----------
def peel(a, long=1.0, lift=0.0):
    """皮1枚。上では4枚がつながって筒になり、下へ行くほど分かれて反り返る"""
    path = smooth_line([(0.085, 1.06, 0), (0.165, 0.93, 0), (0.225, 0.75, 0), (0.275, 0.53, 0), (0.4 * long, 0.29, 0), (0.62 * long, 0.13, 0), (0.8 * long, 0.065, 0), (0.95 * long, 0.12 + lift, 0), (1.03 * long, 0.23 + lift * 2, 0)], 5)
    wide = smooth_line([(w, 0, 0) for w in (0.067, 0.13, 0.177, 0.216, 0.245, 0.225, 0.17, 0.095, 0.03)], 5)
    bend = smooth_line([(t, 0, 0) for t in (0.786, 0.786, 0.79, 0.86, 0.9, 0.85, 0.8, 0.8, 0.8)], 5)
    er, et = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); m, up = 10, Vector((0, 0, 1))
    def grid(k):
        out = []
        for i, q in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); n = er * -t.y + up * t.x      # 皮の外向き
            if n.dot(er) < 0 and i < len(path) // 2: n = -n
            R = wide[i].x / bend[i].x; row = []
            for j in range(m + 1):
                v = j / m * 2 - 1; th = v * bend[i].x; f = min(1, i / 9) * min(1, (len(path) - 1 - i) / 6)
                ridge = 0.022 * max(0, 1 - abs(v) * 2.6) * f                                  # 真ん中の角ばった筋
                edge = 1 - 0.75 * abs(v) ** 6
                row.append(er * q.x + up * q.y + n * (R * cos(th) - R + ridge - k * edge) + et * (R - k * 0.6) * sin(th))
            out.append(row)
        return out
    A, B = grid(0), grid(0.05); bm = bmesh.new(); L = len(path)
    VA = [[bm.verts.new(p) for p in r] for r in A]; VB = [[bm.verts.new(p) for p in r] for r in B]
    def f(vs, k): bm.faces.new(vs).material_index = k
    for i in range(L - 1):
        tip = 2 if i >= L - 5 else 0
        for j in range(m):
            f((VA[i][j], VA[i][j + 1], VA[i + 1][j + 1], VA[i + 1][j]), tip); f((VB[i][j], VB[i + 1][j], VB[i + 1][j + 1], VB[i][j + 1]), 2 if tip else 1)
        for j in (0, m): f((VA[i][j], VA[i + 1][j], VB[i + 1][j], VB[i][j]), 2 if tip else 1)
    for i in (0, L - 1):
        for j in range(m): f((VA[i][j], VB[i][j], VB[i][j + 1], VA[i][j + 1]), 2 if i else 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('peel'); bm.to_mesh(me); bm.free()
    for c in (yel, inner, brown): me.materials.append(c)
    for q in me.polygons: q.use_smooth = True
    o = bpy.data.objects.new('peel', me); bpy.context.collection.objects.link(o); parts.append(o)
yel, inner, brown = mat(0xffd60a, 0.28), mat(0xfff3c4, 0.6), mat(0x6b4312, 0.55)
for i, (long, lift) in enumerate([(1.0, 0.0), (0.92, 0.05), (1.04, 0.02), (0.95, 0.07)]): peel(tau * i / 4 + pi / 4, long, lift)
# 首と軸。少し曲がって、先は茶色
sweep([(0, 0, 0.96), (0, 0, 1.06), (0.01, 0, 1.13), (0.03, 0, 1.22), (0.06, 0, 1.3)], [0.1, 0.09, 0.068, 0.058, 0.06], mat(0xe9c51a, 0.35), 5, 10)
sweep([(0.055, 0, 1.285), (0.07, 0, 1.32), (0.085, 0, 1.35)], [0.061, 0.066, 0.058], brown, 4, 10)
save('banana')

# ---------- こうら ----------
def plates():
    """甲羅の板。てっぺんに六角形、まわりに大きな6枚、すその6枚。(天頂からの角度, 向き) で並べる"""
    d = lambda polar, az: Vector((sin(math.radians(polar)) * cos(az), sin(math.radians(polar)) * sin(az), cos(math.radians(polar))))
    step = tau / 6; out = [[d(30, k * step) for k in range(6)]]
    for k in range(6):
        a, b, m = k * step, (k + 1) * step, (k + 0.5) * step
        out.append([d(30, a), d(62, a), d(73, m), d(62, b), d(30, b)])
        out.append([d(62, a), d(73, a - step / 2), d(91, a - step / 2), d(91, a), d(91, a + step / 2), d(73, a + step / 2)])
    return out

def shell(name, main, dark, extra=None):
    m, base = mat(main, 0.14), mat(dark, 0.35)
    R, H, Z = 0.64, 0.66, 0.52
    lathe([(R * 0.985 * cos(pi / 2 * i / 8), Z + H * 0.985 * sin(pi / 2 * i / 8)) for i in range(9)], base, 32)
    for ps in plates():
        c = sum(ps, Vector()).normalized(); line = []
        for i, p in enumerate(ps):                      # 角を少し丸め、辺は球に沿わせる
            n = ps[(i + 1) % len(ps)]; A, B = p.lerp(ps[i - 1], 0.1), p.lerp(n, 0.1)
            line += [A, A.lerp(B, 0.5).lerp(p, 0.4), B] + [p.lerp(n, t) for t in (0.3, 0.5, 0.7)]
        def ringp(k, lift): return [(c + (p.normalized() - c) * k).normalized() * lift for p in line]
        rings = [ringp(0.975, 0.97), ringp(0.965, 1.01), ringp(0.92, 1.032), ringp(0.8, 1.05), ringp(0.5, 1.064)]
        q = len(line); to = lambda p: Vector((p.x * R, p.y * R, max(Z - 0.02, Z + p.z * H)))
        v = [to(p) for r in rings for p in r] + [to(c * 1.068)]
        f = [(j * q + i, j * q + (i + 1) % q, (j + 1) * q + (i + 1) % q, (j + 1) * q + i) for j in range(4) for i in range(q)] + [(4 * q + i, 4 * q + (i + 1) % q, 5 * q) for i in range(q)]
        add(v, f, m)
    # 太いふち
    ring(R * 1.03, 0.105, mat(0xf7f3ea, 0.28), (0, 0, Z - 0.01), scale=(1, 1, 0.95))
    belly, hole, line = mat(0xf0dca4, 0.38), mat(0x1c120c, 0.8), mat(0xb99a5c, 0.6)
    under = [(R * 0.98, Z - 0.04), (R * 1.0, Z - 0.16), (R * 0.93, 0.18), (R * 0.68, 0.03), (0, 0)]
    lathe(under, belly, 32, 4)
    def out_at(az, z, k=1.0): return Vector((R * k * cos(az), R * k * sin(az), z))
    for az, w, h in ((-pi / 2, 0.21, 0.125), (pi / 2, 0.09, 0.07), (-pi / 6, 0.15, 0.11), (pi + pi / 6, 0.15, 0.11), (pi / 5, 0.14, 0.1), (4 * pi / 5, 0.14, 0.1)):
        tilt = (0, 0.42, az)                            # 穴はふちを盛り上げて、中を暗くする
        ball(1, hole, out_at(az, 0.25, 0.95), (0.06, w, h), 10, tilt)
        lip = ring(1, 0.17, belly, out_at(az, 0.25, 0.975), seg=15)
        lip.matrix_world = Matrix.Translation(out_at(az, 0.25, 0.975)) @ Matrix.Rotation(az, 4, 'Z') @ Matrix.Rotation(0.42, 4, 'Y') @ Matrix.Diagonal((0.18, w, h, 1)) @ Matrix.Rotation(pi / 2, 4, 'Y')
    if extra: extra()
    save(name)
shell('green', 0x17a62f, 0x07421a)
# アカこうらは同じ形なので作らない。色は js/itemModels.js で替える
def spikes():
    gold = mat(0xffc61a, 0.18, 0.0)
    for i in range(6):
        a = tau * i / 6 + pi / 6; n = Vector((cos(a) * 0.8, sin(a) * 0.8, 0.6)).normalized()
        lathe([(0.125, -0.03), (0.105, 0.05), (0.03, 0.22), (0, 0.245)], gold, 18, 3, at=(0.64 * n.x * 1.04, 0.64 * n.y * 1.04, 0.52 + 0.66 * n.z * 1.04), rot=n.to_track_quat('Z', 'Y').to_euler())
shell('blue', 0x2a45e8, 0x0d1660, spikes)

# ---------- バクダン ----------
ball(0.54, mat(0x1d2150, 0.1), (0, 0, 0.54), seg=32)
steel = mat(0x8fc4e8, 0.16)
lathe([(0, 1.0), (0.2, 1.0), (0.225, 1.02), (0.225, 1.12), (0.2, 1.145), (0.09, 1.145), (0, 1.145)], steel, 24)
sweep([(0, 0, 1.12), (0.0, 0, 1.24), (0.06, 0, 1.36), (0.15, 0, 1.43)], [0.045] * 4, mat(0xf6f2e8, 0.6), 5, 10)
ball(0.085, mat(0xff7a1a, 0.4), (0.175, 0, 1.445), seg=12); ball(0.055, mat(0xffee7a, 0.4), (0.2, 0, 1.46), seg=10)
save('bomb')

# ---------- スター ----------
def rounded(poly, r, n=5):
    out = []
    for i, p in enumerate(poly):
        p = Vector(p); a = Vector(poly[i - 1]) - p; b = Vector(poly[(i + 1) % len(poly)]) - p; k = min(r, a.length * 0.45, b.length * 0.45)
        A, B = p + a.normalized() * k, p + b.normalized() * k
        out += [tuple((1 - t) ** 2 * A + 2 * t * (1 - t) * p + t * t * B) for t in [j / n for j in range(n + 1)]]
    return out
pts = rounded([((0.76 if i % 2 == 0 else 0.4) * sin(pi * i / 5), (0.76 if i % 2 == 0 else 0.4) * cos(pi * i / 5)) for i in range(10)], 0.075, 8)
# ふっくらした星: 輪郭を中心へ寄せながら厚みをつける
def puffy(outline, thick, color, at, steps=16):
    n = len(outline); v = []; f = []
    for sgn in (-1, 1):
        for j in range(steps):
            t = j / steps; y = sgn * thick * (1 - (1 - t) ** 2.4) ** 0.62
            v += [(x * (1 - t), y, z * (1 - t)) for x, z in outline]
        v.append((0, sgn * thick, 0))
    for h in range(2):
        o = h * (n * steps + 1)
        for j in range(steps - 1): f += [(o + j * n + i, o + j * n + (i + 1) % n, o + (j + 1) * n + (i + 1) % n, o + (j + 1) * n + i) for i in range(n)]
        f += [(o + (steps - 1) * n + i, o + (steps - 1) * n + (i + 1) % n, o + steps * n) for i in range(n)]
    return add(v, f, color, at=at)
puffy(pts, 0.27, mat(0xffcf10, 0.14), (0, 0, 0.72), 14)
save('star')

# ---------- サンダー ----------
plate(rounded([(0.3, 1.42), (-0.52, 0.8), (-0.12, 0.66), (-0.2, 0.0), (0.52, 0.72), (0.14, 0.86)], 0.09, 8), 0.1, 0.045, mat(0xffe01a, 0.12), res=4)
save('thunder')

# ---------- イカ ----------
def blend(color, voxel, keep):
    """重なった部品を1つのなめらかな形に溶け合わせる"""
    global parts
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    o = bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = 0.5; s.iterations = 12
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = keep
    parts = [o]
    n = to_mesh(o, color); parts = [n]

skin = mat(0xffffff, 0.2)
# 頭はふっくらした三角で、胴より張り出す。下の胴とそのままつながる
lathe([(0, 1.98), (0.12, 1.92), (0.31, 1.68), (0.51, 1.4), (0.645, 1.17), (0.62, 1.03), (0.49, 0.94), (0.3, 0.84), (0, 0.8)], skin, 28, 4, scale=(1.04, 1, 1.02))
lathe([(0, 1.36), (0.24, 1.3), (0.38, 1.12), (0.46, 0.92), (0.54, 0.72), (0.52, 0.54), (0.38, 0.43), (0, 0.4)], skin, 28, 4)
for i in range(8):                                  # 足は胴のすそが分かれた形。付け根は太く、先は細く外へ反る
    a = tau * (i + 0.5) / 8; c, s = cos(a), sin(a); long = 0.1 if abs(c) > 0.8 else 0
    sweep([(0.29 * c, 0.29 * s, 0.68), (0.41 * c, 0.41 * s, 0.48), (0.5 * c, 0.5 * s, 0.28), (0.6 * c, 0.6 * s, 0.12 - long), (0.77 * c, 0.77 * s, 0.08 - long)], [0.15, 0.17, 0.158, 0.13, 0.075], skin, 5, 10)
blend(skin, 0.027, 0.45)
black = mat(0x0c0c10, 0.12)
for s in (-1, 1):
    ball(0.14, black, (0.18 * s, -0.475, 0.745), (0.8, 0.55, 1.3), 18, (-0.1, 0, 0))
    ball(0.045, skin, (0.18 * s - 0.03, -0.545, 0.83), (1, 0.6, 1.2), 10)
save('squid')

# ---------- ロケット(先頭は -Y) ----------
fwd = dict(rot=(pi / 2, 0, 0), at=(0, 0, 0.55))
lathe([(0.34, -0.82), (0.43, -0.6), (0.47, -0.2), (0.46, 0.25), (0.41, 0.5)], mat(0x20232b, 0.1), 32, 5, **fwd)
lathe([(0.412, 0.5), (0.33, 0.74), (0.2, 0.95), (0.07, 1.07), (0, 1.09)], mat(0xf0301e, 0.15), 32, 5, **fwd)
ring(0.42, 0.035, mat(0xffc61a, 0.2), (0, -0.5, 0.55), (pi / 2, 0, 0))
ring(0.465, 0.03, mat(0xc9d0dc, 0.12), (0, 0.25, 0.55), (pi / 2, 0, 0))
lathe([(0.2, -0.78), (0.3, -0.8), (0.36, -0.98), (0.31, -1.0), (0.2, -0.85), (0, -0.85)], mat(0x3a4256, 0.25), 28, 0, **fwd)
for s in (-1, 1):
    ring(0.13, 0.032, mat(0xffc61a, 0.2), (0.455 * s, -0.12, 0.62), (0, pi / 2, 0), 24); ball(0.13, mat(0x6fd6ff, 0.05), (0.43 * s, -0.12, 0.62), (0.45, 1, 1), 16)
for i in range(4):
    a = tau * i / 4 + pi / 4
    o = plate(rounded([(0.36, -0.2), (0.62, -0.62), (0.84, -0.98), (0.8, -1.08), (0.6, -0.96), (0.3, -0.78)][::-1], 0.08, 4), 0.02, 0.035, mat(0xf0301e, 0.18))
    o.matrix_world = Matrix.Translation((0, 0, 0.55)) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(pi, 4, 'X')
save('bullet')

Q = 1.25        # コースにたくさん並ぶ物は控えめにする
# ---------- コイン(立った向き、中心が原点) ----------
gold, deep = mat(0xffc400, 0.2), mat(0xffa000, 0.25)
lathe([(0.43, 0.06), (0.445, 0.115), (0.465, 0.13), (0.515, 0.13), (0.545, 0.11), (0.55, 0.06), (0.55, -0.06), (0.545, -0.11), (0.515, -0.13), (0.465, -0.13), (0.445, -0.115), (0.43, -0.06)], gold, 22, rot=(pi / 2, 0, 0))
for s in (-1, 1):
    lathe([(0.44, 0.075 * s), (0, 0.075 * s)], deep, 22, rot=(pi / 2, 0, 0))
plate(rounded([(0.24 * sin(tau * i / 6), 0.24 * cos(tau * i / 6)) for i in range(6)], 0.03, 2), 0.09, 0.025, mat(0xffdf4a, 0.15), res=1)
save('coin')

# ---------- 箱の中の「?」(中心が原点) ----------
q = [(0, 0.0)]
def tube(pts, r, color):
    P = smooth_line([(x, 0, z) for x, z in pts], 6)
    sweep([tuple(p) for p in P], [r] * len(P), color, 1, 12, 1, (0, 1, 0)); ball(r, color, P[0], seg=12); ball(r, color, P[-1], seg=12)
W = mat(0xffffff, 0.2)
tube([(-0.22, 0.2), (-0.16, 0.36), (0.02, 0.42), (0.2, 0.33), (0.22, 0.16), (0.08, 0.02), (0.0, -0.1), (0.0, -0.19)], 0.085, W)
ball(0.1, W, (0, 0, -0.4), seg=14)
save('question')

# ---------- 確認用の画像 ----------
if len(args) > 1:
    sc = bpy.context.scene
    for i, o in enumerate(done):
        o.location = ((i % 6) * 1.9, 0, -(i // 6) * 2.1 + (0.6 if o.name in ('coin', 'question') else 0)); o.rotation_euler = (0, 0, 0.5)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.75, 1, 1); sc.world = w
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 3; s.angle = 0.3; so = bpy.data.objects.new('s', s); so.rotation_euler = (0.7, 0.3, 0.3); sc.collection.objects.link(so)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 11.8; co = bpy.data.objects.new('c', c); co.location = (4.75, -20, 7); co.rotation_euler = (pi / 2 - 0.36, 0, 0); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in sc.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 1500, 640; sc.render.filepath = os.path.abspath(args[1]); bpy.ops.render.render(write_still=True)
