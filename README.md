# THB Careers

Web kết nối Nhà trường – Sinh viên thực tập – Doanh nghiệp (môn MAN104).

| Thư mục | Công nghệ | Cổng |
|---|---|---|
| `Careers-Portal` | ReactJS (Vite) + React Router + Axios | 5173 |
| `Careers-Service` | Node.js + Express + MySQL (mysql2) + JWT | 5000 |

## Chạy lần đầu

Cần: Node.js 18+, MySQL 8 (XAMPP/MySQL Workbench đều được).

```bash
# 1. Service
cd Careers-Service
npm install
copy .env.example .env        # macOS/Linux: cp .env.example .env  -> sửa DB_PASSWORD
npm run db:init               # tạo CSDL thb_careers từ database/schema.sql
npm run db:seed               # tạo tài khoản mẫu
npm run dev

# 2. Portal (terminal khác)
cd Careers-Portal
npm install
npm run dev                   # mở http://localhost:5173
```

## Tài khoản mẫu (mật khẩu `123456`)

| Vai trò | Email |
|---|---|
| Nhà trường | truong@thb.edu.vn |
| Sinh viên | sv.binh@thb.edu.vn |
| Doanh nghiệp (HR) | hr@fpt-demo.vn |
| Mentor | mentor@fpt-demo.vn |
| GVHD | gv.an@thb.edu.vn |

## Cấu trúc & chia việc

```
Careers-Service/src/modules/
  auth/       đăng nhập, đăng ký DN            (TV2)
  school/     Nhà trường                       (TV1)
  student/    Sinh viên                        (TV2)
  company/    Doanh nghiệp + Mentor            (TV3)
  lecturer/   GVHD                             (TV3)
  common/     thông báo                        (TV3)

Careers-Portal/src/
  api/index.js        gom API theo vai trò
  layouts/menus.js    menu sidebar theo vai trò
  routes/AppRoutes.jsx  khai báo route + phân quyền
  pages/school | student | company | lecturer
```

Màn hình chưa làm đang hiện khung "TV… đang làm" — thay `<Todo/>` trong `AppRoutes.jsx` bằng page thật.

Quy ước: mỗi module backend có `*.routes.js` (khai báo đường dẫn + quyền) và `*.controller.js` (xử lý). API luôn trả JSON, lỗi dạng `{ message }`.
