"""Layered creature renderer with per-pixel normal shading and idle animation.

A creature is described as an ordered list of parts. Each part carries its own
palette ramp, optional markings and an optional parent pivot, which forms a
small joint chain. Frames are produced by transforming each part around its
pivot (breathing, head bob, tail sway) and rasterising the transformed geometry
pixel by pixel.

This module is self-contained and has no project-specific paths.
"""
from __future__ import annotations

import math

import numpy as np

from pixlib import Pix, c, INK

__all__ = ['render', 'render_frames', 'save_frames', 'save_sheet']


# ------------------------------------------------------------------ matrices
def _mul(A, B):
    a, b, cc, d, e, f = A
    g, h, i, j, k, l = B
    return (
        a * g + b * i,
        a * h + b * j,
        cc * g + d * i,
        cc * h + d * j,
        a * k + b * l + e,
        cc * k + d * l + f,
    )


def _inv(M):
    a, b, cc, d, e, f = M
    det = a * d - b * cc
    if abs(det) < 1e-9:
        return (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)
    return (
        d / det, -b / det,
        -cc / det, a / det,
        (b * f - d * e) / det,
        (cc * e - a * f) / det,
    )


def _apply(M, x, y):
    a, b, cc, d, e, f = M
    return a * x + b * y + e, cc * x + d * y + f


def _identity():
    return (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def _part_local(part, t):
    px, py = part.get('pivot', [0.0, 0.0])
    sx, sy = 1.0, 1.0
    angle = 0.0
    tx, ty = 0.0, 0.0

    breath = float(part.get('breath', 0.0))
    if breath:
        sy *= 1.0 + breath * math.sin(t)
        sx *= 1.0 - breath * 0.35 * math.sin(t)

    bob = float(part.get('bob', 0.0))
    if bob:
        ty += bob * math.sin(t + float(part.get('phase', 0.0)))

    sway = float(part.get('sway', 0.0))
    if sway:
        angle += math.radians(sway) * math.sin(t + float(part.get('phase', 0.0)))

    ca, sa = math.cos(angle), math.sin(angle)
    a = sx * ca
    b = -sy * sa
    cc = sx * sa
    d = sy * ca
    e = px + tx - (a * px + b * py)
    f = py + ty - (cc * px + d * py)
    return (a, b, cc, d, e, f)


def _transforms(parts, t):
    by_id = {p['id']: p for p in parts}
    out = {}

    def get(pid):
        if pid in out:
            return out[pid]
        p = by_id[pid]
        local = _part_local(p, t)
        parent = p.get('parent')
        M = _mul(get(parent), local) if parent else local
        out[pid] = M
        return M

    for p in parts:
        get(p['id'])
    return out


# -------------------------------------------------------------- shape tests
def _rotate_around(u, v, cx, cy, deg):
    if not deg:
        return u, v
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    x, y = u - cx, v - cy
    return cx + x * ca + y * sa, cy - x * sa + y * ca


def _shape_bbox(part):
    shape = part.get('shape', 'ellipse')
    if shape == 'ellipse':
        cx, cy = part['center']
        rx, ry = part['radius']
        deg = abs(part.get('angle', 0.0))
        if deg % 180 == 0:
            return cx - rx, cy - ry, cx + rx, cy + ry
        r = max(rx, ry)
        return cx - r, cy - r, cx + r, cy + r
    if shape == 'rect':
        if 'rect' in part:
            x0, y0, x1, y1 = part['rect']
        else:
            cx, cy = part['center']
            w, h = part['size']
            x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
        if not part.get('angle'):
            return min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)
        r = max(abs(x1 - x0), abs(y1 - y0))
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        return cx - r, cy - r, cx + r, cy + r
    if shape == 'poly':
        xs = [p[0] for p in part['points']]
        ys = [p[1] for p in part['points']]
        return min(xs), min(ys), max(xs), max(ys)
    if shape == 'limb':
        pts = part['points']
        w = max(float(part.get('width', 2.0)), float(part.get('width_end', part.get('width', 2.0))))
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        return min(xs) - w, min(ys) - w, max(xs) + w, max(ys) + w
    raise ValueError('unknown shape: %s' % shape)


def _point_in_poly(u, v, pts):
    inside = False
    n = len(pts)
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if ((yi > v) != (yj > v)) and (u < (xj - xi) * (v - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _seg_dist(u, v, x0, y0, x1, y1):
    dx, dy = x1 - x0, y1 - y0
    L2 = dx * dx + dy * dy
    if L2 < 1e-9:
        return math.hypot(u - x0, v - y0), 0.0
    tt = max(0.0, min(1.0, ((u - x0) * dx + (v - y0) * dy) / L2))
    return math.hypot(u - (x0 + dx * tt), v - (y0 + dy * tt)), tt


def _sample(part, u, v):
    """Return (inside, height 0..1, distance-to-edge in pixels)."""
    shape = part.get('shape', 'ellipse')
    if shape == 'ellipse':
        cx, cy = part['center']
        rx, ry = part['radius']
        x, y = _rotate_around(u, v, cx, cy, -part.get('angle', 0.0))
        q = ((x - cx) / max(rx, 1e-6)) ** 2 + ((y - cy) / max(ry, 1e-6)) ** 2
        if q > 1.0:
            return False, 0.0, 0.0
        edge = (1.0 - q) * min(rx, ry)
        return True, math.sqrt(max(0.0, 1.0 - q)), edge
    if shape == 'rect':
        if 'rect' in part:
            x0, y0, x1, y1 = part['rect']
        else:
            cx, cy = part['center']
            w, h = part['size']
            x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        x, y = _rotate_around(u, v, cx, cy, -part.get('angle', 0.0))
        hx, hy = abs(x1 - x0) / 2, abs(y1 - y0) / 2
        dx, dy = hx - abs(x - cx), hy - abs(y - cy)
        if dx < 0 or dy < 0:
            return False, 0.0, 0.0
        edge = min(dx, dy)
        return True, min(1.0, edge / max(1e-6, min(hx, hy))), edge
    if shape == 'poly':
        pts = part['points']
        if not _point_in_poly(u, v, pts):
            return False, 0.0, 0.0
        best = 1e9
        n = len(pts)
        for i in range(n):
            d, _ = _seg_dist(u, v, *pts[i], *pts[(i + 1) % n])
            best = min(best, d)
        x0, y0, x1, y1 = _shape_bbox(part)
        scale = max(1e-6, min(x1 - x0, y1 - y0) * 0.5)
        return True, max(0.0, 1.0 - best / scale), best
    if shape == 'limb':
        pts = part['points']
        w0 = float(part.get('width', 2.0))
        w1 = float(part.get('width_end', w0))
        best, best_t, best_w = 1e9, 0.0, w0
        total = 0.0
        seg_len = []
        for i in range(len(pts) - 1):
            L = math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
            seg_len.append(L)
            total += L
        acc = 0.0
        for i in range(len(pts) - 1):
            d, tt = _seg_dist(u, v, *pts[i], *pts[i + 1])
            if d < best:
                best = d
                t_global = (acc + tt * seg_len[i]) / max(1e-6, total)
                best_t = t_global
                best_w = w0 + (w1 - w0) * t_global
            acc += seg_len[i]
        if best > best_w * 0.5:
            return False, 0.0, 0.0
        return True, max(0.0, 1.0 - (best / max(best_w * 0.5, 1e-6))), best_w * 0.5 - best
    raise ValueError('unknown shape: %s' % shape)


# ------------------------------------------------------------------ shading
def _hash01(x, y, seed):
    n = int(x) * 374761393 + int(y) * 668265263 + int(seed) * 1442695041
    n = (n ^ (n >> 13)) * 1274126177
    n = n ^ (n >> 16)
    return (n & 0xFFFFFF) / float(0x1000000)


def _normalize3(v):
    L = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) or 1.0
    return v[0] / L, v[1] / L, v[2] / L


def _marking_color(mark, u, v, pl):
    kind = mark.get('type', 'stripes')
    if kind == 'stripes':
        a = math.radians(mark.get('angle', 90))
        s = (u * math.cos(a) + v * math.sin(a)) / max(1e-6, float(mark.get('period', 4)))
        if (s % 1.0) < float(mark.get('duty', 0.45)):
            return c(mark['color'])
    elif kind == 'spots':
        cell = max(1.0, float(mark.get('cell', 3)))
        ix, iy = math.floor(u / cell), math.floor(v / cell)
        r = float(mark.get('radius', 0.45)) * cell
        cx = ix * cell + _hash01(ix, iy, mark.get('seed', 0)) * cell
        cy = iy * cell + _hash01(iy, ix, mark.get('seed', 0) + 17) * cell
        if math.hypot(u - cx, v - cy) <= r:
            return c(mark['color'])
    elif kind == 'patches':
        f = max(1.0, float(mark.get('freq', 6)))
        n = 0.5 + 0.5 * math.sin(u * math.tau / f + mark.get('seed', 0)) * \
            math.cos(v * math.tau / f * 0.8 + mark.get('seed', 0) * 1.3)
        if n > float(mark.get('threshold', 0.6)):
            return c(mark['color'])
    elif kind == 'band':
        lo, hi = mark.get('range', [0.0, 1.0])
        vv = (v - lo) / max(1e-6, hi - lo)
        if 0.0 <= vv <= 1.0:
            return c(mark['color'])
    elif kind == 'tip':
        cx, cy = mark['center']
        if math.hypot(u - cx, v - cy) <= float(mark.get('radius', 2.0)):
            return c(mark['color'])
    return None


def _ramp(part):
    ramp = part.get('ramp')
    if ramp:
        return [c(x) for x in ramp]
    col = c(part.get('color', (200, 200, 200)))
    return [tuple(max(0, int(v * 0.55)) for v in col[:3]) + (255,),
            col,
            tuple(min(255, int(v + (255 - v) * 0.35)) for v in col[:3]) + (255,)]


def _render_part(p, M, part, W, H):
    inv = _inv(M)
    x0, y0, x1, y1 = _shape_bbox(part)
    corners = [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]
    wc = [_apply(M, x, y) for x, y in corners]
    bx0 = max(0, int(math.floor(min(q[0] for q in wc))) - 2)
    bx1 = min(W - 1, int(math.ceil(max(q[0] for q in wc))) + 2)
    by0 = max(0, int(math.floor(min(q[1] for q in wc))) - 2)
    by1 = min(H - 1, int(math.ceil(max(q[1] for q in wc))) + 2)
    if bx1 < bx0 or by1 < by0:
        return

    ramp = _ramp(part)
    n = len(ramp)
    flat = not part.get('shade', True)
    light = _normalize3(part.get('light', [-0.45, -0.7, 0.55]))
    volume = float(part.get('volume', 0.9))
    markings = part.get('markings', [])
    eps = 0.6

    for y in range(by0, by1 + 1):
        for x in range(bx0, bx1 + 1):
            u, v = _apply(inv, x + 0.5, y + 0.5)
            inside, h0, edge = _sample(part, u, v)
            if not inside:
                continue
            if flat:
                col = ramp[n // 2]
            else:
                _, hx1, _ = _sample(part, u + eps, v)
                _, hx0, _ = _sample(part, u - eps, v)
                _, hy1, _ = _sample(part, u, v + eps)
                _, hy0, _ = _sample(part, u, v - eps)
                gx = (hx1 - hx0) / (2 * eps)
                gy = (hy1 - hy0) / (2 * eps)
                nx, ny, nz = _normalize3((-gx * volume, -gy * volume, 1.0))
                ndl = nx * light[0] + ny * light[1] + nz * light[2]
                lam = max(0.0, min(1.0, 0.5 + 0.5 * ndl))
                ao = max(0.0, min(1.0, edge / 1.6))
                val = lam * (0.46 + 0.54 * ao)
                idx = max(0, min(n - 1, int(round(val * (n - 1)))))
                col = ramp[idx]

            for mark in markings:
                mc = _marking_color(mark, u, v, part)
                if mc is not None:
                    op = float(mark.get('opacity', 1.0))
                    if op >= 1.0:
                        col = mc
                    else:
                        col = tuple(int(col[i] * (1 - op) + mc[i] * op) for i in range(4))
            p.buf[y, x] = np.array(col, dtype=np.uint8)


# ------------------------------------------------------------------- public
def render(spec, frame=None, frames=1):
    W, H = int(spec.get('size', [32, 32])[0]), int(spec.get('size', [32, 32])[1])
    p = Pix(W, H)
    parts = spec.get('parts', [])
    t = 0.0 if (frame is None or frames <= 1) else (2 * math.pi * frame / frames)
    mats = _transforms(parts, t)
    order = sorted(enumerate(parts), key=lambda it: (it[1].get('layer', 0), it[0]))
    for _, part in order:
        _render_part(p, mats[part['id']], part, W, H)
    if spec.get('outline', True):
        p.outline(c(spec.get('outline_color', '#1a1614')))
    return p


def render_frames(spec):
    idle = spec.get('idle')
    if not idle:
        return [render(spec)]
    frames = max(1, int(idle.get('frames', 6)))
    return [render(spec, i, frames) for i in range(frames)]


def save_frames(spec, out_dir, prefix):
    """Save frame_XX.png plus a horizontal sheet; return list of paths."""
    import os
    os.makedirs(out_dir, exist_ok=True)
    frames = render_frames(spec)
    paths = []
    for i, p in enumerate(frames):
        path = os.path.join(out_dir, '%s_%02d.png' % (prefix, i))
        p.save(path)
        paths.append(path)
    sheet = frames[0].w * len(frames), frames[0].h
    sh = Pix(sheet[0], sheet[1])
    for i, f in enumerate(frames):
        sh.blit(f, i * f.w, 0)
    sheet_path = os.path.join(out_dir, '%s_sheet.png' % prefix)
    sh.save(sheet_path)
    return paths, sheet_path


def save_sheet(frames, path):
    sh = Pix(frames[0].w * len(frames), frames[0].h)
    for i, f in enumerate(frames):
        sh.blit(f, i * f.w, 0)
    sh.save(path)
    return path
