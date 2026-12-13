# Musc Store — Backend API

> Node.js + Express + PostgreSQL + Prisma + Redis

---

## متطلبات التشغيل

```
Node.js  20+
PostgreSQL 16+
Redis  7+
```

---

## التثبيت السريع (Local)

### 1. ثبّت الـ packages
```bash
npm install
```

### 2. اعمل نسخة من الـ .env
```bash
cp .env.example .env
```
عدّل `DATABASE_URL` و `REDIS_URL` و `JWT_SECRET` و `JWT_REFRESH_SECRET`

### 3. شغّل PostgreSQL وRedis

**macOS (Homebrew):**
```bash
brew install postgresql@16 redis
brew services start postgresql@16
brew services start redis
```

**أو Docker:**
```bash
docker-compose up -d db redis
```

### 4. اعمل migrations وSeed
```bash
npm run db:migrate    # يعمل migrations
npm run db:seed       # يضيف البيانات الأولية
```

### 5. شغّل السيرفر
```bash
npm run dev           # development (hot reload)
npm start             # production
```

السيرفر يشتغل على: **http://localhost:3000**

---

## الأوامر المهمة

| الأمر | الوظيفة |
|-------|---------|
| `npm run dev` | شغّل في development مع hot reload |
| `npm run build` | ابنِ TypeScript → dist/ |
| `npm start` | شغّل الـ build |
| `npm test` | شغّل unit tests |
| `npm run test:watch` | tests في watch mode |
| `npm run test:cov` | tests مع coverage report |
| `npm run db:migrate` | طبّق migrations جديدة |
| `npm run db:seed` | أضف seed data |
| `npm run db:studio` | افتح Prisma Studio |
| `npm run db:reset` | امسح وأعد إنشاء الـ DB |

---

## البيانات التجريبية (بعد seed)

| الدور | الإيميل | الباسورد |
|-------|---------|---------|
| Super Admin | `super@musc-store.com` | `SuperAdmin@123` |

**Customer OTP (development):**
الـ OTP بيظهر في الـ terminal مباشرةً — مش بيتبعت بـ SMS

---

## Health Check

```bash
curl http://localhost:3000/health
```

---

## هيكل المشروع

```
musc-backend/
├── prisma/
│   ├── schema.prisma     # Database schema
│   └── seed.ts           # Initial data
├── src/
│   ├── app.ts            # Express setup
│   ├── server.ts         # HTTP server + graceful shutdown
│   ├── config/           # DB, Redis, Queue, Env
│   ├── middleware/       # Auth, Validation, Rate limit, Error handler
│   ├── modules/          # Feature modules (auth, products, orders...)
│   ├── types/            # TypeScript type extensions
│   └── utils/            # JWT, OTP, Password, Cache, Email...
├── tests/
│   ├── unit/             # Unit tests
│   └── setup.ts
├── .env.example
├── docker-compose.yml
├── Dockerfile
└── package.json
```

---

## API Endpoints — Phase 1

### Store Auth
```
POST /api/auth/send-otp       إرسال OTP للعميل
POST /api/auth/verify-otp     التحقق من OTP
POST /api/auth/refresh        تجديد الـ access token
POST /api/auth/logout         تسجيل الخروج
```

### Admin Auth
```
POST /api/admin/auth/login           تسجيل دخول الأدمن
POST /api/admin/auth/refresh         تجديد الـ token
POST /api/admin/auth/logout          تسجيل الخروج
GET  /api/admin/auth/me              بيانات الأدمن الحالي
POST /api/admin/auth/change-password تغيير كلمة المرور
```

---

## الـ Phases

| الـ Phase | المحتوى | الملف |
|----------|---------|-------|
| Phase 1 ✅ | الأساس + Auth | `BACKEND_PHASES/PHASE_1_FOUNDATION.md` |
| Phase 2 ⬜ | المتجر (Products, Cart, Orders) | `BACKEND_PHASES/PHASE_2_STORE.md` |
| Phase 3 ⬜ | الداشبورد (Admin APIs) | `BACKEND_PHASES/PHASE_3_ADMIN.md` |
| Phase 4 ⬜ | الإدارة العليا + Payments | `BACKEND_PHASES/PHASE_4_ADVANCED.md` |
# muscback
