# Sổ Chi

Webapp tiếng Việt để ghi khoản chi, mở MoMo hoặc ứng dụng ngân hàng qua VietQR, xác nhận kết quả và xem chi tiêu theo danh mục. Giao diện dùng được trên điện thoại và máy tính. Có thể thêm vào màn hình chính từ Safari trên iPhone hoặc Chrome trên Android.

## Luồng thanh toán

Chọn **Quét QR** trên màn hình Tổng quan để dùng camera trên HTTPS hoặc đọc mã từ ảnh. Sổ Chi lưu khoản chi vào **Lịch sử** với trạng thái **Chờ xác nhận** trước khi mở MoMo hoặc ứng dụng ngân hàng. Khoản chi quét QR mặc định thuộc danh mục **Khác**.

Liên kết thanh toán MoMo mở giao dịch, còn mã QR nhận tiền hoặc QR cửa hàng có thể cần dùng **Quét mã** trong MoMo. Với VietQR, app ngân hàng hỗ trợ tự điền sẽ nhận số tài khoản, số tiền và nội dung. VietQR thiếu số tiền sẽ yêu cầu nhập trước khi tạo liên kết chuyển khoản. Nếu mã không cung cấp số tiền và ứng dụng thanh toán cho nhập sau, khoản chờ vẫn được lưu. Khi quay lại Sổ Chi, nhập hoặc sửa **Số tiền thực trả**, rồi chọn **Đã thanh toán**. Các khoản chờ chưa được cộng vào tổng chi tiêu.

Nếu mã thiếu nội dung, Sổ Chi dùng `Chuyen tien` cho liên kết VietQR. Nếu trình duyệt chặn mở tự động, dùng nút mở app trên màn hình khoản chi. Camera và ảnh được xử lý trên thiết bị.

Để theo dõi khoản chi trong Sổ Chi, dùng luồng **Khoản chi mới**.

1. Nhập số tiền bằng VND, chọn danh mục và ứng dụng.
2. Bấm **Tiếp tục thanh toán**. Sổ Chi lưu khoản ở trạng thái **Chờ xác nhận** rồi mở ngay app đã chọn. Kiểm tra số tiền và thực hiện thanh toán trong app đó.
3. Quay lại Sổ Chi, chọn **Đã thanh toán** hoặc **Hủy khoản chi**. Bạn cũng có thể mở lại app thanh toán từ khoản chờ trong **Lịch sử**. Phân tích chỉ tính khoản đã xác nhận, theo tháng xác nhận ở múi giờ Việt Nam.

Trong **Danh mục → Ứng dụng thanh toán**, chọn các ứng dụng bạn muốn thấy khi ghi khoản chi mới rồi bấm **Lưu lựa chọn**. Mặc định có MoMo, MBBank và VCB Digibank. Sổ Chi lưu lựa chọn theo tài khoản đã đăng nhập hoặc trong trình duyệt ở chế độ dùng thử.

Sau khi cập nhật, áp dụng migration mới để hỗ trợ khoản chờ chưa có số tiền. Sổ Chi ghi nhận số tiền theo xác nhận của bạn sau khi thanh toán bên ngoài.

- [VietQR Bank Deeplink](https://www.vietqr.io/deeplink)
- [MoMo One-Time Payments](https://developers.momo.vn/v3/docs/payment/api/wallet/onetime/) và [link thanh toán cửa hàng](https://developers.momo.vn/v3/vi/docs/payment/guides/aio-payment-links/)
- [MB hướng dẫn QR Pay](https://www.mbbank.com.vn/tin-tuc/blog/thanh-toan-bang-ma-qr)
- [Vietcombank hướng dẫn chuyển tiền bằng QR](https://portal.vietcombank.com.vn/content/personal/KhoAnh/20221130_HDSD%20VCB%20DIGIBANK/Tao%20ma%20va%20chuyen%20tien%20bang%20QR.pdf#page=1)

## Mã PIN bảo mật

Sau khi đăng nhập, tài khoản chưa có mã PIN phải nhập mã 6 số, câu hỏi bảo mật và câu trả lời trên màn hình **Thiết lập mã PIN** trước khi sử dụng Sổ Chi. Sau khi thiết lập, Sổ Chi yêu cầu mã khi mở lại trang, sau 15 phút kể từ lần mở khóa, hoặc khi chọn **Khóa Sổ Chi** trong **Tài khoản**.

Nếu quên mã, chọn **Quên mã PIN?** ở màn hình khóa và trả lời câu hỏi để đặt mã mới. Đổi mã sẽ buộc các phiên khác nhập mã mới ở lần truy cập dữ liệu tiếp theo.

Áp dụng migration mới trước khi triển khai. Bản Google dùng `PIN_SECRET` hoặc `SESSION_SECRET` để bảo vệ bản băm mã PIN và câu trả lời. Bản Sites có thể đặt `PIN_SECRET` làm secret của Worker trước khi bật tính năng. Giữ nguyên secret đã dùng để các mã PIN hiện có tiếp tục hoạt động.

## Chạy thử

Yêu cầu Node.js 22.13 trở lên.

```sh
npm ci
npm run dev
```

Mở http://localhost:4173. Chế độ dùng thử lưu dữ liệu riêng trong trình duyệt. Trong menu **Tài khoản**, chọn **Xóa giao dịch mẫu** để bắt đầu với lịch sử trống.

### Tài khoản ảo

Đặt `AUTH_MODE=dummy` trong `.env` rồi chạy `npm start`. Sổ Chi tự mở tài khoản `dummy@example.test`, bỏ qua bước đăng nhập và nhập PIN. Có thể tạo khoản chi, danh mục và lưu cài đặt thanh toán. Dữ liệu bắt đầu trống và được lưu riêng trong trình duyệt.

Để bật trên Vercel, đặt `AUTH_MODE=dummy` trong biến môi trường của deployment. Với Worker Sites, đặt cùng biến trong môi trường Worker. Bỏ biến này và khởi động lại để dùng luồng đăng nhập thông thường.

## Chạy độc lập với Google và PostgreSQL

1. Tạo cơ sở dữ liệu PostgreSQL và OAuth Client loại **Web application** trong Google Cloud.
2. Tạo tệp `.env` với `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_ORIGIN` và `SESSION_SECRET`. Tạo khóa phiên riêng bằng `openssl rand -base64 48`. Với triển khai thật, `APP_ORIGIN` là địa chỉ HTTPS và nên dùng kết nối TLS tới PostgreSQL theo hướng dẫn của nhà cung cấp.
3. Đăng ký chính xác URI chuyển hướng `<APP_ORIGIN>/auth/google/callback` trong OAuth Client. Nếu ứng dụng Google đang ở chế độ thử nghiệm, thêm tài khoản Google vào danh sách người dùng thử.
4. Chạy:

```sh
npm ci
npm run migrate
npm start
```

Khi triển khai sau reverse proxy, cấu hình proxy phục vụ HTTPS và chuyển tiếp tới cổng của Node.js. Mỗi tài khoản có dữ liệu riêng, gắn với ID Google đã xác minh. Chế độ chạy độc lập từ chối khởi động khi thiếu thông tin xác thực hoặc khóa phiên.

## Triển khai trên Vercel

1. Import repo và chọn thư mục chứa `vercel.json` làm **Root Directory**. Tệp này chọn preset **Node** và dùng `npm run check` làm **Build Command**. Trong Vercel, tắt **Override** ở **Output Directory** để Vercel nhận `server.mjs` từ thư mục gốc. Thư mục `public` chứa tài nguyên giao diện.
2. Trong **Settings → Environment Variables**, thêm `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET` và `APP_ORIGIN` cho môi trường cần deploy. Đặt `APP_ORIGIN` là URL HTTPS bạn dùng để truy cập Sổ Chi, ví dụ `https://so-chi.vercel.app`.
3. Trong Google Cloud, thêm URL `<APP_ORIGIN>/auth/google/callback` vào **Authorized redirect URIs**. Nếu dùng Preview với tên miền riêng, cấu hình `APP_ORIGIN` và URI chuyển hướng tương ứng cho Preview.
4. Chạy `npm run migrate` một lần cho mỗi bản cập nhật có migration, từ máy có `DATABASE_URL` trỏ tới đúng cơ sở dữ liệu, rồi deploy hoặc redeploy trên Vercel.

## Bản Sites

Bản Sites sử dụng đăng nhập ChatGPT và D1. Mã Worker dùng chung API, giao diện và mô hình dữ liệu với bản Google/PostgreSQL. Hai môi trường có cơ sở dữ liệu và danh tính riêng. Chạy `npm run check` để kiểm tra cú pháp, `npm run build` để tạo gói Worker.
