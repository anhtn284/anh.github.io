#! python3
# -*- coding: utf-8 -*-
"""
TaoThungCarton.py  –  Rhino 8 (Windows), Python 3
====================================================
Tạo thùng carton bao quanh "group hàng" đã xếp sẵn trong Rhino.

Cách dùng
  1. Xếp hàng và Group lại (Ctrl+G).
  2. Chạy lệnh:  _-RunPythonScript "đường_dẫn\\TaoThungCarton.py"
  3. Chọn group hàng  ->  hộp thoại hiện ra  ->  "Tạo thùng".
  4. Muốn ĐÓNG / MỞ một thùng đã tạo: chạy lại lệnh và chọn thùng đó
     (bất kỳ mảnh bìa nào của thùng).

Quy ước trục:  W = dài theo X,  D = sâu theo Y,  H = cao theo Z (hệ trục World).
Mọi thông số nhập/hiển thị theo mm; script tự quy đổi nếu file dùng đơn vị khác.
"""

import json
import math
import uuid

try:
    import Rhino
    import Rhino.UI
    import Rhino.Geometry as rg
    import rhinoscriptsyntax as rs
    import scriptcontext as sc
    import System
    import System.Drawing as sd
    from System.Collections.Generic import List
    import Eto.Forms as forms
    import Eto.Drawing as drawing
    IN_RHINO = True
except ImportError:          # cho phép kiểm tra phần tính toán ngoài Rhino
    IN_RHINO = False

# =====================================================================
#  DỮ LIỆU
# =====================================================================
BOX_TYPES = [
    ("A1",   "A1 – Nắp gài 4 cánh (RSC)"),
    ("FOL",  "Cánh chồng kín (FOL)"),
    ("TELE", "Âm dương – nắp chụp rời"),
    ("TRAY", "Khay nắp liền – bế gài"),
]
BOX_NAME = dict(BOX_TYPES)
BOX_KEYS = [k for k, _ in BOX_TYPES]

BOARDS = [("3 lớp", 3.0), ("5 lớp", 7.0), ("7 lớp", 10.0), ("Tuỳ chỉnh", None)]

CATEGORIES = ["Bàn ghế gỗ", "Sofa tháo rời", "Giường tháo rời", "Nệm", "Tủ gỗ modul", "Khác"]

# key, tên hiển thị, độ dày mặc định (mm)
INSERTS = [
    ("pe",     "Túi PE bọc hàng",               2.0),
    ("frame",  "Khung gỗ bao quanh",            15.0),
    ("honey",  "Tấm tổ ong / carton chèn vách", 20.0),
    ("sheet",  "Tấm xốp EPE lót đáy + nắp",     10.0),
    ("corner", "Góc xốp EPE (8 góc)",           30.0),
    ("edge",   "Nẹp cạnh giấy (12 cạnh)",        5.0),
]
INSERT_NAME = {k: n for k, n, _ in INSERTS}

GLUE = 35.0          # mép dán thùng A1/FOL (mm)
TELE_GAP = 2.0       # khe giữa thân và nắp chụp (mm)
ANG_LONG = 165.0     # góc mở cánh dài
ANG_SHORT = 120.0    # góc mở cánh ngắn
ANG_TRAY = 105.0     # góc mở nắp liền

DEFAULTS = {
    "name": "", "category": "Khác", "kind": "A1",
    "board": "5 lớp", "t": 7.0, "cs": 5.0, "ct": 5.0, "lid_ratio": 100.0,
    "auto_inner": True, "inner": [0.0, 0.0, 0.0],
    "use_inserts": False,
    "inserts_on": {k: False for k, _, _ in INSERTS},
    "inserts_t": {k: t for k, _, t in INSERTS},
    "state": "open", "twin": True, "dims": True, "notes": True,
    "label": "", "arrows": True, "limit": 2600.0,
    "dieline": True, "dwg": False,
}


# =====================================================================
#  GỢI Ý LOẠI THÙNG
# =====================================================================
def recommend(cat, gw, gd, gh):
    """Trả về (loại thùng, [vật liệu chèn], lý do)."""
    flat = gh <= 0.15 * min(gw, gd)
    small_flat = flat and max(gw, gd) <= 1200
    if cat == "Nệm":
        return "TELE", ["pe"], "Nệm mềm, hay phồng: nắp chụp âm dương dễ đóng, ôm kín, chịu nén tốt."
    if cat == "Sofa tháo rời":
        ins = ["pe", "sheet"] + (["frame"] if max(gw, gd) >= 1500 else [])
        return "A1", ins, "Đệm sofa nhẹ, cồng kềnh: A1 tiết kiệm bìa; bộ dài nên thêm khung gỗ giữ form."
    if cat == "Giường tháo rời":
        return "FOL", ["edge", "honey"], "Thanh/vạt giường dài, nặng: cánh chồng kín phủ kín mặt trên, cứng hơn khi chồng hàng."
    if cat == "Tủ gỗ modul":
        if small_flat:
            return "TRAY", ["corner"], "Tấm tủ phẳng, gọn: khay nắp liền ôm sát, mở nhanh."
        return "FOL", ["corner", "honey"], "Tấm gỗ phẳng, nặng, dễ mẻ góc: cánh chồng kín + góc xốp."
    if cat == "Bàn ghế gỗ":
        if small_flat:
            return "TRAY", ["corner", "sheet"], "Mặt bàn / chi tiết phẳng: khay nắp liền ôm sát."
        return "A1", ["corner", "edge"], "Khung bàn ghế cứng: A1 phổ thông; góc xốp + nẹp cạnh chống va đập."
    if small_flat:
        return "TRAY", ["corner"], "Hàng phẳng, kích thước vừa: khay nắp liền."
    return "A1", ["corner"], "Hàng thông thường: A1 là lựa chọn kinh tế nhất."


# =====================================================================
#  TÍNH KÍCH THƯỚC
# =====================================================================
def active_inserts(o):
    if not o["use_inserts"]:
        return {}
    return {k: float(o["inserts_t"][k]) for k, _, _ in INSERTS if o["inserts_on"].get(k)}


def insert_offsets(ins):
    """Độ dày chèn lót cộng thêm: (mỗi bên XY, đáy, nắp)."""
    side = zb = zt = 0.0
    if "pe" in ins:
        side += ins["pe"]; zb += ins["pe"]; zt += ins["pe"]
    side += ins.get("frame", 0.0) + ins.get("honey", 0.0)
    if "sheet" in ins:
        zb += ins["sheet"]; zt += ins["sheet"]
    wrap = max(ins.get("corner", 0.0), ins.get("edge", 0.0))
    return side + wrap, zb + wrap, zt + wrap


def outer_dims(kind, W, D, H, t):
    if kind == "A1":
        return W + 2 * t, D + 2 * t, H + 4 * t
    if kind == "FOL":
        return W + 2 * t, D + 2 * t, H + 6 * t
    if kind == "TELE":
        return W + 4 * t + 2 * TELE_GAP, D + 4 * t + 2 * TELE_GAP, H + 2 * t
    if kind == "TRAY":
        return W + 4 * t, D + 5 * t, H + 2 * t
    raise ValueError(kind)


def compute(goods, o):
    """goods = (x0,y0,z0,x1,y1,z1) mm.  Trả về dict kết quả."""
    gx0, gy0, gz0, gx1, gy1, gz1 = goods
    gw, gd, gh = gx1 - gx0, gy1 - gy0, gz1 - gz0
    ins = active_inserts(o)
    side, zb, zt = insert_offsets(ins)
    req = (gw + 2 * (side + o["cs"]), gd + 2 * (side + o["cs"]), gh + zb + zt + 2 * o["ct"])
    inner = req if o["auto_inner"] else tuple(float(v) for v in o["inner"])
    W, D, H = inner
    t = float(o["t"])
    out = outer_dims(o["kind"], W, D, H, t)
    cx, cy = (gx0 + gx1) / 2.0, (gy0 + gy1) / 2.0
    Z0 = gz0 - zb - o["ct"]
    box_inner = (cx - W / 2, cy - D / 2, Z0, cx + W / 2, cy + D / 2, Z0 + H)
    short = [n for n, a, b in zip("WDH", inner, req) if a + 0.01 < b]
    return {
        "goods": (gw, gd, gh), "req": req, "inner": inner, "outer": out,
        "sum": sum(out), "box_inner": box_inner, "ins": ins, "too_small": short,
    }


# =====================================================================
#  HÌNH HỌC 3D (thuần Python: hộp = (x0,y0,z0,x1,y1,z1), ops = phép biến đổi khi MỞ)
# =====================================================================
def _rot(axis, pt, deg):
    return [("rot", axis, pt, deg)]


def carton_parts(P):
    """P: kind, t, box_inner, lid_ratio, label, arrows.
    Trả về danh sách part: kind = box | text | arrows; role = floor | body | lid."""
    kind, t = P["kind"], P["t"]
    X0, Y0, Z0, X1, Y1, Z1 = P["box_inner"]
    W, D, H = X1 - X0, Y1 - Y0, Z1 - Z0
    cx = (X0 + X1) / 2.0
    parts = []

    def box(bb, role="body", name="", ops=None):
        parts.append({"kind": "box", "bb": bb, "role": role, "name": name, "ops": ops or []})

    def text(s, origin, xaxis, yaxis, h, role="body", ops=None):
        parts.append({"kind": "text", "text": s, "o": origin, "x": xaxis, "y": yaxis,
                      "h": h, "role": role, "ops": ops or []})

    def arrows(origin, xaxis, yaxis, size, role="body", ops=None):
        parts.append({"kind": "arrows", "o": origin, "x": xaxis, "y": yaxis,
                      "s": size, "role": role, "ops": ops or []})

    label = (P.get("label") or "").strip().upper()

    def label_h(face_w, face_h, frac=0.22):
        if not label:
            return 0
        return max(5.0, min(face_h * frac, 0.55 * face_w / (0.62 * len(label))))

    FRONT = ((1, 0, 0), (0, 0, 1))      # mặt trước, nhìn từ -Y
    RIGHT = ((0, 1, 0), (0, 0, 1))      # mặt phải, nhìn từ +X
    TOP = ((1, 0, 0), (0, 1, 0))        # mặt trên

    if kind in ("A1", "FOL"):
        n = 2 if kind == "A1" else 3
        Wout, Dout = W + 2 * t, D + 2 * t
        zb = Z0 - n * t
        hinge_front = Z1 + (n - 1) * t
        box((X0, Y0, zb, X1, Y1, Z0), "floor", "Đáy (cánh đáy)")
        box((X0 - t, Y0 - t, zb, X1 + t, Y0, hinge_front), name="Vách trước")
        box((X0 - t, Y1, zb, X1 + t, Y1 + t, Z1 + t), name="Vách sau")
        box((X0 - t, Y0, zb, X0, Y1, Z1), name="Vách trái")
        box((X1, Y0, zb, X1 + t, Y1, Z1), name="Vách phải")
        Ls = min(Dout / 2 if kind == "A1" else Dout, Wout / 2)
        box((X0 - t, Y0, Z1, X0 - t + Ls, Y1, Z1 + t), "lid", "Cánh ngắn trái",
            _rot((0, 1, 0), (X0 - t, 0, Z1), -ANG_SHORT))
        box((X1 + t - Ls, Y0, Z1, X1 + t, Y1, Z1 + t), "lid", "Cánh ngắn phải",
            _rot((0, 1, 0), (X1 + t, 0, Z1), ANG_SHORT))
        if kind == "A1":
            Lf = Dout / 2
            ops_f = _rot((1, 0, 0), (0, Y0 - t, Z1 + t), ANG_LONG)
            box((X0 - t, Y0 - t, Z1 + t, X1 + t, Y0 - t + Lf, Z1 + 2 * t), "lid", "Cánh dài trước", ops_f)
            box((X0 - t, Y1 + t - Lf, Z1 + t, X1 + t, Y1 + t, Z1 + 2 * t), "lid", "Cánh dài sau",
                _rot((1, 0, 0), (0, Y1 + t, Z1 + t), -ANG_LONG))
            ztop = Z1 + 2 * t
        else:
            Lf = Dout
            box((X0 - t, Y1 + t - Dout, Z1 + t, X1 + t, Y1 + t, Z1 + 2 * t), "lid", "Cánh dài sau (lớp dưới)",
                _rot((1, 0, 0), (0, Y1 + t, Z1 + t), -ANG_LONG))
            ops_f = _rot((1, 0, 0), (0, Y0 - t, Z1 + 2 * t), ANG_LONG)
            box((X0 - t, Y0 - t, Z1 + 2 * t, X1 + t, Y0 - t + Dout, Z1 + 3 * t), "lid", "Cánh dài trước (lớp trên)", ops_f)
            ztop = Z1 + 3 * t
        wall_h = hinge_front - zb
        if label:
            text(label, (cx + 0.12 * Wout, Y0 - t - 0.5, zb + wall_h * 0.5), FRONT[0], FRONT[1],
                 label_h(Wout * 0.7, wall_h, 0.2))
            text(label, (cx + 0.12 * Wout, Y0 - t + Lf * 0.45, ztop + 0.5), TOP[0], TOP[1],
                 label_h(Wout * 0.7, Lf, 0.18), "lid", ops_f)
        if P.get("arrows"):
            s = min(Dout * 0.35, wall_h * 0.6)
            arrows((X1 + t + 0.5, (Y0 + Y1) / 2, zb + wall_h * 0.5), RIGHT[0], RIGHT[1], s)
            arrows((X0 - t + s * 0.8, Y0 - t - 0.5, zb + wall_h * 0.5), FRONT[0], FRONT[1], s)

    elif kind == "TELE":
        g = TELE_GAP
        zb = Z0 - t
        box((X0 - t, Y0 - t, zb, X1 + t, Y1 + t, Z0), "floor", "Đáy thân")
        box((X0 - t, Y0 - t, Z0, X1 + t, Y0, Z1), name="Thân – vách trước")
        box((X0 - t, Y1, Z0, X1 + t, Y1 + t, Z1), name="Thân – vách sau")
        box((X0 - t, Y0, Z0, X0, Y1, Z1), name="Thân – vách trái")
        box((X1, Y0, Z0, X1 + t, Y1, Z1), name="Thân – vách phải")
        Hl = max(30.0, min(H + t, (H + t) * P.get("lid_ratio", 100.0) / 100.0))
        lx0, ly0, lx1, ly1 = X0 - 2 * t - g, Y0 - 2 * t - g, X1 + 2 * t + g, Y1 + 2 * t + g
        lz0, lz1 = Z1 - Hl, Z1 + t
        gap = max(100.0, 0.15 * (ly1 - ly0))
        cy, cz = (ly0 + ly1) / 2, (lz0 + lz1) / 2
        ops = [("rot", (1, 0, 0), (0, cy, cz), 180.0),
               ("move", (0, (ly1 + gap) - ly0, zb - lz0))]
        box((lx0, ly0, Z1, lx1, ly1, lz1), "lid", "Nắp – mặt trên", ops)
        box((lx0, ly0, lz0, lx1, ly0 + t, Z1), "lid", "Nắp – vách trước", ops)
        box((lx0, ly1 - t, lz0, lx1, ly1, Z1), "lid", "Nắp – vách sau", ops)
        box((lx0, ly0 + t, lz0, lx0 + t, ly1 - t, Z1), "lid", "Nắp – vách trái", ops)
        box((lx1 - t, ly0 + t, lz0, lx1, ly1 - t, Z1), "lid", "Nắp – vách phải", ops)
        Wl = lx1 - lx0
        if label:
            text(label, (cx + 0.12 * Wl, ly0 - 0.5, (lz0 + Z1) / 2), FRONT[0], FRONT[1],
                 label_h(Wl * 0.7, Hl, 0.25), "lid", ops)
            text(label, (cx + 0.12 * Wl, (ly0 + ly1) / 2 - 0.15 * (ly1 - ly0), lz1 + 0.5), TOP[0], TOP[1],
                 label_h(Wl * 0.7, ly1 - ly0, 0.12), "lid", ops)
        if P.get("arrows"):
            s = min((ly1 - ly0) * 0.35, Hl * 0.6)
            arrows((lx1 + 0.5, (ly0 + ly1) / 2, (lz0 + Z1) / 2), RIGHT[0], RIGHT[1], s, "lid", ops)
            sb = min((Y1 - Y0) * 0.35, (Z1 - zb) * 0.6)
            arrows((X1 + t + 0.5, (Y0 + Y1) / 2, (zb + Z1) / 2), RIGHT[0], RIGHT[1], sb)

    elif kind == "TRAY":
        t2 = 2 * t
        zb = Z0 - t
        box((X0 - t2, Y0 - t2, zb, X1 + t2, Y1 + t2, Z0), "floor", "Đáy khay")
        box((X0 - t2, Y0 - t2, Z0, X1 + t2, Y0, Z1), name="Vách trước (2 lớp)")
        box((X0 - t2, Y1, Z0, X1 + t2, Y1 + t2, Z1), name="Vách sau")
        box((X0 - t2, Y0, Z0, X0, Y1, Z1), name="Vách trái (2 lớp)")
        box((X1, Y0, Z0, X1 + t2, Y1, Z1), name="Vách phải (2 lớp)")
        lip = min(60.0, 0.5 * (Z1 - Z0))
        ops = _rot((1, 0, 0), (0, Y1 + t2, Z1), -ANG_TRAY)
        box((X0 - t2, Y0 - 3 * t, Z1, X1 + t2, Y1 + t2, Z1 + t), "lid", "Nắp liền", ops)
        box((X0 - t2, Y0 - 3 * t, Z1 - lip, X1 + t2, Y0 - t2, Z1), "lid", "Gờ gài nắp", ops)
        Wout = W + 2 * t2
        if label:
            fh = (Z1 - lip) - zb
            text(label, (cx + 0.12 * Wout, Y0 - t2 - 0.5, zb + fh * 0.5), FRONT[0], FRONT[1],
                 label_h(Wout * 0.7, fh, 0.3))
            text(label, (cx + 0.12 * Wout, (Y0 + Y1) / 2 - 0.15 * D, Z1 + t + 0.5), TOP[0], TOP[1],
                 label_h(Wout * 0.7, D, 0.12), "lid", ops)
        if P.get("arrows"):
            s = min(D * 0.35, (Z1 - zb) * 0.6)
            arrows((X1 + t2 + 0.5, (Y0 + Y1) / 2, (zb + Z1) / 2), RIGHT[0], RIGHT[1], s)
    return parts


def parts_bbox(parts):
    bbs = [p["bb"] for p in parts if p["kind"] == "box"]
    return (min(b[0] for b in bbs), min(b[1] for b in bbs), min(b[2] for b in bbs),
            max(b[3] for b in bbs), max(b[4] for b in bbs), max(b[5] for b in bbs))


def _slabs_corner(axis_ranges_face, axis_ranges_region):
    """3 tấm tạo thành góc chữ L 3 chiều."""
    out = []
    for a in range(3):
        r = [axis_ranges_region[i] if i != a else axis_ranges_face[i] for i in range(3)]
        out.append((r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1]))
    return out


def insert_parts(goods, ins):
    """Chèn lót quanh hàng. Mỗi part: {mat, name, bbs:[...] (gộp boolean union)}."""
    gx0, gy0, gz0, gx1, gy1, gz1 = goods
    side = zb = zt = 0.0
    parts = []

    def env():
        return (gx0 - side, gy0 - side, gz0 - zb, gx1 + side, gy1 + side, gz1 + zt)

    def ring(th, mat, name):
        x0, y0, z0, x1, y1, z1 = env()
        parts.append({"mat": mat, "name": name + " – trước", "bbs": [(x0 - th, y0 - th, z0, x1 + th, y0, z1)]})
        parts.append({"mat": mat, "name": name + " – sau", "bbs": [(x0 - th, y1, z0, x1 + th, y1 + th, z1)]})
        parts.append({"mat": mat, "name": name + " – trái", "bbs": [(x0 - th, y0, z0, x0, y1, z1)]})
        parts.append({"mat": mat, "name": name + " – phải", "bbs": [(x1, y0, z0, x1 + th, y1, z1)]})

    if "pe" in ins:
        side += ins["pe"]; zb += ins["pe"]; zt += ins["pe"]
        parts.append({"mat": "pe", "name": "Túi PE", "bbs": [env()]})
    if "frame" in ins:
        ring(ins["frame"], "frame", "Khung gỗ"); side += ins["frame"]
    if "honey" in ins:
        ring(ins["honey"], "honey", "Tấm chèn"); side += ins["honey"]
    if "sheet" in ins:
        x0, y0, z0, x1, y1, z1 = env(); ts = ins["sheet"]
        parts.append({"mat": "sheet", "name": "Tấm EPE đáy", "bbs": [(x0, y0, z0 - ts, x1, y1, z0)]})
        parts.append({"mat": "sheet", "name": "Tấm EPE nắp", "bbs": [(x0, y0, z1, x1, y1, z1 + ts)]})
        zb += ts; zt += ts
    tc, te = ins.get("corner", 0.0), ins.get("edge", 0.0)
    if tc or te:
        e = env()
        lo, hi = e[:3], e[3:]
        dims = [hi[i] - lo[i] for i in range(3)]
        Lc = min(120.0, 0.3 * min(dims)) if tc else 0.0
        if tc:
            for sx in (0, 1):
                for sy in (0, 1):
                    for sz in (0, 1):
                        s = (sx, sy, sz)
                        face = [(lo[i] - tc, lo[i]) if s[i] == 0 else (hi[i], hi[i] + tc) for i in range(3)]
                        reg = [(lo[i] - tc, lo[i] + Lc) if s[i] == 0 else (hi[i] - Lc, hi[i] + tc) for i in range(3)]
                        parts.append({"mat": "corner", "name": "Góc xốp", "bbs": _slabs_corner(face, reg)})
        if te:
            Le = min(50.0, 0.3 * min(dims))
            for a in range(3):
                b, c = [i for i in range(3) if i != a]
                for sb in (0, 1):
                    for sc_ in (0, 1):
                        rng = [None, None, None]
                        rng[a] = (lo[a] + Lc, hi[a] - Lc)
                        if rng[a][1] - rng[a][0] < 10:
                            continue
                        fb = (lo[b] - te, lo[b]) if sb == 0 else (hi[b], hi[b] + te)
                        rb = (lo[b] - te, lo[b] + Le) if sb == 0 else (hi[b] - Le, hi[b] + te)
                        fc = (lo[c] - te, lo[c]) if sc_ == 0 else (hi[c], hi[c] + te)
                        rc = (lo[c] - te, lo[c] + Le) if sc_ == 0 else (hi[c] - Le, hi[c] + te)
                        s1, s2 = list(rng), list(rng)
                        s1[b], s1[c] = fb, rc
                        s2[b], s2[c] = rb, fc
                        bbs = [(r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1]) for r in (s1, s2)]
                        parts.append({"mat": "edge", "name": "Nẹp cạnh", "bbs": bbs})
    return parts


# =====================================================================
#  BẢN TRẢI PHẲNG (2D, mm)
# =====================================================================
def _poly_area(pts):
    a = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        a += x1 * y2 - x2 * y1
    return abs(a) / 2.0


def _blank_rsc(kind, W, D, H, t):
    n = 2 if kind == "A1" else 3
    g = GLUE
    Lc, Dc, Hc = W + t, D + t, H + n * t
    F = Dc / 2 if kind == "A1" else Dc
    hs = max(2.0, t) / 2
    taper = min(g * 0.6, Hc * 0.15)
    xs = [g, g + Lc, g + Lc + Dc, g + 2 * Lc + Dc, g + 2 * Lc + 2 * Dc]
    X, Wt = xs[4], 2 * F + Hc
    pts = [(g, F), (g, 0)]
    for i in range(4):
        r = xs[i + 1]
        pts += [(r - hs, 0), (r - hs, F), (r + hs, F), (r + hs, 0)] if i < 3 else [(X, 0)]
    pts.append((X, Wt))
    for i in range(3, -1, -1):
        l = xs[i]
        pts += [(l + hs, Wt), (l + hs, F + Hc), (l - hs, F + Hc), (l - hs, Wt)] if i > 0 else [(g, Wt)]
    pts += [(g, F + Hc), (0, F + Hc - taper), (0, F + taper)]
    crease = [((g, F), (X, F)), ((g, F + Hc), (X, F + Hc))] + [((x, F), (x, F + Hc)) for x in xs[:4]]
    labels = []
    for i, (nm, w) in enumerate(zip(["W", "D", "W", "D"], [Lc, Dc, Lc, Dc])):
        cx = (xs[i] + xs[i + 1]) / 2
        labels.append(("%s %d" % (nm, round(w)), cx, F + Hc / 2))
        labels.append(("cánh %d" % round(F), cx, F / 2))
        labels.append(("cánh %d" % round(F), cx, F + Hc + F / 2))
    return {"name": "Thùng " + kind, "cut": [pts], "cut_lines": [], "crease": crease, "labels": labels}


def _blank_tray(name, a, b, h):
    """Khay (thân/nắp âm dương): đáy a×b, vách h, tai góc dán vào vách ngắn."""
    cf = min(0.8 * h, 0.45 * b)
    pts = [(-cf, -h), (a + cf, -h), (a + cf, 0), (a + h, 0), (a + h, b), (a + cf, b),
           (a + cf, b + h), (-cf, b + h), (-cf, b), (-h, b), (-h, 0), (-cf, 0)]
    cut_lines = [((a, 0), (a + cf, 0)), ((-cf, 0), (0, 0)), ((a, b), (a + cf, b)), ((-cf, b), (0, b))]
    crease = [((0, 0), (a, 0)), ((0, b), (a, b)), ((0, 0), (0, b)), ((a, 0), (a, b)),
              ((0, -h), (0, 0)), ((a, -h), (a, 0)), ((0, b), (0, b + h)), ((a, b), (a, b + h))]
    labels = [("Đáy %d × %d" % (round(a), round(b)), a / 2, b / 2),
              ("vách %d" % round(h), a / 2, -h / 2), ("vách %d" % round(h), a / 2, b + h / 2),
              ("vách", -h / 2, b / 2), ("vách", a + h / 2, b / 2)]
    return {"name": name, "cut": [pts], "cut_lines": cut_lines, "crease": crease, "labels": labels}


def _blank_mailer(W, D, H, t):
    a, b, h = W + 2 * t, D + 2 * t, H + t
    e = min(0.9 * h, 0.45 * b)
    lid = b + t
    lip = min(60.0, 0.5 * H)
    ytop = b + h + lid + lip
    pts = [(0, -2 * h), (a, -2 * h), (a, -h), (a + e, -h), (a + e, 0), (a + 2 * h, 0), (a + 2 * h, b),
           (a, b), (a, ytop), (0, ytop), (0, b), (-2 * h, b), (-2 * h, 0), (-e, 0), (-e, -h), (0, -h)]
    cut_lines = [((a, 0), (a + e, 0)), ((-e, 0), (0, 0))]
    crease = [((0, 0), (a, 0)), ((0, b), (a, b)), ((0, 0), (0, b)), ((a, 0), (a, b)),
              ((0, -h), (a, -h)), ((-h, 0), (-h, b)), ((a + h, 0), (a + h, b)),
              ((0, -h), (0, 0)), ((a, -h), (a, 0)),
              ((0, b + h), (a, b + h)), ((0, b + h + lid), (a, b + h + lid))]
    labels = [("Đáy %d × %d" % (round(a), round(b)), a / 2, b / 2),
              ("vách trước", a / 2, -h / 2), ("lớp gập trong", a / 2, -1.5 * h),
              ("vách sau", a / 2, b + h / 2), ("Nắp", a / 2, b + h + lid / 2),
              ("gờ gài", a / 2, b + h + lid + lip / 2)]
    return {"name": "Khay nắp liền", "cut": [pts], "cut_lines": cut_lines, "crease": crease, "labels": labels}


def dieline(kind, inner, t, lid_ratio=100.0):
    """Trả về danh sách phôi đã xếp cạnh nhau, toạ độ ≥ 0, kèm kích thước & diện tích."""
    W, D, H = inner
    if kind in ("A1", "FOL"):
        blanks = [_blank_rsc(kind, W, D, H, t)]
    elif kind == "TELE":
        Hl = max(30.0, min(H + t, (H + t) * lid_ratio / 100.0))
        blanks = [_blank_tray("Thân âm dương", W + t, D + t, H + t / 2),
                  _blank_tray("Nắp âm dương", W + 3 * t + 2 * TELE_GAP, D + 3 * t + 2 * TELE_GAP, Hl)]
    else:
        blanks = [_blank_mailer(W, D, H, t)]
    u = 0.0
    for bl in blanks:
        xs = [p[0] for p in bl["cut"][0]]
        ys = [p[1] for p in bl["cut"][0]]
        mx, my = min(xs), min(ys)
        bl["size"] = (max(xs) - mx, max(ys) - my)
        bl["area"] = sum(_poly_area(c) for c in bl["cut"]) / 1e6
        dx, dy = u - mx, -my
        sh = lambda p: (p[0] + dx, p[1] + dy)
        bl["cut"] = [[sh(p) for p in c] for c in bl["cut"]]
        bl["cut_lines"] = [(sh(a), sh(b)) for a, b in bl["cut_lines"]]
        bl["crease"] = [(sh(a), sh(b)) for a, b in bl["crease"]]
        bl["labels"] = [(s, x + dx, y + dy) for s, x, y in bl["labels"]]
        bl["origin"] = (u, 0.0)
        u += bl["size"][0] + max(200.0, 0.1 * bl["size"][0])
    return blanks


# =====================================================================
#  PHẦN CHẠY TRONG RHINO
# =====================================================================
if IN_RHINO:

    KRAFT = sd.Color.FromArgb(196, 149, 99)
    MAT_COLORS = {
        "pe": (sd.Color.FromArgb(150, 200, 235), 0.75),
        "frame": (sd.Color.FromArgb(214, 176, 120), 0.0),
        "honey": (sd.Color.FromArgb(222, 196, 150), 0.0),
        "sheet": (sd.Color.FromArgb(245, 245, 240), 0.0),
        "corner": (sd.Color.FromArgb(250, 250, 250), 0.0),
        "edge": (sd.Color.FromArgb(150, 105, 60), 0.0),
    }

    def unit_k():
        """Hệ số đổi mm -> đơn vị model."""
        return Rhino.RhinoMath.UnitScale(Rhino.UnitSystem.Millimeters, sc.doc.ModelUnitSystem)

    # ---------------- layer / vật liệu ----------------
    def ensure_material(name, color, transparency=0.0):
        idx = sc.doc.Materials.Find(name, True)
        if idx < 0:
            m = Rhino.DocObjects.Material()
            m.Name = name
            m.DiffuseColor = color
            m.Transparency = transparency
            idx = sc.doc.Materials.Add(m)
        return idx

    def ensure_layer(path, color=None, material=None, linetype=None):
        idx = sc.doc.Layers.FindByFullPath(path, -1)
        if idx >= 0:
            return idx
        parent_id = System.Guid.Empty
        if "::" in path:
            pidx = ensure_layer(path.rsplit("::", 1)[0])
            parent_id = sc.doc.Layers[pidx].Id
        lay = Rhino.DocObjects.Layer()
        lay.Name = path.rsplit("::", 1)[-1]
        lay.ParentLayerId = parent_id
        if color is not None:
            lay.Color = color
        if material is not None:
            lay.RenderMaterialIndex = material
        if linetype:
            lt = sc.doc.Linetypes.FindName(linetype)
            if lt is not None:
                lay.LinetypeIndex = lt.Index
        return sc.doc.Layers.Add(lay)

    def ensure_dimstyle(th):
        name = "Carton_%d" % th
        ds = sc.doc.DimStyles.FindName(name)
        if ds is None:
            idx = sc.doc.DimStyles.Add(name, False)
            ds = sc.doc.DimStyles[idx]
            ds.TextHeight = th
            ds.ArrowLength = th * 0.8
            ds.ExtensionLineExtension = th * 0.4
            ds.ExtensionLineOffset = th * 0.4
            ds.TextGap = th * 0.3
            ds.LengthResolution = 0
            sc.doc.DimStyles.Modify(ds, idx, True)
        return name

    # ---------------- thêm object ----------------
    def add_geo(geo, layer, cid, role, name="", color=None, params=None):
        attr = Rhino.DocObjects.ObjectAttributes()
        attr.LayerIndex = layer
        if name:
            attr.Name = name
        attr.SetUserString("carton_id", cid)
        attr.SetUserString("carton_role", role)
        if params is not None:
            attr.SetUserString("carton_params", params)
        if color is not None:
            attr.ColorSource = Rhino.DocObjects.ObjectColorSource.ColorFromObject
            attr.ObjectColor = color
        if isinstance(geo, rg.Brep):
            return sc.doc.Objects.AddBrep(geo, attr)
        if isinstance(geo, rg.TextEntity):
            return sc.doc.Objects.AddText(geo, attr)
        if isinstance(geo, rg.Hatch):
            return sc.doc.Objects.AddHatch(geo, attr)
        if isinstance(geo, rg.Curve):
            return sc.doc.Objects.AddCurve(geo, attr)
        raise TypeError(str(type(geo)))

    def tag(oid, layer, cid, role, color=None):
        obj = sc.doc.Objects.FindId(oid)
        if obj is None:
            return
        a = obj.Attributes.Duplicate()
        a.LayerIndex = layer
        a.SetUserString("carton_id", cid)
        a.SetUserString("carton_role", role)
        if color is not None:
            a.ColorSource = Rhino.DocObjects.ObjectColorSource.ColorFromObject
            a.ObjectColor = color
        sc.doc.Objects.ModifyAttributes(oid, a, True)

    def bb_brep(bb):
        return rg.Box(rg.BoundingBox(rg.Point3d(bb[0], bb[1], bb[2]), rg.Point3d(bb[3], bb[4], bb[5]))).ToBrep()

    def ops_xform(ops):
        x = rg.Transform.Identity
        for op in ops:
            if op[0] == "rot":
                r = rg.Transform.Rotation(math.radians(op[3]), rg.Vector3d(*op[1]), rg.Point3d(*op[2]))
            else:
                r = rg.Transform.Translation(rg.Vector3d(*op[1]))
            x = r * x
        return x

    def make_text(s, origin, xaxis, yaxis, h):
        pl = rg.Plane(rg.Point3d(*origin), rg.Vector3d(*xaxis), rg.Vector3d(*yaxis))
        te = rg.TextEntity.Create(s, pl, sc.doc.DimStyles.Current, False, 0, 0)
        te.TextHeight = h
        te.Justification = rg.TextJustification.MiddleCenter
        return te

    def make_arrows(origin, xaxis, yaxis, s):
        """Ký hiệu ISO 780 'hướng lên' – trả về list Hatch."""
        pl = rg.Plane(rg.Point3d(*origin), rg.Vector3d(*xaxis), rg.Vector3d(*yaxis))
        shapes = []
        for c in (-0.2, 0.2):
            shapes.append([(c, 0.5), (c + 0.15, 0.25), (c + 0.05, 0.25), (c + 0.05, -0.2),
                           (c - 0.05, -0.2), (c - 0.05, 0.25), (c - 0.15, 0.25)])
        shapes.append([(-0.38, -0.36), (0.38, -0.36), (0.38, -0.28), (-0.38, -0.28)])
        pat = sc.doc.HatchPatterns.FindName("Solid")
        pidx = pat.Index if pat is not None else 0
        out = []
        for sh in shapes:
            pts = [pl.PointAt(u * s, v * s) for u, v in sh]
            pts.append(pts[0])
            crv = rg.PolylineCurve(List[rg.Point3d](pts))
            hs = rg.Hatch.Create(crv, pidx, 0.0, 1.0, sc.doc.ModelAbsoluteTolerance)
            if hs:
                out.extend(list(hs))
        return out

    def realize(part, opened, xf_model):
        """Tạo geometry (list) cho 1 part 3D, áp phép mở (nếu opened) rồi đổi đơn vị."""
        x = xf_model * (ops_xform(part["ops"]) if opened else rg.Transform.Identity)
        k = part["kind"]
        if k == "box":
            geos = [bb_brep(part["bb"])]
        elif k == "text":
            if part["h"] <= 0:
                return []
            geos = [make_text(part["text"], part["o"], part["x"], part["y"], part["h"])]
        else:
            geos = make_arrows(part["o"], part["x"], part["y"], part["s"])
        for g in geos:
            g.Transform(x)
        return geos

    # ---------------- dựng thùng ----------------
    def build_carton(P, opened, xf_model, layers, cid, role_filter=None, params_json=None, role_override=None):
        ids = []
        for part in carton_parts(P):
            if role_filter and part["role"] not in role_filter:
                continue
            role = role_override or part["role"]
            is_print = part["kind"] != "box"
            layer = layers["print"] if is_print else layers["carton"]
            color = sd.Color.FromArgb(40, 28, 18) if is_print else None
            for g in realize(part, opened, xf_model):
                ids.append(add_geo(g, layer, cid, role, part.get("name", ""), color,
                                   params_json if part["role"] == "floor" else None))
        return ids

    def build_inserts(goods, ins, layers, cid, k):
        ids = []
        S = rg.Transform.Scale(rg.Point3d.Origin, k)
        tol = sc.doc.ModelAbsoluteTolerance
        for part in insert_parts(goods, ins):
            breps = [bb_brep(b) for b in part["bbs"]]
            if len(breps) > 1:
                u = rg.Brep.CreateBooleanUnion(List[rg.Brep](breps), tol / k if k else tol)
                if u and len(u) > 0:
                    breps = list(u)
            for b in breps:
                b.Transform(S)
                ids.append(add_geo(b, layers["ins_" + part["mat"]], cid, "insert", part["name"]))
        return ids

    def find_carton(cid):
        return [o for o in sc.doc.Objects if o.Attributes.GetUserString("carton_id") == cid]

    # ---------------- đóng / mở thùng đã tạo ----------------
    def toggle(cid):
        objs = find_carton(cid)
        floor = [o for o in objs if o.Attributes.GetUserString("carton_role") == "floor"]
        if not floor:
            print("Không tìm thấy dữ liệu thùng (thiếu mảnh đáy).")
            return
        params = json.loads(floor[0].Attributes.GetUserString("carton_params"))
        P = params["P"]
        opened = not params["opened"]
        k = unit_k()
        bb = floor[0].Geometry.GetBoundingBox(True)
        m0 = params["floor_min"]
        delta = rg.Vector3d(bb.Min.X - m0[0], bb.Min.Y - m0[1], bb.Min.Z - m0[2])
        xf = rg.Transform.Translation(delta) * rg.Transform.Scale(rg.Point3d.Origin, k)
        lid_objs = [o for o in objs if o.Attributes.GetUserString("carton_role") == "lid"]
        layers = {"carton": params["layer_carton"], "print": params["layer_print"]}
        for lk in ("carton", "print"):
            layers[lk] = sc.doc.Layers.FindByFullPath(layers[lk], -1)
            if layers[lk] < 0:
                layers[lk] = sc.doc.Layers.CurrentLayerIndex
        rs.EnableRedraw(False)
        for o in lid_objs:
            sc.doc.Objects.Delete(o, True)
        new_ids = build_carton(P, opened, xf, layers, cid, role_filter=("lid",))
        grp = params.get("group")
        if grp and rs.IsGroup(grp):
            rs.AddObjectsToGroup(new_ids, grp)
        params["opened"] = opened
        a = floor[0].Attributes.Duplicate()
        a.SetUserString("carton_params", json.dumps(params))
        sc.doc.Objects.ModifyAttributes(floor[0].Id, a, True)
        rs.EnableRedraw(True)
        print("%s: đã %s nắp." % (params.get("name", "Thùng"), "MỞ" if opened else "ĐÓNG"))

    # =================================================================
    #  HỘP THOẠI
    # =================================================================
    def _stepper(val, mn=0.0, mx=100000.0, dec=0, inc=1.0, width=70):
        s = forms.NumericStepper()
        s.MinValue, s.MaxValue, s.DecimalPlaces, s.Increment = mn, mx, dec, inc
        s.Value = float(val)
        s.Width = width
        return s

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

    def _dropdown(items, idx):
        d = forms.DropDown()
        for it in items:
            d.Items.Add(it)
        d.SelectedIndex = idx
        return d

    def _group(title, layout):
        g = forms.GroupBox()
        g.Text = title
        g.Content = layout
        return g

    def _layout():
        l = forms.DynamicLayout()
        l.Spacing = drawing.Size(6, 4)
        l.Padding = drawing.Padding(6)
        return l

    def show_dialog(goods, o):
        """Trả về dict tuỳ chọn hoặc None nếu huỷ."""
        gw, gd, gh = goods[3] - goods[0], goods[4] - goods[1], goods[5] - goods[2]
        busy = [False]
        ok = [False]

        dlg = forms.Dialog()
        dlg.Title = "Tạo thùng carton"
        dlg.Resizable = True

        # ---- cột trái: hàng & thùng
        tb_name = forms.TextBox(); tb_name.Text = o["name"]
        dd_cat = _dropdown(CATEGORIES, CATEGORIES.index(o["category"]) if o["category"] in CATEGORIES else len(CATEGORIES) - 1)
        dd_kind = _dropdown([BOX_NAME[k] for k in BOX_KEYS], BOX_KEYS.index(o["kind"]))
        lb_rec = _label("", width=330)
        bt_rec = forms.Button(); bt_rec.Text = "Áp dụng gợi ý"
        board_names = [b for b, _ in BOARDS]
        dd_board = _dropdown(board_names, board_names.index(o["board"]) if o["board"] in board_names else 1)
        st_t = _stepper(o["t"], 0.5, 30, 1, 0.5)
        st_cs = _stepper(o["cs"], 0, 500)
        st_ct = _stepper(o["ct"], 0, 500)
        st_lid = _stepper(o["lid_ratio"], 20, 100, 0, 5)
        cb_auto = _check("Tự tính lọt lòng theo hàng + chèn lót + khe hở", o["auto_inner"])
        st_w = _stepper(o["inner"][0], 1, 100000)
        st_d = _stepper(o["inner"][1], 1, 100000)
        st_h = _stepper(o["inner"][2], 1, 100000)

        L = _layout()
        L.AddRow(_label("Group hàng (W×D×H):"), _label("%d × %d × %d mm" % (round(gw), round(gd), round(gh)), True))
        L.AddRow(_label("Tên packing:"), tb_name)
        L.AddRow(_label("Nhóm hàng:"), dd_cat)
        L.AddRow(_label("Loại thùng:"), dd_kind)
        L.AddRow(lb_rec)
        L.AddRow(bt_rec)
        L.AddRow(_label("Bìa:"), dd_board)
        L.AddRow(_label("Độ dày bìa (mm):"), st_t)
        L.AddRow(_label("Khe hở mỗi bên (mm):"), st_cs)
        L.AddRow(_label("Khe hở trên / dưới (mm):"), st_ct)
        L.AddRow(_label("Cao nắp âm dương (% cao):"), st_lid)
        L.AddRow(cb_auto)
        L.AddRow(_label("Lọt lòng W (mm):"), st_w)
        L.AddRow(_label("Lọt lòng D (mm):"), st_d)
        L.AddRow(_label("Lọt lòng H (mm):"), st_h)
        left = _group("Hàng & thùng", L)

        # ---- cột phải: chèn lót + thể hiện
        cb_ins = _check("Dùng vật liệu chèn lót", o["use_inserts"])
        ins_cb, ins_st = {}, {}
        R1 = _layout()
        R1.AddRow(cb_ins)
        for key, nm, _ in INSERTS:
            ins_cb[key] = _check(nm, o["inserts_on"].get(key, False))
            ins_st[key] = _stepper(o["inserts_t"].get(key, 5.0), 0.5, 300, 1, 1)
            R1.AddRow(ins_cb[key], ins_st[key])
        R1.AddRow(_label("(số bên phải = độ dày, mm)"))
        right1 = _group("Chèn lót", R1)

        dd_state = _dropdown(["Đóng nắp", "Mở nắp"], 1 if o["state"] == "open" else 0)
        cb_twin = _check("Thêm 1 thùng đã đóng bên cạnh", o["twin"])
        cb_dims = _check("Đường kích thước", o["dims"])
        cb_notes = _check("Ghi chú thông số (như bảng PACKING)", o["notes"])
        tb_label = forms.TextBox(); tb_label.Text = o["label"]
        cb_arrows = _check("In ký hiệu ↑↑ hướng lên", o["arrows"])
        st_limit = _stepper(o["limit"], 0, 100000, 0, 10)
        cb_die = _check("Vẽ bản trải phẳng (dieline)", o["dieline"])
        cb_dwg = _check("Xuất dieline ra AutoCAD (.dwg)", o["dwg"])
        R2 = _layout()
        R2.AddRow(_label("Trạng thái nắp:"), dd_state)
        R2.AddRow(cb_twin)
        R2.AddRow(cb_dims)
        R2.AddRow(cb_notes)
        R2.AddRow(_label("Chữ in trên thùng:"), tb_label)
        R2.AddRow(cb_arrows)
        R2.AddRow(_label("Giới hạn tổng 3 chiều (mm):"), st_limit)
        R2.AddRow(cb_die)
        R2.AddRow(cb_dwg)
        right2 = _group("Thể hiện", R2)

        RC = forms.DynamicLayout()
        RC.Spacing = drawing.Size(6, 6)
        RC.Add(right1)
        RC.Add(right2)

        lb_sum = _label("", width=700)
        bt_ok = forms.Button(); bt_ok.Text = "Tạo thùng"
        bt_cancel = forms.Button(); bt_cancel.Text = "Huỷ"
        btns = forms.StackLayout()
        btns.Orientation = forms.Orientation.Horizontal
        btns.Spacing = 8
        btns.Items.Add(forms.StackLayoutItem(bt_ok))
        btns.Items.Add(forms.StackLayoutItem(bt_cancel))

        main = forms.DynamicLayout()
        main.Spacing = drawing.Size(8, 8)
        main.Padding = drawing.Padding(10)
        main.BeginHorizontal()
        main.Add(left)
        main.Add(RC)
        main.EndHorizontal()
        main.Add(lb_sum)
        main.Add(btns)
        dlg.Content = main
        dlg.DefaultButton = bt_ok
        dlg.AbortButton = bt_cancel

        # ---- đọc / cập nhật
        def read():
            o["name"] = tb_name.Text.strip()
            o["category"] = CATEGORIES[max(0, dd_cat.SelectedIndex)]
            o["kind"] = BOX_KEYS[max(0, dd_kind.SelectedIndex)]
            o["board"] = board_names[max(0, dd_board.SelectedIndex)]
            o["t"] = st_t.Value
            o["cs"], o["ct"], o["lid_ratio"] = st_cs.Value, st_ct.Value, st_lid.Value
            o["auto_inner"] = bool(cb_auto.Checked)
            o["inner"] = [st_w.Value, st_d.Value, st_h.Value]
            o["use_inserts"] = bool(cb_ins.Checked)
            for key in ins_cb:
                o["inserts_on"][key] = bool(ins_cb[key].Checked)
                o["inserts_t"][key] = ins_st[key].Value
            o["state"] = "open" if dd_state.SelectedIndex == 1 else "closed"
            o["twin"], o["dims"], o["notes"] = bool(cb_twin.Checked), bool(cb_dims.Checked), bool(cb_notes.Checked)
            o["label"] = tb_label.Text
            o["arrows"] = bool(cb_arrows.Checked)
            o["limit"] = st_limit.Value
            o["dieline"], o["dwg"] = bool(cb_die.Checked), bool(cb_dwg.Checked)

        def refresh_rec():
            kind, ins, why = recommend(CATEGORIES[max(0, dd_cat.SelectedIndex)], gw, gd, gh)
            sel = dd_kind.SelectedIndex
            dd_kind.Items.Clear()
            for k in BOX_KEYS:
                dd_kind.Items.Add(BOX_NAME[k] + ("   ★ Khuyên dùng" if k == kind else ""))
            dd_kind.SelectedIndex = max(0, sel)
            for key, nm, _ in INSERTS:
                ins_cb[key].Text = nm + ("  ★" if key in ins else "")
            lb_rec.Text = "★ Gợi ý: %s – %s\n   Chèn lót gợi ý: %s" % (
                BOX_NAME[kind], why, ", ".join(INSERT_NAME[i] for i in ins))
            return kind, ins

        def apply_rec(*_):
            busy[0] = True
            kind, ins = refresh_rec()
            dd_kind.SelectedIndex = BOX_KEYS.index(kind)
            cb_ins.Checked = True
            for key in ins_cb:
                ins_cb[key].Checked = key in ins
            busy[0] = False
            update()

        def update(*_):
            if busy[0]:
                return
            busy[0] = True
            try:
                read()
                r = compute(goods, o)
                if o["auto_inner"]:
                    st_w.Value, st_d.Value, st_h.Value = [round(v, 1) for v in r["req"]]
                for s in (st_w, st_d, st_h):
                    s.Enabled = not o["auto_inner"]
                st_lid.Enabled = o["kind"] == "TELE"
                for key in ins_cb:
                    ins_cb[key].Enabled = o["use_inserts"]
                    ins_st[key].Enabled = o["use_inserts"]
                cb_dwg.Enabled = o["dieline"]
                W, D, H = r["inner"]
                ow, od, oh = r["outer"]
                lim = o["limit"]
                verdict = ""
                if lim > 0:
                    verdict = ("< %d MM  ✓ ĐẠT" % lim) if r["sum"] <= lim else ("> %d MM  ✗ VƯỢT GIỚI HẠN" % lim)
                txt = ("Lọt lòng: %d × %d × %d mm   |   Phủ bì: W%d × D%d × H%d mm\n"
                       "Tổng 3 chiều: %d + %d + %d = %d  %s") % (
                    round(W), round(D), round(H), round(ow), round(od), round(oh),
                    round(ow), round(od), round(oh), round(r["sum"]), verdict)
                if r["too_small"]:
                    txt += "\n⚠ Lọt lòng nhỏ hơn cần thiết theo chiều: %s (cần %d × %d × %d)" % (
                        ", ".join(r["too_small"]), *[round(v) for v in r["req"]])
                lb_sum.Text = txt
                lb_sum.TextColor = drawing.Colors.DarkRed if (r["too_small"] or (lim > 0 and r["sum"] > lim)) \
                    else drawing.Colors.DarkGreen
            finally:
                busy[0] = False

        def on_board(*_):
            bt = dict(BOARDS).get(board_names[max(0, dd_board.SelectedIndex)])
            if bt is not None:
                st_t.Value = bt      # kích hoạt update()
            update()

        def on_cat(*_):
            if busy[0]:
                return
            busy[0] = True
            refresh_rec()
            busy[0] = False
            update()

        def on_ok(*_):
            read()
            ok[0] = True
            dlg.Close()

        def on_cancel(*_):
            dlg.Close()

        for s in [st_t, st_cs, st_ct, st_lid, st_w, st_d, st_h, st_limit] + list(ins_st.values()):
            s.ValueChanged += update
        for c in [cb_auto, cb_ins, cb_twin, cb_dims, cb_notes, cb_arrows, cb_die, cb_dwg] + list(ins_cb.values()):
            c.CheckedChanged += update
        dd_board.SelectedIndexChanged += on_board
        for d in [dd_kind, dd_state]:
            d.SelectedIndexChanged += update
        dd_cat.SelectedIndexChanged += on_cat
        bt_rec.Click += apply_rec
        bt_ok.Click += on_ok
        bt_cancel.Click += on_cancel

        busy[0] = True
        refresh_rec()
        busy[0] = False
        if o.get("_first"):
            apply_rec()
        update()
        dlg.ShowModal(Rhino.UI.RhinoEtoApp.MainWindow)
        return o if ok[0] else None

    # =================================================================
    #  TẠO MỚI
    # =================================================================
    def new_group(base):
        n, nm = 1, base
        while sc.doc.Groups.FindName(nm) is not None:
            n += 1
            nm = "%s (%d)" % (base, n)
        return rs.AddGroup(nm)

    def next_packing_name():
        n = 1
        while sc.doc.Layers.FindByFullPath("Packing::PACKING %d" % n, -1) >= 0:
            n += 1
        return "PACKING %d" % n

    def create(goods_ids):
        k = unit_k()
        pts = rs.BoundingBox(goods_ids)
        if not pts:
            print("Không đo được kích thước group hàng.")
            return
        to_mm = 1.0 / k
        goods = (pts[0].X * to_mm, pts[0].Y * to_mm, pts[0].Z * to_mm,
                 pts[6].X * to_mm, pts[6].Y * to_mm, pts[6].Z * to_mm)

        o = json.loads(json.dumps(DEFAULTS))
        last = sc.sticky.get("TaoThungCarton_last")
        if last:
            for key in o:
                if key in last and key not in ("name", "label", "inner"):
                    o[key] = last[key]
        else:
            o["_first"] = True
        o["name"] = next_packing_name()
        o["label"] = o["name"].replace("PACKING", "PACKAGING")
        o = show_dialog(goods, o)
        if o is None:
            return
        o.pop("_first", None)
        sc.sticky["TaoThungCarton_last"] = json.loads(json.dumps(o))
        name = o["name"] or next_packing_name()

        r = compute(goods, o)
        if r["too_small"]:
            if rs.MessageBox("Lọt lòng nhỏ hơn hàng theo chiều %s. Vẫn tạo?" % ", ".join(r["too_small"]), 4 | 48) != 6:
                return

        P = {"kind": o["kind"], "t": o["t"], "box_inner": r["box_inner"], "lid_ratio": o["lid_ratio"],
             "label": o["label"], "arrows": o["arrows"]}
        base = "Packing::" + name
        mk = ensure_material("Carton kraft", KRAFT)
        layers = {
            "carton": ensure_layer(base + "::Carton", KRAFT, mk),
            "print": ensure_layer(base + "::In tren thung", sd.Color.FromArgb(40, 28, 18)),
            "twin": ensure_layer(base + "::Thung da dong", KRAFT, mk),
            "dims": ensure_layer(base + "::Kich thuoc", sd.Color.FromArgb(30, 30, 30)),
            "notes": ensure_layer(base + "::Ghi chu", sd.Color.FromArgb(30, 30, 30)),
        }
        for key, (col, tr) in MAT_COLORS.items():
            if key in r["ins"]:
                mi = ensure_material("Chen lot – " + INSERT_NAME[key], col, tr)
                layers["ins_" + key] = ensure_layer(base + "::Chen lot::" + INSERT_NAME[key], col, mi)

        cid = str(uuid.uuid4())
        S = rg.Transform.Scale(rg.Point3d.Origin, k)
        opened = o["state"] == "open"
        rs.EnableRedraw(False)
        try:
            params = {"P": P, "opened": opened, "name": name,
                      "layer_carton": base + "::Carton", "layer_print": base + "::In tren thung"}
            fl = [p for p in carton_parts(P) if p["role"] == "floor"][0]["bb"]
            params["floor_min"] = [fl[0] * k, fl[1] * k, fl[2] * k]
            pj = json.dumps(params)

            ids = build_carton(P, opened, S, layers, cid, params_json=pj)
            ids += build_inserts(goods, r["ins"], layers, cid, k)
            grp = new_group(name + " - thung")
            rs.AddObjectsToGroup(ids, grp)
            params["group"] = grp
            floor_obj = [i for i in ids if rs.GetUserText(i, "carton_role") == "floor"][0]
            rs.SetUserText(floor_obj, "carton_params", json.dumps(params))

            ob = parts_bbox(carton_parts(P))          # phủ bì (mm, trạng thái đóng)
            Dout = ob[4] - ob[1]
            all3d = list(ids)

            if o["twin"]:
                gap = max(150.0, 0.25 * Dout)
                parts_lid_extent = 0.0
                if opened and o["kind"] in ("A1", "FOL"):
                    parts_lid_extent = Dout / 2 if o["kind"] == "A1" else Dout
                move = rg.Transform.Translation(rg.Vector3d(0, -(Dout + gap + parts_lid_extent) * k, 0))
                twin_layers = {"carton": layers["twin"], "print": layers["print"]}
                tids = build_carton(P, False, move * S, twin_layers, cid + "-twin", role_override="twin")
                rs.AddObjectsToGroup(tids, new_group(name + " - thung da dong"))
                all3d += tids

            if o["dims"]:
                M = max(ob[3] - ob[0], ob[4] - ob[1], ob[5] - ob[2])
                th = int(max(10, round(M * 0.03)))
                style = ensure_dimstyle(th)
                off = max(60.0, 0.12 * M)
                x0, y0, z0, x1, y1, z1 = ob
                P3 = lambda x, y, z: rg.Point3d(x * k, y * k, z * k)
                for a, b, c in [((x0, y1, z1), (x1, y1, z1), (x0, y1, z1 + off)),
                                ((x1, y0, z1), (x1, y1, z1), (x1, y0, z1 + off)),
                                ((x0, y0, z0), (x0, y0, z1), (x0 - off, y0, z0))]:
                    try:
                        did = rs.AddAlignedDimension(P3(*a), P3(*b), P3(*c), style)
                        if did:
                            tag(did, layers["dims"], cid, "dim")
                    except Exception as ex:
                        print("Không tạo được đường kích thước:", ex)

            bball = rs.BoundingBox(all3d)
            ow, od, oh = r["outer"]
            blanks = dieline(o["kind"], r["inner"], o["t"], o["lid_ratio"]) if (o["dieline"] or o["notes"]) else []

            if o["notes"]:
                M = max(ow, od, oh)
                th = max(12.0, round(M * 0.028))
                lim = o["limit"]
                verdict = ""
                if lim > 0:
                    verdict = (" < %d MM" % lim) if r["sum"] <= lim else (" > %d MM (VƯỢT GIỚI HẠN)" % lim)
                ins_txt = ", ".join("%s %gmm" % (INSERT_NAME[kk], v) for kk, v in r["ins"].items()) or "Không"
                lines = [
                    "SIZE : W%d x D%d x H%d MM" % (round(ow), round(od), round(oh)),
                    "%d+%d+%d = %d%s" % (round(ow), round(od), round(oh), round(r["sum"]), verdict),
                    "Lọt lòng: %d x %d x %d MM" % tuple(round(v) for v in r["inner"]),
                    "Thùng: %s · Bìa %s %gmm" % (BOX_NAME[o["kind"]], o["board"], o["t"]),
                    "Nhóm hàng: %s · Chèn lót: %s" % (o["category"], ins_txt),
                ]
                for bl in blanks:
                    lines.append("Phôi %s: %d x %d MM (%.2f m²)" % (bl["name"], round(bl["size"][0]),
                                                                    round(bl["size"][1]), bl["area"]))
                xs = bball[0].X
                ys = bball[0].Y - th * 3 * k
                zs = bball[0].Z
                rows = [(name, th * 1.5, sd.Color.FromArgb(200, 30, 30))] + [(s, th, None) for s in lines]
                y = ys
                for s, h, col in rows:
                    te = rg.TextEntity.Create(s, rg.Plane(rg.Point3d(xs, y, zs), rg.Vector3d.ZAxis),
                                              sc.doc.DimStyles.Current, False, 0, 0)
                    te.TextHeight = h * k
                    te.Justification = rg.TextJustification.TopLeft
                    add_geo(te, layers["notes"], cid, "note", "", col)
                    y -= h * 1.7 * k

            if o["dieline"]:
                die_ids = draw_dieline(blanks, base, cid, k, bball, name, o)
                if o["dwg"] and die_ids:
                    export_dwg(die_ids, name, k)
        finally:
            rs.EnableRedraw(True)
        rs.UnselectAllObjects()
        print("%s: %s – phủ bì W%d × D%d × H%d mm, tổng %d mm." % (
            name, BOX_NAME[o["kind"]], round(r["outer"][0]), round(r["outer"][1]), round(r["outer"][2]), round(r["sum"])))
        print("Chạy lại lệnh và chọn thùng để ĐÓNG/MỞ nắp.")

    # ---------------- vẽ & xuất dieline ----------------
    def draw_dieline(blanks, base, cid, k, bball, name, o):
        if not blanks:
            return []
        L_cut = ensure_layer(base + "::Dieline::Cat", sd.Color.FromArgb(220, 30, 30))
        L_crs = ensure_layer(base + "::Dieline::Can gap", sd.Color.FromArgb(30, 90, 200), linetype="Dashed")
        L_txt = ensure_layer(base + "::Dieline::Chu", sd.Color.FromArgb(40, 40, 40))
        span = max(bball[1].X - bball[0].X, bball[3].Y - bball[0].Y)
        ox = bball[1].X + max(300.0 * k, 0.15 * span)
        oy, oz = bball[0].Y, bball[0].Z
        P = lambda u, v: rg.Point3d(ox + u * k, oy + v * k, oz)
        ids = []
        total_w = max(bl["origin"][0] + bl["size"][0] for bl in blanks)
        total_h = max(bl["size"][1] for bl in blanks)
        fs = max(10.0, 0.022 * max(total_w, total_h))
        for bl in blanks:
            for poly in bl["cut"]:
                pts = [P(u, v) for u, v in poly] + [P(*poly[0])]
                ids.append(add_geo(rg.PolylineCurve(List[rg.Point3d](pts)), L_cut, cid, "dieline"))
            for a, b in bl["cut_lines"]:
                ids.append(add_geo(rg.LineCurve(P(*a), P(*b)), L_cut, cid, "dieline"))
            for a, b in bl["crease"]:
                ids.append(add_geo(rg.LineCurve(P(*a), P(*b)), L_crs, cid, "dieline"))
            for s, u, v in bl["labels"]:
                te = rg.TextEntity.Create(s, rg.Plane(P(u, v), rg.Vector3d.ZAxis), sc.doc.DimStyles.Current, False, 0, 0)
                te.TextHeight = fs * k
                te.Justification = rg.TextJustification.MiddleCenter
                ids.append(add_geo(te, L_txt, cid, "dieline"))
            u0 = bl["origin"][0]
            w, h = bl["size"]
            te = rg.TextEntity.Create("%s – khổ phôi %d × %d mm" % (bl["name"], round(w), round(h)),
                                      rg.Plane(P(u0, h + fs * 2), rg.Vector3d.ZAxis), sc.doc.DimStyles.Current, False, 0, 0)
            te.TextHeight = fs * 1.2 * k
            te.Justification = rg.TextJustification.BottomLeft
            ids.append(add_geo(te, L_txt, cid, "dieline"))
            try:
                style = ensure_dimstyle(int(round(fs)))
                for a, b, c in [((u0, 0), (u0 + w, 0), (u0, -fs * 3)), ((u0 + w, 0), (u0 + w, h), (u0 + w + fs * 3, 0))]:
                    did = rs.AddAlignedDimension(P(*a), P(*b), P(*c), style)
                    if did:
                        tag(did, L_txt, cid, "dieline")
                        ids.append(did)
            except Exception as ex:
                print("Không tạo được kích thước dieline:", ex)
        te = rg.TextEntity.Create("BẢN TRẢI PHẲNG – %s – %s – bìa %s %gmm   (đỏ: cắt · xanh nét đứt: cấn gấp)" % (
            name, BOX_NAME[o["kind"]], o["board"], o["t"]),
            rg.Plane(P(0, total_h + fs * 5), rg.Vector3d.ZAxis), sc.doc.DimStyles.Current, False, 0, 0)
        te.TextHeight = fs * 1.4 * k
        te.Justification = rg.TextJustification.BottomLeft
        ids.append(add_geo(te, L_txt, cid, "dieline"))
        rs.AddObjectsToGroup(ids, new_group(name + " - dieline"))
        return ids

    def export_dwg(ids, name, k):
        path = rs.SaveFileName("Xuất dieline ra AutoCAD", "AutoCAD (*.dwg)|*.dwg||", None,
                               name.replace(" ", "_") + "_dieline.dwg", "dwg")
        if not path:
            return
        bb = rs.BoundingBox(ids)
        copies = rs.CopyObjects(ids, rg.Vector3d(-bb[0].X, -bb[0].Y, -bb[0].Z))
        rs.UnselectAllObjects()
        rs.SelectObjects(copies)
        ok = rs.Command('_-Export "%s" _Enter' % path, False)
        rs.DeleteObjects(copies)
        print(("Đã xuất: " + path) if ok else "Xuất DWG không thành công – thử File > Export Selected.")

    # =================================================================
    def main():
        if sc.doc.ModelUnitSystem != Rhino.UnitSystem.Millimeters:
            print("Lưu ý: file không dùng mm – script tự quy đổi, thông số nhập vẫn là mm.")
        ids = rs.GetObjects("Chọn group hàng (hoặc chọn 1 thùng đã tạo để ĐÓNG/MỞ nắp)",
                            preselect=True, select=False, group=True)
        if not ids:
            return
        for i in ids:
            cid = rs.GetUserText(i, "carton_id")
            if cid:
                if cid.endswith("-twin"):
                    print("Đây là thùng minh hoạ đã đóng – hãy chọn thùng chính để Đóng/Mở.")
                else:
                    toggle(cid)
                return
        create(ids)

    if __name__ == "__main__":
        main()
