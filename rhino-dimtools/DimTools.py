#! python3
# -*- coding: utf-8 -*-
"""
DimTools cho Rhino 8 - chỉnh sửa và sắp xếp kích thước (dim) cho gọn đẹp.
Lấy ý tưởng từ các LISP "cut dim" / "cắt chân dim" / DIMSPACE của AutoCAD.

Các chức năng (chọn trên dòng lệnh):
  CutDim    : Chọn dim, click 1 điểm -> chân dim cắt/kéo bằng nhau tại điểm đó
  FixExt    : Chân dim dài cố định tính từ đường dim (chân dim đều nhau)
  AlignDim  : Đưa đường dim của nhiều dim về thẳng hàng qua 1 điểm
  SpaceDim  : Xếp các dim song song thành từng tầng cách đều nhau  ~ DIMSPACE
  ResetText : Đưa chữ của dim về vị trí mặc định (giữa đường dim)

Chỉ áp dụng cho Linear dimension (ngang, dọc, xoay, aligned).
Giá trị đo được kiểm tra trước/sau: dim nào bị đổi số đo sẽ được bỏ qua.
Chạy: _-RunPythonScript "đường_dẫn\\DimTools.py"  (hoặc mở bằng ScriptEditor)
"""
import sys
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


def write_back(obj, geo):
    """Ghi dim mới vào file: thêm dim mới (giữ layer, màu...) rồi xoá dim cũ.
    RhinoCommon không có ObjectTable.Replace cho dimension."""
    table = sc.doc.Objects
    new_id = table.Add(geo, obj.Attributes)
    if new_id == System.Guid.Empty:
        return False
    table.Delete(obj, True)
    return True


def _close(a, b, tol):
    return a.DistanceTo(b) <= tol


def _verify(cand, p1, p2, dl, value):
    """Kiểm tra dim sau khi sửa có đúng chân dim / đường dim / số đo không."""
    try:
        pl, q1, q2, qdl = dim_points(cand)
    except Exception:
        return False
    tol = max(TOL * 10, 1e-6)
    if not (_close(q1, p1, tol) and _close(q2, p2, tol)):
        return False
    if abs((qdl - dl) * pl.YAxis) > tol:
        return False
    return abs(cand.NumericValue - value) <= max(tol, abs(value) * 1e-9)


def _try_setters(d, p1, p2, dl):
    # đọc lại d.Plane trước mỗi lần gán vì Rhino có thể dời gốc plane theo chân dim 1
    _set2d(d, NAMES_P1, to2d(d.Plane, p1))
    _set2d(d, NAMES_P2, to2d(d.Plane, p2))
    _set2d(d, NAMES_DL, to2d(d.Plane, dl))
    _set2d(d, NAMES_P1, to2d(d.Plane, p1))
    return d


def _try_setlocations(d, p1, p2, dl):
    pl = d.Plane
    d.SetLocations(to2d(pl, p1), to2d(pl, p2), to2d(pl, dl))
    return d


def _try_create(d, p1, p2, dl):
    pl = d.Plane
    parent = sc.doc.DimStyles.FindId(d.DimensionStyleId) or sc.doc.DimStyles.Current
    new = rg.LinearDimension.Create(d.AnnotationType, parent, pl, pl.XAxis,
                                    p1, p2, dl, 0.0)
    if new is None:
        return None
    try:
        new.DimensionStyleId = d.DimensionStyleId
        new.SetOverrideDimStyle(d.GetDimensionStyle(parent))
    except Exception:
        pass
    try:
        new.RichText = d.RichText  # giữ chữ ghi đè (nếu có)
    except Exception:
        pass
    return new


def apply(obj, d, pl, p1, p2, dl):
    """d: bản sao dim gốc. p1, p2, dl: toạ độ 3D mong muốn."""
    value = d.NumericValue
    errors = []
    for fn in (_try_setters, _try_setlocations, _try_create):
        try:
            cand = fn(d.Duplicate(), p1, p2, dl)
        except Exception as e:
            errors.append("{}: {}".format(fn.__name__, e))
            continue
        if cand is not None and _verify(cand, p1, p2, dl, value):
            return write_back(obj, cand)
        errors.append("{}: sai vị trí".format(fn.__name__))
    print("Không sửa được 1 dim -> " + " | ".join(errors))
    return False


def s_of(pt, origin, axis):
    """Toạ độ có dấu của pt dọc theo axis, tính từ origin."""
    return (pt - origin) * axis


def finish(n, total, name):
    sc.doc.Views.Redraw()
    print("{}: đã chỉnh {}/{} dim.".format(name, n, total))


# ----------------------------------------------------------------- CutDim
def cmd_cutdim():
    """Chọn dim -> click 1 điểm -> chân dim cắt (hoặc kéo) bằng nhau tại điểm đó.
    Mỗi dim dùng phương đường gióng của chính nó, nên dim khác hướng
    cũng có chân dim nằm đúng tại vị trí click."""
    dims = get_dims("Chọn các dim cần cắt chân")
    if not dims:
        return
    pt = rs.GetPoint("Click điểm cắt chân dim")
    if not pt:
        return
    n = 0
    for obj, d in dims:
        pl, p1, p2, dl = dim_points(d)
        y = pl.YAxis
        s_new = s_of(pl.ClosestPoint(pt), dl, y)
        pts = []
        changed = False
        for p in (p1, p2):
            s0 = s_of(p, dl, y)
            # bỏ qua nếu điểm click nằm bên kia đường dim
            if abs(s0) < TOL or s_new * s0 <= 0:
                pts.append(p)
                continue
            pts.append(p + y * (s_new - s0))
            changed = True
        if changed and apply(obj, d, pl, pts[0], pts[1], dl):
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
        if write_back(obj, d):
            n += 1
    finish(n, len(dims), "ResetText")


# ----------------------------------------------------------------- Debug
def cmd_debug():
    """In thông tin dim và thử từng cách ghi, không sửa gì trong file."""
    dims = get_dims("Chọn 1-2 dim để kiểm tra")
    print("Rhino {} | Python {}".format(Rhino.RhinoApp.Version, sys.version.split()[0]))
    for obj, d in dims:
        print("---- dim {} | type={} | aligned={} | value={}".format(
            obj.Id, d.AnnotationType, getattr(d, "Aligned", "?"), d.NumericValue))
        pl = d.Plane
        print("plane O={} X={} Y={}".format(pl.Origin, pl.XAxis, pl.YAxis))
        for nm in NAMES_P1 + NAMES_P2 + NAMES_DL:
            try:
                print("  {} = {}".format(nm, getattr(d, nm)))
            except Exception as e:
                print("  {} -> lỗi {}".format(nm, e))
        try:
            pl, p1, p2, dl = dim_points(d)
            print("  3D: p1={} p2={} dl={}".format(p1, p2, dl))
        except Exception as e:
            print("  dim_points lỗi: {}".format(e))
            continue
        # thử dời đường dim ra 10 đơn vị
        new_dl = dl + pl.YAxis * 10.0
        for fn in (_try_setters, _try_setlocations, _try_create):
            try:
                cand = fn(d.Duplicate(), p1, p2, new_dl)
                if cand is None:
                    print("  {}: trả về None".format(fn.__name__))
                    continue
                q = dim_points(cand)
                print("  {}: ok={} p1={} p2={} dl={} value={}".format(
                    fn.__name__, _verify(cand, p1, p2, new_dl, d.NumericValue),
                    q[1], q[2], q[3], cand.NumericValue))
            except Exception as e:
                print("  {}: lỗi {}".format(fn.__name__, e))
    print("Debug xong: copy toàn bộ dòng lệnh (F2) gửi lại.")


# ----------------------------------------------------------------- main
COMMANDS = {
    "CutDim": cmd_cutdim,
    "FixExt": cmd_fixext,
    "AlignDim": cmd_aligndim,
    "SpaceDim": cmd_spacedim,
    "ResetText": cmd_resettext,
    "Debug": cmd_debug,
}


def main():
    names = ["CutDim", "FixExt", "AlignDim", "SpaceDim", "ResetText", "Debug"]
    choice = rs.GetString("DimTools - chọn chức năng", sticky("last", "CutDim"), names)
    if choice not in COMMANDS:
        return
    set_sticky("last", choice)
    COMMANDS[choice]()


if __name__ == "__main__":
    main()
