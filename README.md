# 7S Manager – Ứng dụng nhập chi phí cửa hàng

Web app (Google Apps Script) giúp chủ cửa hàng nhập chi phí từ điện thoại hoặc máy tính.
Dữ liệu được lưu thẳng vào Google Sheet **"Chi phí cửa hàng 7S"**:
https://docs.google.com/spreadsheets/d/1GO98trleaxFv5QMxmBMrMg3IQFa9qsfMMkV7LQba_IM/edit

## Tính năng
- Nhập khoản chi: ngày, danh mục, nội dung, số tiền (tự định dạng, nút cộng nhanh), hình thức thanh toán, người nhập, ghi chú.
- Xem tổng chi theo tháng và tổng theo từng danh mục.
- Danh sách chi phí trong tháng, xoá khoản nhập nhầm.
- Giao diện tiếng Việt, tối ưu cho điện thoại.

## Cấu trúc Sheet (Sheet1)
| Mã | Ngày | Danh mục | Nội dung | Số tiền | Thanh toán | Người nhập | Ghi chú | Thời gian tạo |

## Cài đặt (khoảng 3 phút)
1. Mở Google Sheet ở link trên → menu **Tiện ích mở rộng → Apps Script**.
2. Xoá nội dung `Code.gs` mặc định, dán toàn bộ nội dung file [`Code.gs`](Code.gs).
3. Bấm **+ → HTML**, đặt tên `Index` (đúng chữ hoa), dán nội dung file [`Index.html`](Index.html).
4. Bấm **Lưu**.
5. Bấm **Triển khai → Tùy chọn triển khai mới** → chọn loại **Ứng dụng web**:
   - *Thực thi với tư cách*: **Tôi**
   - *Người có quyền truy cập*: **Bất kỳ ai** (hoặc "Bất kỳ ai có Tài khoản Google" nếu muốn hạn chế)
6. Bấm **Triển khai**, cấp quyền khi được hỏi, rồi copy **URL ứng dụng web**.
7. Mở URL trên điện thoại → "Thêm vào màn hình chính" để dùng như một app.

> Khi sửa code, vào **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới** để cập nhật mà giữ nguyên URL.

## Tuỳ chỉnh
Sửa danh sách `CATEGORIES` và `PAYMENT_METHODS` ở đầu `Code.gs` để thay đổi danh mục / hình thức thanh toán.

## Triển khai bằng clasp (tuỳ chọn)
```bash
npm i -g @google/clasp
clasp login
clasp create --type sheets --title "7S Manager" --parentId 1GO98trleaxFv5QMxmBMrMg3IQFa9qsfMMkV7LQba_IM
clasp push && clasp deploy
```
