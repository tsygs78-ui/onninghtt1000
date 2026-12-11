# ONNIGHTT – mã nguồn cập nhật

## Cập nhật trong bản này
- Trang Tài khoản: thông tin tài khoản hiển thị phía trên; các chức năng nằm thành 2 cột; nhấn từng ô mới mở nội dung; Đăng xuất nằm cuối và kéo dài toàn chiều ngang.
- Admin: các chức năng nằm trong lưới 2 cột; nhấn một mục để mở riêng nội dung, nhấn lại để thu gọn.
- Quản lý thành viên: hiển thị ID, họ tên, điện thoại, email, điểm, số dư, ngân hàng, chủ tài khoản, số tài khoản, trạng thái và ngày tạo; cho phép sửa hồ sơ, điểm, khóa/đóng băng, ngân hàng và đặt lại mật khẩu.
- Admin có một mục chung “Hình ảnh & nội dung”: thêm/sửa/xóa nội dung tỉnh thành, thành viên nổi bật, rạp phim, hỗ trợ và video giới thiệu; tải ảnh JPG/PNG/WEBP/GIF tối đa 5 MB; có xem trước trước khi lưu.
- Đăng ký bổ sung họ tên, số điện thoại và email (không bắt buộc). Người dùng cũ có thể được Admin bổ sung thông tin sau.
- Tự thêm các cột hồ sơ vào SQLite hiện có mà không xóa dữ liệu thành viên cũ.

## Chạy thử
1. Cài Node.js 22 trở lên.
2. Tại thư mục dự án chạy `npm install`.
3. Sao chép `.env.example` thành `.env` và điền `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`. Không gửi các giá trị bí mật cho người khác.
4. Chạy `npm start`.

## Render
- Build Command: `npm install`
- Start Command: `npm start`
- Root Directory: để trống nếu `package.json` nằm ở thư mục gốc repository.
- Cần Persistent Disk hoặc cơ sở dữ liệu bền vững cho `DATA_DIR`; nếu không, SQLite, phiên đăng nhập và ảnh tải lên có thể mất khi dịch vụ khởi động lại hoặc deploy. Gói Free của Render không cung cấp Persistent Disk.

## Lưu ý quan trọng
Đây là bản cập nhật mã nguồn để thử nghiệm, chưa được kiểm thử end-to-end trên tài khoản Render của bạn. Chưa có kết nối ngân hàng hoặc cổng thanh toán tự động. Không dùng dữ liệu tiền thật trước khi cấu hình lưu trữ bền vững, HTTPS, sao lưu và rà soát bảo mật. Không nhập mật khẩu, PIN hay OTP ngân hàng vào website.
