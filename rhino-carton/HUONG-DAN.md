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

---

# XẾP SOFA VÀO THÙNG – `XepSofa.py`

Dùng **trước** `TaoThungCarton.py`: tìm cách xếp các bộ phận sofa tháo rời gọn nhất, rồi (tuỳ chọn) tự tạo thùng cho từng khối hàng.

## Chuẩn bị model
- Mỗi bộ phận là **1 group**: khung dưới, lưng ghế, tay trái, tay phải, từng đệm ngồi, từng đệm lưng, từng gối tay, chân sofa (mỗi chân 1 group, hoặc vài chân chung 1 group). Group lồng nhau được: script lấy group lớn nhất bao quanh.
- Các phần **may liền / dán liền** (vd. khung dưới + đệm ngồi) thì group chung thành 1 bộ phận.
- Đối tượng **không group** được tính là 1 bộ phận riêng (script không tự gộp).
- Script tự nhận loại bộ phận theo tên group, tên đối tượng rồi tên layer: *khung/base, lưng, tay/arm, đệm ngồi/seat, đệm lưng/back, gối/đệm tay, chân/leg* (sửa lại được trong bảng). Đường cong, chữ, kích thước trong group được bỏ qua.
- Bộ phận phải là khối (Brep / Extrusion / Mesh / SubD / Block). Khung nên dựng **đúng hình thật** (rỗng gầm, có lòng) để script nhét đệm, gối, chân vào chỗ lõm.

## Cách chạy
1. `_-ScriptEditor _R "…\XepSofa.py"` → chọn tất cả group bộ phận → Enter.
2. Bảng **Xếp sofa vào thùng**:
   - **Bộ phận**: mỗi dòng 1 group – *Loại*, *Loại đệm* (tự điền % nén), *Nén dày %*, *hoặc mm*, *Bóp ngang %*, *Hướng đặt* (mặc định *Mọi hướng*). Thiết lập được nhớ trên đối tượng cho lần sau.
   - **Giới hạn thùng**: tổng 3 chiều phủ bì (mặc định 2600), độ dày bìa, khe hở → script tự trừ ra tổng 3 chiều tối đa của khối hàng.
   - **Tính toán**: cỡ ô voxel (mặc định 20 mm), thời gian thử (mặc định 20 s), *Nhét vào chỗ lõm*, *Tự chạy TaoThungCarton*.
3. Bấm **Xếp hàng**. Dòng lệnh hiện tiến độ; **Esc** để dừng sớm (giữ phương án tốt nhất đến lúc đó).
4. Kết quả: bản sao các bộ phận (đệm đã nén) xếp bên phải model gốc, mỗi thùng 1 group **XEP SOFA - Thung n**, kèm dòng chữ kích thước khối hàng (layer `Xep sofa::Ghi chu`). Model gốc giữ nguyên.
5. Nếu tích *Tự chạy TaoThungCarton*: hộp thoại tạo thùng lần lượt hiện cho từng khối hàng (tên PACKAGING tự tăng, loại A1, bìa và khe hở như đã nhập, không chèn lót). File `TaoThungCarton.py` để cùng thư mục; nếu không tìm thấy, script hỏi đường dẫn một lần rồi nhớ.

## Nén đệm
- **Cách A – theo loại đệm**: chọn trong danh sách (Đệm ngồi mút + bông 12%, Đệm lưng bông / mút vụn 18%, Gối tay bông 20%, Không nén 0%) hoặc sửa số % trực tiếp. Tối đa 40% (không hút chân không).
- **Cách C – số đo thực tế**: nút *Thêm loại đệm từ số đo thực tế…* → nhập tên, thành phần (vd. *mút D30 100 + bông 20*), **dày tự do** và **dày khi ép tay** → script tính % nén và lưu vào thư viện (`XepSofa_loai_dem.json` trong thư mục người dùng), dùng được cho mọi mẫu sau.
- **Nén theo mm**: ô *hoặc mm* (khác 0 thì dùng thay cho %). Dùng cho bộ phận chỉ một phần nén được, vd. khung + đệm ngồi may liền: nhập 15–20 mm.
- Nén theo **chiều mỏng nhất** của bộ phận; *Bóp ngang* (tuỳ chọn, ≤ 15%) bóp hai chiều còn lại.
- Đệm thừa chút ít so với ô voxel thì được bóp thêm cho vừa (≤ 35% cạnh ô, tổng không quá 40%) – số % thực tế ghi trong bảng kết quả.

## Script tối ưu thế nào
- Script rải điểm trên bề mặt từng bộ phận rồi chia mặt bằng thành ô (mặc định 20 mm), chiều đứng tính mịn hơn (¼ ô = 5 mm) để chồng nhiều tầng không bị hao. Bộ phận đặt nghiêng (đệm lưng, khung gỗ lưng) được tự xoay thẳng trước. Đúng cả với bộ phận ghép từ mặt hở, viền chồng nhau, lưới không kín.
- Giới hạn tổng 3 chiều được kiểm theo **kích thước thật** của khối hàng (không làm tròn theo ô).
- Tìm 2 tầng: thử hàng trăm thứ tự xếp trên lưới thô (ô 40 mm), rồi tính lại chính xác trên lưới mịn cho các phương án tốt nhất.
- Bộ phận được **thả từ trên xuống** như người đóng gói đặt tay, thử 24 hướng xoay, chọn chỗ làm thùng thấp nhất và ít khe hở nhất. Nhờ vậy đệm rơi được vào lòng khung lật ngửa, khung úp được lên trên đệm, chân sofa nhét vào khe còn trống (phụ kiện luôn xếp cuối).
- Thử nhiều kích thước đáy thùng và nhiều thứ tự xếp trong thời gian cho phép, chọn phương án: **ít thùng nhất** → mỗi thùng phủ bì ≤ giới hạn → **tổng thể tích nhỏ nhất**.
- Bộ phận tự nó đã vượt giới hạn (vd. khung dài) được 1 thùng riêng ôm sát, vẫn nhét đồ khác vào lòng nó; kết quả ghi ✗.
- Không có dung sai giữa các bộ phận (xếp sát nhau); sai số chỉ do làm tròn mặt bằng theo ô – ô nhỏ hơn thì sát hơn nhưng chậm hơn.
- Bằng điểm nhau thì ưu tiên thùng thấp (hàng nằm, vững hơn).
- **Đồ cứng không đè lên đệm** (mặc định bật): khung, lưng, tay ghế chỉ được đặt lên đáy thùng hoặc lên đồ cứng khác; đệm, gối ở trên. Chân / phụ kiện được nhét bất cứ đâu. Tắt ô này thì xếp gọn hơn chút nhưng có thể có khung nằm đè lên đệm.
- **Thu nhỏ thùng**: tìm xong, script thử rút ngắn / thu hẹp từng thùng từng ô một (thùng được cao thêm trong giới hạn) để đồ nhỏ như gối tay, chân sofa phải nhét vào chỗ lõm thay vì nằm thêm ở đầu thùng. Giữ phương án có thể tích nhỏ nhất.
- Đệm có mặt phồng (crown) xếp chồng nhau thì chạm nhau ở giữa, mép vẫn hở trên hình – không tốn chiều cao thùng; khi ép thật, mặt phồng xẹp xuống.
- **Ép sát**: xếp theo ô xong, script đẩy từng bộ phận xuống đáy rồi trượt về góc theo **điểm bề mặt thật** (ô 8 mm), tới khi chạm bộ phận khác hoặc vách. Các khe do làm tròn ô (tới 20 mm) được khử; bộ phận nằm sát nhau như khi đóng thật.
- Bộ phận đệm trong kết quả là **bản sao đã scale** theo mức nén (chỉ chiều dày, và chiều ngang nếu có *Bóp ngang*). Model gốc không bị đổi.

## Lưu ý
- Kết quả là **tốt nhất trong số phương án đã thử**, không phải tối ưu tuyệt đối. Tăng thời gian thử nếu muốn tìm thêm.
- Không có numpy, script vẫn chạy nhưng chậm hơn nhiều (thử được ít phương án hơn). Thêm dòng `# r: numpy` vào đầu file để Rhino tự cài (cần mạng lần đầu).
- Hình khối hở / lỗi lưới có thể bị coi như khối đặc ở chỗ đó (không nhét được vào lòng).
