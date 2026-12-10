# DimTools cho Rhino 8

Script Python 3 để chỉnh và sắp xếp kích thước (Linear dimension) trong Rhino 8.
Ý tưởng lấy từ các LISP AutoCAD kiểu "cut dim / cắt chân dim" (DIMEXTRIM…) và lệnh DIMSPACE.

## Cài đặt
1. Lưu `DimTools.py` vào một thư mục cố định, ví dụ `C:\RhinoScripts\DimTools.py`.
2. Rhino → `Options` → `Aliases` → thêm alias, ví dụ:
   - Alias: `DT`
   - Macro: `_-RunPythonScript "C:\RhinoScripts\DimTools.py"`
3. Gõ `DT` rồi chọn chức năng trên dòng lệnh.

## Chức năng
| Tùy chọn | Việc nó làm |
|---|---|
| **CutDim** | Chọn các dim rồi click 1 điểm: toàn bộ chân dim được cắt (hoặc kéo) bằng nhau tại điểm đó. Dim khác hướng thì mỗi dim có chân dim nằm tại vị trí click theo phương của nó. |
| **FixExt** | Làm mọi chân dim dài bằng nhau, tính từ đường dim. |
| **AlignDim** | Dời đường dim của các dim đã chọn để cùng đi qua 1 điểm (thẳng hàng). |
| **SpaceDim** | Chọn 1 dim gốc, rồi xếp các dim song song thành tầng cách đều nhau. Các dim nối tiếp nằm cùng một đường được giữ chung một tầng. Sắp theo `Position` (vị trí hiện tại) hoặc `Length` (dim ngắn nằm trong). |
| **ResetText** | Đưa chữ của dim về vị trí mặc định. |

## Lưu ý
- Chỉ dùng cho Linear dimension (ngang, dọc, xoay, aligned).
- Chân dim chỉ được dời dọc theo phương đường gióng, nên số đo không đổi.
  Script vẫn so số đo trước và sau; dim nào bị đổi số đo sẽ được bỏ qua và báo trên dòng lệnh.
- Khoảng hở giữa vật và chân dim, cùng đoạn chân dim nhô qua đường dim, vẫn lấy theo DimStyle
  (Extension line offset / extension).
- Gõ `Undo` một lần để hoàn tác cả lần chạy.
