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
    "res": 20.0, "budget": 20.0, "exact": True, "auto_carton": True, "rigid_below": True,
}
RES_CHOICES = [15.0, 20.0, 25.0, 30.0, 40.0]
NEG = -(10 ** 6)


def strip_vn(s):
    s = (s or "").replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()


def guess_role(*names):
    """Đoán loại bộ phận theo tên (group, tên đối tượng, layer – lần lượt, cái nào nhận ra trước thì lấy)."""
    rules = [
        ("acc", ("chan", "leg", "phu kien", "oc vit", "tui", "foot")),
        ("seat", ("dem ngoi", "demngoi", "seat")),               # trước "goi" vì "ngoi" chứa "goi"
        ("back", ("dem lung", "demlung", "dem tua", "back cushion", "cushion back", "back")),
        ("pillow", ("dem tay", "demtay", "goi", "pillow", "arm pad", "armpad")),
        ("backrest", ("lung ghe", "lungghe", "khung lung", "backrest", "back frame", "lung")),
        ("arm", ("tay", "arm")),
        ("frame", ("khung", "frame", "base", "than", "de ghe")),
        ("seat", ("dem", "cushion")),
    ]
    for name in names:
        n = strip_vn(name).replace("_", " ").replace("-", " ")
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
#  HÌNH CỦA 1 BỘ PHẬN THEO TỪNG HƯỚNG
#  Mặt bằng chia ô r x r (mm); chiều đứng tính theo đơn vị zu (mm, mịn hơn, mặc định r/4) để
#  các bộ phận chồng lên nhau không bị làm tròn mất nhiều.
#  Mỗi cột (i, j) chỉ cần đáy và đỉnh: bộ phận được thả từ trên xuống.
# =====================================================================
class Orient(object):
    """Một hướng đặt: dims = (ô X, ô Y, đơn vị Z); nb = -đáy, topm = đỉnh của từng cột (NEG: cột trống)."""
    __slots__ = ("rot", "dims", "nb", "topm", "area", "fill", "real")

    def __init__(self, rot, dims, nb, topm, area, fill, real):
        self.rot, self.dims, self.nb, self.topm, self.area, self.fill = rot, dims, nb, topm, area, fill
        self.real = real                       # kích thước thật theo hướng này (mm)


def surface_points(vf, fi, h):
    """Rải điểm trên bề mặt lưới (đỉnh, tâm tam giác, lưới điểm trên tam giác lớn), bỏ điểm trùng.
    vf: [x, y, z, ...]; fi: [a, b, c, ...] (tam giác); h: khoảng cách điểm tối đa (mm)."""
    q = h / 2.0
    if HAVE_NP:
        V = np.asarray(vf, dtype=float).reshape(-1, 3)
        T = np.asarray(fi, dtype=np.int64).reshape(-1, 3)
        pts = [V]
        if len(T):
            tri = V[T]
            pts.append(tri.mean(axis=1))
            e = np.maximum(np.maximum(np.linalg.norm(tri[:, 1] - tri[:, 0], axis=1),
                                      np.linalg.norm(tri[:, 2] - tri[:, 1], axis=1)),
                           np.linalg.norm(tri[:, 0] - tri[:, 2], axis=1))
            subs = np.minimum(np.ceil(e / h), 600).astype(np.int64)
            cache = {}
            for t_ in np.nonzero(subs > 1)[0]:
                sdv = int(subs[t_])
                if sdv not in cache:
                    cache[sdv] = np.array([(u, v) for u in range(sdv + 1) for v in range(sdv + 1 - u)],
                                          dtype=float) / sdv
                uv = cache[sdv]
                a, b, c = tri[t_]
                pts.append(a + np.outer(uv[:, 0], b - a) + np.outer(uv[:, 1], c - a))
        P = np.vstack(pts)
        _, keep = np.unique(np.round(P / q).astype(np.int64), axis=0, return_index=True)
        return P[keep]
    nv = len(vf) // 3
    V = [(vf[3 * i], vf[3 * i + 1], vf[3 * i + 2]) for i in range(nv)]
    seen, out = set(), []

    def add(p_):
        key = (int(round(p_[0] / q)), int(round(p_[1] / q)), int(round(p_[2] / q)))
        if key not in seen:
            seen.add(key)
            out.append(p_)
    for p_ in V:
        add(p_)
    for t_ in range(len(fi) // 3):
        a, b, c = V[fi[3 * t_]], V[fi[3 * t_ + 1]], V[fi[3 * t_ + 2]]
        e = max(math.dist(a, b), math.dist(b, c), math.dist(c, a))
        sdv = int(min(math.ceil(e / h), 600))
        if sdv <= 1:
            add(tuple((a[k] + b[k] + c[k]) / 3.0 for k in range(3)))
            continue
        for u in range(sdv + 1):
            for v in range(sdv + 1 - u):
                add(tuple(a[k] + (b[k] - a[k]) * u / sdv + (c[k] - a[k]) * v / sdv for k in range(3)))
    return out


def _cells(v, unit):
    return max(1, int(math.ceil(v / unit - 1e-6)))


def make_orients(P, size, r, zu, allowed, exact=True):
    """P: điểm bề mặt (hệ riêng, mm, trong [0, size]). size: kích thước (mm).
    Trả về các hướng khác nhau (bỏ hướng trùng hình)."""
    out, seen = [], set()
    for rot in allowed:
        perm, sg = ROTS[rot]
        sz = [size[perm[a]] for a in range(3)]
        nx, ny, nz = _cells(sz[0], r), _cells(sz[1], r), _cells(sz[2], zu)
        if not exact or P is None or len(P) == 0:
            if HAVE_NP:
                nb = np.zeros((nx, ny), dtype=np.int64)
                tm = np.full((nx, ny), nz, dtype=np.int64)
            else:
                nb = [[0] * ny for _ in range(nx)]
                tm = [[nz] * ny for _ in range(nx)]
            key = (nx, ny, nz)
        elif HAVE_NP:
            Q = P[:, list(perm)] * np.array(sg, dtype=float) + np.array(
                [sz[a] if sg[a] < 0 else 0.0 for a in range(3)])
            i = np.clip(np.floor(Q[:, 0] / r).astype(np.int64), 0, nx - 1)
            j = np.clip(np.floor(Q[:, 1] / r).astype(np.int64), 0, ny - 1)
            idx = i * ny + j
            zmin = np.full(nx * ny, np.inf)
            zmax = np.full(nx * ny, -np.inf)
            np.minimum.at(zmin, idx, Q[:, 2])
            np.maximum.at(zmax, idx, Q[:, 2])
            pres = np.isfinite(zmin)
            b0 = np.clip(np.floor(np.where(pres, zmin, 0) / zu + 0.02), 0, nz - 1).astype(np.int64)
            t0 = np.clip(np.ceil(np.where(pres, zmax, 0) / zu - 0.02), 0, nz).astype(np.int64)
            t0 = np.maximum(t0, b0 + 1)
            nb = np.where(pres, -b0, NEG).reshape(nx, ny)
            tm = np.where(pres, t0, NEG).reshape(nx, ny)
            key = ((nx, ny, nz), nb.tobytes(), tm.tobytes())
        else:
            lo = {}
            sh = [sz[a] if sg[a] < 0 else 0.0 for a in range(3)]
            for p_ in P:
                x = p_[perm[0]] * sg[0] + sh[0]
                y = p_[perm[1]] * sg[1] + sh[1]
                z = p_[perm[2]] * sg[2] + sh[2]
                kk = (min(nx - 1, max(0, int(x // r))), min(ny - 1, max(0, int(y // r))))
                if kk in lo:
                    if z < lo[kk][0]:
                        lo[kk][0] = z
                    if z > lo[kk][1]:
                        lo[kk][1] = z
                else:
                    lo[kk] = [z, z]
            nb = [[NEG] * ny for _ in range(nx)]
            tm = [[NEG] * ny for _ in range(nx)]
            for (ii, jj), (z0, z1) in lo.items():
                b0 = min(nz - 1, max(0, int(math.floor(z0 / zu + 0.02))))
                nb[ii][jj] = -b0
                tm[ii][jj] = min(nz, max(b0 + 1, int(math.ceil(z1 / zu - 0.02))))
            key = ((nx, ny, nz), tuple(map(tuple, nb)), tuple(map(tuple, tm)))
        if key in seen:
            continue
        seen.add(key)
        if HAVE_NP:
            pres = tm > NEG // 2
            area = int(pres.sum())
            fill = int((tm + nb)[pres].sum())
        else:
            area = sum(1 for row in tm for v in row if v > NEG // 2)
            fill = sum(tm[a][b] + nb[a][b] for a in range(nx) for b in range(ny) if tm[a][b] > NEG // 2)
        out.append(Orient(rot, (nx, ny, nz), nb, tm, area, fill, tuple(sz)))
    return out


def part_volume(o, r, zu):
    """Thể tích chiếm chỗ (mm³) theo cột đáy–đỉnh."""
    return o.fill * r * r * zu


# =====================================================================
#  THẢ 1 BỘ PHẬN VÀO THÙNG (bản đồ độ cao)
# =====================================================================
def new_height(L, W):
    if HAVE_NP:
        return np.zeros((L, W), dtype=np.int64)
    return [[0] * W for _ in range(L)]


def best_place(H, o, hcap, cur_h, step=1, S=None):
    """Vị trí tốt nhất cho hướng o. Trả về (key, x, y, dz) hoặc None.
    S (tuỳ chọn): bản đồ cột đang là mặt đệm – bộ phận cứng không được đặt đè lên.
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
        if S is not None:
            ws = sliding_window_view(S, (nx, ny))
            ok &= ~((ws > 0) & (o.topm > NEG // 2)).any(axis=(2, 3))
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
            if S is not None and any(S[x + i][y + j] and tm[i][j] > NEG // 2
                                     for i in range(nx) for j in range(ny)):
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


def do_place(H, o, x, y, dz, S=None, soft=0):
    nx, ny, _ = o.dims
    if HAVE_NP:
        sub = H[x:x + nx, y:y + ny]
        if S is not None:
            s_ = S[x:x + nx, y:y + ny]
            s_[(dz + o.topm) >= sub] = soft
        np.maximum(sub, dz + o.topm, out=sub)
        return
    for i in range(nx):
        row, tm = H[x + i], o.topm[i]
        for j in range(ny):
            t = dz + tm[j]
            if t > row[y + j]:
                row[y + j] = t
                if S is not None:
                    S[x + i][y + j] = soft


# =====================================================================
#  XẾP 1 THÙNG / NHIỀU THÙNG
#  G = {"r": ô mặt bằng (mm), "zu": đơn vị chiều đứng (mm), "smax": tổng 3 chiều hàng tối đa (mm)}
# =====================================================================
def pack_box(parts, L, W, hcap, step=1):
    """L, W: ô; hcap: đơn vị zu. Trả về (placed, left, (ô X dùng, ô Y dùng, cao zu))."""
    H = new_height(L, W)
    S = new_height(L, W)                        # 1 = cột này đang là mặt trên của đệm
    cur_h, placed, left = 0, [], []
    for p in parts:
        best = None
        for o in p["orients"]:
            r_ = best_place(H, o, hcap, cur_h, step, S if p.get("rigid") else None)
            if r_ is not None and (best is None or r_[0] < best[0]):
                best = (r_[0], o, r_[1], r_[2], r_[3])
        if best is None:
            left.append(p)
            continue
        _, o, x, y, dz = best
        do_place(H, o, x, y, dz, S, 1 if p.get("soft") else 0)
        cur_h = max(cur_h, dz + o.dims[2])
        placed.append({"part": p, "o": o, "x": x, "y": y, "z": dz})
    if not placed:
        return placed, left, (0, 0, 0)
    ux = max(q["x"] + q["o"].dims[0] for q in placed)
    uy = max(q["y"] + q["o"].dims[1] for q in placed)
    return placed, left, (ux, uy, cur_h)


def box_mm(used, G):
    return (used[0] * G["r"], used[1] * G["r"], used[2] * G["zu"])


def real_extents(placed, G):
    """Kích thước thật của khối hàng đã xếp (mm) – không làm tròn theo ô."""
    if not placed:
        return (0.0, 0.0, 0.0)
    return (max(q["x"] * G["r"] + q["o"].real[0] for q in placed),
            max(q["y"] * G["r"] + q["o"].real[1] for q in placed),
            max(q["z"] * G["zu"] + q["o"].real[2] for q in placed))


# =====================================================================
#  ÉP SÁT SAU KHI XẾP (theo điểm bề mặt thật, không theo ô)
#  Xếp theo ô làm hở tới 1 ô giữa các bộ phận -> đẩy từng bộ phận xuống / về góc tới khi chạm.
# =====================================================================
def thin_points(P, h=4.0):
    """Giữ 1 điểm cho mỗi ô h mm (đủ dày để không lọt, đỡ chậm)."""
    if P is None or len(P) == 0:
        return P
    if HAVE_NP:
        P = np.asarray(P, dtype=float)
        _, keep = np.unique(np.floor(P / h).astype(np.int64), axis=0, return_index=True)
        return P[keep]
    seen, out = set(), []
    for p_ in P:
        key = (int(p_[0] // h), int(p_[1] // h), int(p_[2] // h))
        if key not in seen:
            seen.add(key)
            out.append(tuple(p_))
    return out


def orient_points(P, size, rot):
    """Điểm của bộ phận theo hướng rot (cùng phép quay với make_orients)."""
    perm, sg = ROTS[rot]
    sh = [size[perm[a]] if sg[a] < 0 else 0.0 for a in range(3)]
    if HAVE_NP:
        return P[:, list(perm)] * np.array(sg, dtype=float) + np.array(sh)
    return [tuple(p_[perm[a]] * sg[a] + sh[a] for a in range(3)) for p_ in P]


def _gap(A, O, ax, f, eps=0.5):
    """Bộ phận A (điểm thật) lùi theo trục ax được bao xa trước khi chạm O hoặc vách 0."""
    u, v = [a for a in range(3) if a != ax]
    if HAVE_NP:
        wall = float(A[:, ax].min())
        if O is None or len(O) == 0:
            return wall
        ka = np.floor(A[:, u] / f).astype(np.int64) * 1000003 + np.floor(A[:, v] / f).astype(np.int64)
        keys, inv = np.unique(ka, return_inverse=True)
        amin = np.full(len(keys), np.inf)
        np.minimum.at(amin, inv, A[:, ax])
        ko = np.floor(O[:, u] / f).astype(np.int64) * 1000003 + np.floor(O[:, v] / f).astype(np.int64)
        pos = np.searchsorted(keys, ko)
        pos = np.clip(pos, 0, len(keys) - 1)
        hit = keys[pos] == ko
        if not hit.any():
            return wall
        pos, ov = pos[hit], O[hit, ax]
        below = ov <= amin[pos] + eps
        if not below.any():
            return wall
        omax = np.full(len(keys), -np.inf)
        np.maximum.at(omax, pos[below], ov[below])
        return min(wall, float((amin - omax).min()))
    amin = {}
    for p_ in A:
        kk = (int(p_[u] // f), int(p_[v] // f))
        if kk not in amin or p_[ax] < amin[kk]:
            amin[kk] = p_[ax]
    wall = min(amin.values())
    best = wall
    for p_ in O or ():
        kk = (int(p_[u] // f), int(p_[v] // f))
        m = amin.get(kk)
        if m is not None and p_[ax] <= m + eps and m - p_[ax] < best:
            best = m - p_[ax]
    return best


def compact_box(placed, G, f=8.0, rounds=3):
    """Đẩy sát các bộ phận đã xếp (xuống đáy, về góc X, Y) theo điểm bề mặt thật.
    Ghi q["mm"] = vị trí góc (mm). Trả về kích thước thật của khối hàng (mm)."""
    pts = []
    for q in placed:
        q["mm"] = [q["x"] * G["r"], q["y"] * G["r"], q["z"] * G["zu"]]
        P = q["part"].get("pc")
        pts.append(orient_points(P, q["part"]["size"], q["o"].rot) if P is not None and len(P) else None)
    if any(P is None for P in pts):
        return real_extents(placed, G)

    def moved(i):
        d = placed[i]["mm"]
        if HAVE_NP:
            return pts[i] + np.array(d)
        return [(p_[0] + d[0], p_[1] + d[1], p_[2] + d[2]) for p_ in pts[i]]
    for _ in range(rounds):
        changed = False
        order = sorted(range(len(placed)), key=lambda i: (placed[i]["mm"][2], placed[i]["mm"][0], placed[i]["mm"][1]))
        for i in order:
            others = [moved(j) for j in range(len(placed)) if j != i]
            if HAVE_NP:
                O = np.vstack(others) if others else None
            else:
                O = [p_ for o_ in others for p_ in o_]

            def drop():
                g = _gap(moved(i), O, 2, f)
                if g > 0.5:
                    placed[i]["mm"][2] -= g - 0.01
                    return True
                return False
            changed |= drop()
            for ax in (0, 1):
                # trượt ngang khi nhấc lên 1 ô (mặt đang tì lên bộ phận dưới không cản), rồi hạ xuống lại
                d = placed[i]["mm"]
                keep = list(d)
                d[2] += f
                g = _gap(moved(i), O, ax, f)
                d[2] -= f
                if g <= 0.5:
                    continue
                d[ax] -= g - 0.01
                drop()
                if d[2] > keep[2] + 0.5:          # trượt xong lại bị kê cao hơn -> bỏ
                    d[:] = keep
                else:
                    changed = True
        if not changed:
            break
    ext = [0.0, 0.0, 0.0]
    for i in range(len(placed)):
        A = moved(i)
        for a in range(3):
            m = float(A[:, a].max()) if HAVE_NP else max(p_[a] for p_ in A)
            ext[a] = max(ext[a], m)
    return tuple(ext)


def footprints(parts, G, rnd=None, limit=24):
    """Các đáy thùng (ô L >= ô W, kèm kích thước thật mm) đáng thử: mặt của mấy bộ phận lớn nhất,
    và các mặt đó nới thêm 1 kích thước của bộ phận khác (xếp cạnh nhau)."""
    r, smax = G["r"], G["smax"]
    bv = lambda p: p["size"][0] * p["size"][1] * p["size"][2]
    ranked = sorted(parts, key=lambda p: (-bv(p), -max(p["size"])))
    bigs = ranked[:4]
    ext = {0.0}
    for p in parts:
        ext.update(sorted(p["size"])[:2])
    ext = sorted(ext)
    pure, more = {}, {}

    def put(dst, lm, wm, h):
        if lm < wm:
            lm, wm = wm, lm
        if lm + wm + h > smax + 1e-6:
            return
        key = (_cells(lm, r), _cells(wm, r))
        if key not in dst or lm + wm < sum(dst[key]):
            dst[key] = (lm, wm)
    for big in bigs:
        a, b, c = sorted(big["size"], reverse=True)
        for (u, v, h) in ((a, b, c), (a, c, b), (b, c, a)):
            put(pure, u, v, h)
            for e1 in ext:
                for e2 in ext:
                    if e1 or e2:
                        put(more, u + e1, v + e2, h)
    fmt = lambda d: [(k_[0], k_[1], v_[0], v_[1]) for k_, v_ in sorted(d.items(), key=lambda kv: (kv[0][0] * kv[0][1], kv[0]))]
    first = fmt(pure)
    rest = [c_ for c_ in fmt(more) if (c_[0], c_[1]) not in pure]
    room = max(0, limit - len(first))
    if len(rest) > room:
        if rnd is None:                          # rải đều từ nhỏ tới lớn
            idx = sorted(set(int(round(i * (len(rest) - 1) / max(1, room - 1))) for i in range(room)))
            rest = [rest[i] for i in idx]
        else:
            rest = rnd.sample(rest, room)
    return first + rest


def coarse_res(r):
    """Cỡ ô lưới thô dùng để tìm phương án (None nếu lưới mịn đã đủ thô)."""
    return max(40.0, 1.6 * r) if r < 40.0 else None


def make_grid(r, smax):
    return {"r": float(r), "zu": float(r) / 4.0, "smax": float(smax)}


def is_over(p, G):
    return sum(p["size"]) > G["smax"] + 1e-6


def greedy_boxes(order, G, rnd=None, step=1, fp_limit=24, metric="vol"):
    zu, smax = G["zu"], G["smax"]
    remaining, boxes = list(order), []
    # 1) bộ phận quá khổ (tổng 3 chiều > giới hạn ở mọi hướng): mỗi cái 1 thùng ôm sát nó,
    #    vẫn tận dụng lòng/gầm của nó để nhét đồ khác (không làm thùng to thêm)
    for big in [p for p in order if is_over(p, G)]:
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
            score = (-pv, Hh * zu, o.rot)
            if best is None or score < best[0]:
                best = (score, placed, left, (L, W, Hh))
        if best is None:
            continue
        _, placed, left, used = best
        boxes.append({"placed": placed, "dims": used, "mm": real_extents(placed, G), "over": True})
        remaining = [p for p in left if p is not big]
    while remaining:
        best, alts = None, []
        for L, W, lm, wm in footprints(remaining, G, rnd, fp_limit):
            # chiều cao cho phép tính theo đáy THẬT (không làm tròn ô), kiểm lại sau khi xếp
            hcap = int(math.floor((smax - lm - wm) / zu + 1e-9))
            placed, left, used = pack_box(remaining, L, W, hcap, step)
            ext = real_extents(placed, G)
            if placed and sum(ext) > smax + 1e-6:
                hcap -= int(math.ceil((sum(ext) - smax) / zu))
                placed, left, used = pack_box(remaining, L, W, hcap, step) if hcap > 0 else ([], remaining, None)
                ext = real_extents(placed, G)
                if placed and sum(ext) > smax + 1e-6:
                    continue
            if not placed:
                continue
            pv = sum(q["part"]["vol"] for q in placed)
            bv = ext[0] * ext[1] * ext[2]
            # bằng nhau thì ưu tiên thùng thấp (hàng nằm, vững hơn)
            if metric == "fill":                 # thùng đầy nhất (ít khoảng trống)
                score = (-round(20.0 * pv / max(bv, 1.0)), -pv, round(bv / 1e6), ext[2])
            else:                                # nhét được nhiều hàng nhất
                score = (-pv, round(bv / 1e6), ext[2])
            alts.append((score, placed, left, used))
            if best is None or score < best[0]:
                best = (score, placed, left, used)
        if rnd is not None and len(alts) > 1:     # lần thử ngẫu nhiên: đôi khi chọn thùng tốt nhì / ba
            alts.sort(key=lambda t: t[0])
            uniq, seen_ = [], set()
            for t in alts:
                k_ = frozenset(id(q["part"]) for q in t[1])
                if k_ not in seen_:
                    seen_.add(k_)
                    uniq.append(t)
            x_ = rnd.random()
            best = uniq[0] if x_ < 0.55 or len(uniq) == 1 else (uniq[1] if x_ < 0.85 or len(uniq) == 2 else uniq[2])
        if best is None:                         # không bộ phận nào vừa: thùng riêng
            p = remaining.pop(0)
            o = p["orients"][0]
            boxes.append({"placed": [{"part": p, "o": o, "x": 0, "y": 0, "z": 0}], "dims": o.dims,
                          "mm": box_mm(o.dims, G), "over": True})
            continue
        _, placed, left, used = best
        boxes.append({"placed": placed, "dims": used, "mm": real_extents(placed, G), "over": False})
        remaining = left
    return boxes


def solution_score(boxes):
    over = sum(1 for b in boxes if b["over"])
    vol = sum(b["mm"][0] * b["mm"][1] * b["mm"][2] for b in boxes)
    return (over, len(boxes), round(vol / 1e6))


def base_orders(parts):
    big = lambda p: -p["size"][0] * p["size"][1] * p["size"][2]
    by_role = sorted(parts, key=lambda p: (ROLE_RANK.get(p["role"], 3), big(p)))
    by_vol = sorted(parts, key=lambda p: (p["role"] == "acc", big(p)))
    by_dim = sorted(parts, key=lambda p: (p["role"] == "acc", -max(p["size"]), big(p)))
    by_area = sorted(parts, key=lambda p: (p["role"] == "acc", -sorted(p["size"])[1] * sorted(p["size"])[2]))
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


def solve(parts, G, budget=20.0, progress=None, seed=1, coarse=None, top=6):
    """parts: [{"name","role","size","vol","orients"}]. G: lưới mịn.
    coarse = (parts_thô, G_thô): cùng thứ tự với parts, ô to hơn -> tìm nhanh hơn nhiều lần.
    Tầng 1: thử thật nhiều thứ tự xếp trên lưới thô. Tầng 2: tính lại trên lưới mịn cho các
    phương án tốt nhất (+ các thứ tự cơ bản), lấy kết quả tốt nhất. Trả về (boxes, số phương án)."""
    rnd = random.Random(seed)
    step = 1 if HAVE_NP else 2
    t0 = time.time()
    search, Gs = (coarse if coarse else (parts, G))
    idx = {id(p): n for n, p in enumerate(search)}
    seen, pool = set(), []
    tried = 0
    orders = [(od, mt) for mt in ("vol", "fill") for od in base_orders(search)]
    best_score, best_order, best_mt = None, None, "vol"
    budget1 = budget * (0.75 if coarse else 1.0)
    while True:
        if tried < len(orders):
            (od, mt), r_ = orders[tried], None
        else:
            od, r_ = perturb(best_order, rnd), rnd
            mt = best_mt if rnd.random() < 0.7 else rnd.choice(("vol", "fill"))
        key = (tuple(idx[id(p)] for p in od), mt, r_ is None)
        tried += 1
        if key not in seen:
            seen.add(key)
            boxes = greedy_boxes(od, Gs, r_, step, metric=mt)
            sco = solution_score(boxes)
            pool.append((sco, key[0], mt))
            if best_score is None or sco < best_score or (sco == best_score and rnd.random() < 0.3):
                best_score, best_order, best_mt = sco, od, mt
        if tried >= len(orders) and time.time() - t0 > budget1:
            break
        if progress and progress(tried, best_score, time.time() - t0):
            break
    pool.sort(key=lambda t: t[0])
    if not coarse:
        sco, order_i, mt = pool[0]
        return greedy_boxes([parts[n] for n in order_i], G, None, step, metric=mt), tried
    # --- tầng 2: lưới mịn
    cands, ck = [], set()
    for sco, order_i, mt in pool:
        if (order_i, mt) not in ck:
            ck.add((order_i, mt))
            cands.append((order_i, mt))
        if len(cands) >= top:
            break
    fidx = {id(p): n for n, p in enumerate(parts)}
    for od, mt in [(od, mt) for mt in ("vol", "fill") for od in base_orders(parts)][:4]:
        k2 = (tuple(fidx[id(p)] for p in od), mt)
        if k2 not in ck:
            ck.add(k2)
            cands.append(k2)
    best = None
    for order_i, mt in cands:
        boxes = greedy_boxes([parts[n] for n in order_i], G, None, step, metric=mt)
        tried += 1
        if best is None or solution_score(boxes) < solution_score(best):
            best = boxes
        if progress and progress(tried, solution_score(best), time.time() - t0):
            break
    return best, tried


def shrink_box(box, G, deadline, step=1):
    """Thử thu nhỏ đáy thùng từng ô (bộ phận nhỏ phải tìm chỗ trống khác, vd. gối nhét vào chỗ lõm
    của tay ghế), thùng được cao thêm trong giới hạn. Giữ phương án có thể tích thật nhỏ nhất."""
    if box.get("over") or len(box["placed"]) < 2:
        return box
    r, zu, smax = G["r"], G["zu"], G["smax"]
    parts = [q["part"] for q in box["placed"]]
    big = lambda p: -p["size"][0] * p["size"][1] * p["size"][2]
    orders = [parts,
              sorted(parts, key=lambda p: (p["role"] == "acc", big(p))),
              sorted(parts, key=lambda p: (p["role"] == "acc", -sorted(p["size"])[1] * sorted(p["size"])[2]))]
    vol = lambda e: e[0] * e[1] * e[2]
    best = (vol(box["mm"]), box)

    def attempt(L, W):
        if L < 1 or W < 1:
            return None
        hcap = int(math.floor((smax - L * r - W * r) / zu + 1e-9)) + int(2 * r / zu)
        found = None
        for od in orders:
            if time.time() > deadline:
                break
            placed, left, used = pack_box(od, L, W, hcap, step)
            if left or not placed:
                continue
            ext = real_extents(placed, G)
            if sum(ext) > smax + 1e-6:
                continue
            if found is None or vol(ext) < vol(found["mm"]):
                found = {"placed": placed, "dims": used, "mm": ext, "over": False}
        return found
    for _ in range(3):
        improved = False
        for ax in (0, 1):
            fails = 0
            while fails < 4 and time.time() < deadline:
                cur = best[1]["dims"]
                tl = (cur[0] - 1 - fails, cur[1]) if ax == 0 else (cur[0], cur[1] - 1 - fails)
                nb = attempt(*tl)
                if nb is not None and vol(nb["mm"]) < best[0] * 0.999:
                    best = (vol(nb["mm"]), nb)
                    improved, fails = True, 0
                else:
                    fails += 1
        if not improved:
            break
    return best[1]


def improve_boxes(boxes, G, budget=8.0, step=1):
    """Sau khi tìm xong: thu nhỏ từng thùng (rút ngắn / hẹp lại nếu đồ nhỏ nhét được chỗ khác)."""
    t_end = time.time() + budget
    out = []
    for n, b in enumerate(boxes):
        left_n = len(boxes) - n
        dl = time.time() + max(0.5, (t_end - time.time()) / max(1, left_n))
        out.append(shrink_box(b, G, dl, step))
    return out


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


def _rot(axis, ang):
    c, s_ = math.cos(ang), math.sin(ang)
    if axis == 0:
        return [[1, 0, 0], [0, c, -s_], [0, s_, c]]
    if axis == 1:
        return [[c, 0, s_], [0, 1, 0], [-s_, 0, c]]
    return [[c, -s_, 0], [s_, c, 0], [0, 0, 1]]


def _mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def refine_rotation(R0, vol, start_deg=6.0, min_deg=0.1):
    """Xoay dần quanh 3 trục để hộp bao nhỏ nhất. R0: ma trận 3x3 ban đầu; vol(R) -> thể tích hộp bao.
    Trả về (R, thể tích)."""
    R, v = [list(r) for r in R0], vol(R0)
    st = math.radians(start_deg)
    while st >= math.radians(min_deg):
        better = False
        for ax in range(3):
            for sg in (1, -1):
                R2 = _mul(_rot(ax, sg * st), R)
                v2 = vol(R2)
                if v2 < v * (1 - 1e-6):
                    R, v, better = R2, v2, True
                    break
        if not better:
            st /= 2.0
    return R, v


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
    SOLID_TYPES = None

    def is_solidish(i):
        global SOLID_TYPES
        OT = Rhino.DocObjects.ObjectType
        if SOLID_TYPES is None:
            SOLID_TYPES = [OT.Brep, OT.Surface, OT.Extrusion, OT.Mesh, OT.SubD, OT.InstanceReference]
        ob = sc.doc.Objects.FindId(i)
        return ob is not None and ob.ObjectType in SOLID_TYPES

    def _common_prefix(names):
        names = [n for n in names if n]
        if not names:
            return ""
        pre = os.path.commonprefix(names)
        if "_" in pre and len(names) > 1:
            pre = pre[:pre.rfind("_")]
        return pre.strip("_ -")

    def collect_parts(ids):
        """Mỗi group = 1 bộ phận (group lồng nhau: lấy group lớn nhất nhưng không chứa cả vùng chọn).
        Đối tượng không group: mỗi đối tượng là 1 bộ phận.
        Bỏ qua đường cong, chữ, kích thước... (không có hình khối)."""
        ids = [i for i in ids if is_solidish(i)]
        if not ids:
            return []
        idset = set(str(i) for i in ids)
        groups = {}
        for i in ids:
            for g in (rs.ObjectGroups(i) or []):
                if g not in groups:
                    groups[g] = set(str(x) for x in (rs.ObjectsByGroup(g) or []))
        mem_of, loose = {}, []
        for i in ids:
            gs = [g for g in (rs.ObjectGroups(i) or []) if not idset.issubset(groups[g]) or len(groups) == 1]
            if gs:
                mem_of[str(i)] = sorted(gs, key=lambda x: (-len(groups[x]), x))[0]
            else:
                loose.append(i)
        buckets = {}
        for i in ids:
            g = mem_of.get(str(i))
            if g is not None:
                buckets.setdefault(g, []).append(i)
        # đối tượng không group: mỗi cái là 1 bộ phận riêng (muốn gộp thì group lại trong Rhino)
        for i in loose:
            buckets.setdefault("~" + str(i), []).append(i)

        parts = []
        for key, mem in buckets.items():
            onames = [rs.ObjectName(x) or "" for x in mem]
            layers = sorted(set(rs.ObjectLayer(x) for x in mem))
            gname = "" if key.startswith("~") else key
            generic = not gname or strip_vn(gname).replace(" ", "").startswith("group")
            name = gname
            if generic:
                name = _common_prefix(onames) or layers[0].split("::")[-1]
            saved = {}
            for x in mem:
                txt = rs.GetUserText(x, TAG)
                if txt:
                    try:
                        saved = json.loads(txt)
                        break
                    except Exception:
                        pass
            role = saved.get("role") or guess_role("" if generic else gname, " ".join(onames), " ".join(layers))
            parts.append({"name": name, "ids": mem, "role": role if role in ROLE_NAME else "other",
                          "lib": saved.get("lib"), "c": saved.get("c"), "s": saved.get("s"), "cmm": saved.get("cmm", 0.0),
                          "orient": saved.get("orient", 0)})
        # tên trùng -> đánh số
        cnt = {}
        for p in parts:
            cnt[p["name"]] = cnt.get(p["name"], 0) + 1
        seen = {}
        for p in sorted(parts, key=lambda p: (ROLE_RANK.get(p["role"], 3), p["name"])):
            if cnt[p["name"]] > 1:
                seen[p["name"]] = seen.get(p["name"], 0) + 1
                p["name"] = "%s %d" % (p["name"], seen[p["name"]])
        parts.sort(key=lambda p: (ROLE_RANK.get(p["role"], 3), p["name"]))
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
        # chỉnh tinh: xoay từng chút quanh 3 trục cho hộp bao nhỏ nhất
        # (trục chính PCA bị lệch khi lưới dày chỗ này thưa chỗ kia -> bộ phận bị đặt chéo)
        step = max(1, mesh.Vertices.Count // 6000)
        cloud = rg.PointCloud([rg.Point3d(mesh.Vertices[i]) for i in range(0, mesh.Vertices.Count, step)])
        cen = cloud.GetBoundingBox(True).Center
        e = 1.0 * unit_k()                       # mặt phẳng (dày 0) vẫn so được

        def to_xf(R):                            # hàng của R = trục mới (giữ tâm đứng yên)
            pl0 = rg.Plane(cen, rg.Vector3d(R[0][0], R[0][1], R[0][2]), rg.Vector3d(R[1][0], R[1][1], R[1][2]))
            return rg.Transform.PlaneToPlane(pl0, rg.Plane(cen, rg.Vector3d.XAxis, rg.Vector3d.YAxis))

        def vol(R):
            bb_ = cloud.GetBoundingBox(to_xf(R))
            return (bb_.Diagonal.X + e) * (bb_.Diagonal.Y + e) * (bb_.Diagonal.Z + e)
        starts = [[[1.0, 0, 0], [0, 1.0, 0], [0, 0, 1.0]]]
        if len(cands) > 1:
            m = cands[1]
            starts.append([[m[i, j] for j in range(3)] for i in range(3)])
        v_world = vol(starts[0])
        best_r = min((refine_rotation(R0, vol) for R0 in starts), key=lambda t: t[1])
        if best_r[1] < 0.97 * v_world:           # lệch không đáng kể -> giữ theo World
            xf = to_xf(best_r[0])
        else:
            xf = rg.Transform.Identity
        best = (None, xf, _bbox_after(mesh, xf))
        _, xf, bb = best
        xf = rg.Transform.Translation(-bb.Min.X, -bb.Min.Y, -bb.Min.Z) * xf
        return xf, (bb.Diagonal.X, bb.Diagonal.Y, bb.Diagonal.Z)

    def mesh_points(mesh, h, label=""):
        """Điểm bề mặt của lưới (hệ riêng, mm)."""
        Rhino.RhinoApp.SetCommandPrompt("Đang đọc hình %s ..." % label)
        Rhino.RhinoApp.Wait()
        if sc.escape_test(False):
            raise KeyboardInterrupt()
        vf = list(mesh.Vertices.ToFloatArray())
        fi = list(mesh.Faces.ToIntArray(True))
        return surface_points(vf, fi, h)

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
        if (part.get("cmm") or 0.0) > 0:            # nén theo mm (vd. khung + đệm ngồi may liền)
            c = min(part["cmm"] / max(size_mm[thin], 1e-6), MAX_C / 100.0)
        s = min(max(part.get("s") or 0.0, 0.0), MAX_C) / 100.0
        f = [(1.0 - c) if a == thin else (1.0 - s) for a in range(3)]
        r = o["res"]
        f, _ = soft_fit(size_mm, f, r, soft, thin)
        S = rg.Transform.Scale(rg.Plane.WorldXY, f[0], f[1], f[2])
        m2 = mesh.DuplicateMesh()
        m2.Transform(rg.Transform.Scale(rg.Point3d.Origin, 1.0 / k) * S * A)   # hệ riêng, mm
        size_c = [size_mm[a] * f[a] for a in range(3)]                         # kích thước sau nén
        allowed = list([range(24), FLAT_OR_UP, UPRIGHT][part.get("orient", 0) or 0])
        G, Gc = grids(o)
        P = mesh_points(m2, min(G["r"] / 3.0, 2.0 * G["zu"]), part["name"]) if o["exact"] else None
        ors = make_orients(P, size_c, G["r"], G["zu"], allowed, o["exact"])
        part["pc"] = thin_points(P, 4.0 if HAVE_NP else 8.0) if P is not None else None
        flags = {"soft": soft, "rigid": bool(o.get("rigid_below")) and not soft and part["role"] != "acc"}
        part.update({"xf_local": S * A, "size": size_c, "vol": part_volume(ors[0], G["r"], G["zu"]),
                     "orients": ors, "size_mm": size_mm, "f": f, "thin": thin, "coarse": None})
        part.update(flags)
        if Gc:                                       # lưới thô để tìm phương án nhanh
            oc = make_orients(P, size_c, Gc["r"], Gc["zu"], allowed, o["exact"])
            part["coarse"] = {"name": part["name"], "role": part["role"], "size": size_c,
                              "vol": part_volume(oc[0], Gc["r"], Gc["zu"]), "orients": oc}
            part["coarse"].update(flags)

    def grids(o):
        lim = goods_limit(o)
        G = make_grid(o["res"], lim)
        rc = coarse_res(o["res"])
        return G, (make_grid(rc, lim) if rc else None)

    # ---------------- đặt bản sao vào chỗ ----------------
    def place_xform(q, G, k, origin):
        """Biến đổi đưa bộ phận (model gốc) tới chỗ đã xếp – khớp với make_orients."""
        part, o = q["part"], q["o"]
        perm, sg = ROTS[o.rot]
        cols = []
        for b in range(3):
            v = [0.0, 0.0, 0.0]
            for a in range(3):
                if perm[a] == b:
                    v[a] = float(sg[a])
            cols.append(rg.Vector3d(v[0], v[1], v[2]))
        sz = part["size"]
        T = [sz[perm[a]] * k if sg[a] < 0 else 0.0 for a in range(3)]
        rot = rg.Transform.PlaneToPlane(rg.Plane.WorldXY, rg.Plane(rg.Point3d(T[0], T[1], T[2]), cols[0], cols[1]))
        d = q.get("mm") or (q["x"] * G["r"], q["y"] * G["r"], q["z"] * G["zu"])
        mv = rg.Transform.Translation(origin.X + d[0] * k, origin.Y + d[1] * k, origin.Z + d[2] * k)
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
                         _label("Loại đệm (% nén dày)", True, 225), _label("Nén dày %", True, 64), _label("hoặc mm", True, 64),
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
            st_mm = _stepper(p.get("cmm") or 0.0, 0, 300, 0, 1, 64)
            st_mm.ToolTip = "Nén dày theo mm (0 = dùng %). Dùng cho bộ phận chỉ 1 phần nén được, vd. khung + đệm ngồi may liền."
            st_s = _stepper(s_, 0, 15, 1, 1, 70)
            dd_o = _dropdown(ORIENT_OPTS, p.get("orient", 0) or 0, 130)
            row_c = {"p": p, "r": dd_r, "l": dd_l, "c": st_c, "mm": st_mm, "s": st_s, "o": dd_o}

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
            rows.append(_row(lb, dd_r, dd_l, st_c, st_mm, st_s, dd_o))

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
        cb_rig = _check("Đồ cứng (khung, tay ghế) không đè lên đệm", o["rigid_below"])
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
                p["c"], p["s"], p["cmm"] = rc["c"].Value, rc["s"].Value, rc["mm"].Value
                p["orient"] = max(0, rc["o"].SelectedIndex)
            o.update({"limit": st_lim.Value, "t": st_t.Value, "cs": st_cs.Value, "ct": st_ct.Value,
                      "res": RES_CHOICES[max(0, dd_res.SelectedIndex)], "budget": st_bud.Value,
                      "exact": bool(cb_ex.Checked), "auto_carton": bool(cb_auto.Checked),
                      "rigid_below": bool(cb_rig.Checked)})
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
                cb_ex, cb_rig, cb_auto, lb_np])),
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

    def sync_from_carton(o):
        """Lấy bìa / khe hở / giới hạn đang dùng trong TaoThungCarton (cùng phiên Rhino) để 2 script khớp nhau."""
        last = sc.sticky.get("TaoThungCarton_last") or {}
        for kk in ("t", "cs", "ct", "limit"):
            if isinstance(last.get(kk), (int, float)):
                o[kk] = float(last[kk])

    def sync_to_carton(o, preset=False):
        """Ghi bìa / khe hở / giới hạn sang TaoThungCarton: chạy TaoThungCarton sau đó (tự động hay bằng tay)
        sẽ tính phủ bì đúng như XepSofa đã tính."""
        last = dict(sc.sticky.get("TaoThungCarton_last") or {})
        last.update({"t": o["t"], "cs": o["cs"], "ct": o["ct"], "limit": o["limit"]})
        last["board"] = {3.0: "3 lớp", 7.0: "5 lớp", 10.0: "7 lớp"}.get(o["t"], "Tuỳ chỉnh")
        if preset:
            last.update({"category": "Sofa tháo rời", "kind": "A1", "use_inserts": False})
        sc.sticky["TaoThungCarton_last"] = last

    def run_carton(box_ids, o, store):
        try:
            mod = carton_module(store)
        except Exception as ex:
            print("Không nạp được TaoThungCarton.py:", ex)
            return
        if mod is None:
            return
        sync_to_carton(o, preset=True)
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
        sync_from_carton(o)
        if not show_dialog(parts, o, store):
            return
        sync_to_carton(o)
        store["opts"] = {kk: o[kk] for kk in DEFAULTS}
        save_store(store)
        for p in parts:                               # nhớ thiết lập trên đối tượng cho lần sau
            txt = json.dumps({"role": p["role"], "lib": p["lib"], "c": p["c"], "s": p["s"], "cmm": p["cmm"],
                              "orient": p["orient"]})
            for i in p["ids"]:
                rs.SetUserText(i, TAG, txt)

        bb = rs.BoundingBox([i for p in parts for i in p["ids"]])
        try:
            for n, p in enumerate(parts, 1):
                Rhino.RhinoApp.SetCommandPrompt("Chuẩn bị bộ phận %d/%d: %s" % (n, len(parts), p["name"]))
                try:
                    prepare(p, o, k)
                except ValueError as ex:
                    print("Bỏ qua:", ex)
                    p["skip"] = True
            parts = [p for p in parts if not p.get("skip")]
            if not parts:
                print("Không có bộ phận nào để xếp.")
                return
        except KeyboardInterrupt:
            print("Đã dừng.")
            return
        except Exception as ex:
            print("Lỗi:", ex)
            return

        def progress(tried, best, el):
            if tried % 2 == 0:
                Rhino.RhinoApp.SetCommandPrompt("Đang thử phương án %d (%.0f/%.0f s) – tốt nhất: %d thùng. Esc để dừng"
                                                % (tried, el, o["budget"], best[1]))
                Rhino.RhinoApp.Wait()
            return sc.escape_test(False)

        G, Gc = grids(o)
        coarse = ([p["coarse"] for p in parts], Gc) if Gc else None
        boxes, tried = solve(parts, G, o["budget"], progress, coarse=coarse)
        Rhino.RhinoApp.SetCommandPrompt("Đang thu nhỏ thùng ...")
        Rhino.RhinoApp.Wait()
        boxes = improve_boxes(boxes, G, max(3.0, 0.4 * o["budget"]), 1 if HAVE_NP else 2)
        Rhino.RhinoApp.SetCommandPrompt("Đang ép sát các bộ phận ...")
        Rhino.RhinoApp.Wait()
        for b in boxes:                               # xếp theo ô xong thì đẩy sát theo hình thật
            b["mm"] = compact_box(b["placed"], G)
        Rhino.RhinoApp.SetCommandPrompt("Command")

        # ----- đặt kết quả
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
                    ids_b += copy_part(q["part"], place_xform(q, G, k, origin), bno)
                if not ids_b:
                    continue
                grp = new_group("XEP SOFA - Thung %d" % bno)
                rs.AddObjectsToGroup(ids_b, grp)
                pb = rs.BoundingBox(ids_b)
                gw, gd, gh = (pb[6].X - pb[0].X) / k, (pb[6].Y - pb[0].Y) / k, (pb[6].Z - pb[0].Z) / k
                outer = gw + gd + gh + 4 * o["cs"] + 2 * o["ct"] + 8 * o["t"]
                ok_ = outer <= o["limit"] + 0.5
                head = "THÙNG %d: hàng %d x %d x %d mm – phủ bì A1 ≈ tổng %d %s  (bìa %g, khe %g/%g)" % (
                    bno, round(gw), round(gd), round(gh), round(outer),
                    "≤ %d ✓" % o["limit"] if ok_ else "> %d ✗ (bộ phận quá khổ)" % o["limit"],
                    o["t"], o["cs"], o["ct"])
                lines.append(head)
                for q in b["placed"]:
                    p = q["part"]
                    d = [p["size_mm"][a] * p["f"][a] for a in range(3)]
                    od = rot_dims(d, q["o"].rot)
                    note = "   - %-22s %-16s %4d x %4d x %4d" % (p["name"][:22], ROLE_NAME[p["role"]], od[0], od[1], od[2])
                    if p["f"][p["thin"]] < 0.999:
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
