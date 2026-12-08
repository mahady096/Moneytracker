# Money Tracker — Deploy নির্দেশনা

## গুরুত্বপূর্ণ
এই ZIP-এর ভেতরে `index.html`, `app.js`, `style.css` সরাসরি root-এ আছে। GitHub repository-র root-এ এই ফাইলগুলো আপলোড করবেন; `Moneytracker-main/` নামে অতিরিক্ত nested folder তৈরি করবেন না।

## Cloudflare Workers (Static Assets)
- `wrangler.jsonc`-এ assets directory `./` রাখা আছে।
- Deploy command চালানোর working directory হবে এই ফাইলগুলোর root directory।
- Cloudflare dashboard-এ asset directory হিসেবে repository root / `.` নিশ্চিত করুন।

## Cloudflare Pages
- Build command ফাঁকা রাখুন (static site)।
- Build output directory হবে `.` (repository root)।
- Repository root-এ `index.html` থাকতে হবে।

## Deploy-এর পর
1. `https://আপনার-ডোমেইন/` খুলুন।
2. Login screen না এলে Cloudflare deployment-এর asset root / output directory পরীক্ষা করুন।
3. পুরোনো service worker cache invalidation-এর জন্য app-এ একবার hard refresh করুন; নতুন service worker cache version `mw-v30`।

## StockPulse integration সীমাবদ্ধতা
StockPulse source, Firebase, Supabase বা database এই ZIP-এ পরিবর্তন করা হয়নি। Money Tracker থেকে StockPulse portfolio পড়ার জন্য StockPulse-এর বিদ্যমান Firebase-to-Supabase `auth-hook` function এবং সংশ্লিষ্ট read policies কাজ করতে হবে। এগুলো server-side থেকে যাচাই না করে live integration সফল বলা যাবে না।
