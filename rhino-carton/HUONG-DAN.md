# Tạo thùng carton trong Rhino 8

Script: `TaoThungCarton.py` (Python 3, Rhino 8 trên Windows).

## Cài đặt (làm 1 lần)
1. Chép `TaoThungCarton.py` vào một thư mục cố định, ví dụ `D:\RhinoScripts\`.
2. Tạo lệnh tắt: **Tools › Options › Aliases › New**
   - Alias: `ThungCarton`
   - Macro: `_-RunPythonScript "D:\RhinoScripts\TaoThungCarton.py"`
3. Nếu muốn có nút trên thanh công cụ: chuột phải vào thanh công cụ › *New Button* › dán đúng macro trên.

## Tạo thùng
1. Xếp hàng theo ý muốn rồi **Group** lại (Ctrl+G).
   Quy ước: dài **W** theo trục X, sâu **D** theo Y, cao **H** theo Z.
2. Gõ `ThungCarton` rồi chọn group hàng. Hộp thoại sẽ hiện ra:
   - **Nhóm hàng**: script gợi ý loại thùng và vật liệu chèn lót (★). Bấm *Áp dụng gợi ý* hoặc tự chọn.
   - **Lọt lòng**: mặc định tự tính = kích thước hàng + chèn lót + khe hở. Bỏ chọn ô *Tự tính* để nhập tay; nếu nhập nhỏ hơn hàng thì script cảnh báo.
   - Dòng tổng kết bên dưới cho biết phủ bì và tổng 3 chiều có vượt giới hạn hay không.
3. Bấm **Tạo thùng**. Thùng được dựng bao quanh hàng, đáy thùng nằm ngay dưới đáy group hàng, hàng giữ nguyên vị trí.

## Đóng / mở nắp
Chạy lại `ThungCarton` và chọn bất kỳ mảnh bìa nào của thùng: nắp sẽ chuyển trạng thái Đóng ↔ Mở.
Nếu đã di chuyển thùng sau khi tạo thì vẫn dùng được (chỉ hỗ trợ di chuyển, không hỗ trợ xoay).

| Loại thùng | Khi đóng | Khi mở |
|---|---|---|
| A1 – nắp gài 4 cánh | 2 cánh ngắn gập trước, 2 cánh dài gặp nhau ở giữa | Cánh dài mở 165°, cánh ngắn mở 120° |
| Cánh chồng kín (FOL) | 2 cánh dài phủ hết bề sâu, chồng lên nhau | Như A1 |
| Âm dương – nắp chụp | Nắp chụp lên thân (cao nắp chỉnh theo %) | Nắp lật ngửa, đặt phía sau thân |
| Khay nắp liền – bế gài | Nắp liền gập xuống, gờ gài phía trước | Nắp xoay mở 105° quanh mép sau |

## Những gì script tạo ra
Mọi thứ nằm trong layer `Packing::PACKING n::…`:
- `Carton`: bìa có độ dày thật, gán vật liệu màu kraft.
- `Chen lot::…`: mỗi vật liệu chèn lót một layer: túi PE, khung gỗ, tấm tổ ong, tấm EPE, góc xốp, nẹp cạnh.
- `In tren thung`: chữ in trên thùng và ký hiệu ↑↑.
- `Thung da dong`: thùng minh hoạ đã đóng, đặt cạnh thùng chính (tuỳ chọn).
- `Kich thuoc`: đường kích thước phủ bì.
- `Ghi chu`: bảng thông số giống ảnh mẫu (SIZE, tổng 3 chiều so với giới hạn, lọt lòng, loại thùng, chèn lót, khổ phôi).
- `Dieline::Cat / Can gap / Chu`: bản trải phẳng. Nét đỏ là đường cắt, nét xanh đứt là đường cấn gấp.
  Có thể tick *Xuất DWG* để lưu thẳng ra file AutoCAD; bản vẽ được dời về gốc toạ độ trước khi xuất.

Hộp thoại nhớ lựa chọn của lần chạy trước (trong cùng một phiên Rhino).

## Lưu ý
- Kích thước phôi trên dieline tính theo đường tâm bìa, chỉ là ước tính. Cần đối chiếu với dung sai của xưởng.
- Nếu file không dùng đơn vị mm, script tự quy đổi; thông số nhập vào vẫn là mm.
