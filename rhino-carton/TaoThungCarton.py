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
  4. Với thùng đã tạo: chạy lại lệnh, chọn thùng đó (bất kỳ mảnh bìa nào),
     rồi chọn DongMoNap (đóng/mở nắp) hoặc BanVeKyThuat (bản vẽ kỹ thuật 2D + xuất DWG).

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
SEAM = 4.0           # rãnh giữa 2 cánh dài A1 khi đóng (mm)
TAPE_T = 0.5         # độ dày thể hiện băng keo (mm)

TAPE_COLORS = [("Nâu", (150, 105, 55), 0.25), ("Trong suốt", (225, 215, 195), 0.7), ("Trắng", (245, 245, 242), 0.0)]
LOGO_MODES = ["Không", "Đối tượng trong file (curve/hatch)", "File ảnh (PNG/JPG)"]

DEFAULTS = {
    "name": "", "category": "Khác", "kind": "A1",
    "board": "5 lớp", "t": 7.0, "cs": 5.0, "ct": 5.0, "lid_ratio": 100.0,
    "auto_inner": True, "inner": [0.0, 0.0, 0.0],
    "use_inserts": False,
    "inserts_on": {k: False for k, _, _ in INSERTS},
    "inserts_t": {k: t for k, _, t in INSERTS},
    "state": "open", "twin": True, "dims": True, "notes": True,
    "label": "", "arrows": True, "limit": 2600.0,
    "techdraw": False, "dwg_path": "",
    "goods_auto": True, "goods": [0.0, 0.0, 0.0],
    "seam": True, "tape": True, "tape_bottom": True, "tape_w": 48.0, "tape_color": "Nâu",
    "logo_mode": "Không", "logo_file": "", "logo_size": 22.0, "logo_reselect": False,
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


def effective_goods(goods, o):
    """Kích thước hàng dùng để tính: đo từ group, hoặc nhập tay (vd. đệm ép xẹp).
    Giữ tâm X/Y và đáy hàng như group thật."""
    if o.get("goods_auto", True):
        return tuple(goods)
    gx0, gy0, gz0, gx1, gy1, gz1 = goods
    w, d, h = [float(v) for v in o["goods"]]
    cx, cy = (gx0 + gx1) / 2.0, (gy0 + gy1) / 2.0
    return (cx - w / 2, cy - d / 2, gz0, cx + w / 2, cy + d / 2, gz0 + h)


def compute(goods, o):
    """goods = (x0,y0,z0,x1,y1,z1) mm (đo từ group).  Trả về dict kết quả."""
    goods = effective_goods(goods, o)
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
        "sum": sum(out), "box_inner": box_inner, "ins": ins, "too_small": short, "goods_bb": goods,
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

    def tape(bb, name="Băng keo", bottom=False):
        # băng keo nắp (role "tape") chỉ có khi ĐÓNG; băng keo đáy ("tape_bottom") luôn còn khi mở nắp
        if P.get("tape"):
            parts.append({"kind": "box", "bb": bb, "role": "tape_bottom" if bottom else "tape",
                          "name": name, "ops": [], "layer": "tape"})

    def logo(anchor, xaxis, yaxis, h, maxw, align, role="body", ops=None):
        if P.get("logo"):
            parts.append({"kind": "logo", "o": anchor, "x": xaxis, "y": yaxis, "h": h, "maxw": maxw,
                          "align": align, "role": role, "ops": ops or []})

    tw, TT = P.get("tape_w", 48.0), TAPE_T
    tape_bottom = P.get("tape_bottom", True)
    lsz = P.get("logo_size", 22.0) / 100.0
    LEFT = ((0, -1, 0), (0, 0, 1))      # mặt trái, nhìn từ -X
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
        cy = (Y0 + Y1) / 2
        if kind == "A1":
            Lf = Dout / 2
            sg = SEAM / 2 if P.get("seam") else 0.0
            ops_f = _rot((1, 0, 0), (0, Y0 - t, Z1 + t), ANG_LONG)
            box((X0 - t, Y0 - t, Z1 + t, X1 + t, Y0 - t + Lf - sg, Z1 + 2 * t), "lid", "Cánh dài trước", ops_f)
            box((X0 - t, Y1 + t - Lf + sg, Z1 + t, X1 + t, Y1 + t, Z1 + 2 * t), "lid", "Cánh dài sau",
                _rot((1, 0, 0), (0, Y1 + t, Z1 + t), -ANG_LONG))
            ztop = Z1 + 2 * t
            tail = min(70.0, 0.4 * (ztop - zb))
            tape((X0 - t, cy - tw / 2, ztop, X1 + t, cy + tw / 2, ztop + TT), "Băng keo nắp")
            tape((X1 + t, cy - tw / 2, ztop - tail, X1 + t + TT, cy + tw / 2, ztop + TT), "Băng keo nắp – đuôi phải")
            tape((X0 - t - TT, cy - tw / 2, ztop - tail, X0 - t, cy + tw / 2, ztop + TT), "Băng keo nắp – đuôi trái")
        else:
            Lf = Dout
            box((X0 - t, Y1 + t - Dout, Z1 + t, X1 + t, Y1 + t, Z1 + 2 * t), "lid", "Cánh dài sau (lớp dưới)",
                _rot((1, 0, 0), (0, Y1 + t, Z1 + t), -ANG_LONG))
            ops_f = _rot((1, 0, 0), (0, Y0 - t, Z1 + 2 * t), ANG_LONG)
            box((X0 - t, Y0 - t, Z1 + 2 * t, X1 + t, Y0 - t + Dout, Z1 + 3 * t), "lid", "Cánh dài trước (lớp trên)", ops_f)
            ztop = Z1 + 3 * t
            # băng keo vắt qua mép tự do của cánh trên (mép sau)
            tape((X0 - t, Y1 + t - tw / 2, ztop, X1 + t, Y1 + t + TT, ztop + TT), "Băng keo mép nắp – mặt trên")
            tape((X0 - t, Y1 + t, ztop - tw / 2, X1 + t, Y1 + t + TT, ztop), "Băng keo mép nắp – mặt sau")
        if tape_bottom:
            tail = min(70.0, 0.4 * (ztop - zb))
            tape((X0 - t, cy - tw / 2, zb - TT, X1 + t, cy + tw / 2, zb), "Băng keo đáy", True)
            tape((X1 + t, cy - tw / 2, zb - TT, X1 + t + TT, cy + tw / 2, zb + tail), "Băng keo đáy – đuôi phải", True)
            tape((X0 - t - TT, cy - tw / 2, zb - TT, X0 - t, cy + tw / 2, zb + tail), "Băng keo đáy – đuôi trái", True)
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
        m = 0.08 * wall_h
        logo((X1 + t - 2 * m, Y0 - t - 0.6, zb + m), FRONT[0], FRONT[1], lsz * wall_h, 0.25 * Wout, "BR")
        logo((X0 - t - 0.6, cy, zb + wall_h * 0.5), LEFT[0], LEFT[1], lsz * 1.3 * wall_h, 0.6 * Dout, "C")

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
        cy, cz = (ly0 + ly1) / 2, (lz0 + lz1) / 2   # cy = tâm theo Y (thân và nắp trùng tâm)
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
        tail = min(70.0, 0.4 * Hl)
        for side in (0, 1):     # 2 dải băng keo dọc ở 2 đầu, vắt từ nắp xuống thân
            xl = lx1 if side else lx0 - TT
            xb = X1 + t if side else X0 - t - TT
            tape((xl, cy - tw / 2, lz0, xl + TT, cy + tw / 2, lz0 + tail), "Băng keo nắp – đầu")
            if lz0 - zb > 5:
                tape((xb, cy - tw / 2, max(zb, lz0 - tail), xb + TT, cy + tw / 2, lz0), "Băng keo thân – đầu")
        m = 0.08 * Hl
        logo((lx1 - 2 * m, ly0 - 0.6, lz0 + m), FRONT[0], FRONT[1], lsz * Hl, 0.25 * Wl, "BR", "lid", ops)
        logo((lx0 - 0.6, cy, (lz0 + Z1) / 2), LEFT[0], LEFT[1], lsz * 1.3 * Hl, 0.6 * (ly1 - ly0), "C", "lid", ops)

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
        tail = min(60.0, 0.5 * (Z1 - lip - zb))
        for xc in (cx - 0.3 * W, cx + 0.3 * W):   # 2 dải băng keo giữ gờ nắp vào vách trước
            tape((xc - tw / 2, Y0 - 3 * t - TT, Z1 - lip, xc + tw / 2, Y0 - 3 * t, Z1 - lip + 0.6 * lip), "Băng keo gờ nắp")
            tape((xc - tw / 2, Y0 - t2 - TT, Z1 - lip - tail, xc + tw / 2, Y0 - t2, Z1 - lip), "Băng keo vách trước")
        fh = (Z1 - lip) - zb
        m = 0.08 * fh
        logo((X1 + t2 - 2 * m, Y0 - t2 - 0.6, zb + m), FRONT[0], FRONT[1], lsz * 1.3 * fh, 0.25 * Wout, "BR")
        logo((X0 - t2 - 0.6, (Y0 + Y1) / 2, (zb + Z1) / 2), LEFT[0], LEFT[1], lsz * 1.3 * (Z1 - zb), 0.6 * D, "C")
    return parts


def parts_bbox(parts):
    bbs = [p["bb"] for p in parts if p["kind"] == "box" and not p["role"].startswith("tape")]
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
#  BẢN VẼ KỸ THUẬT 2D (thuần Python, mm) – 3 hình chiếu (góc chiếu thứ nhất),
#  khung tên thông số, bản trải phẳng.  Trả về các nét vẽ để Rhino dựng lại.
# =====================================================================
def tech_layout(P, info):
    P2 = dict(P, tape=False, logo=False, label="", arrows=False)
    parts = carton_parts(P2)
    x0, y0, z0, x1, y1, z1 = parts_bbox(parts)
    X0, Y0, Z0, X1, Y1, Z1 = P["box_inner"]
    t, kind = P["t"], P["kind"]
    Wo, Do, Ho = x1 - x0, y1 - y0, z1 - z0
    G = max(250.0, 0.3 * max(Do, Ho))
    th = max(14.0, round(0.016 * (Wo + G + Do)))
    L = {"polys": [], "lines": [], "dims": [], "texts": [], "th": th}

    def poly(layer, pts, closed=True):
        L["polys"].append((layer, pts, closed))

    def rect(layer, a, b):
        u0, u1 = sorted((a[0], b[0]))
        v0, v1 = sorted((a[1], b[1]))
        poly(layer, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])

    def line(layer, a, b):
        L["lines"].append((layer, a, b))

    def text(s, u, v, h=th, just="MC"):
        L["texts"].append((s, u, v, h, just))

    def dim(a, b, c):
        L["dims"].append((a, b, c))

    FV = (0.0, Do + G)           # hình chiếu đứng (nhìn từ trước)
    SV = (Wo + G, Do + G)        # hình chiếu cạnh (nhìn từ trái, đặt bên phải)
    fr = lambda x, z: (FV[0] + x - x0, FV[1] + z - z0)
    tp = lambda x, y: (x - x0, y - y0)
    sd_ = lambda y, z: (SV[0] + y1 - y, SV[1] + z - z0)

    # ---- đường bao + lọt lòng (nét khuất)
    lid = [p["bb"] for p in parts if p["kind"] == "box" and p["role"] == "lid"]
    if kind == "TELE" and lid:
        lz0 = min(b[2] for b in lid)
        bx0, bx1, by0, by1 = X0 - t, X1 + t, Y0 - t, Y1 + t
        if lz0 > z0 + 1:
            poly("net", [fr(bx0, z0), fr(bx1, z0), fr(bx1, lz0), fr(x1, lz0), fr(x1, z1), fr(x0, z1), fr(x0, lz0), fr(bx0, lz0)])
            poly("net", [sd_(by1, z0), sd_(by0, z0), sd_(by0, lz0), sd_(y0, lz0), sd_(y0, z1), sd_(y1, z1), sd_(y1, lz0), sd_(by1, lz0)])
        else:
            rect("net", fr(x0, z0), fr(x1, z1))
            rect("net", sd_(y0, z0), sd_(y1, z1))
        line("net", fr(x0, z1 - t), fr(x1, z1 - t))
        line("net", sd_(y0, z1 - t), sd_(y1, z1 - t))
    else:
        rect("net", fr(x0, z0), fr(x1, z1))
        rect("net", sd_(y0, z0), sd_(y1, z1))
    rect("net", tp(x0, y0), tp(x1, y1))
    rect("khuat", fr(X0, Z0), fr(X1, Z1))
    rect("khuat", tp(X0, Y0), tp(X1, Y1))
    rect("khuat", sd_(Y0, Z0), sd_(Y1, Z1))

    # ---- các nét đặc trưng từng loại thùng
    if kind in ("A1", "FOL"):
        n = 2 if kind == "A1" else 3
        for i in range(1, n):
            line("net", fr(x0, Z1 + i * t), fr(x1, Z1 + i * t))
        for i in range(0, n):
            line("net", sd_(y0, Z1 + i * t), sd_(y1, Z1 + i * t))
        if kind == "A1":
            cy = (Y0 + Y1) / 2
            if P.get("seam"):
                line("net", tp(x0, cy - SEAM / 2), tp(x1, cy - SEAM / 2))
                line("net", tp(x0, cy + SEAM / 2), tp(x1, cy + SEAM / 2))
            else:
                line("net", tp(x0, cy), tp(x1, cy))
    elif kind == "TRAY":
        lipb = [p["bb"] for p in parts if p["kind"] == "box" and p.get("name") == "Gờ gài nắp"]
        if lipb:
            zl = lipb[0][2]
            line("net", fr(x0, zl), fr(x1, zl))
            line("net", tp(x0, lipb[0][4]), tp(x1, lipb[0][4]))
            line("net", sd_(lipb[0][4], z0), sd_(lipb[0][4], zl))
            line("net", sd_(y0, zl), sd_(lipb[0][4], zl))
        line("net", fr(x0, Z1), fr(x1, Z1))

    # ---- kích thước
    o = 0.35 * G
    dim(fr(x0, z1), fr(x1, z1), (fr(x0, z1)[0], fr(x0, z1)[1] + o))
    dim(fr(x0, z0), fr(x0, z1), (fr(x0, z0)[0] - o, fr(x0, z0)[1]))
    dim(tp(x0, y0), tp(x1, y0), (0, -o))
    dim(tp(x0, y0), tp(x0, y1), (-o, 0))
    dim(sd_(y1, z1), sd_(y0, z1), (sd_(y1, z1)[0], sd_(y1, z1)[1] + o))
    dim(sd_(y0, z0), sd_(y0, z1), (sd_(y0, z0)[0] + o, sd_(y0, z0)[1]))
    W, D, H = info["inner"]
    text("lọt lòng %d × %d" % (round(W), round(H)), Wo / 2, FV[1] + Ho / 2, th * 0.8)
    text("lọt lòng %d × %d" % (round(W), round(D)), Wo / 2, Do / 2, th * 0.8)
    text("lọt lòng %d × %d" % (round(D), round(H)), SV[0] + Do / 2, SV[1] + Ho / 2, th * 0.8)
    text("HÌNH CHIẾU ĐỨNG (mặt trước)", Wo / 2, FV[1] - 0.3 * G, th)
    text("HÌNH CHIẾU BẰNG (mặt trên)", Wo / 2, -0.75 * G, th)
    text("HÌNH CHIẾU CẠNH (mặt trái)", SV[0] + Do / 2, SV[1] - 0.3 * G, th)

    # ---- khung tên / bảng thông số
    ow, od, oh = info["outer"]
    lim = info.get("limit", 0)
    verdict = ""
    if lim:
        verdict = ("< %d  ĐẠT" % lim) if info["sum"] <= lim else ("> %d  VƯỢT" % lim)
    blanks = dieline(kind, info["inner"], t, P.get("lid_ratio", 100.0))
    rows = [
        ("Tên", info.get("name", "")),
        ("Loại thùng", BOX_NAME[kind]),
        ("Bìa", "%s – dày %g mm" % (info.get("board", ""), t)),
        ("Lọt lòng W×D×H", "%d × %d × %d mm" % (round(W), round(D), round(H))),
        ("Phủ bì W×D×H", "%d × %d × %d mm" % (round(ow), round(od), round(oh))),
        ("Tổng 3 chiều", "%d mm  %s" % (round(info["sum"]), verdict)),
    ]
    for bl in blanks:
        rows.append(("Khổ phôi " + bl["name"].replace("Thùng ", ""),
                     "%d × %d mm (%.2f m²)" % (round(bl["size"][0]), round(bl["size"][1]), bl["area"])))
    if info.get("goods"):
        rows.append(("Hàng W×D×H", "%d × %d × %d mm" % tuple(round(v) for v in info["goods"])))
    ins = info.get("ins") or {}
    rows.append(("Chèn lót", ", ".join("%s %g" % (INSERT_NAME[k_], v) for k_, v in ins.items()) or "Không"))
    rows.append(("Nhóm hàng", info.get("category", "")))
    rows.append(("Đơn vị / tỉ lệ", "mm – 1:1"))
    rows.append(("Ngày", info.get("date", "")))
    rh, c1 = 2.0 * th, 10.0 * th
    c2 = max(26.0 * th, 0.62 * th * max(len(v) for _, v in rows) + 2 * th)
    tu, tv = Wo + G, Do
    tb_h = rh * len(rows)
    rect("net", (tu, tv), (tu + c1 + c2, tv - tb_h))
    line("net", (tu + c1, tv), (tu + c1, tv - tb_h))
    for i, (a, b) in enumerate(rows):
        v = tv - rh * (i + 0.5)
        if i:
            line("net", (tu, tv - rh * i), (tu + c1 + c2, tv - rh * i))
        text(a, tu + 0.5 * th, v, th * 0.85, "ML")
        text(b, tu + c1 + 0.5 * th, v, th * 0.85, "ML")

    # ---- bản trải phẳng (đặt bên dưới)
    fs = th * 0.9
    bh = max(bl["size"][1] for bl in blanks)
    dv = min(-1.1 * G, tv - tb_h) - 0.6 * G - bh - 4 * fs
    for bl in blanks:
        sh = lambda pt: (pt[0], pt[1] + dv)
        for c in bl["cut"]:
            poly("cut", [sh(pt) for pt in c])
        for a, b in bl["cut_lines"]:
            line("cut", sh(a), sh(b))
        for a, b in bl["crease"]:
            line("crease", sh(a), sh(b))
        for s_, u, v in bl["labels"]:
            text(s_, u, v + dv, fs * 0.8)
        u0 = bl["origin"][0]
        w, h = bl["size"]
        text("BẢN TRẢI PHẲNG – %s (%d × %d)" % (bl["name"], round(w), round(h)), u0, dv + h + 2.5 * fs, fs, "BL")
        dim((u0, dv), (u0 + w, dv), (u0, dv - 2.5 * fs))
        dim((u0 + w, dv), (u0 + w, dv + h), (u0 + w + 2.5 * fs, dv))
    text("Nét liền đỏ: đường cắt   ·   Nét đứt xanh: đường cấn gấp   ·   Kích thước phôi theo đường tâm bìa (≈)",
         0, dv - 5 * fs, fs * 0.8, "BL")

    # ---- khung bản vẽ + tiêu đề
    pts = [pt for _, ps, _ in L["polys"] for pt in ps] + [pt for _, a, b in L["lines"] for pt in (a, b)]
    pts += [c for _, _, c in L["dims"]]
    mnu, mxu = min(p[0] for p in pts), max(p[0] for p in pts)
    mnv, mxv = min(p[1] for p in pts), max(p[1] for p in pts)
    m = 0.5 * G
    title_v = mxv + 0.5 * G
    text("BẢN VẼ KỸ THUẬT THÙNG CARTON – %s" % info.get("name", ""), mnu, title_v, th * 1.6, "BL")
    rect("frame", (mnu - m, mnv - m), (mxu + m, title_v + th * 1.6 + m))
    L["blanks"] = blanks
    return L


# =====================================================================
#  PHẦN CHẠY TRONG RHINO
# =====================================================================
if IN_RHINO:

    KRAFT = sd.Color.FromArgb(196, 149, 99)
    INK = sd.Color.FromArgb(40, 28, 18)        # màu mực in trên thùng
    BLACK = sd.Color.FromArgb(0, 0, 0)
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

    def all_objects():
        st = Rhino.DocObjects.ObjectEnumeratorSettings()
        st.HiddenObjects = True
        st.LockedObjects = True
        st.IncludeLights = False
        st.IncludeGrips = False
        return list(sc.doc.Objects.GetObjectList(st))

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
            if material is not None or color is not None:      # cập nhật layer cũ
                lay = sc.doc.Layers[idx]
                if color is not None:
                    lay.Color = color
                if material is not None:
                    lay.RenderMaterialIndex = material
                lay.CommitChanges()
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
    def _apply_attrs(a, layer, cid, role, name="", color=None, extra=None):
        a.LayerIndex = layer
        if name:
            a.Name = name
        a.SetUserString("carton_id", cid)
        a.SetUserString("carton_role", role)
        for kk, vv in (extra or {}).items():
            a.SetUserString(kk, vv)
        if color is not None:
            a.ColorSource = Rhino.DocObjects.ObjectColorSource.ColorFromObject
            a.ObjectColor = color

    def add_geo(geo, layer, cid, role, name="", color=None, extra=None):
        attr = Rhino.DocObjects.ObjectAttributes()
        _apply_attrs(attr, layer, cid, role, name, color, extra)
        if isinstance(geo, rg.Brep):
            return sc.doc.Objects.AddBrep(geo, attr)
        if isinstance(geo, rg.TextEntity):
            return sc.doc.Objects.AddText(geo, attr)
        if isinstance(geo, rg.Hatch):
            return sc.doc.Objects.AddHatch(geo, attr)
        if isinstance(geo, rg.Curve):
            return sc.doc.Objects.AddCurve(geo, attr)
        return sc.doc.Objects.Add(geo, attr)

    def tag(oid, layer, cid, role, color=None, extra=None):
        obj = sc.doc.Objects.FindId(oid)
        if obj is None:
            return
        a = obj.Attributes.Duplicate()
        _apply_attrs(a, layer, cid, role, "", color, extra)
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

    def lid_xform(ops, k, delta, opening):
        """Phép biến đổi (đơn vị model) để mở/đóng 1 mảnh nắp, tính cả việc thùng đã bị dời."""
        T = rg.Transform.Translation(delta)
        Ti = rg.Transform.Translation(-delta)
        S = rg.Transform.Scale(rg.Point3d.Origin, k)
        Si = rg.Transform.Scale(rg.Point3d.Origin, 1.0 / k)
        x = T * S * ops_xform(ops) * Si * Ti
        if opening:
            return x
        ok, inv = x.TryGetInverse()
        return inv

    def make_text(s, origin, xaxis, yaxis, h):
        pl = rg.Plane(rg.Point3d(*origin), rg.Vector3d(*xaxis), rg.Vector3d(*yaxis))
        te = rg.TextEntity.Create(s, pl, sc.doc.DimStyles.Current, False, 0, 0)
        te.TextHeight = h
        te.Justification = rg.TextJustification.MiddleCenter
        return te

    def solid_pattern():
        pat = sc.doc.HatchPatterns.FindName("Solid")
        return pat.Index if pat is not None else 0

    def make_arrows(origin, xaxis, yaxis, s):
        """Ký hiệu ISO 780 'hướng lên' – trả về list Hatch."""
        pl = rg.Plane(rg.Point3d(*origin), rg.Vector3d(*xaxis), rg.Vector3d(*yaxis))
        shapes = []
        for c in (-0.2, 0.2):
            shapes.append([(c, 0.5), (c + 0.15, 0.25), (c + 0.05, 0.25), (c + 0.05, -0.2),
                           (c - 0.05, -0.2), (c - 0.05, 0.25), (c - 0.15, 0.25)])
        shapes.append([(-0.38, -0.36), (0.38, -0.36), (0.38, -0.28), (-0.38, -0.28)])
        out = []
        for sh in shapes:
            pts = [pl.PointAt(u * s, v * s) for u, v in sh]
            pts.append(pts[0])
            crv = rg.PolylineCurve(List[rg.Point3d](pts))
            hs = rg.Hatch.Create(crv, solid_pattern(), 0.0, 1.0, sc.doc.ModelAbsoluteTolerance)
            if hs:
                out.extend(list(hs))
        return out

    # ---------------- logo ----------------
    def load_logo(o):
        """Chuẩn bị nguồn logo theo tuỳ chọn. Trả về dict hoặc None."""
        mode = o.get("logo_mode", LOGO_MODES[0])
        if mode == LOGO_MODES[2]:
            path = o.get("logo_file") or ""
            if not path or not System.IO.File.Exists(path):
                print("Không tìm thấy file logo:", path)
                return None
            try:
                img = sd.Image.FromFile(path)
                aspect = float(img.Width) / float(img.Height)
                img.Dispose()
            except Exception:
                aspect = 1.0
            return {"kind": "img", "file": path, "aspect": aspect}
        if mode != LOGO_MODES[1]:
            return None
        ids = sc.sticky.get("TaoThungCarton_logo_ids") or []
        ids = [i for i in ids if rs.IsObject(i)]
        if not ids or o.get("logo_reselect"):
            ids = rs.GetObjects("Chọn LOGO (curve kín / hatch / text, vẽ phẳng ở mặt Top)", 4 | 512 | 65536,
                                preselect=False, select=False)
            if not ids:
                return None
            sc.sticky["TaoThungCarton_logo_ids"] = [str(i) for i in ids]
        geos, closed = [], List[rg.Curve]()
        for i in ids:
            obj = sc.doc.Objects.FindId(System.Guid(str(i)))
            if obj is None:
                continue
            g = obj.Geometry.Duplicate()
            if isinstance(g, rg.Curve):
                if g.IsClosed and g.IsPlanar():
                    closed.Add(g)
                else:
                    geos.append(g)
            elif isinstance(g, (rg.Hatch, rg.TextEntity)):
                geos.append(g)
        if closed.Count:
            hs = rg.Hatch.Create(closed, solid_pattern(), 0.0, 1.0, sc.doc.ModelAbsoluteTolerance)
            if hs:
                geos.extend(list(hs))
        if not geos:
            print("Logo: không có curve kín / hatch / text hợp lệ (block hãy Explode trước).")
            return None
        xs, ys, zs = [], [], []
        for g in geos:
            b = g.GetBoundingBox(True)
            xs += [b.Min.X, b.Max.X]; ys += [b.Min.Y, b.Max.Y]; zs += [b.Min.Z, b.Max.Z]
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        if w <= 0 or h <= 0:
            return None
        center = rg.Point3d((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, (max(zs) + min(zs)) / 2)
        return {"kind": "geo", "geos": geos, "center": center, "w": w, "h": h}

    def place_logo(slot, src, xf, k):
        """Trả về list (geometry hoặc ('pic', plane, w, h)) đã đặt lên mặt thùng (đơn vị model)."""
        if src["kind"] == "geo":
            bw, bh = src["w"] / k, src["h"] / k
        else:
            bw, bh = src["aspect"], 1.0
        f = min(slot["h"] / bh, slot["maxw"] / bw)
        w_mm, h_mm = bw * f, bh * f
        o = rg.Point3d(*slot["o"])
        xa, ya = rg.Vector3d(*slot["x"]), rg.Vector3d(*slot["y"])
        c = o - xa * (w_mm / 2) + ya * (h_mm / 2) if slot["align"] == "BR" else o
        cm = xf * c
        xm, ym = xf * xa, xf * ya
        xm, ym = xm / xm.Length, ym / ym.Length
        w_m, h_m = w_mm * k, h_mm * k
        if src["kind"] == "geo":
            src_pl = rg.Plane(src["center"], rg.Vector3d.XAxis, rg.Vector3d.YAxis)
            T = rg.Transform.PlaneToPlane(src_pl, rg.Plane(cm, xm, ym)) * \
                rg.Transform.Scale(src["center"], w_m / src["w"])
            out = []
            for g in src["geos"]:
                d = g.Duplicate()
                d.Transform(T)
                out.append(d)
            return out
        corner = cm - xm * (w_m / 2) - ym * (h_m / 2)
        return [("pic", rg.Plane(corner, xm, ym), w_m, h_m)]

    # ---------------- dựng thùng (luôn dựng ở trạng thái ĐÓNG) ----------------
    def build_carton(P, xf_model, layers, cid, k, logo_src=None, role_filter=None,
                     params_json=None, role_override=None):
        """Trả về list (id, role_gốc)."""
        out = []
        for part in carton_parts(P):
            if role_filter and part["role"] not in role_filter:
                continue
            role = role_override or part["role"]
            extra = {}
            if part["role"] == "lid" and not role_override:
                extra["carton_ops"] = json.dumps(part["ops"])
            if part["role"] == "floor" and params_json and not role_override:
                extra["carton_params"] = params_json
            kind = part["kind"]
            if kind == "box":
                layer = layers["tape"] if part.get("layer") == "tape" else layers["carton"]
                b = bb_brep(part["bb"])
                b.Transform(xf_model)
                out.append((add_geo(b, layer, cid, role, part["name"], None, extra), part["role"]))
                continue
            if kind == "text":
                if part["h"] <= 0:
                    continue
                geos = [make_text(part["text"], part["o"], part["x"], part["y"], part["h"])]
            elif kind == "arrows":
                geos = make_arrows(part["o"], part["x"], part["y"], part["s"])
            else:   # logo
                if logo_src is None:
                    continue
                for g in place_logo(part, logo_src, xf_model, k):
                    if isinstance(g, tuple):
                        try:
                            pid = rs.AddPictureFrame(g[1], logo_src["file"], g[2], g[3])
                        except Exception as ex:
                            print("Không chèn được ảnh logo:", ex)
                            pid = None
                        if pid:
                            tag(pid, layers["print"], cid, role, None, extra)
                            out.append((pid, part["role"]))
                    else:
                        out.append((add_geo(g, layers["print"], cid, role, "Logo", INK, extra), part["role"]))
                continue
            for g in geos:
                g.Transform(xf_model)
                out.append((add_geo(g, layers["print"], cid, role, "", INK, extra), part["role"]))
        return out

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

    def apply_state(objs, opening, k, delta):
        """objs: list RhinoObject của 1 thùng. Xoay các mảnh nắp (băng keo xử lý ở set_tape)."""
        for ob in objs:
            role = ob.Attributes.GetUserString("carton_role")
            if role == "lid":
                ops = json.loads(ob.Attributes.GetUserString("carton_ops") or "[]")
                if ops:
                    sc.doc.Objects.Transform(ob.Id, lid_xform(ops, k, delta, opening), True)

    def set_tape(cid, P, closed, k, delta, layer_tape, grp=None):
        """Xoá hẳn băng keo nắp; nếu thùng ĐÓNG thì dựng lại đúng vị trí.
        (Không dùng Hide vì lệnh Show/ShowAll của Rhino sẽ làm băng keo hiện lại.)"""
        for ob in find_carton(cid):
            if ob.Attributes.GetUserString("carton_role") == "tape":
                sc.doc.Objects.Show(ob.Id, True)
                sc.doc.Objects.Delete(ob.Id, True)
        if not closed:
            return
        xf = rg.Transform.Translation(delta) * rg.Transform.Scale(rg.Point3d.Origin, k)
        new = [i for i, _ in build_carton(P, xf, {"tape": layer_tape}, cid, k, role_filter=("tape",))]
        if new and grp and rs.IsGroup(grp):
            rs.AddObjectsToGroup(new, grp)

    def find_carton(cid):
        return [o for o in all_objects() if o.Attributes.GetUserString("carton_id") == cid]

    def load_params(floor_obj):
        return json.loads(floor_obj.Attributes.GetUserString("carton_params"))

    def save_params(floor_obj, params):
        a = floor_obj.Attributes.Duplicate()
        a.SetUserString("carton_params", json.dumps(params))
        sc.doc.Objects.ModifyAttributes(floor_obj.Id, a, True)

    # ---------------- đóng / mở thùng đã tạo ----------------
    def toggle(cid):
        objs = find_carton(cid)
        floor = [o for o in objs if o.Attributes.GetUserString("carton_role") == "floor"]
        if not floor:
            print("Không tìm thấy dữ liệu thùng (thiếu mảnh đáy).")
            return
        params = load_params(floor[0])
        P = params["P"]
        target_open = not params["opened"]
        k = unit_k()
        bb = floor[0].Geometry.GetBoundingBox(True)
        m0 = params["floor_min"]
        delta = rg.Vector3d(bb.Min.X - m0[0], bb.Min.Y - m0[1], bb.Min.Z - m0[2])
        rs.EnableRedraw(False)
        try:
            lids = [o for o in objs if o.Attributes.GetUserString("carton_role") == "lid"]
            legacy = params.get("v") != 2 or any(not o.Attributes.GetUserString("carton_ops") for o in lids)
            if legacy:
                # thùng tạo bằng bản script cũ: dựng lại nắp ở trạng thái đóng
                layers = {}
                for lk, key in (("carton", "layer_carton"), ("print", "layer_print"), ("tape", "layer_tape")):
                    li = sc.doc.Layers.FindByFullPath(params.get(key, ""), -1)
                    layers[lk] = li if li >= 0 else sc.doc.Layers.CurrentLayerIndex
                for o in lids:
                    sc.doc.Objects.Delete(o, True)
                xf = rg.Transform.Translation(delta) * rg.Transform.Scale(rg.Point3d.Origin, k)
                new = build_carton(P, xf, layers, cid, k, role_filter=("lid",))
                grp = params.get("group")
                if grp and rs.IsGroup(grp):
                    rs.AddObjectsToGroup([i for i, _ in new], grp)
                params["v"] = 2
                objs = find_carton(cid)
                if target_open:
                    apply_state(objs, True, k, delta)
            else:
                apply_state(objs, target_open, k, delta)
            lt = sc.doc.Layers.FindByFullPath(params.get("layer_tape", ""), -1)
            set_tape(cid, P, not target_open, k, delta,
                     lt if lt >= 0 else sc.doc.Layers.CurrentLayerIndex, params.get("group"))
            params["opened"] = target_open
            save_params(floor[0], params)
        finally:
            rs.EnableRedraw(True)
        print("%s: đã %s nắp." % (params.get("name", "Thùng"), "MỞ" if target_open else "ĐÓNG"))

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

    def _row3(a, b, c):
        s = forms.StackLayout()
        s.Orientation = forms.Orientation.Horizontal
        s.Spacing = 4
        for x in (a, b, c):
            s.Items.Add(forms.StackLayoutItem(x))
        return s

    def show_dialog(goods, o):
        """goods: bbox đo được (mm). Trả về dict tuỳ chọn hoặc None nếu huỷ."""
        mw, md, mh = goods[3] - goods[0], goods[4] - goods[1], goods[5] - goods[2]
        if o.get("goods_auto", True) or min(o["goods"]) <= 0:
            o["goods"] = [round(mw, 1), round(md, 1), round(mh, 1)]
        busy = [False]
        ok = [False]

        dlg = forms.Dialog()
        dlg.Title = "Tạo thùng carton"
        dlg.Resizable = True

        W_LBL = 440     # bề rộng các dòng chữ dài (px)
        W_KEY = 165     # cột nhãn bên trái
        W_FLD = 240     # ô chọn / ô chữ (cố định, không giãn theo cửa sổ)

        def row(*items):
            """1 dòng ngang, các ô giữ đúng kích thước – kéo rộng cửa sổ không làm giãn ô."""
            st = forms.StackLayout()
            st.Orientation = forms.Orientation.Horizontal
            st.VerticalContentAlignment = forms.VerticalAlignment.Center
            st.Spacing = 6
            for it in items:
                if isinstance(it, str):
                    it = _label(it)
                    it.Width = W_KEY
                st.Items.Add(forms.StackLayoutItem(it))
            return st

        def section(title, rows):
            st = forms.StackLayout()
            st.Orientation = forms.Orientation.Vertical
            st.HorizontalContentAlignment = forms.HorizontalAlignment.Left
            st.Spacing = 4
            st.Padding = drawing.Padding(6, 4, 6, 6)
            for r_ in rows:
                st.Items.Add(forms.StackLayoutItem(r_))
            return _group(title, st)

        def page(groups):
            st = forms.StackLayout()
            st.Orientation = forms.Orientation.Vertical
            st.HorizontalContentAlignment = forms.HorizontalAlignment.Stretch   # khung nhóm rộng đều
            st.Spacing = 8
            st.Padding = drawing.Padding(6)
            for g in groups:
                st.Items.Add(forms.StackLayoutItem(g))
            return st

        def fix(c, w=W_FLD):
            c.Width = w
            return c

        # ---------- tạo các ô nhập
        tb_name = fix(forms.TextBox()); tb_name.Text = o["name"]
        cb_gauto = _check("Theo kích thước đo của group (bỏ tick để nhập, vd. đệm ép xẹp)", o.get("goods_auto", True))
        st_gw = _stepper(o["goods"][0], 1, 100000, 0, 5)
        st_gd = _stepper(o["goods"][1], 1, 100000, 0, 5)
        st_gh = _stepper(o["goods"][2], 1, 100000, 0, 5)
        dd_cat = fix(_dropdown(CATEGORIES, CATEGORIES.index(o["category"]) if o["category"] in CATEGORIES else len(CATEGORIES) - 1))
        dd_kind = fix(_dropdown([BOX_NAME[k] for k in BOX_KEYS], BOX_KEYS.index(o["kind"])), 280)
        lb_rec = _label("", width=W_LBL)
        bt_rec = forms.Button(); bt_rec.Text = "Áp dụng gợi ý"

        board_names = [b for b, _ in BOARDS]
        dd_board = fix(_dropdown(board_names, board_names.index(o["board"]) if o["board"] in board_names else 1))
        st_t = _stepper(o["t"], 0.5, 30, 1, 0.5)
        st_cs = _stepper(o["cs"], 0, 500)
        st_ct = _stepper(o["ct"], 0, 500)
        st_lid = _stepper(o["lid_ratio"], 20, 100, 0, 5)
        cb_auto = _check("Tự tính lọt lòng theo hàng + chèn lót + khe hở", o["auto_inner"])
        st_w = _stepper(o["inner"][0], 1, 100000)
        st_d = _stepper(o["inner"][1], 1, 100000)
        st_h = _stepper(o["inner"][2], 1, 100000)
        st_limit = _stepper(o["limit"], 0, 100000, 0, 10)

        cb_ins = _check("Dùng vật liệu chèn lót (số bên phải = độ dày, mm)", o["use_inserts"])
        ins_cb, ins_st = {}, {}
        for key, nm, _ in INSERTS:
            ins_cb[key] = fix(_check(nm, o["inserts_on"].get(key, False)), W_KEY + 90)
            ins_st[key] = _stepper(o["inserts_t"].get(key, 5.0), 0.5, 300, 1, 1)

        cb_seam = _check("Rãnh nối giữa 2 cánh nắp (A1)", o["seam"])
        cb_tape = _check("Dán băng keo khi đóng nắp", o["tape"])
        cb_tbot = _check("Dán cả đáy", o["tape_bottom"])
        tape_names = [n for n, _, _ in TAPE_COLORS]
        dd_tcol = fix(_dropdown(tape_names, tape_names.index(o["tape_color"]) if o["tape_color"] in tape_names else 0), 120)
        st_tw = _stepper(o["tape_w"], 10, 150, 0, 1)
        tb_label = fix(forms.TextBox()); tb_label.Text = o["label"]
        cb_arrows = _check("In ký hiệu ↑↑ hướng lên", o["arrows"])
        dd_logo = fix(_dropdown(LOGO_MODES, LOGO_MODES.index(o["logo_mode"]) if o["logo_mode"] in LOGO_MODES else 0))
        bt_file = forms.Button(); bt_file.Text = "Chọn file ảnh..."
        lb_logo = _label("", width=W_LBL)
        cb_resel = _check("Chọn lại logo trong file", o.get("logo_reselect", False))
        st_lsz = _stepper(o["logo_size"], 5, 80, 0, 1)

        dd_state = fix(_dropdown(["Đóng nắp", "Mở nắp"], 1 if o["state"] == "open" else 0), 120)
        cb_twin = _check("Thêm 1 thùng đã đóng bên cạnh", o["twin"])
        cb_dims = _check("Đường kích thước", o["dims"])
        cb_notes = _check("Ghi chú thông số (như bảng PACKING)", o["notes"])
        cb_die = _check("In bản vẽ kỹ thuật 2D trong Rhino (3 hình chiếu + trải phẳng + bảng)", o["techdraw"])
        bt_dwg = forms.Button(); bt_dwg.Text = "Xuất bản vẽ AutoCAD (.dwg)..."
        bt_dwg_x = forms.Button(); bt_dwg_x.Text = "Bỏ xuất"
        lb_dwg = _label("", width=W_LBL)

        # ---------- TAB 1: Hàng & thùng (hàng + loại thùng + bìa/kích thước + chèn lót)
        P1 = page([
            section("Hàng hoá", [
                row("Tên packing:", tb_name),
                row("Group hàng đo được:", _label("%d × %d × %d mm" % (round(mw), round(md), round(mh)), True)),
                cb_gauto,
                row("Hàng tính W × D × H:", st_gw, st_gd, st_gh),
                row("Nhóm hàng:", dd_cat),
            ]),
            section("Loại thùng", [
                row("Loại thùng:", dd_kind),
                lb_rec,
                bt_rec,
            ]),
            section("Bìa & kích thước", [
                row("Bìa:", dd_board),
                row("Độ dày bìa (mm):", st_t),
                row("Khe hở bên / trên-dưới:", st_cs, st_ct, _label("mm")),
                row("Cao nắp âm dương (%):", st_lid),
                cb_auto,
                row("Lọt lòng W × D × H:", st_w, st_d, st_h),
                row("Giới hạn tổng 3 chiều:", st_limit, _label("mm (0 = không kiểm)")),
            ]),
            section("Chèn lót", [cb_ins] + [row(ins_cb[key], ins_st[key]) for key, _, _ in INSERTS]),
        ])

        # ---------- TAB 2: Nắp, in ấn & bản vẽ
        P2 = page([
            section("Thể hiện", [
                row("Trạng thái nắp:", dd_state),
                cb_twin,
                row(cb_dims, cb_notes),
            ]),
            section("Nắp & băng keo", [
                cb_seam,
                row(cb_tape, cb_tbot),
                row("Màu / bản rộng (mm):", dd_tcol, st_tw),
            ]),
            section("In ấn & logo", [
                row("Chữ in trên thùng:", tb_label),
                cb_arrows,
                row("Logo:", dd_logo),
                row(bt_file, cb_resel),
                lb_logo,
                row("Cao logo (% cao vách):", st_lsz),
            ]),
            section("Bản vẽ kỹ thuật", [
                cb_die,
                row(bt_dwg, bt_dwg_x),
                lb_dwg,
            ]),
        ])

        tabs = forms.TabControl()
        for title, lay in (("Hàng & thùng", P1), ("Nắp, in ấn & bản vẽ", P2)):
            sc_ = forms.Scrollable()            # có thanh cuộn khi cửa sổ thấp
            sc_.ExpandContentHeight = False     # nội dung dồn lên trên
            sc_.Content = lay
            pg = forms.TabPage()
            pg.Text = title
            pg.Content = sc_
            tabs.Pages.Add(pg)

        lb_sum = _label("", width=W_LBL + 60)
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
        try:
            main.Add(tabs, True, True)      # tab giãn theo cửa sổ (chỉ khung, các ô giữ cỡ)
        except Exception:
            main.Add(tabs)
        main.Add(lb_sum)
        main.Add(btns)
        dlg.Content = main
        dlg.ClientSize = drawing.Size(580, 640)
        dlg.MinimumSize = drawing.Size(500, 420)
        dlg.DefaultButton = bt_ok
        dlg.AbortButton = bt_cancel

        def cur_goods():
            if bool(cb_gauto.Checked):
                return (mw, md, mh)
            return (st_gw.Value, st_gd.Value, st_gh.Value)

        # ---- đọc / cập nhật
        def read():
            o["goods_auto"] = bool(cb_gauto.Checked)
            o["goods"] = [st_gw.Value, st_gd.Value, st_gh.Value]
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
            o["limit"] = st_limit.Value
            o["techdraw"] = bool(cb_die.Checked)
            o["seam"], o["tape"], o["tape_bottom"] = bool(cb_seam.Checked), bool(cb_tape.Checked), bool(cb_tbot.Checked)
            o["tape_color"] = tape_names[max(0, dd_tcol.SelectedIndex)]
            o["tape_w"] = st_tw.Value
            o["label"] = tb_label.Text
            o["arrows"] = bool(cb_arrows.Checked)
            o["logo_mode"] = LOGO_MODES[max(0, dd_logo.SelectedIndex)]
            o["logo_reselect"] = bool(cb_resel.Checked)
            o["logo_size"] = st_lsz.Value

        def refresh_rec():
            gw, gd, gh = cur_goods()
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
                if o["goods_auto"]:
                    st_gw.Value, st_gd.Value, st_gh.Value = round(mw, 1), round(md, 1), round(mh, 1)
                for s in (st_gw, st_gd, st_gh):
                    s.Enabled = not o["goods_auto"]
                r = compute(goods, o)
                if o["auto_inner"]:
                    st_w.Value, st_d.Value, st_h.Value = [round(v, 1) for v in r["req"]]
                for s in (st_w, st_d, st_h):
                    s.Enabled = not o["auto_inner"]
                st_lid.Enabled = o["kind"] == "TELE"
                cb_seam.Enabled = o["kind"] == "A1"
                for c in (cb_tbot, dd_tcol, st_tw):
                    c.Enabled = o["tape"]
                for key in ins_cb:
                    ins_cb[key].Enabled = o["use_inserts"]
                    ins_st[key].Enabled = o["use_inserts"]
                lb_dwg.Text = ("Sẽ xuất ra: " + o["dwg_path"]) if o.get("dwg_path") else "(không xuất AutoCAD)"
                bt_dwg_x.Enabled = bool(o.get("dwg_path"))
                lm = o["logo_mode"]
                bt_file.Enabled = lm == LOGO_MODES[2]
                n_prev = len([i for i in (sc.sticky.get("TaoThungCarton_logo_ids") or []) if rs.IsObject(i)])
                cb_resel.Enabled = lm == LOGO_MODES[1] and n_prev > 0
                st_lsz.Enabled = lm != LOGO_MODES[0]
                if lm == LOGO_MODES[1]:
                    lb_logo.Text = ("Dùng lại logo đã chọn (%d đối tượng)." % n_prev) if n_prev and not o["logo_reselect"] \
                        else "Sẽ hỏi chọn logo sau khi bấm Tạo thùng."
                elif lm == LOGO_MODES[2]:
                    lb_logo.Text = o["logo_file"] or "(chưa chọn file)"
                else:
                    lb_logo.Text = ""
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
                st_t.Value = bt
            update()

        def on_cat(*_):
            if busy[0]:
                return
            busy[0] = True
            refresh_rec()
            busy[0] = False
            update()

        def on_file(*_):
            fd = forms.OpenFileDialog()
            fd.Title = "Chọn file ảnh logo"
            fd.Filters.Add(forms.FileFilter("Ảnh (PNG, JPG, BMP)", ".png", ".jpg", ".jpeg", ".bmp"))
            if fd.ShowDialog(dlg) == forms.DialogResult.Ok:
                o["logo_file"] = fd.FileName
            update()

        def on_dwg(*_):
            fd = forms.SaveFileDialog()
            fd.Title = "Xuất bản vẽ kỹ thuật ra AutoCAD"
            fd.Filters.Add(forms.FileFilter("AutoCAD (*.dwg)", ".dwg"))
            try:
                fd.FileName = (tb_name.Text.strip() or "PACKAGING").replace(" ", "_") + "_ban_ve_ky_thuat.dwg"
            except Exception:
                pass
            if fd.ShowDialog(dlg) == forms.DialogResult.Ok:
                path = fd.FileName
                if not path.lower().endswith(".dwg"):
                    path += ".dwg"
                o["dwg_path"] = path
            update()

        def on_dwg_clear(*_):
            o["dwg_path"] = ""
            update()

        def on_ok(*_):
            read()
            ok[0] = True
            dlg.Close()

        def on_cancel(*_):
            dlg.Close()

        for s in [st_gw, st_gd, st_gh, st_t, st_cs, st_ct, st_lid, st_w, st_d, st_h, st_limit, st_tw, st_lsz] \
                + list(ins_st.values()):
            s.ValueChanged += update
        for c in [cb_gauto, cb_auto, cb_ins, cb_twin, cb_dims, cb_notes, cb_arrows, cb_die,
                  cb_seam, cb_tape, cb_tbot, cb_resel] + list(ins_cb.values()):
            c.CheckedChanged += update
        for d in [dd_kind, dd_state, dd_tcol, dd_logo]:
            d.SelectedIndexChanged += update
        dd_board.SelectedIndexChanged += on_board
        dd_cat.SelectedIndexChanged += on_cat
        bt_rec.Click += apply_rec
        bt_file.Click += on_file
        bt_dwg.Click += on_dwg
        bt_dwg_x.Click += on_dwg_clear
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
        """PACKAGING 1, 2, 3… – bỏ qua tên đã có layer trong file."""
        n = 1
        while sc.doc.Layers.FindByFullPath("Packing::PACKAGING %d" % n, -1) >= 0:
            n += 1
        return "PACKAGING %d" % n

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
                if key in last and key not in ("name", "label", "inner", "goods", "goods_auto", "logo_reselect",
                                               "dwg_path"):
                    o[key] = last[key]
        else:
            o["_first"] = True
        o["name"] = next_packing_name()
        o["label"] = o["name"]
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
        logo_src = load_logo(o)

        P = {"kind": o["kind"], "t": o["t"], "box_inner": r["box_inner"], "lid_ratio": o["lid_ratio"],
             "label": o["label"], "arrows": o["arrows"], "seam": o["seam"],
             "tape": o["tape"], "tape_bottom": o["tape_bottom"], "tape_w": o["tape_w"],
             "logo": logo_src is not None, "logo_size": o["logo_size"]}
        base = "Packing::" + name
        mk = ensure_material("Carton kraft", KRAFT)
        m_black = ensure_material("Den - kich thuoc", BLACK)
        m_ink = ensure_material("Muc in thung", INK)
        tcol = [c for c in TAPE_COLORS if c[0] == o["tape_color"]] or [TAPE_COLORS[0]]
        tc = sd.Color.FromArgb(*tcol[0][1])
        m_tape = ensure_material("Bang keo - " + tcol[0][0], tc, tcol[0][2])
        layers = {
            "carton": ensure_layer(base + "::Carton", KRAFT, mk),
            "print": ensure_layer(base + "::In tren thung", INK, m_ink),
            "tape": ensure_layer(base + "::Bang keo", tc, m_tape),
            "twin": ensure_layer(base + "::Thung da dong", KRAFT, mk),
            "dims": ensure_layer(base + "::Kich thuoc", BLACK, m_black),
            "notes": ensure_layer(base + "::Ghi chu", BLACK, m_black),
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
            fl = [p for p in carton_parts(P) if p["role"] == "floor"][0]["bb"]
            params = {"v": 2, "P": P, "opened": False, "name": name,
                      "layer_carton": base + "::Carton", "layer_print": base + "::In tren thung",
                      "layer_tape": base + "::Bang keo",
                      "floor_min": [fl[0] * k, fl[1] * k, fl[2] * k]}

            built = build_carton(P, S, layers, cid, k, logo_src, params_json=json.dumps(params))
            ids = [i for i, _ in built]
            ids += build_inserts(r["goods_bb"], r["ins"], layers, cid, k)
            grp = new_group(name + " - thung")
            rs.AddObjectsToGroup(ids, grp)
            params["group"] = grp
            floor_obj = sc.doc.Objects.FindId([i for i, role in built if role == "floor"][0])
            if opened:
                apply_state(find_carton(cid), True, k, rg.Vector3d.Zero)
                set_tape(cid, P, False, k, rg.Vector3d.Zero, layers["tape"])
                ids = [i for i in ids if rs.IsObject(i)]   # băng keo nắp vừa bị xoá → bỏ id cũ
            params["opened"] = opened
            params["info"] = {"name": name, "board": o["board"], "inner": list(r["inner"]),
                              "outer": list(r["outer"]), "sum": r["sum"], "limit": o["limit"],
                              "goods": list(r["goods"]), "ins": r["ins"], "category": o["category"]}
            save_params(floor_obj, params)

            ob = parts_bbox(carton_parts(P))          # phủ bì (mm, trạng thái đóng)
            Dout = ob[4] - ob[1]
            all3d = list(ids)

            if o["twin"]:
                gap = max(150.0, 0.25 * Dout)
                ext = 0.0
                if opened and o["kind"] in ("A1", "FOL"):
                    ext = Dout / 2 if o["kind"] == "A1" else Dout
                move = rg.Transform.Translation(rg.Vector3d(0, -(Dout + gap + ext) * k, 0))
                twin_layers = dict(layers)
                twin_layers["carton"] = layers["twin"]
                tids = [i for i, _ in build_carton(P, move * S, twin_layers, cid + "-twin", k, logo_src,
                                                   role_override="twin")]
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
                            tag(did, layers["dims"], cid, "dim", BLACK)
                    except Exception as ex:
                        print("Không tạo được đường kích thước:", ex)

            bball = rs.BoundingBox(all3d)
            ow, od, oh = r["outer"]
            blanks = dieline(o["kind"], r["inner"], o["t"], o["lid_ratio"]) if o["notes"] else []

            if o["notes"]:
                M = max(ow, od, oh)
                th = max(12.0, round(M * 0.028))
                lim = o["limit"]
                verdict = ""
                if lim > 0:
                    verdict = (" < %d MM" % lim) if r["sum"] <= lim else (" > %d MM (VƯỢT GIỚI HẠN)" % lim)
                ins_txt = ", ".join("%s %gmm" % (INSERT_NAME[kk], v) for kk, v in r["ins"].items()) or "Không"
                gw, gd, gh = r["goods"]
                goods_txt = "Hàng: %d x %d x %d MM" % (round(gw), round(gd), round(gh))
                if not o["goods_auto"]:
                    goods_txt += " (đo group: %d x %d x %d)" % (round(goods[3] - goods[0]), round(goods[4] - goods[1]),
                                                                 round(goods[5] - goods[2]))
                lines = [
                    "SIZE : W%d x D%d x H%d MM" % (round(ow), round(od), round(oh)),
                    "%d+%d+%d = %d%s" % (round(ow), round(od), round(oh), round(r["sum"]), verdict),
                    "Lọt lòng: %d x %d x %d MM" % tuple(round(v) for v in r["inner"]),
                    goods_txt,
                    "Thùng: %s · Bìa %s %gmm" % (BOX_NAME[o["kind"]], o["board"], o["t"]),
                    "Nhóm hàng: %s · Chèn lót: %s" % (o["category"], ins_txt),
                ]
                for bl in blanks:
                    lines.append("Phôi %s: %d x %d MM (%.2f m²)" % (bl["name"], round(bl["size"][0]),
                                                                    round(bl["size"][1]), bl["area"]))
                xs = bball[0].X
                y = bball[0].Y - th * 3 * k
                zs = bball[0].Z
                rows = [(name, th * 1.5, sd.Color.FromArgb(200, 30, 30))] + [(s, th, BLACK) for s in lines]
                for s, h, col in rows:
                    te = rg.TextEntity.Create(s, rg.Plane(rg.Point3d(xs, y, zs), rg.Vector3d.ZAxis),
                                              sc.doc.DimStyles.Current, False, 0, 0)
                    te.TextHeight = h * k
                    te.Justification = rg.TextJustification.TopLeft
                    add_geo(te, layers["notes"], cid, "note", "", col)
                    y -= h * 1.7 * k

            if o["techdraw"] or o.get("dwg_path"):
                span = max(bball[1].X - bball[0].X, bball[3].Y - bball[0].Y)
                anchor = rg.Point3d(bball[1].X + max(300.0 * k, 0.15 * span), bball[0].Y, bball[0].Z)
                tids = draw_tech(P, tech_info(params), base, cid, k, anchor)
                if o.get("dwg_path") and tids:
                    export_dwg(tids, name, k, o["dwg_path"])
                if not o["techdraw"]:          # chỉ xuất file, không giữ bản vẽ trong Rhino
                    rs.DeleteObjects(tids)
        finally:
            rs.EnableRedraw(True)
        rs.UnselectAllObjects()
        print("%s: %s – phủ bì W%d × D%d × H%d mm, tổng %d mm." % (
            name, BOX_NAME[o["kind"]], round(r["outer"][0]), round(r["outer"][1]), round(r["outer"][2]), round(r["sum"])))
        print("Chạy lại lệnh và chọn thùng để ĐÓNG/MỞ nắp.")

    # ---------------- bản vẽ kỹ thuật ----------------
    def tech_info(params):
        """Thông tin cho khung tên; thùng tạo bằng bản cũ thì suy ra từ P."""
        P = params["P"]
        info = dict(params.get("info") or {})
        X0, Y0, Z0, X1, Y1, Z1 = P["box_inner"]
        info.setdefault("name", params.get("name", ""))
        info.setdefault("inner", [X1 - X0, Y1 - Y0, Z1 - Z0])
        info.setdefault("outer", list(outer_dims(P["kind"], *info["inner"], P["t"])))
        info.setdefault("sum", sum(info["outer"]))
        info.setdefault("limit", 2600.0)
        info.setdefault("board", "")
        info["date"] = System.DateTime.Now.ToString("dd/MM/yyyy")
        return info

    def draw_tech(P, info, base, cid, k, anchor):
        """Dựng bản vẽ kỹ thuật 2D trên mặt phẳng XY; anchor = góc dưới-trái (model)."""
        L = tech_layout(P, info)
        lay = {
            "net": ensure_layer(base + "::Ban ve ky thuat::Net thay", BLACK, ensure_material("Den - kich thuoc", BLACK)),
            "khuat": ensure_layer(base + "::Ban ve ky thuat::Net khuat", sd.Color.FromArgb(90, 90, 90), linetype="Hidden"),
            "cut": ensure_layer(base + "::Ban ve ky thuat::Dieline cat", sd.Color.FromArgb(220, 30, 30)),
            "crease": ensure_layer(base + "::Ban ve ky thuat::Dieline can gap", sd.Color.FromArgb(30, 90, 200), linetype="Dashed"),
            "frame": ensure_layer(base + "::Ban ve ky thuat::Khung", BLACK),
            "chu": ensure_layer(base + "::Ban ve ky thuat::Chu & kich thuoc", BLACK, ensure_material("Den - kich thuoc", BLACK)),
        }
        allpts = [pt for _, ps, _ in L["polys"] for pt in ps]
        mnu = min(pt[0] for pt in allpts)
        mnv = min(pt[1] for pt in allpts)
        Pm = lambda u, v: rg.Point3d(anchor.X + (u - mnu) * k, anchor.Y + (v - mnv) * k, anchor.Z)
        ids = []
        for layer, pts, closed in L["polys"]:
            q = [Pm(*pt) for pt in pts] + ([Pm(*pts[0])] if closed else [])
            ids.append(add_geo(rg.PolylineCurve(List[rg.Point3d](q)), lay[layer], cid, "drawing"))
        for layer, a, b in L["lines"]:
            ids.append(add_geo(rg.LineCurve(Pm(*a), Pm(*b)), lay[layer], cid, "drawing"))
        just = {"MC": rg.TextJustification.MiddleCenter, "ML": rg.TextJustification.MiddleLeft,
                "BL": rg.TextJustification.BottomLeft}
        for txt, u, v, h, j in L["texts"]:
            te = rg.TextEntity.Create(txt, rg.Plane(Pm(u, v), rg.Vector3d.ZAxis), sc.doc.DimStyles.Current, False, 0, 0)
            te.TextHeight = h * k
            te.Justification = just[j]
            ids.append(add_geo(te, lay["chu"], cid, "drawing", "", BLACK))
        style = ensure_dimstyle(int(round(L["th"])))
        for a, b, c in L["dims"]:
            try:
                did = rs.AddAlignedDimension(Pm(*a), Pm(*b), Pm(*c), style)
                if did:
                    tag(did, lay["chu"], cid, "drawing", BLACK)
                    ids.append(did)
            except Exception as ex:
                print("Không tạo được kích thước:", ex)
        rs.AddObjectsToGroup(ids, new_group(info.get("name", "") + " - ban ve ky thuat"))
        return ids

    def techdraw_existing(cid):
        """Xuất bản vẽ kỹ thuật cho thùng đã tạo."""
        objs = find_carton(cid)
        floor = [o for o in objs if o.Attributes.GetUserString("carton_role") == "floor"]
        if not floor:
            print("Không tìm thấy dữ liệu thùng.")
            return
        params = load_params(floor[0])
        info = tech_info(params)
        k = unit_k()
        # xoá bản vẽ cũ của thùng này (nếu có) rồi vẽ lại
        old = [o for o in objs if o.Attributes.GetUserString("carton_role") == "drawing"]
        bbs = [o.Geometry.GetBoundingBox(True) for o in objs
               if o.Attributes.GetUserString("carton_role") not in ("drawing", "dieline", "note", "dim")]
        mxx = max(b.Max.X for b in bbs)
        mny = min(b.Min.Y for b in bbs)
        mnz = min(b.Min.Z for b in bbs)
        span = max(max(b.Max.X for b in bbs) - min(b.Min.X for b in bbs), 1.0)
        rs.EnableRedraw(False)
        try:
            for o in old:
                sc.doc.Objects.Delete(o, True)
            base = params.get("layer_carton", "Packing::" + info["name"] + "::Carton").rsplit("::", 1)[0]
            ids = draw_tech(params["P"], info, base, cid, k, rg.Point3d(mxx + max(300.0 * k, 0.15 * span), mny, mnz))
        finally:
            rs.EnableRedraw(True)
        print("%s: đã tạo bản vẽ kỹ thuật (layer ...::Ban ve ky thuat)." % info["name"])
        if ids and rs.MessageBox("Xuất bản vẽ kỹ thuật ra file AutoCAD (.dwg)?", 4 | 32) == 6:
            export_dwg(ids, info["name"], k)

    def export_dwg(ids, name, k, path=None):
        if not path:
            path = rs.SaveFileName("Xuất bản vẽ kỹ thuật ra AutoCAD", "AutoCAD (*.dwg)|*.dwg||", None,
                               name.replace(" ", "_") + "_ban_ve_ky_thuat.dwg", "dwg")
        if not path:
            return
        if System.IO.File.Exists(path):      # đã xác nhận ghi đè ở hộp thoại lưu file
            try:
                System.IO.File.Delete(path)
            except Exception:
                print("Không ghi đè được file (đang mở trong AutoCAD?):", path)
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
        ids = rs.GetObjects("Chọn group hàng (hoặc chọn 1 thùng đã tạo để Đóng/Mở nắp hoặc xuất Bản vẽ kỹ thuật)",
                            preselect=True, select=False, group=True)
        if not ids:
            return
        for i in ids:
            cid = rs.GetUserText(i, "carton_id")
            if cid:
                if cid.endswith("-twin"):
                    print("Đây là thùng minh hoạ đã đóng – hãy chọn thùng chính.")
                    return
                act = rs.GetString("Thùng đã tạo – chọn thao tác", "DongMoNap", ["DongMoNap", "BanVeKyThuat"])
                if act is None:
                    return
                if act.lower().startswith("banve"):
                    techdraw_existing(cid)
                else:
                    toggle(cid)
                return
        create(ids)

    if __name__ == "__main__":
        main()
