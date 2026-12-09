#! python3
# -*- coding: utf-8 -*-
"""
SOFA DIM - Rhino 8 (Python 3)
Tự động ghi kích thước sofa (văng thẳng) trong không gian mô hình,
tuỳ chọn tạo thêm bản vẽ 2D (Make2D / Hidden Line) có kích thước.

Yêu cầu: các khối sofa đã nằm đúng layer bộ phận (chạy sofa_layers.py trước):
    <GỐC>::SEAT / BACK / ARM / BASE / LEG / OTHER
Hướng mặc định: mặt trước sofa hướng về -Y (nhìn thấy trong viewport Front),
chiều dài theo X, chiều cao theo Z. Nếu sofa bị xoay, đánh dấu ô
"Sofa bị xoay" để chọn 2 điểm mép trước.

Chạy: lệnh _RunPythonScript "đường_dẫn\\sofa_dim.py"
Chạy lại với cùng Tag -> kích thước cũ của sofa đó bị xoá và vẽ lại.
"""
import System
import System.Drawing as sd
import Rhino
import Rhino.Geometry as rg
import Rhino.Geometry.Intersect as rgi
import Rhino.DocObjects as rdo
import rhinoscriptsyntax as rs
import scriptcontext as sc
import Eto.Forms as forms
import Eto.Drawing as drawing

# ---------------------------------------------------------------- cấu hình
PARTS = ["SEAT", "BACK", "ARM", "BASE", "LEG", "OTHER"]
TAG_KEY = "sofa_dim_tag"
DIMSTYLE_NAME = "SOFA_DIM"
DIM_LAYERS = {  # kích thước trên mô hình 3D
    "FRONT": ("SOFA_DIM::FRONT", (200, 0, 0)),
    "SIDE": ("SOFA_DIM::SIDE", (0, 140, 0)),
    "TOP": ("SOFA_DIM::TOP", (0, 0, 200)),
}
D2_LAYERS = {  # bản vẽ 2D
    "FRONT": ("SOFA_2D::FRONT", (0, 0, 0)),
    "SIDE": ("SOFA_2D::SIDE", (0, 0, 0)),
    "TOP": ("SOFA_2D::TOP", (0, 0, 0)),
    "DIM": ("SOFA_2D::DIM", (200, 0, 0)),
}
BACK_PROBE_MM = 100.0  # đo sâu ngồi tại cao độ mặt ngồi + 100 mm
GEOM_FILTER = 8 | 16 | 32 | 262144 | 1073741824


# ---------------------------------------------------------------- tiện ích
def mm():
    """1 mm đổi sang đơn vị mô hình."""
    return Rhino.RhinoMath.UnitScale(Rhino.UnitSystem.Millimeters, sc.doc.ModelUnitSystem)


def ensure_layer(path, rgb=None):
    idx = sc.doc.Layers.FindByFullPath(path, -1)
    if idx >= 0:
        return idx
    parent_id = System.Guid.Empty
    cur = ""
    for name in path.split("::"):
        cur = name if not cur else cur + "::" + name
        idx = sc.doc.Layers.FindByFullPath(cur, -1)
        if idx < 0:
            layer = rdo.Layer()
            layer.Name = name
            if parent_id != System.Guid.Empty:
                layer.ParentLayerId = parent_id
            if rgb and cur == path:
                layer.Color = sd.Color.FromArgb(rgb[0], rgb[1], rgb[2])
            idx = sc.doc.Layers.Add(layer)
        parent_id = sc.doc.Layers[idx].Id
    return idx


def bbox_of(geoms):
    bb = None
    for g in geoms:
        b = g.GetBoundingBox(True)
        if not b.IsValid:
            continue
        bb = b if bb is None else rg.BoundingBox.Union(bb, b)
    return bb


def to_measurable(geom):
    """Đưa về Brep hoặc Mesh để đo / giao cắt."""
    if isinstance(geom, rg.Extrusion):
        return geom.ToBrep(True)
    if isinstance(geom, rg.SubD):
        return geom.ToBrep(rg.SubDToBrepOptions.Default)
    if isinstance(geom, rg.Surface):
        return geom.ToBrep()
    if isinstance(geom, (rg.Brep, rg.Mesh)):
        return geom.Duplicate()
    return None


def part_of(rhobj):
    layer = sc.doc.Layers[rhobj.Attributes.LayerIndex]
    for seg in reversed(layer.FullPath.split("::")):
        s = seg.strip().upper()
        if s in PARTS:
            return s
    return None


def _collect_points(res, out):
    """Gom điểm từ kết quả giao cắt (pythonnet trả tuple / mảng tuỳ overload)."""
    items = res if isinstance(res, tuple) else (res,)
    for item in items:
        if isinstance(item, rg.Point3d):
            out.append(item)
            continue
        try:
            for x in item:
                if isinstance(x, rg.Point3d):
                    out.append(x)
                elif isinstance(x, rg.Curve):
                    out.append(x.PointAtStart)
                    out.append(x.PointAtEnd)
        except TypeError:
            pass


def line_hits(geoms, p0, p1):
    """Các điểm giao giữa đoạn thẳng p0-p1 và hình học."""
    tol = sc.doc.ModelAbsoluteTolerance
    line = rg.Line(p0, p1)
    crv = rg.LineCurve(line)
    pts = []
    for g in geoms:
        try:
            if isinstance(g, rg.Brep):
                _collect_points(rgi.Intersection.CurveBrep(crv, g, tol), pts)
            elif isinstance(g, rg.Mesh):
                _collect_points(rgi.Intersection.MeshLine(g, line), pts)
        except Exception as ex:
            print(u"  (bỏ qua giao cắt: %s)" % ex)
    return pts


# ---------------------------------------------------------------- hộp thoại
def show_dialog():
    st = sc.sticky
    dlg = forms.Dialog[bool]()
    dlg.Title = "Sofa Dim"
    dlg.Padding = drawing.Padding(12)
    dlg.Resizable = False

    def lbl(t):
        l = forms.Label()
        l.Text = t
        return l

    def num(value, minv, maxv, dec):
        n = forms.NumericStepper()
        n.MinValue = minv
        n.MaxValue = maxv
        n.DecimalPlaces = dec
        n.Value = value
        return n

    def chk(text, value):
        c = forms.CheckBox()
        c.Text = text
        c.Checked = value
        return c

    tb_tag = forms.TextBox()
    tb_tag.Text = st.get("sofadim_tag", "SOFA_01")
    ns_scale = num(st.get("sofadim_scale", 20.0), 1, 500, 0)
    ns_text = num(st.get("sofadim_text", 2.5), 0.5, 20, 1)
    ck_3d = chk(u"Ghi kích thước trên mô hình 3D", st.get("sofadim_3d", True))
    ck_2d = chk(u"Tạo Make2D (bản vẽ 2D có kích thước)", st.get("sofadim_2d", False))
    ck_rot = chk(u"Sofa bị xoay (chọn 2 điểm mép trước)", st.get("sofadim_rot", False))

    btn_ok = forms.Button()
    btn_ok.Text = "OK"
    btn_cancel = forms.Button()
    btn_cancel.Text = u"Huỷ"

    def on_ok(sender, e):
        dlg.Close(True)

    def on_cancel(sender, e):
        dlg.Close(False)

    btn_ok.Click += on_ok
    btn_cancel.Click += on_cancel

    layout = forms.DynamicLayout()
    layout.Spacing = drawing.Size(6, 6)
    layout.AddRow(lbl(u"Tên / Tag sofa:"), tb_tag)
    layout.AddRow(lbl(u"Tỷ lệ in 1 :"), ns_scale)
    layout.AddRow(lbl(u"Cao chữ khi in (mm):"), ns_text)
    layout.AddRow(ck_3d)
    layout.AddRow(ck_2d)
    layout.AddRow(ck_rot)
    layout.AddSeparateRow(btn_ok, btn_cancel)
    dlg.Content = layout
    dlg.DefaultButton = btn_ok
    dlg.AbortButton = btn_cancel

    if not dlg.ShowModal(Rhino.UI.RhinoEtoApp.MainWindow):
        return None
    opts = {
        "tag": (tb_tag.Text or "SOFA_01").strip(),
        "scale": float(ns_scale.Value),
        "text": float(ns_text.Value),
        "dim3d": bool(ck_3d.Checked),
        "make2d": bool(ck_2d.Checked),
        "rotated": bool(ck_rot.Checked),
    }
    st["sofadim_tag"] = opts["tag"]
    st["sofadim_scale"] = opts["scale"]
    st["sofadim_text"] = opts["text"]
    st["sofadim_3d"] = opts["dim3d"]
    st["sofadim_2d"] = opts["make2d"]
    st["sofadim_rot"] = opts["rotated"]
    return opts


# ---------------------------------------------------------------- dimstyle
def ensure_dimstyle(scale, text_mm):
    k = mm() * scale  # 1 mm trên giấy -> đơn vị mô hình
    table = sc.doc.DimStyles
    ds = table.FindName(DIMSTYLE_NAME)
    if ds is None:
        table.Add(DIMSTYLE_NAME)
        ds = table.FindName(DIMSTYLE_NAME)
    us = sc.doc.ModelUnitSystem
    res = {Rhino.UnitSystem.Millimeters: 0, Rhino.UnitSystem.Centimeters: 1,
           Rhino.UnitSystem.Meters: 3}.get(us, 2)
    ds.DimensionScale = 1.0
    ds.TextHeight = text_mm * k
    ds.ArrowLength = text_mm * k
    ds.TextGap = 0.4 * text_mm * k
    ds.ExtensionLineExtension = 1.5 * k
    ds.ExtensionLineOffset = 1.5 * k
    ds.LengthResolution = res
    table.Modify(ds, ds.Id, True)
    return table.FindName(DIMSTYLE_NAME), k


# ---------------------------------------------------------------- đo đạc
def measure(parts):
    """Mọi toạ độ ở hệ cục bộ: X = dài, Y = sâu (trước -> sau), Z = cao."""
    u = mm()
    allg = [g for lst in parts.values() for g in lst]
    bb = bbox_of(allg)
    m = {"bb": bb, "floor": bb.Min.Z}
    cx = (bb.Min.X + bb.Max.X) / 2.0

    seat, back, arm = parts["SEAT"], parts["BACK"], parts["ARM"]
    leg, base = parts["LEG"], parts["BASE"]

    # --- đệm ngồi: bắn tia thẳng đứng tại 1/3 sâu mỗi đệm, lấy điểm cao nhất
    m["seat_bb"] = bbox_of(seat) if seat else None
    m["seat_top"] = None
    m["seat_front"] = None
    if seat:
        top = None
        for g in seat:
            b = g.GetBoundingBox(True)
            x = b.Center.X
            y = b.Min.Y + (b.Max.Y - b.Min.Y) / 3.0
            hits = line_hits([g], rg.Point3d(x, y, b.Max.Z + 10 * u), rg.Point3d(x, y, b.Min.Z - 10 * u))
            z = max(h.Z for h in hits) if hits else b.Max.Z
            top = z if top is None else max(top, z)
        m["seat_top"] = top
        m["seat_front"] = m["seat_bb"].Min.Y

    # --- tựa lưng
    m["back_bb"] = bbox_of(back) if back else None
    m["back_top"] = m["back_bb"].Max.Z if back else None
    m["back_front"] = None
    if back:
        zp = (m["seat_top"] if m["seat_top"] is not None else m["back_bb"].Min.Z) + BACK_PROBE_MM * u
        ys = []
        for g in back:
            x = g.GetBoundingBox(True).Center.X
            hits = line_hits([g], rg.Point3d(x, bb.Min.Y - 10 * u, zp), rg.Point3d(x, bb.Max.Y + 10 * u, zp))
            if hits:
                ys.append(min(h.Y for h in hits))
        m["back_front"] = min(ys) if ys else m["back_bb"].Min.Y

    # --- tay vịn: tách trái / phải theo tâm sofa
    arm_l = [g for g in arm if g.GetBoundingBox(True).Center.X < cx]
    arm_r = [g for g in arm if g.GetBoundingBox(True).Center.X >= cx]
    m["arm_l"] = bbox_of(arm_l) if arm_l else None
    m["arm_r"] = bbox_of(arm_r) if arm_r else None
    m["arm_bb"] = bbox_of(arm) if arm else None
    m["arm_top"] = m["arm_bb"].Max.Z if arm else None
    il = m["arm_l"].Max.X if m["arm_l"] else (m["seat_bb"].Min.X if seat else bb.Min.X)
    ir = m["arm_r"].Min.X if m["arm_r"] else (m["seat_bb"].Max.X if seat else bb.Max.X)
    m["inner_l"], m["inner_r"] = il, ir

    # --- chân
    m["legs_bb"] = bbox_of(leg) if leg else None
    m["leg_top"] = m["legs_bb"].Max.Z if leg else None
    m["leg_fl"] = None
    if leg:  # chân trước-trái: tâm có X + Y nhỏ nhất
        boxes = [g.GetBoundingBox(True) for g in leg]
        m["leg_fl"] = min(boxes, key=lambda b: b.Center.X + b.Center.Y)

    # --- khoảng sáng gầm (đáy thân)
    body = base + seat + arm + back
    m["body_bottom"] = bbox_of(body).Min.Z if body else None
    return m


def summary(m):
    bb = m["bb"]
    unit = rs.UnitSystemName(abbreviate=True)
    rows = [
        (u"Tổng dài (W)", bb.Max.X - bb.Min.X),
        (u"Tổng sâu (D)", bb.Max.Y - bb.Min.Y),
        (u"Tổng cao (H)", bb.Max.Z - bb.Min.Z),
        (u"Rộng lòng ngồi", m["inner_r"] - m["inner_l"]),
    ]
    fl = m["floor"]
    if m["seat_top"] is not None:
        rows.append((u"Cao mặt ngồi", m["seat_top"] - fl))
    if m["seat_front"] is not None and m["back_front"] is not None:
        rows.append((u"Sâu ngồi", m["back_front"] - m["seat_front"]))
        rows.append((u"Dày tựa lưng (tại mặt ngồi)", bb.Max.Y - m["back_front"]))
    if m["back_top"] is not None and m["seat_top"] is not None:
        rows.append((u"Cao tựa lưng từ mặt ngồi", m["back_top"] - m["seat_top"]))
    for key, name in (("arm_l", u"Tay trái"), ("arm_r", u"Tay phải")):
        b = m[key]
        if b:
            rows.append((name + u" - rộng", b.Max.X - b.Min.X))
            rows.append((name + u" - sâu", b.Max.Y - b.Min.Y))
            rows.append((name + u" - cao", b.Max.Z - fl))
    if m["leg_fl"]:
        b = m["leg_fl"]
        rows.append((u"Chân - rộng x sâu", "%.1f x %.1f" % (b.Max.X - b.Min.X, b.Max.Y - b.Min.Y)))
        rows.append((u"Chân - cao", m["leg_top"] - fl))
    if m["body_bottom"] is not None:
        rows.append((u"Khoảng sáng gầm", m["body_bottom"] - fl))
    print(u"----- KÍCH THƯỚC SOFA (%s) -----" % unit)
    for name, val in rows:
        print(u"  %-30s %s" % (name, val if isinstance(val, str) else "%.1f" % val))


# ---------------------------------------------------------------- vẽ kích thước
class View(object):
    """Mặt phẳng hình chiếu: toạ độ (u, v) của plane = toạ độ cục bộ của sofa."""

    def __init__(self, kind, plane, umin, umax, vmin, vmax):
        self.kind, self.plane = kind, plane
        self.umin, self.umax, self.vmin, self.vmax = umin, umax, vmin, vmax


class Dimmer(object):
    def __init__(self, ds, k, tag):
        self.ds = ds
        self.first = 10.0 * k  # khoảng cách tầng 1 tới vật (theo mm giấy)
        self.step = 8.0 * k   # khoảng cách giữa các tầng
        self.tol = 0.5 * mm()
        self.tag = tag
        self.count = 0
        self.layer = 0

    def _off(self, level):
        return self.first + (level - 1) * self.step

    def _add(self, plane, p1, p2, pl):
        dim = rg.LinearDimension.Create(rg.AnnotationType.Rotated, self.ds, plane,
                                        plane.XAxis, p1, p2, pl, 0.0)
        if dim is None:
            return
        attr = rdo.ObjectAttributes()
        attr.LayerIndex = self.layer
        attr.SetUserString(TAG_KEY, self.tag)
        if sc.doc.Objects.AddLinearDimension(dim, attr) != System.Guid.Empty:
            self.count += 1

    def h(self, view, u1, u2, v_ref, side, level):
        """Kích thước ngang (theo u). side: bottom / top."""
        if u1 is None or u2 is None or abs(u2 - u1) < self.tol:
            return
        off = self._off(level)
        vl = view.vmin - off if side == "bottom" else view.vmax + off
        p = view.plane
        self._add(p, p.PointAt(u1, v_ref), p.PointAt(u2, v_ref), p.PointAt((u1 + u2) / 2.0, vl))

    def v(self, view, v1, v2, u_ref, side, level):
        """Kích thước đứng (theo v). side: left / right."""
        if v1 is None or v2 is None or abs(v2 - v1) < self.tol:
            return
        off = self._off(level)
        ul = view.umin - off if side == "left" else view.umax + off
        p = view.plane
        x = p.XAxis
        pv = rg.Plane(p.Origin, p.YAxis, rg.Vector3d(-x.X, -x.Y, -x.Z))  # chữ đọc từ dưới lên
        self._add(pv, p.PointAt(u_ref, v1), p.PointAt(u_ref, v2), p.PointAt(ul, (v1 + v2) / 2.0))


def dims_front(d, vw, m):  # u = X, v = Z
    bb, fl = m["bb"], m["floor"]
    if m["leg_fl"]:
        d.h(vw, m["leg_fl"].Min.X, m["leg_fl"].Max.X, fl, "bottom", 1)          # rộng chân
    if m["arm_l"]:
        d.h(vw, bb.Min.X, m["inner_l"], fl, "bottom", 2)                         # rộng tay trái
    d.h(vw, m["inner_l"], m["inner_r"], fl, "bottom", 2)                         # rộng lòng ngồi
    if m["arm_r"]:
        d.h(vw, m["inner_r"], bb.Max.X, fl, "bottom", 2)                         # rộng tay phải
    d.h(vw, bb.Min.X, bb.Max.X, fl, "bottom", 3)                                 # tổng dài
    d.v(vw, fl, m["seat_top"], bb.Min.X, "left", 1)                              # cao ngồi
    d.v(vw, fl, bb.Max.Z, bb.Min.X, "left", 2)                                   # tổng cao
    d.v(vw, fl, m["leg_top"], bb.Max.X, "right", 1)                              # cao chân
    d.v(vw, fl, m["arm_top"], bb.Max.X, "right", 2)                              # cao tay


def dims_side(d, vw, m):  # u = Y, v = Z (nhìn từ phải, mặt trước bên trái)
    bb, fl = m["bb"], m["floor"]
    if m["leg_fl"]:
        d.h(vw, m["leg_fl"].Min.Y, m["leg_fl"].Max.Y, fl, "bottom", 1)          # sâu chân
    if m["seat_front"] is not None and m["back_front"] is not None:
        d.h(vw, bb.Min.Y, m["seat_front"], fl, "bottom", 2)
        d.h(vw, m["seat_front"], m["back_front"], fl, "bottom", 2)               # sâu ngồi
        d.h(vw, m["back_front"], bb.Max.Y, fl, "bottom", 2)                      # dày tựa
    d.h(vw, bb.Min.Y, bb.Max.Y, fl, "bottom", 3)                                 # tổng sâu
    if m["arm_bb"]:
        d.h(vw, m["arm_bb"].Min.Y, m["arm_bb"].Max.Y, m["arm_top"], "top", 1)   # sâu tay
    if m["body_bottom"] is not None and m["body_bottom"] - fl > d.tol:
        d.v(vw, fl, m["body_bottom"], bb.Min.Y, "left", 1)                       # sáng gầm
    d.v(vw, m["seat_top"], m["back_top"], bb.Max.Y, "right", 1)                  # cao tựa từ mặt ngồi
    d.v(vw, fl, bb.Max.Z, bb.Max.Y, "right", 2)                                  # tổng cao


def dims_top(d, vw, m):  # u = X, v = Y
    bb = m["bb"]
    lb = m["legs_bb"]
    if lb:
        d.h(vw, bb.Min.X, lb.Min.X, bb.Min.Y, "bottom", 1)                       # lùi chân
        d.h(vw, lb.Min.X, lb.Max.X, bb.Min.Y, "bottom", 1)                       # khoảng chân
        d.h(vw, lb.Max.X, bb.Max.X, bb.Min.Y, "bottom", 1)
        d.v(vw, bb.Min.Y, lb.Min.Y, bb.Min.X, "left", 1)
        d.v(vw, lb.Min.Y, lb.Max.Y, bb.Min.X, "left", 1)
        d.v(vw, lb.Max.Y, bb.Max.Y, bb.Min.X, "left", 1)
    d.h(vw, bb.Min.X, bb.Max.X, bb.Min.Y, "bottom", 2)                           # tổng dài
    d.v(vw, bb.Min.Y, bb.Max.Y, bb.Min.X, "left", 2)                             # tổng sâu


DIM_FUNCS = {"FRONT": dims_front, "SIDE": dims_side, "TOP": dims_top}


def views_3d(frame, bb):
    """Mặt phẳng ghi kích thước trên mô hình (theo hệ trục sofa)."""
    X, Y, Z = frame.XAxis, frame.YAxis, frame.ZAxis
    return [
        View("FRONT", rg.Plane(frame.PointAt(0, bb.Min.Y, 0), X, Z), bb.Min.X, bb.Max.X, bb.Min.Z, bb.Max.Z),
        View("SIDE", rg.Plane(frame.PointAt(bb.Max.X, 0, 0), Y, Z), bb.Min.Y, bb.Max.Y, bb.Min.Z, bb.Max.Z),
        View("TOP", rg.Plane(frame.PointAt(0, 0, bb.Min.Z), X, Y), bb.Min.X, bb.Max.X, bb.Min.Y, bb.Max.Y),
    ]


# ---------------------------------------------------------------- Make2D
VIEW_CAMERA = {  # (hướng nhìn, hướng lên) trong hệ cục bộ
    "FRONT": (rg.Vector3d(0, 1, 0), rg.Vector3d(0, 0, 1)),
    "SIDE": (rg.Vector3d(-1, 0, 0), rg.Vector3d(0, 0, 1)),
    "TOP": (rg.Vector3d(0, 0, -1), rg.Vector3d(0, 1, 0)),
}
VIEW_UV = {  # khoảng (umin, umax, vmin, vmax) theo hệ cục bộ
    "FRONT": lambda b: (b.Min.X, b.Max.X, b.Min.Z, b.Max.Z),
    "SIDE": lambda b: (b.Min.Y, b.Max.Y, b.Min.Z, b.Max.Z),
    "TOP": lambda b: (b.Min.X, b.Max.X, b.Min.Y, b.Max.Y),
}


def hidden_lines(geoms, kind, bb):
    direction, up = VIEW_CAMERA[kind]
    vp = rdo.ViewportInfo()
    vp.ChangeToParallelProjection(True)
    c = bb.Center
    dist = bb.Diagonal.Length * 2.0 + 1.0
    vp.SetCameraLocation(rg.Point3d(c.X - direction.X * dist, c.Y - direction.Y * dist, c.Z - direction.Z * dist))
    vp.SetCameraDirection(direction)
    vp.SetCameraUp(up)
    vp.Extents(0.5, bb)

    prm = rg.HiddenLineDrawingParameters()
    prm.AbsoluteTolerance = sc.doc.ModelAbsoluteTolerance
    prm.IncludeTangentEdges = False
    prm.IncludeHiddenCurves = False
    prm.Flatten = True
    prm.SetViewport(vp)
    for g in geoms:
        prm.AddGeometry(g, rg.Transform.Identity, None)
    hld = rg.HiddenLineDrawing.Compute(prm, True)
    if hld is None:
        return []
    visible = rg.HiddenLineDrawingSegment.Visibility.Visible
    proj = rg.Transform.PlanarProjection(rg.Plane.WorldXY)
    crvs = []
    for seg in hld.Segments:
        if seg.ParentCurve is None or seg.SegmentVisibility != visible or seg.CurveGeometry is None:
            continue
        crv = seg.CurveGeometry.DuplicateCurve()
        crv.Transform(proj)
        crvs.append(crv)
    joined = rg.Curve.JoinCurves(crvs, sc.doc.ModelAbsoluteTolerance)
    return list(joined) if joined else crvs


def make_2d(geoms_local, bb, world_bb, dimmer, tag):
    """Đặt 3 hình chiếu trên mặt XY, bên phải sofa: đứng | cạnh, bằng ở trên đứng."""
    gap = dimmer.first + 4 * dimmer.step + 0.1 * max(bb.Max.X - bb.Min.X, bb.Max.Y - bb.Min.Y)
    W, H = bb.Max.X - bb.Min.X, bb.Max.Z - bb.Min.Z
    ox, oy = world_bb.Max.X + 2 * gap, world_bb.Min.Y
    bases = {"FRONT": (ox, oy), "SIDE": (ox + W + gap, oy), "TOP": (ox, oy + H + gap)}

    for kind in ("FRONT", "SIDE", "TOP"):
        umin, umax, vmin, vmax = VIEW_UV[kind](bb)
        bx, by = bases[kind]
        # đường nét
        crvs = hidden_lines(geoms_local, kind, bb)
        cb = bbox_of(crvs)
        lay = ensure_layer(*D2_LAYERS[kind])
        attr = rdo.ObjectAttributes()
        attr.LayerIndex = lay
        attr.SetUserString(TAG_KEY, tag)
        if cb:
            move = rg.Transform.Translation(bx - cb.Min.X, by - cb.Min.Y, -cb.Min.Z)
            for c in crvs:
                c.Transform(move)
                sc.doc.Objects.AddCurve(c, attr)
        else:
            print(u"  Make2D %s: không có đường nét" % kind)
        # kích thước 2D: điểm (umin, vmin) của hình chiếu trùng (bx, by)
        plane = rg.Plane(rg.Point3d(bx - umin, by - vmin, 0), rg.Vector3d.XAxis, rg.Vector3d.YAxis)
        dimmer.layer = ensure_layer(*D2_LAYERS["DIM"])
        DIM_FUNCS[kind](dimmer, View(kind, plane, umin, umax, vmin, vmax), dimmer.measure)


# ---------------------------------------------------------------- dọn dẹp
def delete_tagged(tag):
    s = rdo.ObjectEnumeratorSettings()
    s.HiddenObjects = True
    s.LockedObjects = True
    olds = [o for o in sc.doc.Objects.GetObjectList(s) if o.Attributes.GetUserString(TAG_KEY) == tag]
    for o in olds:
        sc.doc.Objects.Delete(o, True, True)
    return len(olds)


# ---------------------------------------------------------------- main
def main():
    opts = show_dialog()
    if not opts:
        return
    if not (opts["dim3d"] or opts["make2d"]):
        print(u"Chưa chọn kiểu xuất (3D hoặc Make2D).")
        return

    ids = rs.GetObjects(u"Chọn toàn bộ khối của 1 sofa", GEOM_FILTER, preselect=True)
    if not ids:
        return

    # hệ trục sofa
    frame = rg.Plane.WorldXY
    if opts["rotated"]:
        p1 = rs.GetPoint(u"Điểm mép trước - bên TRÁI sofa (nhìn từ phía trước)")
        if not p1:
            return
        p2 = rs.GetPoint(u"Điểm mép trước - bên PHẢI sofa", p1)
        if not p2:
            return
        dx, dy = p2.X - p1.X, p2.Y - p1.Y
        L = (dx * dx + dy * dy) ** 0.5
        if L < sc.doc.ModelAbsoluteTolerance:
            print(u"Hai điểm trùng nhau.")
            return
        frame = rg.Plane(rg.Point3d(p1.X, p1.Y, 0), rg.Vector3d(dx / L, dy / L, 0), rg.Vector3d(-dy / L, dx / L, 0))
    to_local = rg.Transform.PlaneToPlane(frame, rg.Plane.WorldXY)

    # nạp hình học theo bộ phận (đã đưa về hệ cục bộ)
    parts = dict((p, []) for p in PARTS)
    world_geoms, unknown = [], 0
    for oid in ids:
        obj = sc.doc.Objects.FindId(oid)
        g = to_measurable(obj.Geometry) if obj else None
        if g is None:
            continue
        world_geoms.append(g.Duplicate())
        g.Transform(to_local)
        part = part_of(obj)
        if part is None:
            unknown += 1
            part = "OTHER"
        parts[part].append(g)
    if not any(parts.values()):
        print(u"Không có hình học hợp lệ.")
        return
    if unknown:
        print(u"Cảnh báo: %d đối tượng không nằm trong layer SEAT/BACK/ARM/BASE/LEG/OTHER "
              u"-> chỉ tính vào kích thước tổng." % unknown)
    for p in ("SEAT", "BACK", "ARM", "LEG"):
        if not parts[p]:
            print(u"Cảnh báo: không có đối tượng %s -> bỏ qua các kích thước liên quan." % p)

    m = measure(parts)
    bb = m["bb"]
    summary(m)

    ds, k = ensure_dimstyle(opts["scale"], opts["text"])
    dimmer = Dimmer(ds, k, opts["tag"])
    dimmer.measure = m

    sc.doc.Views.RedrawEnabled = False
    try:
        n_old = delete_tagged(opts["tag"])
        if n_old:
            print(u"Đã xoá %d đối tượng kích thước cũ (tag %s)." % (n_old, opts["tag"]))
        if opts["dim3d"]:
            for vw in views_3d(frame, bb):
                dimmer.layer = ensure_layer(*DIM_LAYERS[vw.kind])
                DIM_FUNCS[vw.kind](dimmer, vw, m)
        if opts["make2d"]:
            make_2d([g for lst in parts.values() for g in lst], bb, bbox_of(world_geoms), dimmer, opts["tag"])
    finally:
        sc.doc.Views.RedrawEnabled = True
        sc.doc.Views.Redraw()
    print(u"Xong: %d kích thước (tag %s)." % (dimmer.count, opts["tag"]))


if __name__ == "__main__":
    main()
