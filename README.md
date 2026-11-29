# Calis — theo dõi tập luyện tại nhà

Calis là nhật ký tập luyện beginner, tối ưu cho điện thoại. Giao diện có thể chạy như website tĩnh trên GitHub Pages hoặc chạy kèm Flask trên máy cá nhân.

## Chạy ứng dụng

```powershell
cd C:\Users\ADMIN\OneDrive\Documents\GitHub\calis
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
py app.py
```

Mở http://127.0.0.1:5000. Nhật ký được lưu trong bộ nhớ cục bộ của trình duyệt đang dùng; dữ liệu không tự đồng bộ giữa thiết bị hay trình duyệt. Báo cáo tập luyện chỉ được tạo và sao chép để bạn tự gửi vào cuộc trò chuyện; website không tự gửi tin nhắn.

## Tính năng tập luyện

- Ghi từng hiệp trong màn hình hướng dẫn; khi kết thúc buổi, số hiệp và thời lượng được điền vào nhật ký.
- Báo cáo có thể gửi vào chat. Nếu chat trả về `calisPlan` JSON, dùng **Nhập điều chỉnh** để cập nhật kế hoạch và lưu các phiên bản trước.
- Biểu đồ tóm tắt số buổi và phút tập trong 8 tuần gần nhất.
- **Tải bản sao lưu JSON** để mang nhật ký/giáo án sang trình duyệt khác; nhập file sẽ gộp bản ghi trùng theo ID.
- GitHub Pages hỗ trợ cài Calis như PWA. Sau khi mở app khi có mạng, trang, timer, lịch tập và nhật ký đã lưu có thể mở lại khi ngoại tuyến; video hướng dẫn cần mạng.

Toàn bộ nhật ký vẫn ở `localStorage` của trình duyệt. Hãy tải bản sao lưu trước khi xóa dữ liệu trình duyệt hoặc đổi thiết bị.

## GitHub Pages

GitHub Pages phục vụ website tĩnh trực tiếp từ thư mục gốc của nhánh `main`. Trong repository settings, chọn **Settings → Pages → Build and deployment → Source: Deploy from a branch**, sau đó chọn nhánh `main` và thư mục `/(root)`. Chạy `py build_pages.py` để đồng bộ `index.html` từ `templates/index.html`; thư mục `static/` được dùng trực tiếp. Sau khi push, GitHub tự triển khai tại https://sinzxjee.github.io/calis/.

Để dựng bản tĩnh cục bộ, chạy `py build_pages.py`; lệnh cập nhật `index.html` ở root cho Pages và tạo `_site/` để xem thử.

## Cấu trúc

`app.py` cung cấp máy chủ Flask tùy chọn; `templates/` chứa HTML nguồn; `static/` chứa CSS và JavaScript; `build_pages.py` tạo `index.html` và bản preview `_site/`. `workouts.json` và `_site/` là dữ liệu/build output cục bộ, không đưa lên Git.

