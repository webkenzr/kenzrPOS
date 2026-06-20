# Deploy คู่: Frontend บน Vercel + Backend บน Render

คู่มือนี้พาทำตั้งแต่ push โค้ดขึ้น GitHub จนเว็บใช้งานได้จริงบนอินเทอร์เน็ต โดยใช้:

- **Vercel** สำหรับ Next.js frontend (ฟรี)
- **Render** สำหรับ Express backend API + Socket.IO (มี free/starter tier)
- **MySQL** บน Render (ผ่าน template Docker ของ Render เอง — ไม่ต้องพึ่ง provider นอก)

> โปรเจกต์นี้ผ่านการตรวจสอบแล้วว่า build ผ่านจริงทั้ง backend (`npm run build`) และ frontend (`npm run build`) รวมถึงมีการแก้ bug ที่ขัดขวางการ deploy ไว้ให้แล้ว (ดูสรุปท้ายไฟล์)

---

## 0. เตรียม GitHub repo

```bash
cd restaurant-pos
git init
git add .
git commit -m "Initial commit"
```

สร้าง repo ใหม่บน https://github.com/new (ตั้งชื่อ เช่น `restaurant-pos`) แล้ว push:

```bash
git remote add origin https://github.com/YOUR_USERNAME/restaurant-pos.git
git branch -M main
git push -u origin main
```

`.gitignore` ในโปรเจกต์ตั้งไว้ถูกต้องแล้ว — `.env`, `node_modules`, `uploads/*` (ยกเว้น `.gitkeep`) จะไม่ถูก push ขึ้นไป

---

## 1. สร้างฐานข้อมูล MySQL บน Render

1. ไปที่ https://dashboard.render.com → **New** → **Deploy from a template** → ค้นหา **MySQL** (หรือเข้าตรงที่ https://render.com/templates/mysql)
2. กด **Deploy** ตั้งชื่อ เช่น `restaurant-pos-mysql` เลือก region (แนะนำ Singapore ถ้าผู้ใช้อยู่ไทย/เอเชีย)
3. รอจน service สถานะเป็น **Live** แล้วเปิดแท็บ **Environment** ของ service นี้ จด `MYSQL_ROOT_PASSWORD` ที่ Render generate ให้
4. เปิด **Shell** ของ service นี้ (ปุ่ม Shell ในแดชบอร์ด) แล้วรัน:
   ```bash
   mysql -u root -p
   ```
   ใส่ password ที่จดไว้ จากนั้นสร้าง database และ user สำหรับแอป:
   ```sql
   CREATE DATABASE restaurant_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'posuser'@'%' IDENTIFIED BY 'ใส่รหัสผ่านที่คุณตั้งเอง';
   GRANT ALL PRIVILEGES ON restaurant_pos.* TO 'posuser'@'%';
   FLUSH PRIVILEGES;
   EXIT;
   ```
5. กลับไปแท็บ **Connect** ของ MySQL service จด **Internal hostname** (หน้าตาคล้าย `restaurant-pos-mysql:3306` หรือมีโดเมนภายในยาวกว่านั้น — ใช้ค่าที่ Render แสดงจริง)

จะได้ค่าสำหรับ `DATABASE_URL` แบบนี้:
```
mysql://posuser:ใส่รหัสผ่านที่คุณตั้งเอง@<internal-hostname>:3306/restaurant_pos
```
เก็บค่านี้ไว้ใช้ในขั้นตอนถัดไป

---

## 2. Deploy Backend บน Render

1. ใน Render dashboard → **New** → **Blueprint**
2. เลือก repo `restaurant-pos` ที่ push ไว้ — Render จะอ่าน `render.yaml` ที่ root ของโปรเจกต์ให้อัตโนมัติ
3. ระหว่างสร้าง Blueprint จะมีให้กรอกค่า env vars ที่ตั้ง `sync: false` ไว้ — กรอกอย่างน้อย:
   - `DATABASE_URL` → ค่าที่ได้จากขั้นตอนที่ 1
   - ค่าอื่น ๆ เช่น `LINE_CHANNEL_ACCESS_TOKEN` ปล่อยว่างได้ถ้ายังไม่ใช้ LINE Bot
4. กด **Apply** รอ build (ครั้งแรกจะรันนานหน่อยเพราะต้อง build Docker image + install dependencies)
5. เมื่อ deploy สำเร็จ จะได้ URL backend เช่น `https://restaurant-pos-backend.onrender.com`
6. ทดสอบว่า backend ตื่นและต่อ DB ได้จริง:
   ```bash
   curl https://restaurant-pos-backend.onrender.com/health
   ```
   ควรได้ `{"status":"ok","timestamp":"..."}`

### รัน migration + seed ข้อมูลตั้งต้น

เปิด **Shell** ของ backend service ใน Render dashboard แล้วรัน:

```bash
npx prisma migrate deploy
npx prisma db seed
```

คำสั่งแรกจะสร้างตารางทั้งหมดในฐานข้อมูลตาม `backend/prisma/migrations/`
คำสั่งที่สองจะ seed user เริ่มต้น (owner/admin/cashier/kitchen), หมวดหมู่อาหาร, เมนู, และโต๊ะ 12 โต๊ะ — รันซ้ำได้ปลอดภัย (idempotent)

บัญชีที่ได้หลัง seed:
| Role | Email | Password |
|---|---|---|
| Owner | owner@restaurant.com | owner123 |
| Admin | admin@restaurant.com | admin123 |
| Cashier | cashier@restaurant.com | cashier123 |
| Kitchen | kitchen@restaurant.com | kitchen123 |

**สำคัญ: เปลี่ยนรหัสผ่านเหล่านี้ทันทีหลัง login ครั้งแรกในระบบจริง**

> หมายเหตุเรื่อง free/starter plan ของ Render: service จะ "sleep" หลังไม่มี request เข้ามาสักพัก (ปลุกใหม่ตอนมี request เข้ามา ใช้เวลาประมาณ 30-60 วินาที) ถ้าต้องการให้ backend พร้อมใช้ตลอดเวลาต้องอัปเกรดเป็น paid plan

---

## 3. Deploy Frontend บน Vercel

1. ไปที่ https://vercel.com/new เชื่อม GitHub แล้วเลือก repo `restaurant-pos`
2. ในหน้า **Configure Project**:
   - **Root Directory** → กดแก้เป็น `frontend` (สำคัญมาก เพราะ repo นี้เป็น monorepo มีทั้ง backend/frontend)
   - Framework Preset จะ detect เป็น **Next.js** อัตโนมัติ
3. เปิด **Environment Variables** เพิ่ม:
   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://restaurant-pos-backend.onrender.com/api` |
   | `NEXT_PUBLIC_SOCKET_URL` | `https://restaurant-pos-backend.onrender.com` |
4. กด **Deploy** รอ build เสร็จ จะได้ URL เช่น `https://restaurant-pos.vercel.app`

### เชื่อม backend กลับมาที่ frontend (CORS)

กลับไปที่ Render → backend service → **Environment** → แก้ค่า:
```
FRONTEND_URL=https://restaurant-pos.vercel.app
```
แล้วกด **Manual Deploy** → **Deploy latest commit** เพื่อให้ backend อ่านค่าใหม่ (backend ใช้ค่านี้กำหนด CORS และ Socket.IO origin)

---

## 4. ทดสอบระบบ

1. เปิด `https://restaurant-pos.vercel.app/admin/login` ล็อกอินด้วย `owner@restaurant.com` / `owner123`
2. ไปที่ **Tables** สร้าง/ดูโต๊ะที่ seed มา (T01–T12) แต่ละโต๊ะมี QR code ชี้ไปที่ `https://restaurant-pos.vercel.app/table/T01` เป็นต้น
3. เปิดลิงก์โต๊ะในแท็บใหม่ (จำลองลูกค้าสแกน QR) สั่งอาหารทดสอบ แล้วเช็คที่หน้า **Kitchen** (`/kitchen`) ว่าออเดอร์เข้าแบบ realtime ผ่าน Socket.IO

ถ้าออเดอร์ไม่เข้าแบบ realtime ให้เช็ค browser console ว่า socket connect ไปที่ URL backend ถูกหรือไม่ (เปิด DevTools → Network → WS)

---

## 5. ข้อควรรู้เพิ่มเติม

- **รูปภาพที่อัปโหลด (เมนู/หมวดหมู่/avatar) ไม่ถาวรบน Render free/starter plan แบบ Docker ปกติ** — ถ้า service restart หรือ redeploy ไฟล์ในเครื่อง container จะหายไป (ปัญหานี้มีอยู่ก่อนแล้วในโค้ดต้นฉบับ ไม่ใช่สิ่งที่เกิดจากการย้ายมา deploy) ถ้าต้องใช้งานจริงจัง แนะนำเพิ่ม Render Disk ให้ backend service (mount ที่ `/app/uploads`) หรือย้ายไปใช้ S3-compatible storage (เช่น Cloudflare R2) — ทั้งสองทางต้องแก้โค้ดใน `upload.controller.ts` เพิ่ม ถ้าต้องการให้ช่วยทำส่วนนี้ บอกได้เลย
- **LINE Bot และ PromptPay** เป็นฟีเจอร์ optional ตั้งค่าเพิ่มได้ตามคู่มือเดิมที่ `docs/DEPLOYMENT.md` หัวข้อ 6–7 (ส่วน webhook URL ให้เปลี่ยนเป็นโดเมน Render จริงของคุณ)
- **Custom domain**: ทั้ง Vercel และ Render รองรับการผูกโดเมนของคุณเองได้ฟรีในแต่ละแพลตฟอร์ม

---

## สรุป Bug ที่แก้ไปก่อน deploy ได้

โค้ดต้นฉบับมีปัญหาหลายจุดที่จะทำให้ deploy ไม่สำเร็จ ไม่เกี่ยวกับ GitHub/Vercel/Render โดยตรง แต่เป็นปัญหาในตัวโค้ด/dependency เอง ได้แก่:

1. **ไม่มี Prisma migration เลย** (`backend/prisma/migrations/` ไม่มีไฟล์) — ทำให้ `prisma migrate deploy` ไม่สร้างตารางอะไรเลยในฐานข้อมูลจริง สร้าง migration เริ่มต้นให้แล้ว ทดสอบรันกับ MySQL จริงผ่านแล้ว
2. **`promptpay-qr@^0.5.2` ไม่มีอยู่จริงบน npm** (เวอร์ชันล่าสุดคือ `0.5.0`) — แก้เป็น `^0.5.0`
3. **TypeScript build path ผิด** — `tsconfig.json` ตั้ง `rootDir`/`include` ผิด ทำให้ compile ออกมาเป็น `dist/src/index.js` แต่ `package.json` สั่ง `node dist/index.js` (ไม่มีไฟล์นี้จริง) แก้ `tsconfig.json` แล้ว build ออกมาตรง path ที่ถูกต้อง
4. **`next@15.0.3` ชน peer dependency กับ `react@^19.0.0`** — npm install ล้มเหลวทันที อัปเกรด Next.js เป็น `15.5.19` (รองรับ React 19 stable เต็มรูปแบบ)
5. **`@radix-ui/react-badge` ไม่มีอยู่จริงบน npm registry** และไม่ได้ถูกใช้ในโค้ดเลย (component `Badge` เขียนเองด้วย `class-variance-authority`) — ลบ dependency ที่ใช้ไม่ได้นี้ออก
6. แก้ deprecation warning เรื่อง `viewport` ใน Next.js 15 (แยกเป็น `export const viewport` ตามที่ Next.js แนะนำ)

ทั้งหมดนี้ทดสอบแล้วว่า `npm install`, `npm run build` ผ่านทั้ง backend และ frontend จริง และ migration SQL รันกับ MySQL จริงสำเร็จ (ตรวจสอบ schema/foreign key ตรงกับ `schema.prisma` ทุกตัว)
