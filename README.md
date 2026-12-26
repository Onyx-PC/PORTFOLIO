# رسانه میم — پورتفولیوی سبک

پورتفولیوی فارسی و راست‌به‌چپ **مجتبی میدانی / رسانه میم** با هیروی پرتره‌ی قوسی، لیست ساده‌ی مهارت‌ها،
کاروسل نمونه‌کار، فرم سفارش متصل به تابع `miim-rubika` و پنل مدیریت متصل به Supabase.

> **وضعیت این ریپو (Onyx-PC/PORTFOLIO):** کد سایت از نسخه‌ی زنده‌ی
> [miimcode/miim-portfolio](https://github.com/miimcode/miim-portfolio) کپی شده و به Supabase وصل‌شده
> در همین محیط (سازمان `Onyx_PC`) منتقل شده است. ادیت‌ها از اینجا و مرحله‌به‌مرحله انجام می‌شوند.

## Supabase wiring (پروژه‌ی فعلی)

| مورد | مقدار |
| --- | --- |
| پروژه | `miim-portfolio` — ref: `dvxewkffnjrlkwcxnfad` (eu-central-1) |
| URL | `https://dvxewkffnjrlkwcxnfad.supabase.co` |
| کلید مرورگر | publishable در `lib/cloud.js` (`sb_publishable_…`، عمومی است؛ RLS محافظت می‌کند) |
| جداول محتوا | `miim_content` (سید اولیه: فقط `works` از `supabase/seed.sql`؛ بقیه از `data.json`)، `miim_admins`، `miim_revisions` |
| استوریج | باکت عمومی `miim-media` — آدرس در `content.js` (`MEDIA`) |
| تابع سفارش/ربات | `miim-rubika` (verify_jwt=false) در همین پروژه؛ جداول `miim_order_inbox` / `miim_bot_settings` / `miim_bot_events` / `miim_bot_rate` |
| Auth | `site_url` و allowlist روی `…/PORTFOLIO/admin/` + localhost؛ ثبت‌نام عمومی خاموش (`disable_signup=true`) |

مایگریشن‌های اعمال‌شده روی پروژه‌ی جدید: `miim_cloud`، `miim_management`، `miim_bot`
(معادل فایل‌های `supabase/migrations/20261029_miim_cloud.sql`، `20261029_miim_management.sql` و
`20261104_miim_bot.sql`). بعد از هر تغییر در `lib/cloud.js` اجرا کنید: `npm run build:cloud`.

### کارهای باقی‌مانده‌ی راه‌اندازی (مرحله‌ی بعد)

1. **کاربر مدیر:** در داشبورد Supabase ← Authentication ← Users ← Add user، کاربر
   `resane.miim@gmail.com` را با رمز دلخواه و تیک Auto Confirm بسازید؛ بعد با همان رمز در `/admin/` وارد شوید
   (نام کاربری `mojtaba` هم در پنل به همین ایمیل resolve می‌شود). رمز را در چت نفرستید.
2. **توکن ربات روبیکا:** در داشبورد ← Project Settings ← Edge Functions ← Secrets، سکرت
   `RUBIKA_BOT_TOKEN` را خودتان اضافه کنید (هرگز در ریپو/چت). تا قبل از آن سفارش‌ها در `miim_order_inbox`
   با وضعیت `queued` ذخیره می‌شوند و گم نمی‌شوند؛ بعد از pair کردن پیوی از پنل، از بخش صندوق ارسالشان کنید.
   سکرت‌های دیگری که ست شده‌اند: `MIIM_ALLOWED_ORIGINS`، `MIIM_ADMIN_EMAILS`، `MIIM_AUTH_PROJECT_URL`، `MIIM_AUTH_ANON_KEY`.

## لینک‌ها

| بخش | آدرس |
| --- | --- |
| سایت (این ریپو، بعد از merge روی main) | `https://onyx-pc.github.io/PORTFOLIO/` |
| پنل مدیریت | `https://onyx-pc.github.io/PORTFOLIO/admin/` |
| سایت اصلی قبلی (منبع کپی) | `https://miimcode.github.io/miim-portfolio/` |

## ساختار

```
index.html            صفحه‌ی اصلی
style.css             استایل‌ها (توکن‌های CSS در :root)
script.js             رفتار سایت (لودر، پارالاکس هیرو، نوارهای مهارت، کاروسل، لایت‌باکس، فرم)
content.js            لایه‌ی محتوای ابری/آفلاین
store.js              لایه‌ی داده و احراز هویت Supabase
content-guard.js      محافظ کپی و درگ تصاویر عمومی
data.json             داده‌ی seed (فقط پشتیبان آفلاین)
Image/  font/  vendor/  lib/   دارایی‌ها، فونت، Supabase JS و لایه‌ی ابری
admin/                پنل مدیریت
supabase/             توابع لبه (بدون تغییر)
tests/                تست‌های واحد (node --test)
scripts/              نسخه‌گذاری هش دارایی‌ها
```

## کارهای روزمره

```bash
npm ci                 # نصب وابستگی‌ها
npm test               # تست‌های واحد
npm run build          # بازسازی vendor/miim-cloud.js از lib/cloud.js + نسخه‌گذاری دارایی‌ها
node scripts/version-assets.cjs   # به‌روزرسانی ?v= هش فایل‌ها بعد از هر تغییر CSS/JS/HTML
```

## استقرار

`.github/workflows/pages.yml` روی هر push به `main` ریشه‌ی ریپو را با `actions/upload-pages-artifact`
آپلود و با `actions/deploy-pages` منتشر می‌کند. منبع Pages باید **GitHub Actions** باشد.
