# Sofa Dim – Rhino 8

Hai script Python 3 cho Rhino 8:

| File | Chức năng |
|---|---|
| `sofa_layers.py` | Tạo cây layer chuẩn và gán các polysurface rời vào đúng bộ phận |
| `sofa_dim.py` | Đo và ghi kích thước sofa trên mô hình 3D, tuỳ chọn tạo Make2D có kích thước |

## 1. Quy ước mô hình

- Mặt trước sofa hướng về **-Y** (thấy trong viewport *Front*), chiều dài theo X, chiều cao theo Z, chân chạm sàn.
  Nếu sofa bị xoay, đánh dấu ô *Sofa bị xoay* và chọn 2 điểm mép trước (trái → phải).
- Layer (tên gốc đổi được, mỗi sofa một gốc: `SOFA_01`, `SOFA_02`...):

```
SOFA
├── SEAT   đệm ngồi (nhiều đệm cũng được)
├── BACK   đệm / tựa lưng
├── ARM    tay vịn trái + phải (script tự tách theo tâm sofa)
├── BASE   khung, đế, thân
├── LEG    chân (mỗi chân 1 đối tượng)
└── OTHER  gối trang trí, phụ kiện – chỉ tính vào kích thước tổng
```

## 2. Cách dùng

1. `_RunPythonScript "…\sofa_layers.py"` → nhập tên gốc → lần lượt chọn đệm ngồi, tựa, tay, khung, chân, phụ kiện.
2. `_RunPythonScript "…\sofa_dim.py"` → hộp thoại:
   - **Tag**: tên sofa; chạy lại với cùng tag thì kích thước cũ bị xoá và vẽ lại.
   - **Tỷ lệ in / Cao chữ**: ví dụ 1:20, chữ 2,5 mm → chữ cao 50 mm trong mô hình.
   - **Ghi kích thước trên mô hình 3D** và/hoặc **Tạo Make2D**.
3. Chọn toàn bộ khối của 1 sofa → Enter. Bảng số đo được in ra cửa sổ lệnh.

Có thể gán lệnh vào nút toolbar hoặc alias (`Options > Aliases`), ví dụ `SD` = `_-RunPythonScript "C:\scripts\sofa_dim.py"`.

## 3. Các kích thước được ghi

| Hình chiếu | Kích thước |
|---|---|
| Đứng (FRONT) | rộng chân; rộng tay trái – rộng lòng ngồi – rộng tay phải; tổng dài; cao ngồi; tổng cao; cao chân; cao tay |
| Cạnh (SIDE) | sâu chân; sâu ngồi – dày tựa; tổng sâu; sâu tay; cao tựa tính từ mặt ngồi; khoảng sáng gầm; tổng cao |
| Bằng (TOP) | vị trí và khoảng cách chân theo X, Y; tổng dài; tổng sâu |

Cách đo các điểm khó:

- **Cao mặt ngồi**: bắn tia thẳng đứng xuống từng đệm ngồi tại 1/3 chiều sâu tính từ mép trước, lấy điểm cao nhất.
- **Sâu ngồi**: từ mép trước đệm ngồi tới mặt trước tựa lưng, đo ở cao độ mặt ngồi + 100 mm (`BACK_PROBE_MM`).
- **Kích thước chân**: lấy chân trước-trái.

## 4. Layer đầu ra

- `SOFA_DIM::FRONT / SIDE / TOP` – kích thước trên mô hình 3D. Tắt/bật theo từng detail của layout.
- `SOFA_2D::FRONT / SIDE / TOP / DIM` – bản vẽ Make2D đặt bên phải sofa (đứng, cạnh bên phải, bằng phía trên).
- Dimstyle `SOFA_DIM` được tạo/cập nhật mỗi lần chạy.

## 5. Giới hạn hiện tại

- Dành cho **sofa văng thẳng** (1–4 chỗ, có hoặc không có tay). Sofa góc chữ L / sofa ghép module chưa hỗ trợ:
  kích thước tổng vẫn đúng, nhưng tay vịn, sâu ngồi... có thể sai.
- Kích thước không tự cập nhật khi sửa mô hình – chạy lại script với cùng tag.
