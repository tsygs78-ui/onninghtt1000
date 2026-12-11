ONNIGHTT - mã nguồn mới

Chạy thử: Node.js 22, sao chép .env.example thành .env, đổi SESSION_SECRET và ADMIN_PASSWORD, chạy npm install rồi npm start.

Render: Root Directory để trống; Build Command npm install; Start Command npm start; Persistent Disk mount /var/data; DATA_DIR=/var/data. Tạo SESSION_SECRET và ADMIN_PASSWORD riêng trong Environment. Không đưa .env lên GitHub và không chia sẻ mật khẩu.

Admin: tài khoản tạo từ ADMIN_USERNAME và ADMIN_PASSWORD khi khởi động lần đầu.

Lưu ý: chưa nhập dữ liệu từ website cũ; chưa kết nối ngân hàng; nạp điểm cần Admin duyệt; yêu cầu rút điểm chỉ trừ điểm khi Admin xác nhận xử lý; quên mật khẩu gửi yêu cầu xác minh thủ công, chưa có OTP/email. Cần kiểm thử, HTTPS, backup và rà soát bảo mật trước khi vận hành thực tế.
