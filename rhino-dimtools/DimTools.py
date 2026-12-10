#! python3
# -*- coding: utf-8 -*-
"""
DimTools cho Rhino 8 - chỉnh sửa và sắp xếp kích thước (dim) cho gọn đẹp.
Lấy ý tưởng từ các LISP "cut dim" / "cắt chân dim" / DIMSPACE của AutoCAD.

Các chức năng (chọn trên dòng lệnh):
  CutDim    : Cắt / kéo chân dim về một đường (curve hoặc 2 điểm)  ~ LISP cắt chân dim
  FixExt    : Chân dim dài cố định tính từ đường dim (chân dim đều nhau)
  AlignDim  : Đưa đường dim của nhiều dim về thẳng hàng qua 1 điểm
  SpaceDim  : Xếp các dim song song thành từng tầng cách đều nhau  ~ DIMSPACE
  ResetText : Đưa chữ của dim về vị trí mặc định (giữa đường dim)

Chỉ áp dụng cho Linear dimension (ngang, dọc, xoay, aligned).
Giá trị đo được kiểm tra trước/sau: dim nào bị đổi số đo sẽ được bỏ qua.
Chạy: _-RunPythonScript "đường_dẫn\\DimTools.py"  (hoặc mở bằng ScriptEditor)
"""
import System
import Rhino
import Rhino.Geometry as rg
import rhinoscriptsyntax as rs
import scriptcontext as sc

TOL = sc.doc.ModelAbsoluteTolerance
KEY = "DimTools_"


# ----------------------------------------------------------------- tiện ích
def sticky(name, default):
    return sc.sticky.get(KEY + name, default)


def set_sticky(name, value):
    sc.sticky[KEY + name] = value


def get_dims(prompt="Chọn các dim"):
    ids = rs.GetObjects(prompt, filter=rs.filter.annotation, preselect=True)
    out = []
    for i in ids or []:
        obj = sc.doc.Objects.FindId(i)
        geo = obj.Geometry if obj else None
        if isinstance(geo, rg.LinearDimension):
            out.append((obj, geo.Duplicate()))
    if ids and not out:
        print("Không có Linear dimension nào trong vùng chọn.")
    return out


# Tên thuộc tính khác nhau giữa các phiên bản RhinoCommon -> thử lần lượt
NAMES_P1 = ("ExtensionLine1End", "DefPoint1")
NAMES_P2 = ("ExtensionLine2End", "DefPoint2")
NAMES_DL = ("DimensionLinePoint",)


def _get2d(d, names):
    for nm in names:
        try:
            v = getattr(d, nm)
            if v is not None:
                return v
        except Exception:
            pass
    return None


def _set2d(d, names, value):
    for nm in names:
        try:
            setattr(d, nm, value)
            return True
        except Exception:
            pass
    return False


def dim_points(d):
    """Trả về plane, def point 1, def point 2, điểm trên đường dim (toạ độ 3D)."""
    pl = d.Plane
    # Get3dPoints(out ext1, out ext2, out arrow1, out arrow2, out dimline, out text)
    for args in ((), tuple(rg.Point3d.Unset for _ in range(6))):
        try:
            r = d.Get3dPoints(*args)
            if r[0]:
                return pl, r[1], r[2], r[5]
        except Exception:
            pass
    a = _get2d(d, NAMES_P1)
    b = _get2d(d, NAMES_P2)
    c = _get2d(d, NAMES_DL)
    if a is None or b is None or c is None:
        raise Exception("Không đọc được điểm của dim (phiên bản RhinoCommon lạ).")
    return pl, pl.PointAt(a.X, a.Y), pl.PointAt(b.X, b.Y), pl.PointAt(c.X, c.Y)


def to2d(pl, pt):
    res = pl.ClosestParameter(pt)
    return rg.Point2d(res[1], res[2])


def replace(obj, geo):
    """Thay hình học của object (thử các overload có trong Rhino 7/8)."""
    table = sc.doc.Objects
    try:
        if table.Replace(Rhino.DocObjects.ObjRef(sc.doc, obj.Id), geo, True):
            return True
    except Exception:
        pass
    try:
        if table.Replace(obj.Id, geo):
            return True
    except Exception:
        pass
    # phương án cuối: thêm mới với cùng thuộc tính rồi xoá cái cũ
    new_id = table.Add(geo, obj.Attributes)
    if new_id != System.Guid.Empty:
        table.Delete(obj, True)
        return True
    return False


def apply(obj, d, pl, p1, p2, dl, check_value=True):
    old = d.NumericValue
    ok = False
    ok = (_set2d(d, NAMES_P1, to2d(pl, p1)) and
          _set2d(d, NAMES_P2, to2d(pl, p2)) and
          _set2d(d, NAMES_DL, to2d(pl, dl)))
    if not ok:
        try:
            ok = d.AdjustFromPoints(pl, p1, p2, dl, 0.0)
        except Exception:
            ok = False
    if not ok:
        print("Không ghi được điểm mới cho dim.")
        return False
    if check_value and abs(d.NumericValue - old) > max(TOL, abs(old) * 1e-9):
        print("Bỏ qua 1 dim vì số đo bị thay đổi ({:.4f} -> {:.4f}).".format(old, d.NumericValue))
        return False
    return replace(obj, d)


def s_of(pt, origin, axis):
    """Toạ độ có dấu của pt dọc theo axis, tính từ origin."""
    return (pt - origin) * axis


def finish(n, total, name):
    sc.doc.Views.Redraw()
    print("{}: đã chỉnh {}/{} dim.".format(name, n, total))


# ----------------------------------------------------------------- CutDim
def pick_cut_curve():
    gid = rs.GetObject("Chọn đường cắt chân dim (Enter = chọn 2 điểm)",
                       filter=rs.filter.curve)
    if gid:
        return rs.coercecurve(gid).DuplicateCurve()
    a = rs.GetPoint("Điểm đầu của đường cắt")
    if not a:
        return None
    b = rs.GetPoint("Điểm cuối của đường cắt", a)
    if not b:
        return None
    return rg.LineCurve(a, b)


def cut_point(crv, pl, pt, dl):
    """Giao điểm của đường gióng (qua pt, song song trục Y của dim) với crv."""
    crv_p = rg.Curve.ProjectToPlane(crv, pl)
    if crv_p is None:
        return None
    bb = crv_p.GetBoundingBox(True)
    big = bb.Diagonal.Length + pt.DistanceTo(bb.Center) + dl.DistanceTo(pt) + 1.0
    y = pl.YAxis
    ln = rg.LineCurve(pt - y * big, pt + y * big)
    events = rg.Intersect.Intersection.CurveCurve(crv_p, ln, TOL, TOL)
    best = None
    for ev in events or []:
        if not ev.IsPoint:
            continue
        q = ev.PointA
        if best is None or q.DistanceTo(pt) < best.DistanceTo(pt):
            best = q
    return best


def cmd_cutdim():
    dims = get_dims("Chọn các dim cần cắt chân")
    if not dims:
        return
    crv = pick_cut_curve()
    if crv is None:
        return
    modes = ["Both", "TrimOnly", "ExtendOnly"]
    mode = rs.GetString("Chế độ (Both = cắt + kéo dài)", sticky("cutmode", "Both"), modes)
    if mode not in modes:
        return
    set_sticky("cutmode", mode)
    gap = rs.GetReal("Khoảng hở chân dim so với đường cắt", sticky("cutgap", 0.0))
    if gap is None:
        return
    set_sticky("cutgap", gap)

    n = 0
    for obj, d in dims:
        pl, p1, p2, dl = dim_points(d)
        y = pl.YAxis
        new_pts = []
        changed = False
        for p in (p1, p2):
            q = cut_point(crv, pl, p, dl)
            if q is None:
                new_pts.append(p)
                continue
            s0 = s_of(p, dl, y)
            s1 = s_of(q, dl, y)
            if s0 != 0 and s1 * s0 > 0:
                # khoảng hở: dịch về phía đường dim
                s1 = s1 - gap if s1 > 0 else s1 + gap
            if s0 == 0 or s1 * s0 <= 0:
                new_pts.append(p)  # điểm cắt nằm bên kia đường dim -> bỏ qua
                continue
            if mode == "TrimOnly" and abs(s1) >= abs(s0):
                new_pts.append(p)
                continue
            if mode == "ExtendOnly" and abs(s1) <= abs(s0):
                new_pts.append(p)
                continue
            new_pts.append(p + y * (s1 - s0))
            changed = True
        if changed and apply(obj, d, pl, new_pts[0], new_pts[1], dl):
            n += 1
    finish(n, len(dims), "CutDim")


# ----------------------------------------------------------------- FixExt
def cmd_fixext():
    dims = get_dims("Chọn các dim cần làm chân cố định")
    if not dims:
        return
    length = rs.GetReal("Chiều dài chân dim tính từ đường dim",
                        sticky("fixlen", 5.0), 0.0)
    if length is None:
        return
    set_sticky("fixlen", length)
    n = 0
    for obj, d in dims:
        pl, p1, p2, dl = dim_points(d)
        y = pl.YAxis
        pts = []
        for p in (p1, p2):
            s0 = s_of(p, dl, y)
            if abs(s0) < TOL:
                pts.append(p)
                continue
            s1 = length if s0 > 0 else -length
            pts.append(p + y * (s1 - s0))
        if apply(obj, d, pl, pts[0], pts[1], dl):
            n += 1
    finish(n, len(dims), "FixExt")


# ----------------------------------------------------------------- AlignDim
def cmd_aligndim():
    dims = get_dims("Chọn các dim cần thẳng hàng")
    if not dims:
        return
    pt = rs.GetPoint("Chọn điểm mà đường dim sẽ đi qua")
    if not pt:
        return
    n = 0
    for obj, d in dims:
        pl, p1, p2, dl = dim_points(d)
        y = pl.YAxis
        ptp = pl.ClosestPoint(pt)
        new_dl = dl + y * s_of(ptp, dl, y)
        if apply(obj, d, pl, p1, p2, new_dl):
            n += 1
    finish(n, len(dims), "AlignDim")


# ----------------------------------------------------------------- SpaceDim
def is_parallel(pa, pb):
    return (abs(abs(pa.YAxis * pb.YAxis) - 1.0) < 1e-6 and
            abs(abs(pa.ZAxis * pb.ZAxis) - 1.0) < 1e-6)


def cmd_spacedim():
    bid = rs.GetObject("Chọn dim gốc (tầng trong cùng)", filter=rs.filter.annotation)
    if not bid:
        return
    bobj = sc.doc.Objects.FindId(bid)
    bgeo = bobj.Geometry
    if not isinstance(bgeo, rg.LinearDimension):
        print("Dim gốc phải là Linear dimension.")
        return
    dims = get_dims("Chọn các dim cần xếp tầng")
    if not dims:
        return
    spacing = rs.GetReal("Khoảng cách giữa các tầng dim", sticky("space", 7.0), TOL)
    if spacing is None:
        return
    set_sticky("space", spacing)
    sorts = ["Position", "Length"]
    sort_by = rs.GetString("Sắp xếp theo (Position = vị trí hiện tại, Length = dim ngắn ở trong)",
                           sticky("sort", "Position"), sorts)
    if sort_by not in sorts:
        return
    set_sticky("sort", sort_by)

    bpl, bp1, bp2, bdl = dim_points(bgeo)
    # hướng n: từ chân dim đi ra phía đường dim (ra ngoài vật thể)
    mid = (bp1 + bp2) / 2.0
    sm = s_of(mid, bdl, bpl.YAxis)
    nvec = -bpl.YAxis if sm > 0 else bpl.YAxis

    items = []
    for obj, d in dims:
        if obj.Id == bid:
            continue
        pl, p1, p2, dl = dim_points(d)
        if not is_parallel(pl, bpl):
            print("Bỏ qua 1 dim không song song với dim gốc.")
            continue
        items.append([s_of(dl, bdl, nvec), d.NumericValue, obj, d, pl, p1, p2, dl])

    # gom các dim nằm trên cùng một đường (dim liên tục) thành 1 tầng
    group_tol = spacing * 0.25
    items.sort(key=lambda it: it[0])
    groups = []
    for it in items:
        if groups and abs(it[0] - groups[-1][-1][0]) <= group_tol:
            groups[-1].append(it)
        else:
            groups.append([it])
    # tầng 0: những dim đang cùng đường với dim gốc
    tier0 = [g for g in groups if abs(g[0][0]) <= group_tol]
    rest = [g for g in groups if abs(g[0][0]) > group_tol]
    if sort_by == "Length":
        rest.sort(key=lambda g: max(it[1] for it in g))

    n = 0
    plan = [(0, g) for g in tier0] + [(k + 1, g) for k, g in enumerate(rest)]
    for tier, g in plan:
        target = tier * spacing
        for s, _, obj, d, pl, p1, p2, dl in g:
            new_dl = dl + nvec * (target - s)
            if apply(obj, d, pl, p1, p2, new_dl):
                n += 1
    finish(n, len(items), "SpaceDim")


# ----------------------------------------------------------------- ResetText
def cmd_resettext():
    dims = get_dims("Chọn các dim cần đưa chữ về giữa")
    if not dims:
        return
    n = 0
    for obj, d in dims:
        try:
            d.UseDefaultTextPoint = True
        except Exception:
            continue
        if replace(obj, d):
            n += 1
    finish(n, len(dims), "ResetText")


# ----------------------------------------------------------------- main
COMMANDS = {
    "CutDim": cmd_cutdim,
    "FixExt": cmd_fixext,
    "AlignDim": cmd_aligndim,
    "SpaceDim": cmd_spacedim,
    "ResetText": cmd_resettext,
}


def main():
    names = ["CutDim", "FixExt", "AlignDim", "SpaceDim", "ResetText"]
    choice = rs.GetString("DimTools - chọn chức năng", sticky("last", "CutDim"), names)
    if choice not in COMMANDS:
        return
    set_sticky("last", choice)
    COMMANDS[choice]()


if __name__ == "__main__":
    main()
