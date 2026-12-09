#! python3
# -*- coding: utf-8 -*-
"""
SOFA LAYERS - Rhino 8
Tạo cây layer chuẩn cho sofa và gán các polysurface rời vào đúng layer bộ phận.

Quy ước layer (tên gốc mặc định SOFA, có thể đổi: SOFA_01, SOFA_02, ... cho nhiều sofa):
    SOFA::SEAT   đệm ngồi
    SOFA::BACK   đệm / tựa lưng
    SOFA::ARM    tay vịn (cả trái và phải, script tự phân trái/phải)
    SOFA::BASE   khung, đế, thân
    SOFA::LEG    chân
    SOFA::OTHER  gối trang trí, phụ kiện (chỉ tính vào kích thước tổng)

Chạy: lệnh _RunPythonScript "đường_dẫn\\sofa_layers.py"
"""
import System
import System.Drawing as sd
import Rhino
import Rhino.DocObjects as rdo
import rhinoscriptsyntax as rs
import scriptcontext as sc

PARTS = [
    ("SEAT", u"ĐỆM NGỒI", (230, 180, 80)),
    ("BACK", u"TỰA LƯNG", (200, 120, 60)),
    ("ARM", u"TAY VỊN (cả 2 bên)", (90, 150, 200)),
    ("BASE", u"KHUNG / ĐẾ", (120, 120, 120)),
    ("LEG", u"CHÂN", (60, 60, 60)),
    ("OTHER", u"GỐI / PHỤ KIỆN", (170, 100, 200)),
]

# surface | polysurface | mesh | subd | extrusion
GEOM_FILTER = 8 | 16 | 32 | 262144 | 1073741824


def ensure_layer(path, rgb=None):
    """Tạo layer theo đường dẫn A::B::C nếu chưa có, trả về index."""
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


def main():
    root = rs.GetString(u"Tên layer gốc của sofa", sc.sticky.get("sofa_root", "SOFA"))
    if not root:
        return
    root = root.strip().replace(" ", "_")
    sc.sticky["sofa_root"] = root

    for key, label, rgb in PARTS:
        ensure_layer(root + "::" + key, rgb)

    total = 0
    for key, label, rgb in PARTS:
        msg = u"Chọn %s -> %s::%s (Enter để bỏ qua)" % (label, root, key)
        ids = rs.GetObjects(msg, GEOM_FILTER, preselect=False, select=False)
        if ids:
            rs.ObjectLayer(ids, root + "::" + key)
            total += len(ids)
            print(u"  %s: %d đối tượng" % (key, len(ids)))
    sc.doc.Views.Redraw()
    print(u"Đã gán %d đối tượng vào layer %s::*" % (total, root))


if __name__ == "__main__":
    main()
