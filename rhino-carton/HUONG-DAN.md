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
2. Gõ `ThungCarton` rồi chọn group hàng. Hộp thoại hiện ra, gồm 2 tab:
   - **Hàng & thùng**: các khung *Hàng hoá*, *Loại thùng* (gợi ý ★), *Bìa & kích thước*, *Chèn lót*.
   - **Nắp, in ấn & bản vẽ**: các khung *Thể hiện*, *Nắp & băng keo*, *In ấn & logo*, *Bản vẽ kỹ thuật*.

   Mỗi tab có thanh cuộn nếu cửa sổ thấp. Các ô nhập có cỡ cố định, kéo rộng cửa sổ không làm giãn ô; dòng tổng kết và nút *Tạo thùng* luôn hiện ở dưới cùng.
   - **Tên packing**: mặc định `PACKAGING 1`; nếu trong file đã có thì tự tăng `PACKAGING 2`, `PACKAGING 3`… Chữ in trên thùng mặc định giống tên.
   - **Nhóm hàng**: script gợi ý loại thùng và vật liệu chèn lót (★). Bấm *Áp dụng gợi ý* hoặc tự chọn.
   - **Lọt lòng**: mặc định tự tính = kích thước hàng + chèn lót + khe hở. Bỏ chọn ô *Tự tính* để nhập tay; nếu nhập nhỏ hơn hàng thì script cảnh báo.
   - Dòng tổng kết bên dưới cho biết phủ bì và tổng 3 chiều có vượt giới hạn hay không.
3. Bấm **Tạo thùng**. Thùng được dựng bao quanh hàng, đáy thùng nằm ngay dưới đáy group hàng, hàng giữ nguyên vị trí.

## Kích thước group hàng
Mặc định script dùng kích thước đo được của group. Với hàng có thể ép (đệm, nệm) thì bỏ tick *Theo kích thước đo của group* rồi nhập W×D×H thực tế khi đóng gói. Script giữ tâm hàng và đáy hàng như group thật, nên thùng có thể nhỏ hơn mô hình đệm (đệm sẽ "lòi" ra ngoài thùng trong mô hình, đúng với thực tế là đệm bị ép).

## Rãnh nắp & băng keo
- **Rãnh nối** (thùng A1): 2 cánh dài khi đóng chừa khe 4 mm ở giữa, nhìn thấy rõ đường nối.
- **Băng keo** nắp chỉ có khi ĐÓNG: khi mở nắp script **xoá hẳn** băng keo nắp, khi đóng lại thì dựng lại đúng chỗ (không dùng Hide, nên `Show`/`ShowAll` không làm nó hiện lại). Băng keo đáy luôn còn vì đáy vẫn dán kín. Chọn được màu (Nâu / Trong suốt / Trắng), bản rộng, và có dán cả đáy hay không.
  - A1: dải dọc đường nối, có đuôi gập xuống 2 đầu thùng.
  - Cánh chồng kín: dải vắt qua mép tự do của cánh trên.
  - Âm dương: 2 dải ở 2 đầu, nối nắp với thân.
  - Khay nắp liền: 2 dải giữ gờ nắp vào vách trước.

## Logo
Script **không có sẵn logo** nào. Bạn dùng file logo chính thức của khách hàng theo 1 trong 2 cách:
1. **Đối tượng trong file**: import logo dạng vector (AI/DXF/DWG/PDF) vào Rhino, đặt phẳng ở mặt Top, Explode nếu là block. Chọn *Logo: Đối tượng trong file*; sau khi bấm *Tạo thùng*, script hỏi chọn các curve/hatch/text của logo. Curve kín được tô đặc. Lần sau script tự dùng lại logo đã chọn (tick *Chọn lại logo* để đổi).
2. **File ảnh** PNG/JPG: bấm *Chọn file ảnh...*. Logo được chèn dạng Picture.

Logo được in một màu (màu mực như chữ trên thùng), đặt nhỏ ở góc dưới bên phải mặt trước và giữa mặt đầu bên trái. Nếu logo nằm trên nắp thì xoay theo nắp khi đóng/mở. Độ lớn chỉnh ở ô *Cao logo (% cao vách)*.

## Đóng / mở nắp
Chạy lại `ThungCarton`, chọn bất kỳ mảnh bìa nào của thùng rồi chọn **DongMoNap** (mặc định, Enter): nắp sẽ chuyển trạng thái Đóng ↔ Mở (các mảnh nắp, chữ, logo trên nắp được xoay theo; băng keo nắp tự xoá/dựng lại). Thùng tạo bằng bản cũ mà mở nắp vẫn thấy băng keo: chạy **DongMoNap 2 lần** (đóng rồi mở) là sạch.
Thùng tạo bằng bản script cũ vẫn đóng/mở được: lần đầu script tự dựng lại nắp theo cách mới.
Nếu đã di chuyển thùng sau khi tạo thì vẫn dùng được (chỉ hỗ trợ di chuyển, không hỗ trợ xoay).

| Loại thùng | Khi đóng | Khi mở |
|---|---|---|
| A1 – nắp gài 4 cánh | 2 cánh ngắn gập trước, 2 cánh dài gặp nhau ở giữa | Cánh dài mở 165°, cánh ngắn mở 120° |
| Cánh chồng kín (FOL) | 2 cánh dài phủ hết bề sâu, chồng lên nhau | Như A1 |
| Âm dương – nắp chụp | Nắp chụp lên thân (cao nắp chỉnh theo %) | Nắp lật ngửa, đặt phía sau thân |
| Khay nắp liền – bế gài | Nắp liền gập xuống, gờ gài phía trước | Nắp xoay mở 105° quanh mép sau |

## Vì sao kích thước thùng lớn hơn hàng?
Script cộng theo cấu tạo thùng: **lọt lòng = hàng + 2 × khe hở (+ chèn lót)**, **phủ bì = lọt lòng + 2 × độ dày bìa** (chiều cao A1 cộng 4 lớp bìa vì nắp và đáy đều 2 lớp cánh; FOL cộng 6 lớp).
Ví dụ hàng 1600 × 660 × 170, khe hở 5, bìa 7 mm, thùng A1 → lọt lòng 1610 × 670 × 180 → phủ bì **1624 × 684 × 208**.
Muốn thùng ôm sát hàng: đặt khe hở = 0; muốn tự quyết lọt lòng: bỏ tick *Tự tính lọt lòng*.

## Bản vẽ kỹ thuật thùng
Không còn tự vẽ bản trải phẳng nữa. Có 2 cách tạo bản vẽ kỹ thuật:
1. Khi tạo thùng, ở tab *Nắp, in ấn & bản vẽ* → khung *Bản vẽ kỹ thuật*:
   - ô tick **In bản vẽ kỹ thuật 2D trong Rhino**: vẽ bản vẽ bên phải mô hình;
   - nút **Xuất bản vẽ AutoCAD (.dwg)...**: chọn nơi lưu file; khi bấm *Tạo thùng* script xuất luôn file DWG. Nếu không tick ô in thì bản vẽ chỉ được xuất ra file, không để lại trong Rhino. Nút *Bỏ xuất* để huỷ.
2. Với thùng đã có: chạy `ThungCarton`, chọn thùng → chọn **BanVeKyThuat** ở dòng lệnh. Bản vẽ cũ của thùng đó (nếu có) được vẽ lại; sau đó script hỏi có xuất DWG không.

Bản vẽ (1:1, mm, đặt phẳng bên phải mô hình) gồm:
- 3 hình chiếu theo góc chiếu thứ nhất (đứng, bằng, cạnh) – nét liền là bao ngoài, nét khuất là lọt lòng, kèm kích thước phủ bì;
- bảng thông số: tên, loại thùng, bìa, lọt lòng, phủ bì, tổng 3 chiều so với giới hạn, khổ phôi + diện tích, hàng, chèn lót, ngày;
- bản trải phẳng (đỏ: cắt, xanh nét đứt: cấn gấp) có kích thước khổ phôi;
- khung bản vẽ và tiêu đề.
Khi xuất DWG, bản vẽ được dời về gốc toạ độ.

## Những gì script tạo ra
Mọi thứ nằm trong layer `Packing::PACKING n::…`:
- `Carton`: bìa có độ dày thật, gán vật liệu màu kraft.
- `Chen lot::…`: mỗi vật liệu chèn lót một layer: túi PE, khung gỗ, tấm tổ ong, tấm EPE, góc xốp, nẹp cạnh.
- `In tren thung`: chữ in trên thùng và ký hiệu ↑↑.
- `Thung da dong`: thùng minh hoạ đã đóng, đặt cạnh thùng chính (tuỳ chọn).
- `Kich thuoc`: đường kích thước phủ bì (màu và vật liệu đen, nhìn rõ cả khi Render).
- `Bang keo`: băng keo dán nắp.
- `Ghi chu`: bảng thông số giống ảnh mẫu (SIZE, tổng 3 chiều so với giới hạn, lọt lòng, loại thùng, chèn lót, khổ phôi).
- `Ban ve ky thuat::…` (chỉ khi tick *Tạo bản vẽ kỹ thuật 2D*): xem mục dưới.

Hộp thoại nhớ lựa chọn của lần chạy trước (trong cùng một phiên Rhino).

## Lưu ý
- Kích thước phôi trên dieline tính theo đường tâm bìa, chỉ là ước tính. Cần đối chiếu với dung sai của xưởng.
- Nếu file không dùng đơn vị mm, script tự quy đổi; thông số nhập vào vẫn là mm.
