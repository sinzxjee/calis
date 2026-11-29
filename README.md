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

## GitHub Pages

Workflow `.github/workflows/pages.yml` dựng website tĩnh từ `templates/index.html` và `static/`, rồi triển khai khi có push lên `main`. Trong repository settings, chọn **Settings → Pages → Build and deployment → Source: GitHub Actions**. Sau lần triển khai đầu tiên, website có tại https://sinzxjee.github.io/calis/.

Để dựng bản tĩnh cục bộ, chạy `py build_pages.py`; thư mục `_site/` được tạo để xem thử hoặc dùng làm artifact.

## Cấu trúc

`app.py` cung cấp máy chủ Flask tùy chọn; `templates/` chứa HTML nguồn; `static/` chứa CSS và JavaScript; `build_pages.py` tạo bản tĩnh cho Pages. `workouts.json` và `_site/` là dữ liệu/build output cục bộ, không đưa lên Git.
