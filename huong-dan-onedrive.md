# Hướng dẫn kết nối OneDrive (làm 1 lần, ~10 phút)

Web app SME Workplan có thể tự lưu ghi chú, transcript, biên bản họp và tóm tắt khảo sát lên **chính OneDrive của bạn** (thư mục `SME Workplan`), dạng file `.md` mở đọc được ngay trên OneDrive web/mobile.

App dùng cơ chế chuẩn của Microsoft (OAuth + PKCE — kiểu "Sign in with Microsoft"): bạn tự cấp quyền cho tài khoản của mình, không ai giữ mật khẩu của bạn, kể cả app. Để làm được, bạn cần đăng ký 1 "app" miễn phí trên Azure Portal để lấy **Client ID**.

## Bước 1: Đăng ký app trên Azure Portal

1. Vào https://portal.azure.com → đăng nhập bằng tài khoản Microsoft có OneDrive (tài khoản "hiengpt").
2. Tìm **"Microsoft Entra ID"** (trước đây là Azure Active Directory) → menu **App registrations** → **New registration**.
3. Điền:
   - **Name**: `SME Workplan` (tên gì cũng được)
   - **Supported account types**: chọn **"Accounts in any organizational directory and personal Microsoft accounts"**
   - **Redirect URI**: chọn platform **"Single-page application (SPA)"**, điền địa chỉ web app của bạn + `/onedrive-callback`.
     - Nếu chạy trên Kimi Build: `https://<tên-site>.ok.kimi.link/onedrive-callback`
     - Nếu chạy local: `http://localhost:3000/onedrive-callback`
     - (Có thể thêm nhiều URI sau, nên cứ điền cả 2.)
4. Bấm **Register**.

## Bước 2: Lấy Client ID

1. Sau khi đăng ký, ở trang **Overview** của app vừa tạo, copy giá trị **"Application (client) ID"** (dạng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).

## Bước 3: Cấp quyền OneDrive

1. Trong app vừa tạo, vào menu **API permissions** → **Add a permission**.
2. Chọn **Microsoft Graph** → **Delegated permissions**.
3. Tìm và tick **`Files.ReadWrite`** (cho phép đọc/ghi file trong OneDrive của bạn).
4. Bấm **Add permissions**. (Không cần "Grant admin consent" nếu là tài khoản cá nhân.)

## Bước 4: Kết nối trong web app

1. Mở SME Workplan → bấm nút **"Đồng bộ OneDrive"** (icon đám mây ở cuối sidebar / góc phải trên mobile).
2. Dán **Client ID** vừa copy vào ô → bấm **"Kết nối OneDrive"**.
3. Trình duyệt chuyển sang trang đăng nhập Microsoft → đăng nhập tài khoản hiengpt → bấm **Accept** khi Microsoft hỏi quyền truy cập file.
4. Bị chuyển về lại app là xong — sidebar sẽ hiện **"OneDrive: đã kết nối"**.

## Sau khi kết nối

- Bật tuỳ chọn **"Tự đồng bộ khi tôi lưu"**: mỗi lần bạn bấm Lưu ghi chú/transcript hay Generate MoM / Summarize khảo sát, app tự đẩy 1 file `.md` lên OneDrive → thư mục **`SME Workplan`** (tự tạo):
  - `KS_<Tên KH>_<ngày>.md` — cho mỗi khảo sát khách hàng
  - `MoM_<tên cuộc họp>_<ngày>.md` — cho mỗi cuộc họp
- Mở OneDrive (onedrive.live.com) là đọc được ngay toàn bộ nội dung, kể cả khi không vào web app.
- Lưu lại lần sau sẽ **ghi đè** file cũ của cùng khảo sát/cuộc họp.

## Gỡ rối

| Lỗi | Cách xử lý |
|---|---|
| Redirect URI mismatch | Vào Azure → app → Authentication → thêm đúng URI `.../onedrive-callback` của domain đang dùng (nhớ chọn loại **SPA**). |
| "Phiên OneDrive hết hạn" | Bấm lại nút đồng bộ → kết nối lại (vẫn giữ nguyên Client ID). |
| Muốn đổi tài khoản OneDrive | Bấm **Ngắt kết nối**, xoá Client ID cũ nếu đổi app, rồi kết nối lại. |

## Bảo mật

- Token truy cập chỉ nằm trong **trình duyệt của bạn** (localStorage), không gửi về server của app.
- Quyền chỉ giới hạn `Files.ReadWrite` trên tài khoản của bạn — bạn có thể thu hồi bất cứ lúc nào tại https://account.live.com/consent/Manage (tài khoản cá nhân) hoặc xoá app trên Azure Portal.
- Client ID **không phải mật khẩu** — lộ Client ID không ai dùng được để vào OneDrive của bạn (vì vẫn cần bạn đăng nhập Microsoft để cấp quyền).
