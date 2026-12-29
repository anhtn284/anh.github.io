#! python 3
# -*- coding: utf-8 -*-
"""
XepSofa.py  –  Rhino 8 (Windows), Python 3

Xếp các bộ phận sofa tháo rời vào thùng carton một cách gọn nhất, trước khi đóng thùng.

Cách dùng
  1. Mỗi bộ phận là 1 group: khung, lưng ghế, tay trái, tay phải, từng đệm ngồi, đệm lưng, gối tay,
     chân sofa (mỗi chân 1 group hoặc gộp lại)...
  2. Chạy script, chọn tất cả các group cần đóng gói, Enter.
  3. Bảng hiện ra: kiểm tra loại bộ phận (script tự đoán theo tên group), loại đệm / % nén,
     hướng được phép đặt. Bấm "Xếp hàng".
  4. Script thử nhiều phương án, chọn phương án ít thùng nhất (mỗi thùng tổng 3 chiều phủ bì
     <= giới hạn), rồi thể tích nhỏ nhất. Bản sao các bộ phận (đệm đã nén) được xếp sẵn bên phải
     model gốc, mỗi thùng là 1 group "XEP SOFA – Thung n". Tuỳ chọn tự chạy TaoThungCarton.

Thuật toán
  - Mỗi bộ phận được "voxel hoá" (chia ô lập phương, mặc định 25 mm) theo hình thật,
    nên chỗ lõm (lòng khung lật ngửa, gầm khung, hõm tay ghế) được dùng để nhét đệm, gối, chân.
  - Bộ phận được thả từ trên xuống (như người đóng gói đặt tay), thử 24 hướng xoay,
    chọn vị trí thấp nhất, ít khe hở nhất.
  - Đệm: nén theo chiều dày (cách A: % theo loại đệm; cách C: số đo thực tế dày tự do / dày khi ép),
    tuỳ chọn bóp thêm theo chiều ngang.
"""
import itertools
import json
import math
import os
import random
import time
import unicodedata

try:
    import numpy as np
    from numpy.lib.stride_tricks import sliding_window_view
    HAVE_NP = True
except Exception:            # Rhino chưa cài numpy -> chạy bằng Python thuần (chậm hơn)
    HAVE_NP = False

try:
    import System
    import Rhino
    import Rhino.Geometry as rg
    import rhinoscriptsyntax as rs
    import scriptcontext as sc
    import Eto.Forms as forms
    import Eto.Drawing as drawing
    IN_RHINO = True
except ImportError:          # cho phép kiểm tra phần tính toán ngoài Rhino
    IN_RHINO = False

# =====================================================================
#  DỮ LIỆU CHUNG
# =====================================================================
ROLES = [
    ("frame",    "Khung dưới"),
    ("backrest", "Lưng ghế (khung)"),
    ("arm",      "Tay ghế"),
    ("seat",     "Đệm ngồi"),
    ("back",     "Đệm lưng"),
    ("pillow",   "Gối tay"),
    ("acc",      "Chân / phụ kiện"),
    ("other",    "Khác"),
]
ROLE_NAME = dict(ROLES)
ROLE_KEYS = [k for k, _ in ROLES]
CUSHIONS = ("seat", "back", "pillow")
# thứ tự xếp mặc định: cứng & to trước, đệm sau, phụ kiện cuối cùng (nhét khe)
ROLE_RANK = {"frame": 0, "backrest": 1, "arm": 2, "other": 3, "back": 4, "seat": 5, "pillow": 6, "acc": 9}

# Thư viện loại đệm. c = % nén chiều dày, s = % bóp ngang.
# Cách A: số mặc định.  Cách C: có t0 (dày tự do) & t1 (dày khi ép tay) đo thực tế.
DEFAULT_LIB = [
    {"name": "Không nén", "c": 0.0, "s": 0.0},
    {"name": "Đệm ngồi – mút + bông bọc", "c": 12.0, "s": 0.0},
    {"name": "Đệm lưng – bông / mút vụn", "c": 18.0, "s": 0.0},
    {"name": "Gối tay – bông", "c": 20.0, "s": 0.0},
]
ROLE_LIB = {"seat": 1, "back": 2, "pillow": 3}
MAX_C = 40.0                 # chặn % nén tối đa (không hút chân không)

DEFAULTS = {
    "limit": 2600.0, "t": 7.0, "cs": 5.0, "ct": 5.0,
    "res": 25.0, "budget": 20.0, "exact": True, "auto_carton": True,
}
RES_CHOICES = [15.0, 20.0, 25.0, 30.0, 40.0]
NEG = -(10 ** 6)


def strip_vn(s):
    s = (s or "").replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()


def guess_role(name):
    n = strip_vn(name)
    rules = [
        ("acc", ("chan", "leg", "phu kien", "oc vit", "tui")),
        ("seat", ("dem ngoi", "seat")),               # trước "goi" vì "ngoi" chứa "goi"
        ("back", ("dem lung", "dem tua", "back cushion", "cushion back")),
        ("pillow", ("goi", "pillow")),
        ("backrest", ("lung", "backrest", "back")),
        ("arm", ("tay", "arm")),
        ("frame", ("khung", "frame", "base", "than")),
        ("seat", ("dem", "cushion")),
    ]
    for role, keys in rules:
        for key in keys:
            if key in n:
                return role
    return "other"


def goods_limit(o):
    """Tổng 3 chiều tối đa của KHỐI HÀNG để thùng A1 phủ bì <= giới hạn.
    Phủ bì A1 = hàng + 2 khe hở mỗi chiều + bìa (2t, 2t, 4t)."""
    return o["limit"] - 8.0 * o["t"] - (4.0 * o["cs"] + 2.0 * o["ct"])


def lib_percent(entry):
    """% nén của 1 loại đệm (cách C nếu có số đo, ngược lại cách A)."""
    t0, t1 = entry.get("t0") or 0.0, entry.get("t1") or 0.0
    if t0 > 0 and 0 < t1 <= t0:
        return round(100.0 * (1.0 - t1 / t0), 1)
    return float(entry.get("c", 0.0))


# =====================================================================
#  XOAY 24 HƯỚNG
# =====================================================================
def _rotations():
    out = []
    for perm in itertools.permutations(range(3)):
        for sg in itertools.product((1, -1), repeat=3):
            m = [[0] * 3 for _ in range(3)]
            for a in range(3):
                m[a][perm[a]] = sg[a]
            det = (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
                   - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
                   + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))
            if det == 1:
                out.append((perm, sg))
    # hướng giữ nguyên lên trước (ưu tiên khi bằng điểm)
    out.sort(key=lambda r: (r[0] != (0, 1, 2), r[1] != (1, 1, 1), r[0][2] != 2 or r[1][2] != 1))
    return out


ROTS = _rotations()
UPRIGHT = [i for i, (p, s) in enumerate(ROTS) if p[2] == 2 and s[2] == 1]      # chỉ xoay quanh trục Z
FLAT_OR_UP = [i for i, (p, s) in enumerate(ROTS) if p[2] == 2]                 # đứng hoặc lật úp


def rot_dims(dims, rot):
    perm, _ = ROTS[rot]
    return tuple(dims[perm[a]] for a in range(3))


# =====================================================================
#  HÌNH VOXEL CỦA 1 BỘ PHẬN
#  columns: {(i, j): [(k0, k1), ...]}  ô (i,j,k) bị chiếm khi k0 <= k < k1
# =====================================================================
def box_columns(nx, ny, nz):
    return {(i, j): [(0, nz)] for i in range(nx) for j in range(ny)}


def columns_volume(cols):
    return sum(k1 - k0 for iv in cols.values() for k0, k1 in iv)


class Orient(object):
    """Một hướng đặt: kích thước ô, đáy (-bottom), đỉnh của từng cột."""
    __slots__ = ("rot", "dims", "nb", "topm", "area")

    def __init__(self, rot, dims, nb, topm, area):
        self.rot, self.dims, self.nb, self.topm, self.area = rot, dims, nb, topm, area


def _grid_np(cols, dims):
    g = np.zeros(dims, dtype=bool)
    for (i, j), iv in cols.items():
        for k0, k1 in iv:
            g[i, j, k0:k1] = True
    return g


def make_orients(cols, dims, allowed):
    """Các hướng khác nhau (bỏ hướng trùng hình)."""
    out, seen = [], set()
    if HAVE_NP:
        g0 = _grid_np(cols, dims)
        for rot in allowed:
            perm, sg = ROTS[rot]
            g = g0.transpose(perm)
            for a in range(3):
                if sg[a] < 0:
                    g = np.flip(g, a)
            pres = g.any(axis=2)
            nz = g.shape[2]
            bottom = g.argmax(axis=2)
            top = nz - g[:, :, ::-1].argmax(axis=2)
            nb = np.where(pres, -bottom, NEG).astype(np.int64)
            topm = np.where(pres, top, NEG).astype(np.int64)
            key = (g.shape, nb.tobytes(), topm.tobytes())
            if key in seen:
                continue
            seen.add(key)
            out.append(Orient(rot, tuple(g.shape), nb, topm, int(pres.sum())))
        return out
    # --- Python thuần
    cells = [(i, j, k) for (i, j), iv in cols.items() for k0, k1 in iv for k in range(k0, k1)]
    for rot in allowed:
        perm, sg = ROTS[rot]
        nd = rot_dims(dims, rot)
        bot, top = {}, {}
        for c in cells:
            q = [0, 0, 0]
            for a in range(3):
                v = c[perm[a]]
                q[a] = v if sg[a] > 0 else dims[perm[a]] - 1 - v
            key2 = (q[0], q[1])
            if key2 in bot:
                if q[2] < bot[key2]:
                    bot[key2] = q[2]
                if q[2] + 1 > top[key2]:
                    top[key2] = q[2] + 1
            else:
                bot[key2] = q[2]
                top[key2] = q[2] + 1
        nb = [[-bot[(i, j)] if (i, j) in bot else NEG for j in range(nd[1])] for i in range(nd[0])]
        topm = [[top[(i, j)] if (i, j) in top else NEG for j in range(nd[1])] for i in range(nd[0])]
        key = (nd, tuple(map(tuple, nb)), tuple(map(tuple, topm)))
        if key in seen:
            continue
        seen.add(key)
        out.append(Orient(rot, nd, nb, topm, len(bot)))
    return out


# =====================================================================
#  THẢ 1 BỘ PHẬN VÀO THÙNG (bản đồ độ cao)
# =====================================================================
def new_height(L, W):
    if HAVE_NP:
        return np.zeros((L, W), dtype=np.int64)
    return [[0] * W for _ in range(L)]


def best_place(H, o, hcap, cur_h, step=1):
    """Vị trí tốt nhất cho hướng o. Trả về (key, x, y, dz) hoặc None.
    key = (chiều cao thùng sau khi đặt, thể tích bị chiếm thêm dưới bản đồ, đỉnh bộ phận, x, y)."""
    nx, ny, nz = o.dims
    L, W = (H.shape if HAVE_NP else (len(H), len(H[0])))
    if nx > L or ny > W or nz > hcap:
        return None
    if HAVE_NP:
        win = sliding_window_view(H, (nx, ny))
        dz = (win + o.nb).max(axis=(2, 3))
        topz = dz + nz
        ok = topz <= hcap
        if not ok.any():
            return None
        newh = np.maximum(topz, cur_h)
        m = newh[ok].min()
        cx, cy = np.nonzero(ok & (newh == m))
        if len(cx) > 4000:                      # quá nhiều chỗ bằng nhau: lấy mẫu đều
            sel = np.linspace(0, len(cx) - 1, 4000).astype(int)
            cx, cy = cx[sel], cy[sel]
        w = win[cx, cy]
        d = dz[cx, cy]
        added = (np.maximum(w, d[:, None, None] + o.topm) - w).sum(axis=(1, 2))
        order = np.lexsort((cy, cx, topz[cx, cy], added))
        b = order[0]
        x, y = int(cx[b]), int(cy[b])
        return ((int(m), int(added[b]), int(topz[x, y]), x, y), x, y, int(dz[x, y]))
    # --- Python thuần (bước nhảy step để đỡ chậm)
    best = None
    xs = sorted(set(list(range(0, L - nx + 1, step)) + [L - nx]))
    ys = sorted(set(list(range(0, W - ny + 1, step)) + [W - ny]))
    nb, tm = o.nb, o.topm
    for x in xs:
        for y in ys:
            d = NEG
            for i in range(nx):
                v = max(map(int.__add__, H[x + i][y:y + ny], nb[i]))
                if v > d:
                    d = v
            tz = d + nz
            if tz > hcap:
                continue
            nh = max(tz, cur_h)
            if best is not None and nh > best[0][0]:
                continue
            added = 0
            for i in range(nx):
                row = H[x + i]
                for j in range(ny):
                    t = d + tm[i][j]
                    if t > row[y + j]:
                        added += t - row[y + j]
            key = (nh, added, tz, x, y)
            if best is None or key < best[0]:
                best = (key, x, y, d)
    return best


def do_place(H, o, x, y, dz):
    nx, ny, _ = o.dims
    if HAVE_NP:
        sub = H[x:x + nx, y:y + ny]
        np.maximum(sub, dz + o.topm, out=sub)
        return
    for i in range(nx):
        row, tm = H[x + i], o.topm[i]
        for j in range(ny):
            t = dz + tm[j]
            if t > row[y + j]:
                row[y + j] = t


# =====================================================================
#  XẾP 1 THÙNG / NHIỀU THÙNG
# =====================================================================
def pack_box(parts, L, W, hcap, step=1):
    H = new_height(L, W)
    cur_h, placed, left = 0, [], []
    for p in parts:
        best = None
        for o in p["orients"]:
            r = best_place(H, o, hcap, cur_h, step)
            if r is not None and (best is None or r[0] < best[0]):
                best = (r[0], o, r[1], r[2], r[3])
        if best is None:
            left.append(p)
            continue
        _, o, x, y, dz = best
        do_place(H, o, x, y, dz)
        cur_h = max(cur_h, dz + o.dims[2])
        placed.append({"part": p, "o": o, "x": x, "y": y, "z": dz})
    if not placed:
        return placed, left, (0, 0, 0)
    ux = max(q["x"] + q["o"].dims[0] for q in placed)
    uy = max(q["y"] + q["o"].dims[1] for q in placed)
    return placed, left, (ux, uy, cur_h)


def footprints(parts, smax, rnd=None, limit=18):
    """Các đáy thùng (L >= W, đơn vị ô) đáng thử: mặt của bộ phận to nhất, nới thêm 1 kích thước
    của bộ phận khác (xếp cạnh nhau)."""
    bv = lambda p: p["dims"][0] * p["dims"][1] * p["dims"][2]
    ranked = sorted(parts, key=lambda p: (-bv(p), -max(p["dims"])))
    big = ranked[0] if rnd is None else rnd.choice(ranked[:3])
    a, b, c = sorted(big["dims"], reverse=True)
    ext = {0}
    for p in parts:
        if p is big:
            continue
        ds = sorted(p["dims"])
        ext.update(ds[:2])
    ext = sorted(ext)
    cand = set()
    for (u, v, h) in ((a, b, c), (a, c, b), (b, c, a)):
        for e1 in ext:
            for e2 in ext:
                L, W = u + e1, v + e2
                if L < W:
                    L, W = W, L
                if L + W + h <= smax:
                    cand.add((L, W))
    cand = sorted(cand, key=lambda lw: (lw[0] * lw[1], lw))
    if len(cand) <= limit:
        return cand
    if rnd is None:                          # rải đều từ nhỏ tới lớn
        idx = sorted(set(int(round(i * (len(cand) - 1) / (limit - 1))) for i in range(limit)))
        return [cand[i] for i in idx]
    keep = [cand[0], cand[-1]]
    return keep + rnd.sample(cand[1:-1], limit - 2)


def is_over(p, smax):
    return sum(p["dims"]) > smax


def greedy_boxes(order, smax, rnd=None, step=1, fp_limit=18):
    remaining, boxes = list(order), []
    # 1) bộ phận quá khổ (tổng 3 chiều > giới hạn ở mọi hướng): mỗi cái 1 thùng ôm sát nó,
    #    vẫn tận dụng lòng/gầm của nó để nhét đồ khác (không làm thùng to thêm)
    for big in [p for p in order if is_over(p, smax)]:
        if big not in remaining:
            continue
        rest = [p for p in remaining if p is not big]
        best = None
        for o in big["orients"]:
            L, W, Hh = o.dims
            only = dict(big)
            only["orients"] = [o]
            placed, left, used = pack_box([only] + rest, L, W, Hh, step)
            if not placed or placed[0]["part"] is not only:
                continue
            placed[0]["part"] = big
            pv = sum(q["part"]["vol"] for q in placed)
            score = (-pv, Hh, o.rot)
            if best is None or score < best[0]:
                best = (score, placed, left, (L, W, Hh))
        if best is None:
            continue
        _, placed, left, used = best
        boxes.append({"placed": placed, "dims": used, "over": True})
        remaining = [p for p in left if p is not big]
    while remaining:
        best = None
        for L, W in footprints(remaining, smax, rnd, fp_limit):
            placed, left, used = pack_box(remaining, L, W, smax - L - W, step)
            if not placed:
                continue
            pv = sum(q["part"]["vol"] for q in placed)
            score = (-pv, used[0] * used[1] * used[2])
            if best is None or score < best[0]:
                best = (score, placed, left, used)
        if best is None:                         # không bộ phận nào vừa: thùng quá khổ riêng
            p = remaining.pop(0)
            o = p["orients"][0]
            boxes.append({"placed": [{"part": p, "o": o, "x": 0, "y": 0, "z": 0}], "dims": o.dims, "over": True})
            continue
        _, placed, left, used = best
        boxes.append({"placed": placed, "dims": used, "over": False})
        remaining = left
    return boxes


def solution_score(boxes):
    over = sum(1 for b in boxes if b["over"])
    vol = sum(b["dims"][0] * b["dims"][1] * b["dims"][2] for b in boxes)
    return (over, len(boxes), vol)


def base_orders(parts):
    by_role = sorted(parts, key=lambda p: (ROLE_RANK.get(p["role"], 3), -p["vol"]))
    by_vol = sorted(parts, key=lambda p: (p["role"] == "acc", -p["vol"]))
    by_dim = sorted(parts, key=lambda p: (p["role"] == "acc", -max(p["dims"]), -p["vol"]))
    by_area = sorted(parts, key=lambda p: (p["role"] == "acc", -sorted(p["dims"])[1] * sorted(p["dims"])[2]))
    out, seen = [], set()
    for od in (by_role, by_vol, by_dim, by_area):
        key = tuple(id(p) for p in od)
        if key not in seen:
            seen.add(key)
            out.append(od)
    return out


def perturb(order, rnd):
    od = list(order)
    n = len([p for p in od if p["role"] != "acc"])       # phụ kiện luôn cuối
    if n < 2:
        return od
    for _ in range(rnd.randint(1, 3)):
        i, j = rnd.randrange(n), rnd.randrange(n)
        od[i], od[j] = od[j], od[i]
    return od


def solve(parts, smax, budget=20.0, progress=None, seed=1):
    """parts: [{"name","role","dims","vol","orients"}] (đơn vị ô). smax: tổng 3 chiều tối đa (ô).
    Trả về (boxes, số phương án đã thử)."""
    rnd = random.Random(seed)
    step = 1 if HAVE_NP else 2
    t0 = time.time()
    best, best_order, tried = None, None, 0
    orders = base_orders(parts)
    while True:
        if tried < len(orders):
            od, r = orders[tried], None
        else:
            od, r = perturb(best_order, rnd), rnd
        boxes = greedy_boxes(od, smax, r, step)
        tried += 1
        if best is None or solution_score(boxes) < solution_score(best):
            best, best_order = boxes, od
        if tried >= len(orders) and time.time() - t0 > budget:
            break
        if progress and progress(tried, best, time.time() - t0):
            break
    return best, tried


def soft_fit(size, f, r, soft, thin):
    """Kích thước sau nén -> số ô. Đệm (soft): nếu chỉ thừa chút ít so với ô dưới thì bóp thêm cho vừa
    (tối đa 35% cạnh ô và tổng nén không quá MAX_C). Trả về (f mới, số ô)."""
    f = list(f)
    n = [0, 0, 0]
    for a in range(3):
        s = size[a] * f[a]
        n[a] = max(1, int(math.ceil(s / r - 1e-6)))
        if soft and n[a] > 1:
            over = s - (n[a] - 1) * r
            f2 = (n[a] - 1) * r / size[a] if size[a] > 0 else f[a]
            if 0 < over <= 0.35 * r and (1.0 - f2) * 100.0 <= MAX_C + 1e-9:
                f[a] = f2
                n[a] -= 1
    return f, n


def runs(ks):
    """{k...} -> [(k0, k1)...]"""
    out = []
    for k in sorted(ks):
        if out and out[-1][1] == k:
            out[-1] = (out[-1][0], k + 1)
        else:
            out.append((k, k + 1))
    return out


def jacobi_eig(m):
    """Vector riêng của ma trận đối xứng 3x3 (cột của V)."""
    a = [row[:] for row in m]
    v = [[1.0 if i == j else 0.0 for j in range(3)] for i in range(3)]
    for _ in range(50):
        p, q = max(((0, 1), (0, 2), (1, 2)), key=lambda t: abs(a[t[0]][t[1]]))
        if abs(a[p][q]) < 1e-12:
            break
        th = 0.5 * math.atan2(2 * a[p][q], a[q][q] - a[p][p])
        c, s = math.cos(th), math.sin(th)
        for k in range(3):
            akp, akq = a[k][p], a[k][q]
            a[k][p], a[k][q] = c * akp - s * akq, s * akp + c * akq
        for k in range(3):
            apk, aqk = a[p][k], a[q][k]
            a[p][k], a[q][k] = c * apk - s * aqk, s * apk + c * aqk
        for k in range(3):
            vkp, vkq = v[k][p], v[k][q]
            v[k][p], v[k][q] = c * vkp - s * vkq, s * vkp + c * vkq
    vals = [a[i][i] for i in range(3)]
    order = sorted(range(3), key=lambda i: -vals[i])
    return [[v[r][i] for r in range(3)] for i in order]       # các trục, lớn -> nhỏ


# =====================================================================
#  PHẦN RHINO
# =====================================================================
if IN_RHINO:
    import importlib.util
    try:
        from urllib.parse import unquote, urlparse
    except ImportError:
        unquote = urlparse = None

    LIB_PATH = os.path.join(os.path.expanduser("~"), "XepSofa_loai_dem.json")
    TAG = "xepsofa"

    def unit_k():
        return Rhino.RhinoMath.UnitScale(Rhino.UnitSystem.Millimeters, sc.doc.ModelUnitSystem)

    # ---------------- thư viện loại đệm (lưu ra file, dùng lại lần sau) ----------------
    def load_store():
        st = {"lib": [dict(e) for e in DEFAULT_LIB], "carton_path": "", "opts": {}}
        try:
            with open(LIB_PATH, "r", encoding="utf-8") as fh:
                data = json.load(fh)
            names = set(e["name"] for e in st["lib"])
            for e in data.get("lib", []):
                if e.get("name") and e["name"] not in names:
                    st["lib"].append(e)
                    names.add(e["name"])
            st["carton_path"] = data.get("carton_path", "")
            st["opts"] = data.get("opts", {})
        except Exception:
            pass
        return st

    def save_store(st):
        try:
            with open(LIB_PATH, "w", encoding="utf-8") as fh:
                json.dump(st, fh, ensure_ascii=False, indent=1)
        except Exception as ex:
            print("Không lưu được thư viện loại đệm:", ex)

    # ---------------- lấy bộ phận từ vùng chọn ----------------
    def collect_parts(ids):
        idset = set(str(i) for i in ids)
        groups = {}
        for i in ids:
            for g in (rs.ObjectGroups(i) or []):
                if g not in groups:
                    groups[g] = set(str(x) for x in (rs.ObjectsByGroup(g) or []))
        parts, used = [], set()
        for i in ids:
            si = str(i)
            if si in used:
                continue
            gs = [g for g in (rs.ObjectGroups(i) or []) if not idset.issubset(groups[g]) or len(ids) == 1]
            if gs:
                g = max(gs, key=lambda x: len(groups[x]))
                mem = [x for x in ids if str(x) in groups[g] and str(x) not in used]
                name = g
            else:
                mem, name = [i], (rs.ObjectName(i) or "Bộ phận %d" % (len(parts) + 1))
            for x in mem:
                used.add(str(x))
            saved = {}
            for x in mem:
                txt = rs.GetUserText(x, TAG)
                if txt:
                    try:
                        saved = json.loads(txt)
                        break
                    except Exception:
                        pass
            role = saved.get("role") or guess_role(name)
            parts.append({"name": name, "ids": mem, "role": role if role in ROLE_NAME else "other",
                          "lib": saved.get("lib"), "c": saved.get("c"), "s": saved.get("s"),
                          "orient": saved.get("orient", 0)})
        return parts

    # ---------------- lưới (mesh) của bộ phận ----------------
    def geo_mesh(geo, xf):
        m = None
        if isinstance(geo, rg.Extrusion):
            geo = geo.ToBrep(True)
        if isinstance(geo, rg.Brep):
            ms = rg.Mesh.CreateFromBrep(geo, rg.MeshingParameters.FastRenderMesh)
            if ms:
                m = rg.Mesh()
                for x in ms:
                    m.Append(x)
        elif isinstance(geo, rg.SubD):
            m = rg.Mesh.CreateFromSubD(geo, 2)
        elif isinstance(geo, rg.Mesh):
            m = geo.DuplicateMesh()
        if m is None or m.Vertices.Count == 0:
            return None
        m.Transform(xf)
        return m

    def object_meshes(ob, xf=None):
        xf = rg.Transform.Identity if xf is None else xf
        out = []
        if isinstance(ob, Rhino.DocObjects.InstanceObject):
            x2 = xf * ob.InstanceXform
            for sub in ob.InstanceDefinition.GetObjects():
                out += object_meshes(sub, x2)
            return out
        m = geo_mesh(ob.Geometry, xf)
        if m is not None:
            out.append(m)
        return out

    def part_mesh(part):
        m = rg.Mesh()
        for i in part["ids"]:
            ob = sc.doc.Objects.FindId(i)
            if ob is None:
                continue
            for x in object_meshes(ob):
                m.Append(x)
        return m if m.Vertices.Count else None

    def _bbox_after(mesh, xf):
        c = mesh.DuplicateMesh()
        c.Transform(xf)
        return c.GetBoundingBox(True)

    def align_xform(mesh):
        """Biến đổi đưa bộ phận về hệ trục riêng (bộ phận nghiêng -> thẳng, góc min về gốc).
        So hộp bao theo World và theo trục chính (PCA), lấy hộp nhỏ hơn."""
        cands = [rg.Transform.Identity]
        pts = [mesh.Vertices[i] for i in range(mesh.Vertices.Count)]
        n = float(len(pts))
        cx = sum(p.X for p in pts) / n
        cy = sum(p.Y for p in pts) / n
        cz = sum(p.Z for p in pts) / n
        cov = [[0.0] * 3 for _ in range(3)]
        for p in pts:
            d = (p.X - cx, p.Y - cy, p.Z - cz)
            for a in range(3):
                for b in range(3):
                    cov[a][b] += d[a] * d[b]
        try:
            ax = jacobi_eig(cov)
            # giữ trục gần với World nhất để bộ phận ít bị "lật" vô cớ
            world = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]
            used, pick = set(), [None] * 3
            for w in range(3):
                best = max((i for i in range(3) if i not in used),
                           key=lambda i: abs(sum(ax[i][q] * world[w][q] for q in range(3))))
                used.add(best)
                sgn = 1.0 if sum(ax[best][q] * world[w][q] for q in range(3)) >= 0 else -1.0
                pick[w] = rg.Vector3d(ax[best][0] * sgn, ax[best][1] * sgn, ax[best][2] * sgn)
            pl = rg.Plane(rg.Point3d(cx, cy, cz), pick[0], pick[1])
            cands.append(rg.Transform.PlaneToPlane(pl, rg.Plane.WorldXY))
        except Exception:
            pass
        best = None
        for i, xf in enumerate(cands):
            bb = _bbox_after(mesh, xf)
            v = bb.Diagonal.X * bb.Diagonal.Y * bb.Diagonal.Z
            if i > 0 and best is not None and v > 0.97 * best[0]:
                continue                           # lệch không đáng kể -> giữ theo World
            best = (v, xf, bb)
        _, xf, bb = best
        xf = rg.Transform.Translation(-bb.Min.X, -bb.Min.Y, -bb.Min.Z) * xf
        return xf, (bb.Diagonal.X, bb.Diagonal.Y, bb.Diagonal.Z)

    def voxelize(mesh, n, r, exact, label=""):
        nx, ny, nz = n
        if not exact:
            return box_columns(nx, ny, nz)
        cols = {}
        I = rg.Intersect.Intersection
        zlo, zhi = -r, (nz + 1) * r
        tol = 1e-3 * r
        for i in range(nx):
            if i % 10 == 0:
                Rhino.RhinoApp.SetCommandPrompt("Đang dựng voxel %s: %d%%" % (label, 100 * i // nx))
                Rhino.RhinoApp.Wait()
                if sc.escape_test(False):
                    raise KeyboardInterrupt()
            for j in range(ny):
                occ = set()
                for fx, fy in ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)):
                    x, y = (i + fx) * r, (j + fy) * r
                    res = I.MeshLine(mesh, rg.Line(x, y, zlo, x, y, zhi))
                    if isinstance(res, tuple):
                        res = res[0]
                    if not res:
                        continue
                    zs = []
                    for z in sorted(p.Z for p in res):
                        if not zs or z - zs[-1] > tol:
                            zs.append(z)
                    if len(zs) % 2 == 0:
                        ivs = [(zs[q], zs[q + 1]) for q in range(0, len(zs), 2)]
                    else:
                        ivs = [(zs[0], zs[-1])]
                    for z0, z1 in ivs:
                        if z1 - z0 < 0.02 * r:
                            continue
                        k0 = max(0, int(math.floor(z0 / r + 0.02)))
                        k1 = min(nz, int(math.ceil(z1 / r - 0.02)))
                        occ.update(range(k0, k1))
                if occ:
                    cols[(i, j)] = runs(occ)
        if not cols:                                # lưới hở / lỗi -> coi như khối đặc
            return box_columns(nx, ny, nz)
        return cols

    ORIENT_OPTS = ["Mọi hướng", "Đứng hoặc lật úp", "Giữ chiều đứng"]

    def prepare(part, o, k):
        """Nén đệm + voxel hoá. Thêm vào part: xf_local, dims, vol, orients, size_mm, comp."""
        mesh = part_mesh(part)
        if mesh is None:
            raise ValueError("Bộ phận '%s' không có hình khối (brep/mesh/SubD/block)." % part["name"])
        A, size = align_xform(mesh)
        size_mm = [v / k for v in size]
        soft = part["role"] in CUSHIONS
        thin = min(range(3), key=lambda a: size[a])
        c = min(max(part.get("c") or 0.0, 0.0), MAX_C) / 100.0
        s = min(max(part.get("s") or 0.0, 0.0), MAX_C) / 100.0
        f = [(1.0 - c) if a == thin else (1.0 - s) for a in range(3)]
        r = o["res"]
        f, n = soft_fit(size_mm, f, r, soft, thin)
        S = rg.Transform.Scale(rg.Plane.WorldXY, f[0], f[1], f[2])
        m2 = mesh.DuplicateMesh()
        m2.Transform(rg.Transform.Scale(rg.Point3d.Origin, 1.0 / k) * S * A)   # hệ riêng, mm
        cols = voxelize(m2, n, r, o["exact"], part["name"])
        allowed = [range(24), FLAT_OR_UP, UPRIGHT][part.get("orient", 0) or 0]
        part.update({"xf_local": S * A, "dims": tuple(n), "vol": columns_volume(cols),
                     "orients": make_orients(cols, tuple(n), list(allowed)),
                     "size_mm": size_mm, "f": f, "thin": thin})

    # ---------------- đặt bản sao vào chỗ ----------------
    def place_xform(q, r_m, origin):
        part, o = q["part"], q["o"]
        perm, sg = ROTS[o.rot]
        n = part["dims"]
        cols = []
        for b in range(3):
            v = [0.0, 0.0, 0.0]
            for a in range(3):
                if perm[a] == b:
                    v[a] = float(sg[a])
            cols.append(rg.Vector3d(v[0], v[1], v[2]))
        T = [n[perm[a]] * r_m if sg[a] < 0 else 0.0 for a in range(3)]
        rot = rg.Transform.PlaneToPlane(rg.Plane.WorldXY, rg.Plane(rg.Point3d(T[0], T[1], T[2]), cols[0], cols[1]))
        mv = rg.Transform.Translation(origin.X + q["x"] * r_m, origin.Y + q["y"] * r_m, origin.Z + q["z"] * r_m)
        return mv * rot * part["xf_local"]

    def copy_part(part, xf, box_no):
        out = []
        for i in part["ids"]:
            ob = sc.doc.Objects.FindId(i)
            if ob is None:
                continue
            attr = ob.Attributes.Duplicate()
            attr.RemoveFromAllGroups()
            attr.SetUserString(TAG + "_copy", "%s|thung %d" % (part["name"], box_no))
            attr.SetUserString(TAG, "")
            new = sc.doc.Objects.Transform(i, xf, False)
            if new != System.Guid.Empty:
                sc.doc.Objects.ModifyAttributes(new, attr, True)
            else:                                   # vd. extrusion không bóp lệch được -> chuyển brep
                geo = ob.Geometry.Duplicate()
                if isinstance(geo, rg.Extrusion):
                    geo = geo.ToBrep(True)
                if geo is None or not geo.Transform(xf):
                    print("  ! Không sao chép được 1 đối tượng của", part["name"])
                    continue
                new = sc.doc.Objects.Add(geo, attr)
            if new != System.Guid.Empty:
                out.append(new)
        return out

    def new_group(base):
        n, nm = 1, base
        while sc.doc.Groups.FindName(nm) is not None:
            n += 1
            nm = "%s (%d)" % (base, n)
        return rs.AddGroup(nm)

    def ensure_layer(path, color):
        idx = sc.doc.Layers.FindByFullPath(path, -1)
        if idx >= 0:
            return idx
        parent = None
        for name in path.split("::"):
            full = name if parent is None else parent + "::" + name
            idx = sc.doc.Layers.FindByFullPath(full, -1)
            if idx < 0:
                ly = Rhino.DocObjects.Layer()
                ly.Name = name
                ly.Color = color
                if parent is not None:
                    ly.ParentLayerId = sc.doc.Layers.FindIndex(sc.doc.Layers.FindByFullPath(parent, -1)).Id
                idx = sc.doc.Layers.Add(ly)
            parent = full
        return idx

    def add_text(s, pt, h, layer):
        te = rg.TextEntity.Create(s, rg.Plane(pt, rg.Vector3d.ZAxis), sc.doc.DimStyles.Current, False, 0, 0)
        te.TextHeight = h
        attr = Rhino.DocObjects.ObjectAttributes()
        attr.LayerIndex = layer
        return sc.doc.Objects.AddText(te, attr)

    # ---------------- Eto: tiện ích ----------------
    def _label(text, bold=False, width=None):
        l = forms.Label()
        l.Text = text
        if bold:
            try:
                l.Font = drawing.Fonts.Sans(l.Font.Size, drawing.FontStyle.Bold)
            except Exception:
                pass
        if width:
            l.Width = width
            l.Wrap = forms.WrapMode.Word
        return l

    def _check(text, val):
        c = forms.CheckBox()
        c.Text = text
        c.Checked = bool(val)
        return c

    def _dropdown(items, idx, width=None):
        d = forms.DropDown()
        for it in items:
            d.Items.Add(it)
        d.SelectedIndex = max(0, min(idx, len(items) - 1))
        if width:
            d.Width = width
        return d

    def _stepper(val, mn, mx, dec=0, inc=1.0, width=70):
        s = forms.NumericStepper()
        s.MinValue, s.MaxValue, s.DecimalPlaces, s.Increment = mn, mx, dec, inc
        s.Value = float(val)
        s.Width = width
        return s

    def _row(*items, **kw):
        st = forms.StackLayout()
        st.Orientation = forms.Orientation.Horizontal
        st.VerticalContentAlignment = forms.VerticalAlignment.Center
        st.Spacing = kw.get("spacing", 6)
        for it in items:
            if isinstance(it, str):
                it = _label(it, width=kw.get("key", 170))
            st.Items.Add(forms.StackLayoutItem(it))
        return st

    def _col(items, pad=6, stretch=False):
        st = forms.StackLayout()
        st.Orientation = forms.Orientation.Vertical
        st.HorizontalContentAlignment = forms.HorizontalAlignment.Stretch if stretch else forms.HorizontalAlignment.Left
        st.Spacing = 4
        st.Padding = drawing.Padding(pad)
        for it in items:
            st.Items.Add(forms.StackLayoutItem(it))
        return st

    def _group(title, content):
        g = forms.GroupBox()
        g.Text = title
        g.Content = content
        return g

    def measure_dialog(owner):
        """Cách C: nhập số đo thực tế -> 1 loại đệm mới."""
        d = forms.Dialog()
        d.Title = "Thêm loại đệm từ số đo thực tế"
        tb_n = forms.TextBox(); tb_n.Width = 260
        tb_p = forms.TextBox(); tb_p.Width = 260
        st0 = _stepper(150, 1, 2000, 0, 1)
        st1 = _stepper(130, 1, 2000, 0, 1)
        lb = _label("", width=380)
        ok = [False]
        bt_ok = forms.Button(); bt_ok.Text = "Thêm"
        bt_no = forms.Button(); bt_no.Text = "Huỷ"

        def upd(*_):
            t0, t1 = st0.Value, st1.Value
            if t1 > t0:
                lb.Text = "Dày khi ép phải nhỏ hơn dày tự do."
                lb.TextColor = drawing.Colors.DarkRed
            else:
                lb.Text = "→ Nén chiều dày: %.1f %%" % (100.0 * (1 - t1 / t0))
                lb.TextColor = drawing.Colors.DarkGreen
            bt_ok.Enabled = bool(tb_n.Text.strip()) and t1 <= t0

        def on_ok(*_):
            ok[0] = True
            d.Close()
        for c in (st0, st1):
            c.ValueChanged += upd
        tb_n.TextChanged += upd
        bt_ok.Click += on_ok
        bt_no.Click += lambda *_: d.Close()
        d.Content = _col([
            _label("Đặt đệm lên mặt phẳng, phủ tấm ván, ép tay như khi đóng thùng (hoặc đặt tải cố định, "
                   "vd. 20 kg) rồi đo độ dày còn lại.", width=380),
            _row("Tên loại đệm:", tb_n, key=130),
            _row("Thành phần:", tb_p, key=130),
            _label("   (vd. mút D30 100 + bông 2 lớp 20)"),
            _row("Dày tự do (mm):", st0, key=130),
            _row("Dày khi ép (mm):", st1, key=130),
            lb,
            _row(bt_ok, bt_no),
        ], pad=10)
        d.DefaultButton = bt_ok
        d.AbortButton = bt_no
        upd()
        d.ShowModal(owner)
        if not ok[0]:
            return None
        e = {"name": tb_n.Text.strip(), "parts": tb_p.Text.strip(), "t0": st0.Value, "t1": st1.Value, "s": 0.0}
        e["c"] = lib_percent(e)
        return e

    # ---------------- bảng thiết lập ----------------
    def show_dialog(parts, o, store):
        lib = store["lib"]
        dlg = forms.Dialog()
        dlg.Title = "Xếp sofa vào thùng"
        dlg.Resizable = True
        ok = [False]
        lib_names = lambda: ["%s  (%.0f%%)" % (e["name"], lib_percent(e)) for e in lib]

        rows, ctl = [], []
        rows.append(_row(_label("Bộ phận (group)", True, 150), _label("Loại", True, 125),
                         _label("Loại đệm (% nén dày)", True, 225), _label("Nén dày %", True, 64),
                         _label("Bóp ngang %", True, 70), _label("Hướng đặt", True, 130)))
        for p in parts:
            soft = p["role"] in CUSHIONS
            li = p["lib"] if isinstance(p.get("lib"), int) and 0 <= p["lib"] < len(lib) else (ROLE_LIB.get(p["role"], 0))
            c = p["c"] if p.get("c") is not None else (lib_percent(lib[li]) if soft else 0.0)
            s_ = p["s"] if p.get("s") is not None else (lib[li].get("s", 0.0) if soft else 0.0)
            lb = _label(p["name"], width=150)
            dd_r = _dropdown([ROLE_NAME[k_] for k_ in ROLE_KEYS], ROLE_KEYS.index(p["role"]), 125)
            dd_l = _dropdown(lib_names(), li, 225)
            st_c = _stepper(c, 0, MAX_C, 1, 1, 64)
            st_s = _stepper(s_, 0, 15, 1, 1, 70)
            dd_o = _dropdown(ORIENT_OPTS, p.get("orient", 0) or 0, 130)
            row_c = {"p": p, "r": dd_r, "l": dd_l, "c": st_c, "s": st_s, "o": dd_o}

            def on_role(sender, e, rc=row_c):
                role = ROLE_KEYS[max(0, rc["r"].SelectedIndex)]
                rc["l"].SelectedIndex = ROLE_LIB.get(role, 0)

            def on_lib(sender, e, rc=row_c):
                i = rc["l"].SelectedIndex
                if 0 <= i < len(lib):
                    rc["c"].Value = min(lib_percent(lib[i]), MAX_C)
                    rc["s"].Value = float(lib[i].get("s", 0.0))
            dd_r.SelectedIndexChanged += on_role
            dd_l.SelectedIndexChanged += on_lib
            ctl.append(row_c)
            rows.append(_row(lb, dd_r, dd_l, st_c, st_s, dd_o))

        sc_parts = forms.Scrollable()
        sc_parts.ExpandContentHeight = False
        sc_parts.Content = _col(rows)
        sc_parts.Height = min(330, 40 + 32 * len(parts))

        bt_meas = forms.Button(); bt_meas.Text = "Thêm loại đệm từ số đo thực tế..."
        lb_lib = _label("Cách A: % nén mặc định theo loại đệm.  Cách C: nhập số đo dày tự do / dày khi ép tay. "
                        "Thư viện lưu tại: " + LIB_PATH, width=620)

        st_lim = _stepper(o["limit"], 500, 10000, 0, 10)
        st_t = _stepper(o["t"], 0.5, 30, 1, 0.5)
        st_cs = _stepper(o["cs"], 0, 100)
        st_ct = _stepper(o["ct"], 0, 100)
        lb_lim = _label("", True, 420)
        res_i = RES_CHOICES.index(o["res"]) if o["res"] in RES_CHOICES else 1
        dd_res = _dropdown(["%g mm" % v for v in RES_CHOICES], res_i, 110)
        st_bud = _stepper(o["budget"], 3, 600, 0, 5)
        cb_ex = _check("Nhét vào chỗ lõm (xét hình thật của bộ phận – chậm hơn)", o["exact"])
        cb_auto = _check("Tự chạy TaoThungCarton cho từng thùng sau khi xếp", o["auto_carton"])
        lb_np = _label("" if HAVE_NP else "Chưa có numpy: script vẫn chạy nhưng chậm. Thêm dòng  # r: numpy  "
                       "vào đầu file (cần mạng lần đầu) để chạy nhanh hơn nhiều.", width=620)
        lb_np.TextColor = drawing.Colors.DarkRed

        def upd(*_):
            o2 = {"limit": st_lim.Value, "t": st_t.Value, "cs": st_cs.Value, "ct": st_ct.Value}
            lb_lim.Text = "→ Tổng 3 chiều khối hàng tối đa: %d mm" % round(goods_limit(o2))

        def on_meas(*_):
            e = measure_dialog(dlg)
            if e is None:
                return
            lib.append(e)
            save_store(store)
            names = lib_names()
            for rc in ctl:
                i = rc["l"].SelectedIndex
                rc["l"].Items.Clear()
                for nm in names:
                    rc["l"].Items.Add(nm)
                rc["l"].SelectedIndex = i

        for c in (st_lim, st_t, st_cs, st_ct):
            c.ValueChanged += upd
        bt_meas.Click += on_meas

        bt_ok = forms.Button(); bt_ok.Text = "Xếp hàng"
        bt_no = forms.Button(); bt_no.Text = "Huỷ"

        def on_ok(*_):
            for rc in ctl:
                p = rc["p"]
                p["role"] = ROLE_KEYS[max(0, rc["r"].SelectedIndex)]
                p["lib"] = rc["l"].SelectedIndex
                p["c"], p["s"] = rc["c"].Value, rc["s"].Value
                p["orient"] = max(0, rc["o"].SelectedIndex)
            o.update({"limit": st_lim.Value, "t": st_t.Value, "cs": st_cs.Value, "ct": st_ct.Value,
                      "res": RES_CHOICES[max(0, dd_res.SelectedIndex)], "budget": st_bud.Value,
                      "exact": bool(cb_ex.Checked), "auto_carton": bool(cb_auto.Checked)})
            ok[0] = True
            dlg.Close()
        bt_ok.Click += on_ok
        bt_no.Click += lambda *_: dlg.Close()

        content = _col([
            _group("Bộ phận", _col([sc_parts, _row(bt_meas), lb_lib], stretch=False)),
            _group("Giới hạn thùng (A1)", _col([
                _row("Tổng 3 chiều phủ bì ≤ (mm):", st_lim),
                _row("Độ dày bìa (mm):", st_t),
                _row("Khe hở bên / trên-dưới (mm):", st_cs, st_ct),
                lb_lim])),
            _group("Tính toán", _col([
                _row("Cỡ ô voxel:", dd_res, _label("(nhỏ = sát hơn nhưng chậm hơn)")),
                _row("Thời gian thử tối đa (giây):", st_bud),
                cb_ex, cb_auto, lb_np])),
            _row(bt_ok, bt_no),
        ], pad=10, stretch=True)
        scroll = forms.Scrollable()
        scroll.ExpandContentHeight = False
        scroll.Content = content
        dlg.Content = scroll
        dlg.ClientSize = drawing.Size(900, 700)
        dlg.MinimumSize = drawing.Size(640, 420)
        dlg.DefaultButton = bt_ok
        dlg.AbortButton = bt_no
        upd()
        dlg.ShowModal(Rhino.UI.RhinoEtoApp.MainWindow)
        return ok[0]

    # ---------------- gọi TaoThungCarton ----------------
    def carton_module(store):
        here = globals().get("__file__") or ""
        if here.startswith("file:") and urlparse is not None:
            here = unquote(urlparse(here).path)
            if len(here) > 2 and here[0] == "/" and here[2] == ":":
                here = here[1:]
        cands = [os.path.join(os.path.dirname(here), "TaoThungCarton.py") if here else "",
                 store.get("carton_path", "")]
        path = next((c for c in cands if c and os.path.isfile(c)), None)
        if path is None:
            path = rs.OpenFileName("Chọn file TaoThungCarton.py", "Python (*.py)|*.py||")
            if not path:
                return None
        store["carton_path"] = path
        spec = importlib.util.spec_from_file_location("TaoThungCarton_xs", path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod

    def run_carton(box_ids, o, store):
        try:
            mod = carton_module(store)
        except Exception as ex:
            print("Không nạp được TaoThungCarton.py:", ex)
            return
        if mod is None:
            return
        last = dict(sc.sticky.get("TaoThungCarton_last") or {})
        last.update({"category": "Sofa tháo rời", "kind": "A1", "t": o["t"], "cs": o["cs"], "ct": o["ct"],
                     "use_inserts": False, "limit": o["limit"]})
        last["board"] = {3.0: "3 lớp", 7.0: "5 lớp", 10.0: "7 lớp"}.get(o["t"], "Tuỳ chỉnh")
        sc.sticky["TaoThungCarton_last"] = last
        for n, ids in enumerate(box_ids, 1):
            print("Tạo thùng cho khối hàng %d / %d ..." % (n, len(box_ids)))
            mod.create(ids)

    # =================================================================
    def main():
        k = unit_k()
        ids = rs.GetObjects("Chọn các bộ phận sofa (mỗi bộ phận 1 group), Enter", preselect=True, select=False,
                            group=True)
        if not ids:
            return
        parts = collect_parts(ids)
        if not parts:
            return
        store = load_store()
        o = dict(DEFAULTS)
        o.update({kk: v for kk, v in (store.get("opts") or {}).items() if kk in DEFAULTS})
        if not show_dialog(parts, o, store):
            return
        store["opts"] = {kk: o[kk] for kk in DEFAULTS}
        save_store(store)
        for p in parts:                               # nhớ thiết lập trên đối tượng cho lần sau
            txt = json.dumps({"role": p["role"], "lib": p["lib"], "c": p["c"], "s": p["s"], "orient": p["orient"]})
            for i in p["ids"]:
                rs.SetUserText(i, TAG, txt)

        r = o["res"]
        smax = int(math.floor(goods_limit(o) / r + 1e-9))
        bb = rs.BoundingBox([i for p in parts for i in p["ids"]])
        try:
            for n, p in enumerate(parts, 1):
                Rhino.RhinoApp.SetCommandPrompt("Chuẩn bị bộ phận %d/%d: %s" % (n, len(parts), p["name"]))
                prepare(p, o, k)
        except KeyboardInterrupt:
            print("Đã dừng.")
            return
        except Exception as ex:
            print("Lỗi:", ex)
            return

        def progress(tried, best, el):
            if tried % 2 == 0:
                Rhino.RhinoApp.SetCommandPrompt("Đang thử phương án %d (%.0f/%.0f s) – tốt nhất: %d thùng. Esc để dừng"
                                                % (tried, el, o["budget"], len(best)))
                Rhino.RhinoApp.Wait()
            return sc.escape_test(False)

        boxes, tried = solve(parts, smax, o["budget"], progress)
        Rhino.RhinoApp.SetCommandPrompt("Command")

        # ----- đặt kết quả
        r_m = r * k
        gap = 1500.0 * k
        x0 = bb[1].X + gap
        layer_note = ensure_layer("Xep sofa::Ghi chu", System.Drawing.Color.Black)
        undo = sc.doc.BeginUndoRecord("Xep sofa")
        sc.doc.Views.RedrawEnabled = False
        box_ids, lines = [], []
        try:
            for bno, b in enumerate(boxes, 1):
                origin = rg.Point3d(x0, bb[0].Y, bb[0].Z)
                ids_b = []
                for q in b["placed"]:
                    ids_b += copy_part(q["part"], place_xform(q, r_m, origin), bno)
                if not ids_b:
                    continue
                grp = new_group("XEP SOFA - Thung %d" % bno)
                rs.AddObjectsToGroup(ids_b, grp)
                pb = rs.BoundingBox(ids_b)
                gw, gd, gh = (pb[6].X - pb[0].X) / k, (pb[6].Y - pb[0].Y) / k, (pb[6].Z - pb[0].Z) / k
                outer = gw + gd + gh + 4 * o["cs"] + 2 * o["ct"] + 8 * o["t"]
                ok_ = outer <= o["limit"] + 0.5
                head = "THÙNG %d: hàng %d x %d x %d mm – phủ bì A1 ≈ tổng %d %s" % (
                    bno, round(gw), round(gd), round(gh), round(outer),
                    "≤ %d ✓" % o["limit"] if ok_ else "> %d ✗ (bộ phận quá khổ)" % o["limit"])
                lines.append(head)
                for q in b["placed"]:
                    p = q["part"]
                    d = [p["size_mm"][a] * p["f"][a] for a in range(3)]
                    od = rot_dims(d, q["o"].rot)
                    note = "   - %-22s %-16s %4d x %4d x %4d" % (p["name"][:22], ROLE_NAME[p["role"]], od[0], od[1], od[2])
                    if p["role"] in CUSHIONS:
                        th = p["thin"]
                        note += "   nén dày %d→%d (%.0f%%)" % (round(p["size_mm"][th]), round(d[th]),
                                                              100 * (1 - p["f"][th]))
                    lines.append(note)
                add_text(head, rg.Point3d(origin.X, pb[6].Y + 150 * k, origin.Z), 40 * k, layer_note)
                box_ids.append(ids_b)
                x0 = pb[6].X + gap
        finally:
            sc.doc.Views.RedrawEnabled = True
            sc.doc.EndUndoRecord(undo)
            sc.doc.Views.Redraw()

        summary = "Đã thử %d phương án → %d thùng.\n\n%s" % (tried, len(box_ids), "\n".join(lines))
        print(summary)
        if o["auto_carton"] and box_ids:
            save_store(store)
            run_carton(box_ids, o, store)
            save_store(store)
        else:
            rs.MessageBox(summary, 0, "Xếp sofa")

    if __name__ == "__main__":
        main()
