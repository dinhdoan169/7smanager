# 7S Manager – Ứng dụng nhập chi phí cửa hàng

Ứng dụng giúp chủ cửa hàng nhập chi phí từ điện thoại hoặc máy tính.
Dữ liệu được lưu thẳng vào Google Sheet **"Chi phí cửa hàng 7S"**.

Có 2 phần:

| Thư mục / file | Là gì |
|---|---|
| `docs/` | **App PWA** (cài lên màn hình chính điện thoại, mở được cả khi mất mạng), chạy trên GitHub Pages |
| `Code.gs`, `Index.html`, `appsscript.json` | **Google Apps Script**: vừa là máy chủ (API) cho PWA ghi vào Sheet, vừa có giao diện web riêng |

## Tính năng
- Nhập khoản chi: số tiền (tự định dạng, nút cộng nhanh), nội dung, ngày, danh mục, thanh toán, người nhập, ghi chú.
- Tổng chi theo tháng và theo từng danh mục; danh sách khoản chi; xoá khoản nhập nhầm.
- **Ngoại tuyến**: mất mạng vẫn nhập được, app lưu tạm và tự gửi khi có mạng lại (không bị trùng).

## Cấu trúc Sheet (Sheet1)
| Mã | Ngày | Danh mục | Nội dung | Số tiền | Thanh toán | Người nhập | Ghi chú | Thời gian tạo |

---

## Bước 1 – Cài máy chủ Apps Script (làm 1 lần)
1. Mở Google Sheet → **Tiện ích mở rộng → Apps Script**.
2. Dán toàn bộ [`Code.gs`](Code.gs) vào file `Code.gs`.
3. Bấm **+ → HTML**, đặt tên `Index`, dán nội dung [`Index.html`](Index.html). Bấm **Lưu**.
4. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**:
   - *Thực thi với tư cách*: **Tôi**
   - *Người có quyền truy cập*: **Bất kỳ ai** (bắt buộc để PWA gọi được)
5. Bấm **Triển khai**, cấp quyền, copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/…/exec`).

> Sửa code sau này: **Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới** để giữ nguyên URL.

## Bước 2 – Mở app PWA
1. Mở trên điện thoại: **https://dinhdoan169.github.io/7smanager/**
2. Lần đầu app hỏi **URL Apps Script** → dán vào, bấm **Kết nối** (app nhớ trên máy, chỉ nhập một lần).
3. Cài lên màn hình chính:
   - **iPhone (Safari)**: nút Chia sẻ → **Thêm vào MH chính**.
   - **Android (Chrome)**: menu ⋮ → **Cài đặt ứng dụng / Thêm vào màn hình chính**.

> Giữ kín URL Apps Script: ai có URL đó đều ghi/xoá được dữ liệu.

## Tuỳ chỉnh
Sửa `CATEGORIES` và `PAYMENT_METHODS` ở đầu `Code.gs` — app PWA tự cập nhật danh sách khi kết nối.

## Chạy thử trên máy
```bash
python3 -m http.server 8000 --directory docs
# mở http://localhost:8000
```
