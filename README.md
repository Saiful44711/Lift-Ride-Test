# লিফট রাইড টেস্ট (Lift Ride Test) — v2.3.0

ফোনের sensor ও মাইক্রোফোন দিয়ে লিফটের **speed, travel height, vibration, jerk ও sound level** মাপা ও বিশ্লেষণের অ্যাপ (Android APK + PC সংস্করণ)। লক্ষ্য: দৈনন্দিন screening ও troubleshooting-এ PMT EVA-র বিকল্প। এই সংস্করণ **ISO 18738:2003** পদ্ধতি অনুযায়ী, অ্যাপের ভাষা **ইংরেজি**, এবং **শুধু accelerometer দিয়েই** পুরো মাপ চলে (barometer ঐচ্ছিক)।

*Design & Developed by Md. Saiful Islam*

**v2.3.0-এ নতুন (গতি ও নতুন সুবিধা):**

- **দ্রুততা:** বিশ্লেষণ এখন আলাদা worker-এ চলে, তাই Stop চাপার পর বা Limits বদলালে পর্দা আটকায় না (পরীক্ষায় লম্বা রেকর্ডে পর্দার সবচেয়ে বড় বিরতি 19 ms; আগে একই হিসাবে মূল thread 135 ms আটকে থাকত)। একই রেকর্ড আবার খুললে ফলাফল জমা থেকে সঙ্গে সঙ্গে আসে। History-র ভারী sensor ডাটা আলাদা store-এ গেছে, তাই অনেক রেকর্ড থাকলেও তালিকা দ্রুত খোলে (প্রথম খোলার সময় পুরোনো রেকর্ড নিজে নতুন ধাঁচে সরে যায়, কিছু হারায় না)। চার্টের তীক্ষ্ণ শিখর আগেও হারাত না, v2.3.0-এর টেস্টে সেটা পাকা করা হয়েছে।
- **PMT CSV import ও তুলনা:** Results → *Compare with PMT EVA*। PMT-র **Text / Data Only** export (Subset 1–4, ট্যাব দিয়ে আলাদা) এবং সাধারণ কলাম-ধাঁচের CSV, দুটোই পড়ে। Subset-গুলো speed, X, Y, Z ধরে নেয়, ভুল হলে নিজে বদলাতে হয়। PMT-র speed রেখা দিয়ে সময় মেলানো হয়। PMT-র CSV খুললে সময় নিজে মিলিয়ে (Auto-align) দুই রেখা এক চার্টে আসে, সঙ্গে X, Y, Z-এর Max p-p, A95, 0-pk ও শতকরা পার্থক্য।
- **আগে / পরে রিপোর্ট:** History-তে দুটি রান টিক দিয়ে *Before / After report*। কম্পন কমলে সবুজ, বাড়লে লাল। সঙ্গে ISO-weighted দুই রেখা।
- **লিফটের তথ্য সংরক্ষণ:** আসল রানের পর Building + Lift ID-র height, rated speed, lift data ও ব্যাস জমা থাকে। একই নাম লিখলে নিজে বসে যায় (More → Saved lifts)।
- **ভবনের রিপোর্ট:** History → *Building report (PDF)*: ভবনের সব লিফট এক সারণিতে (UP/DOWN রান, V95, A95, শব্দ, OK/CHECK)।
- **দরজা পরীক্ষা:** Measure → Test type → *Door test*। ফোন কারের মেঝেতে রেখে দরজা খুললে বা বন্ধ করলে প্রতিটি নড়াচড়ার সময়, সর্বোচ্চ শব্দ ও কম্পন আসে। এক খোলায় একাধিক নড়াচড়া হলে (reversal) সতর্কতা।
- **ড্রাইভ প্যারামিটার সূত্র:** More → Drive parameters-এ আপনার নিজের প্যারামিটার তালিকা (code, name, note) দিলে উৎস-খোঁজা ড্রাইভ বা কন্ট্রোলের দিকে ইঙ্গিত করলে মেলে এমন প্যারামিটার দেখায়। **কোনো প্যারামিটার নম্বর অ্যাপে বসানো নেই**, কারণ মডেল ও firmware ভেদে বদলায়।
- **ফোন নড়ার সতর্কতা:** ক্যালিব্রেশনের সময় ফোন নড়লে আবার ক্যালিব্রেট করে। রেকর্ডের সময় ফোন ১০°-র বেশি কাত হলে বা সরে গেলে সঙ্গে সঙ্গে সতর্কতা, আর বিশ্লেষণে শুরু ও শেষের কাত তুলনা করে X/Y অবিশ্বাস্য বললে সতর্কতা।

**প্রয়োগ (v2.3.0):** zip-এর ভেতরের সব ফাইল repo-র মূল পাতায় আপলোড করে Commit করুন (নতুন ফাইল: `www/js/analyzer.js`, `analyze-worker.js`, `door.js`, `pmt.js`, `drivehints.js`, `extras.js`)। workflow ফাইল এবার বদলায়নি। Build সবুজ হলে ফোনে *Update available* আসবে।

**v2.2.1-এ নতুন (PMT EVA-র সঙ্গে আসল তুলনার পর):**

- **X / Y অক্ষ সংশোধন:** ফোনের উপরের দিক দরজার দিকে রাখলে আগে X আর Y উল্টো আসত। এখন ISO 18738 অনুযায়ী X = সামনে-পিছনে (দরজার দিকে), Y = পাশাপাশি। Measure-এ **Phone top edge points to** দিয়ে দিক বদলানো যায়। পুরোনো রেকর্ড খুললে নতুন নিয়মে আবার হিসাব হয়।
- **Jerk zone:** চলা শুরুর ১ সেকেন্ড আগের আর থামার ১ সেকেন্ড পরের ঝাঁকুনিও (brake খোলা / বন্ধ) এখন jerk zone-এ গোনা হয়, PMT-র মতো। আসল 4 m/s UP রানে এই ঝাঁকুনি 35.8 mg, PMT দেখিয়েছিল 35.9 mg।
- **চার্ট প্রথমে Unfiltered খোলে** (PMT-র মতো)। **Apply ISO filter** চাপলে ISO-weighted, সীমা-রেখা, jerk zone আলাদা রঙে, + (max Pk-Pk) ও o (jerk-zone max) চিহ্ন আর "Jerk zone Max Pk/Pk" দেখায়। আবার চাপলে raw।
- **নতুন UI:** প্রতিটি ঘর ও বোতামের নিচে ব্যবহারের নির্দেশনা, PC-তে দুই কলামের বিন্যাস, টেবিলের মান শিরোনামের ঠিক নিচে।
- **GitHub Actions:** সব action Node 24 সংস্করণে (checkout v6, setup-node v6, setup-java v5, upload-artifact v6, configure-pages v6, upload-pages-artifact v5, deploy-pages v5)। হলুদ Node 20 সতর্কতা আর আসবে না।

**প্রয়োগ (v2.2.1):** zip-এর ভেতরের সব ফাইল repo-র মূল পাতায় আপলোড করে Commit করুন। তারপর `.github/workflows/build-apk.yml` ও `pages.yml` খুলে পেন্সিল চেপে আলাদা পাঠানো দুই ফাইলের লেখা বসান। Build APK সবুজ হলে ফোনে "Update available" আসবে (uninstall লাগবে না)। `Code.gs` বদলানোর দরকার নেই।

**v2.2.0-এ নতুন (বিস্তারিত অংশ ক২-তে):**

- **Update available:** নতুন সংস্করণ এলে ফোনে ও PC-তে নিজে জানায়। PC-তে এক ক্লিকে, ফোনে Update → Install।
- **জুম ও ক্লিক করা যায় এমন চার্ট:** Ctrl + চাকা, দুই আঙুল বা টেনে জুম। ক্লিক করলে সময়, মান, **লিফটের অবস্থান (m)**, গতি ও ধাপ দেখায়। সব চার্ট একসঙ্গে জুম হয়। হাতে Y-scale বসানো যায়।
- **প্রতিটি চার্টে সীমা-রেখা**, PMT-র মতো **ISO-weighted / Unfiltered** বদল, আর **Grid / Stacked** বিন্যাস।
- **শব্দ dB(A):** Full run, Pre-run, Post-run ও Full record-এর Max ও LAeq। sound level meter দিয়ে ক্যালিব্রেশন।
- **সীমা: Reference (default) / Manual**, সঙ্গে Measured, Limit, % Limit ও PASS/FAIL।
- **Vibration source finder:** একটি রানে ও কয়েকটি রান মিলিয়ে (Compare) কম্পনের সম্ভাব্য উৎস, প্রমাণ ও কী পরীক্ষা করবেন।
- **PMT-ধাঁচের PDF:** Sound, Raw data, ISO, Performance, Analysis টেবিল ও stacked curve পাতা।
- **APK-র আইকন** এখন PC-র মতো নীল লিফট আইকন।

**v2.1.1-এ নতুন:**

- **Login ও access request:** ইউজার নিজে অনুরোধ পাঠায়, আর আপনি (admin) অনুমোদন দিলে তবে অ্যাপ চলে।
- **Send:** ইউজার চাইলে একটি রেকর্ড আপনার **Google Drive**-এ পাঠায়।
- **PC সংস্করণ:** একই অ্যাপ PWA হিসেবে চলে, আর Admin ট্যাবে সবার রেকর্ড খুলে পুরো বিশ্লেষণ, PDF ও CSV পাওয়া যায়।
- **নাম:** অ্যাপের নাম এখন **Lift Ride Test** (আগে Lift Ride Meter)। App ID আগের মতোই, তাই ফোনে আগের অ্যাপের ওপরেই update হবে এবং পুরোনো রেকর্ড থাকবে।
- **শুরুর ঝাঁকুনি সংশোধন:** Start চাপার মুহূর্তের ঝাঁকুনি (বা কিছু ফোনের প্রথম কয়েকটি ভুল sample) আর vibration গ্রাফে বড় spike বা বাড়তি noise floor দেখায় না। এতে ভুল "close to sensor noise" সতর্কবার্তাও আর আসে না। মূল ফলাফলের হিসাব একই থাকে।

---

## খ৪. v2.5.4 / v2.5.5 — চার্ট মাঝখানে, Before/After-এ Z·X·Y তিনটা বড় চার্ট (v2.5.5: একটার নিচে একটা, পাতলা টানা লাইন)

- **কারণ:** সব চার্টে বাম দিকে ~৫৫ px আর ডান দিকে মাত্র ১২ px জায়গা ছিল, তাই প্লট ডানে সরে থাকত।
- **ঠিক করা:** বাম দিকের জায়গা এখন y-অক্ষের সংখ্যার মাপ অনুযায়ী, ডান দিকেও ঠিক সমান। শিরোনাম, লেখা ও লেজেন্ড মাঝ বরাবর। ছোট ফোনে শিরোনাম লম্বা হলে নিজে থেকে ছোট হয়।
- **Before/After:** প্রতিটি দিকের (UP/DOWN) জন্য Z, X (front-back), Y (side-side) — তিনটা আলাদা স্পেকট্রাম চার্ট, একটার নিচে আরেকটা, পুরো চওড়া (PC-তে ৪০০ px উঁচু, ফোনে ২৭০–৩১০ px)।
- **রঙ:** Before = কমলা, After = সায়ান/নীল (light mode-এ গাঢ় নীল); দুটোই পাতলা টানা লাইন — ড্যাশ দিলে আঁকাবাঁকা স্পেকট্রাম টুকরো টুকরো দেখায়। Before উপরে আঁকা, তাই মিলে গেলেও দুটোই দেখা যায়। PDF-এও একই।
- ব্যাকএন্ড (Code.gs) বদলায়নি — Apps Script-এ কিছু করতে হবে না।
- টেস্ট: `tests/e2e-v254.js` — ৩২০, ৩৬০, ৩৯০, ৪১২ px ফোন ও ডেস্কটপ, light/dark; প্রতিটি চার্টে বাম-ডান ফাঁকা সমান কিনা মাপা হয়।

## খ৩. v2.5.3 — Admin-এ Before / After, Drive-এ প্রজেক্ট/লিফট ফোল্ডার, PC-তে ফাইল খোলা

**১. Admin থেকে Before / After:** Admin → Team records-এ প্রতিটি রেকর্ডের পাশে টিক বক্স। কাজের আগের ও পরের রানে টিক দিয়ে **Before / After (n)** চাপুন। সাইটের লোকের পাঠানো রেকর্ড অফিস থেকেই তুলনা করা যায়। Lift ID এক হলে বিল্ডিংয়ের নাম আলাদা হলেও ("Varendra L7 before" / "… After") একই লিফট ধরা হয়।

**২. Settings → Users:** Access requests আর Users তালিকা Admin স্ক্রিন থেকে সরে Settings → **Users**-এ (শুধু Admin দেখে)। নতুন অনুরোধ এলে Admin স্ক্রিনের ওপরে নোট আর **Open Users** বোতাম।

**৩. Google Drive-এ ফোল্ডার:** নতুন রেকর্ড যায় `LiftRideTest-Data / <প্রজেক্ট> / <Lift ID> / 2026-12-13_1323 UP rahim 1a2b3c4d.json.gz`। ফাইলের ভেতরে প্রজেক্ট, লিফট, তারিখ, কে মেপেছে, ফল ও কাঁচা ডেটা সব থাকে।

**৪. PC-তে খোলা:** History → **Import files** (একাধিক `.json.gz`, Drive থেকে নামানো `.zip`, বা ফোনের `.lrm.json`) অথবা **Import folder** (PC-র প্রজেক্ট ফোল্ডার)। রেকর্ড History-তে থেকে যায়, পরে খুলতে ডাউনলোড লাগে না। একই ফাইল দুবার দিলে দ্বিতীয়বার যোগ হয় না।

**৫. চার্ট:** একটা চার্ট জুম করলে শুধু সেটাই জুম হয় (ক্লিকের কার্সর আগের মতো সব সময়-চার্টে একসাথে)। ISO ফিল্টার মোডে সীমার রেখা পার হওয়া অংশ **লাল**, আর চার্টের নোটে লেখা থাকে কখন প্রথম পার হয়েছে। X নীল, Y কমলা, ISO রেখা ধূসর/লাল ড্যাশ।

**৬. আপডেট:** অ্যাপ খুললেই নতুন ভার্সন খোঁজে (raw.githubusercontent.com থেকে, GitHub API-র ৬০/ঘণ্টা সীমা ছাড়া)। নতুন থাকলে ওপরে **Update** বার আসে; চাপলে APK নামে, Android "Install" জিজ্ঞেস করে।

### Apps Script আপডেট (একবার, ৫ মিনিট)
1. Google Sheet → **Extensions → Apps Script**।
2. `Code.gs`-এর সব লেখা মুছে প্যাকেজের `backend/Code.gs` পেস্ট করুন। ওপরের `ADMIN_USER / ADMIN_PASS` লাইন আগের মতো রাখুন (পাসওয়ার্ড আগেই মুছে থাকলে মুছেই রাখুন)। **Save**।
3. **Deploy → Manage deployments** → পেন্সিল (Edit) → Version: **New version** → **Deploy**। URL একই থাকে।
4. ওপরের ফাংশন তালিকা থেকে **organizeFiles** বেছে **Run** চাপুন। আগের রেকর্ডগুলো প্রজেক্ট/লিফট ফোল্ডারে যাবে। "NOT DONE … run organizeFiles again" লেখা এলে আবার Run চাপুন।

## খ২. v2.5.2 — "Check for updates"-এ 403 সমস্যার সমাধান

**কারণ:** অ্যাপ GitHub API-কে জিজ্ঞেস করে নতুন রিলিজ আছে কি না। লগইন ছাড়া এই API একটি নেটওয়ার্ক ঠিকানা থেকে ঘণ্টায় মাত্র ৬০টি প্রশ্নের উত্তর দেয়। অফিসের Wi-Fi বা মোবাইল অপারেটরে অনেক ফোন একই ঠিকানা ভাগ করে, তাই সীমা শেষ হয়ে 403 আসে। আগে অ্যাপ নিজেও প্রতিবার খোলার সময় ও প্রতি ৩০ মিনিটে প্রশ্ন করত।

**সমাধান:**
- API 403 দিলে অ্যাপ raw.githubusercontent.com থেকে রেপোর package.json-এর ভার্সন পড়ে (এখানে ওই সীমা নেই)। নতুন ভার্সন থাকলে সর্বশেষ রিলিজের APK নামায়।
- নিজে থেকে চেক এখন ৬ ঘণ্টায় একবার। বোতাম চাপলে সবসময় চেক করে।
- Settings → Help-এ সবসময় **Open releases page** বোতাম থাকে।
- আপলোডের ঠিক পরে (APK বিল্ড চলাকালীন, প্রায় ১০ মিনিট) নতুন ভার্সন দেখালেও পুরোনো APK নামতে পারে; তখন ১০ মিনিট পরে আবার চেষ্টা করুন।

**প্রথমবার:** ফোনে এখনকার v2.5.0-এ পুরোনো পদ্ধতি, তাই এই আপডেটটা একবার রিলিজ পেজ থেকে হাতে নামাতে হবে। এর পর থেকে অ্যাপের বোতামই কাজ করবে।

## খ১. v2.5.1 — ছোট History কার্ড, Sensor check-এ সীমা, গতির ছোট সংশোধন

- **History কার্ড:** প্রথম লাইনে বিল্ডিং · লিফট — তারিখ (দরকারে দুই লাইন), দ্বিতীয় লাইনে এক লাইনে সংখ্যা (↑ 38.3 m · 0.94 m/s · a 0.50 · j 0.4), তার নিচে ✓/✗, Send ও Delete। ফোনে কার্ডের উচ্চতা প্রায় ৪৭০ px থেকে ১২২ px।
- **Sensor check:** প্রতিটি সারিতে সীমা (Limit), মানের অর্থ, আর ⚠ হলে কী করবেন (→)। ফোনে টেবিল কার্ড আকারে।

| চেক | ঠিক আছে | ঠিক নেই |
|---|---|---|
| Sampling rate | ≥ 95 Hz (≥ 180 সবচেয়ে ভালো) | < 95 Hz |
| Gravity | 9.66–9.95 m/s² (±1.5 %) | এর বাইরে |
| Resolution step | ≤ 10 mm/s² | > 10 mm/s² |
| Noise rms | প্রতিটি অক্ষ ≤ 30 mm/s² | > 30 mm/s² |
| Vibration noise floor | ≤ 8 mg | > 8 mg |

- **গতি:** থামার পরের স্থির স্তর এখন থামার ০.৬–৩ সেকেন্ড পর মাপা হয় (আগে ০.২–২ সেকেন্ড), যাতে গাড়ির দোলা বাদ পড়ে। Varendra L3 Down রানে গতি 0.933 থেকে 0.946 m/s।

## খ. v2.5.0 — Before / After (কাজের আগে ও পরে তুলনা), v2.4.1–v2.4.4 সহ

**কী করে:** মেরামত বা প্যারামিটার বদলের আগের ও পরের রান পাশাপাশি রেখে দেখায় কী বদলাল। ফল ফোনের স্ক্রিনেই দেখা যায়, সাথে PDF ও CSV।

**ব্যবহার:**
1. History-তে একই লিফটের আগের ও পরের রানগুলোয় টিক দিন (প্রতি পাশে Up ও Down, পারলে ২–৩টি করে)।
2. **Before / After (n)** চাপুন। অ্যাপ সময়ের সবচেয়ে বড় ফাঁকে রানগুলো দুই ভাগ করে। কোনো রানে চাপলে সেটা অন্য পাশে যায়।
3. "Work done" ঘরে কী কাজ হলো লিখুন (ঐচ্ছিক), তারপর **Show the difference**।

**ফলাফলে যা থাকে (Up ও Down আলাদা):**
- ওপরে তিনটি সংখ্যা: কতগুলো মান ভালো হলো, খারাপ হলো, আর আসল বদল নেই।
- প্রতিটি মান: আগে ও পরে (গড় ± রান-থেকে-রান বিচ্যুতি), পরিবর্তন %।
- কোন ফ্রিকোয়েন্সির কম্পন চলে গেল (gone), কমল, বাড়ল বা নতুন এল (NEW)।
- আগে-পরের স্পেকট্রাম এক চার্টে।

**"আসল বদল" কখন বলে:** পরিবর্তন ৫%-এর বেশি এবং রান-থেকে-রান বিক্ষেপের দ্বিগুণ স্ট্যান্ডার্ড এররের চেয়ে বড় হলে। সেন্সরের নয়েজ ফ্লোরের নিচের মান "near sensor noise"। গতি, ত্বরণ ও রাইড টাইম শুধু "changed" দেখায়, ভালো-খারাপ বলে না। গতি ৫% এর বেশি বদলালে, বা যাত্রী, ফ্যান বা ফোনের দিক আলাদা হলে সতর্কবার্তা আসে।

আগের ২-রানের PDF-টি এখন এই নতুন প্যানেলের PDF বোতামে। পুরোনো রেকর্ডেও কাজ করে।

## ক০০০০. v2.4.4 — Admin তালিকা মোবাইলে সহজ

- Admin → Records-এ তারিখ এখন শুধু তারিখ ও সময় (যেমন 2026-12-03 14:00)। আগে Google Sheets-এর লম্বা লেখা আসত (Thu Dec 03 2026 14:00:00 GMT+0600 (Bangladesh Standard Time))।
- ফোনে প্রতিটি রেকর্ড এখন একটি ছোট কার্ড: ওপরে তারিখ, নিচে User, Building, Lift, Dir, H, v, a, Jerk, A95 z, Limits, আর Open/Delete বোতাম। ডানে-বামে স্ক্রল করতে হয় না। PC-তে আগের মতো টেবিল।
- v2.4.1–v2.4.3-এর সব বদল (piecewise গতি, নতুন মেনু, PMT X/Y সতর্কতা) এতে আছে।

## ক০০০. v2.4.3 — Up রানে গতি/উচ্চতা বেশি দেখানোর সমাধান (v2.4.1 ও v2.4.2 সহ)

**সমস্যা:** Varendra L3 (১ m/s, ৩৯.২ m)-এ Up রানে গতি ১.২২–১.৩০ m/s ও উচ্চতা ৪২–৪৭ m আসছিল, Down-এ প্রায় ঠিক।

**মূল কারণ:** ফোনের অ্যাক্সিলেরোমিটারের শূন্য-বিন্দু ধ্রুব গতির ৩০+ সেকেন্ডে প্রায় ০.০৩ m/s² (৩ mg) সরে যায়। আগের পদ্ধতি পুরো রানে একটি গড় অফসেট বাদ দিত, তাই এই সরণ গতির বক্ররেখায় ভুয়া "কুঁজ" তৈরি করত। একই দিকের সরণ Up-এ গতি বাড়ায়, Down-এ সামান্য কমায়।

**সমাধান (piecewise):** শুধু ছোট ত্বরণ ও মন্থরণ অংশ সমাকলন করা হয়, প্রতিটি তার পাশের স্থির অংশের শূন্য-বিন্দু ধরে। ধ্রুব অংশে গতি = দুই অংশের গড়। ধ্রুব অংশ না থাকলে বা দুই গতি ২৫% এর বেশি আলাদা হলে আগের পদ্ধতিই চলে। দুই গতি ৮% এর বেশি আলাদা হলে সতর্কবার্তা আসে।

**ফল (আসল raw ফাইল, Up ১২:০৮):** গতি ১.৩০১ → ১.০১১ m/s (আসল ১.০), উচ্চতা ৪৭.১৬ → ৪১.০৩ m (আসল ৩৯.২)।

পুরোনো রেকর্ড History থেকে খুললে নতুন পদ্ধতিতে আবার হিসাব হয় এবং তালিকার মানও হালনাগাদ হয়। ব্যারোমিটারওয়ালা ফোনে (fusion) কোনো বদল নেই।

## ক০০. v2.4.2 — সহজ মেনু (v2.4.1 সহ)

- নিচের মেনু এখন **Measure · Results · History · Limits · Settings**। পুরোনো "More" আর নেই।
- **Limits**: শুধু pass/fail সীমা (Reference / Manual)। Results-এর "limits" বোতাম সরাসরি এখানে আনে।
- **Settings**: ওপরের সাব-মেনুতে পাঁচটি গ্রুপ। General (থিম, ডেটা সোর্স, ইনস্ট্রুমেন্ট, সেন্সর চেক, অ্যানালাইসিস সেটিং), Sensors (Sensor correction, মাইক্রোফোন ক্যালিব্রেশন), Lift data (Saved lifts, Drive parameters), Account (Cloud, পাসওয়ার্ড), Help (User guide, About, আপডেট চেক)। শেষে খোলা গ্রুপটি অ্যাপ মনে রাখে।
- v2.4.1-এর বদলও আছে: PMT তুলনায় X ও Y অদলবদল মনে হলে অ্যাপ নোটে সতর্ক করে।
- কোনো হিসাব বা ডেটা ফরম্যাট বদলায়নি। আগের রেকর্ড ও সেটিং যেমন ছিল তেমনই থাকবে।

## ক০. v2.4.0 — গবেষণা সরঞ্জাম ও নতুন চেহারা

- **নতুন চেহারা:** ইঞ্জিনিয়ারিং যন্ত্রের মতো গাঢ় হেডার, মনো-ফন্টের সংখ্যা, ড্রয়িং-শিটের মতো কার্ড, লাইট/ডার্ক। `css/theme24.css` শুধু আগের স্টাইল ছাপিয়ে যায়।
- **Results → Deep analysis:** Spectrogram (অংশের প্রত্যাশিত ফ্রিকোয়েন্সি-রেখাসহ), Position spectrum (cycles/m, সমতুল্য ব্যাস), Height map (UP/DOWN ওভারলে, রেল-জয়েন্ট), Bounce, Start/Stop।
- **Measure → Parameter changes:** রানের আগে কোন প্যারামিটার বদলালেন লিখে রাখলে **History → Experiment log** দেখায় কোন বদলে কম্পন কতটা বদলাল।
- **History → Repeatability:** একই লিফটের একই দিকের ২+ রান বেছে mean, SD, CV, 95 % CI।
- **More → Sensor correction:** ফোনের Z/X/Y গুণক (শুধু কম্পনে প্রযোজ্য)। PMT তুলনা থেকে নমুনা জমিয়ে গুণক প্রস্তাব।
- **PMT তুলনা:** নতুন অপশন "PMT raw → ISO weighting here"।
- **Research export:** Results → Report-এ "Research data (CSV)" ও "Python script"।
- **Still measurement:** Test type-এ নতুন "Still measurement" (মেশিন-রুমে লিফট না চালিয়ে মাপা)। ক্লাউডে পাঠানো হয় না।
- নতুন ফাইল: `www/js/research.js`, `deep.js`, `lab.js`, `css/theme24.css`, `tests/research.test.js`, `tests/e2e-v24.js`।
- **যাচাই:** `node tests/research.test.js` (সিমুলেটেড লিফটে), `tests/e2e-v24.js`। **যাচাই হয়নি:** আসল লিফটে এই বিশ্লেষণের আচরণ, ফোনে APK, Gradle compile।

## ক. v2.1.1 — টিম ক্লাউড ও PC সংস্করণ

| বিষয় | কীভাবে কাজ করে |
|---|---|
| সাইটে মাপা | ইউজার **APK** দিয়ে মাপে (200 Hz, barometer থাকলে সেটাও)। রেকর্ড **ফোনেই** থাকে, PDF আগের মতো চলে |
| পাঠানো | History বা Results-এর **Send** বোতাম চাপলে তবেই পাঠায়। ইন্টারনেট না থাকলে "Queued" হয়, নেট ফিরলে নিজে যায় |
| কী যায় | কাঁচা sensor ডেটা (gzip করা `.json.gz`) আপনার Drive-এর `LiftRideTest-Data` ফোল্ডারে যায়। সারাংশ যায় Google Sheet-এর `Records` শিটে |
| Login | Sign-in পাতায় **Request access** আছে: নাম, ID, Section, Email, Password। ID-ই হলো login ID |
| অনুমোদন | অনুরোধ এলে আপনার Gmail-এ ইমেইল আসে, আর অ্যাপের **Admin** ট্যাবে লাল সংখ্যা দেখায়। Approve চাপলে ইউজারকেও ইমেইল যায় |
| ভূমিকা | **User** শুধু নিজের পাঠানো রেকর্ড পায়। **Admin** সবার রেকর্ড দেখে এবং ইউজার যোগ, বন্ধ ও পাসওয়ার্ড reset করে। প্রতিটি অনুরোধ সার্ভারে আবার যাচাই হয় |
| PC সংস্করণ | `www` ফোল্ডারটি GitHub Pages-এ চলে। Chrome বা Edge-এ **Install** দিলে নিজের আইকনসহ আলাদা অ্যাপ হয়ে যায় |
| ইন্টারনেট ছাড়া PC-তে | ফোন থেকে **Reading file** (`.lrm.json`) WhatsApp বা ইমেইলে পাঠিয়ে PC-তে **History → Import reading file** দিয়ে খুলুন |
| Demo | Cloud URL-এ `demo` লিখলে ব্রাউজারের ভেতরে কাল্পনিক সার্ভার চলে। ইউজার `admin / admin123` ও `demo / demo123` |

> **মোবাইলে PWA বনাম APK:** ব্রাউজার বা PWA মোবাইলে accelerometer প্রায় ৫০–৬০ Hz দেয়, আর barometer দেয় না। APK-তে 200 Hz ও barometer পাওয়া যায়। তাই **মাঠে APK** ব্যবহার করুন, আর **PC-তে PWA**।

---

## ক১. আগে থেকে চালু repo-তে নতুন সংস্করণ তোলা (প্রথমে এটা করুন)

আপনার `Lift-Ride-Test` repo-তে আগের সংস্করণ আছে। তাতে `config.js`, `backend` ফোল্ডার, PWA ফাইল ও আইকন নেই। নিচের অংশ **খ** ও **গ** কাজ করবে শুধু এই ধাপের পরে।

| কোথায় | নতুন ফাইল |
|---|---|
| `www/` | `config.js`, `manifest.webmanifest`, `sw.js` |
| `www/icons/` | `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` |
| `www/js/` | `backend.js`, `cloudlogic.js` (বাকি ফাইলগুলোও বদলেছে) |
| রুটে | `backend/` ফোল্ডার, `.github/workflows/pages.yml` |

1. `LiftRideTest-repo.zip` PC-তে extract করুন।
2. GitHub-এ repo-র **মূল পাতায়** যান। ঠিকানার ঘরে শুধু `github.com/Saiful44711/Lift-Ride-Test` থাকবে, এর পরে `/tree/...` থাকবে না। **Add file → Upload files** চাপুন।
3. extract করা ফোল্ডারের **ভেতরের সবকিছু** (`www`, `backend`, `native`, `scripts`, `tests`, `docs`, `README.md`, `package.json`, `capacitor.config.json`) একসঙ্গে select করে টেনে ছাড়ুন। ফোল্ডারের গঠন ঠিক থাকে, আর একই নামের পুরোনো ফাইল বদলে যায়।
4. নিচে **Commit changes** চাপুন।
5. লুকানো `.github` ফোল্ডার আপলোডে বাদ পড়ে, তাই এগুলো হাতে করুন:
    - **build-apk.yml বদলানো:** `.github/workflows/build-apk.yml` খুলে ✏ চাপুন। সব লেখা মুছে প্যাকেজের আলাদা `build-apk.yml`-এর লেখা পেস্ট করে **Commit changes** চাপুন।
    - **pages.yml যোগ করা:** **Add file → Create new file** চাপুন। নাম দিন `.github/workflows/pages.yml`। প্যাকেজের আলাদা `pages.yml`-এর লেখা পেস্ট করে **Commit changes** চাপুন।
    - `.java-version` আগে থেকেই আছে, এটা আর লাগবে না।
6. যাচাই: `www` ফোল্ডারে `config.js`, `manifest.webmanifest`, `sw.js` ও `icons` দেখা গেলে ঠিক আছে।

> ফোনে নতুন APK আগের অ্যাপের ওপরেই বসবে (App ID একই), তাই পুরোনো রেকর্ড মুছবে না।

---

## ক২. v2.2.0 — আপডেট প্রয়োগ (ধাপে ধাপে)

এই অংশ একবার করলে পরের সব আপডেট নিজে নিজে ফোন ও PC-তে পৌঁছাবে।

**১. GitHub-এ নতুন ফাইল তোলা**

1. `LiftRideTest-repo.zip` PC-তে extract করুন।
2. `github.com/Saiful44711/Lift-Ride-Test` খুলুন। ঠিকানায় এর পরে `/tree/...` থাকবে না।
3. **Add file → Upload files** চাপুন। extract করা ফোল্ডারের ভেতরের সবকিছু (`www`, `native`, `scripts`, `tests`, `backend`, `docs`, `README.md`, `package.json`, `capacitor.config.json`) টেনে ছাড়ুন, তারপর **Commit changes**।
4. লুকানো ফাইল দুটো হাতে বদলান: `.github/workflows/build-apk.yml` ও `.github/workflows/pages.yml`। প্রতিটি খুলে ✏ চাপুন, **Ctrl+A** ও **Delete** দিয়ে মুছে প্যাকেজের আলাদা ফাইলের লেখা পেস্ট করুন, তারপর **Commit changes**।
5. যাচাই: `native/res` ফোল্ডার, `www/build-info.js`, `www/js/source.js`, `www/js/chartui.js` থাকতে হবে। `www/config.js`-এ আপনার Apps Script URL আগে থেকেই বসানো আছে।

**২. স্থায়ী signing key (ফোনে আপডেটের জন্য, একবারই)**

এতদিন প্রতিটি APK আলাদা চাবিতে sign হতো, তাই নতুন APK পুরোনোটার ওপর বসত না। এখন একটা স্থায়ী চাবি থাকবে।

1. প্যাকেজের `LiftRideTest-signing-key-SECRETS.txt` খুলুন। এতে ৪টি নাম ও মান আছে।
2. repo-তে **Settings → Secrets and variables → Actions → New repository secret** চাপুন।
3. নামগুলো হুবহু দিন: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`। প্রতিটির মান ফাইল থেকে কপি করে পেস্ট করে **Add secret** চাপুন। `KEYSTORE_BASE64` একটা লম্বা লাইন, পুরোটা কপি করবেন।
4. **Settings → Actions → General → Workflow permissions**-এ **Read and write permissions** বেছে **Save** করুন।
5. `.p12` ফাইল ও SECRETS ফাইলটি নিরাপদ জায়গায় রাখুন (যেমন নিজের Google Drive)। **repo-তে আপলোড করবেন না।** চাবি হারালে ফোনে আবার একবার uninstall করতে হবে।

**৩. নতুন APK বানানো ও ফোনে বসানো (এবারই শেষবার হাতে)**

1. **Actions → Build APK → Run workflow → Run workflow** চাপুন।
2. সবুজ হলে সারাংশে **"GitHub Release প্রকাশিত"** লেখা থাকবে।
3. ফোনের Chrome-এ খুলুন: `github.com/Saiful44711/Lift-Ride-Test/releases/latest` → **LiftRideTest.apk** নামান।
4. **এবার একবার** পুরোনো অ্যাপ uninstall করুন (চাবি বদলেছে বলে)। দরকারি রেকর্ড থাকলে আগে PDF বা Reading file নামিয়ে রাখুন। তারপর নতুন APK ইনস্টল করুন।
5. এরপর থেকে আর uninstall লাগবে না। নতুন build প্রকাশ হলে অ্যাপ নিজে **"Update available"** দেখাবে: **Update now** চাপুন, ফাইল নামলে খুলুন ও **Install** চাপুন। রেকর্ড থেকে যাবে।

**৪. PC সংস্করণ**

`pages.yml` commit হলেই নতুন PC সংস্করণ প্রকাশ হয়। PC অ্যাপ খোলা থাকলে ওপরে **"A new version is available" → Update now** আসবে, এক ক্লিকে নতুন হবে। প্রথমবার না এলে **Ctrl+Shift+R** চাপুন।

**৫. ক্লাউড backend (ঐচ্ছিক, শব্দের ডেটা ক্লাউডে রাখতে)**

নতুন `Code.gs`-এ পাঠানো রেকর্ডের সঙ্গে শব্দের ডেটাও সংরক্ষিত হয়। পুরোনোটাও চলবে, শুধু ক্লাউড রেকর্ডে শব্দ থাকবে না।
1. Apps Script খুলে `Code.gs`-এর সব লেখা নতুন `Code.gs` দিয়ে বদলান। ওপরের `ADMIN_USER` ইত্যাদি আগের মতো রাখুন, `ADMIN_PASS` থাকবে `'CHANGE-ME-123'`। **setup আবার চালাবেন না।**
2. **Deploy → Manage deployments → ✏ → Version: New version → Deploy** চাপুন। URL একই থাকবে।
3. যাচাই: `/exec` URL খুললে `"version":"2.2.0"` দেখাবে।

### ব্যবহার: নতুন সুবিধাগুলো

| কোথায় | কী করবেন |
|---|---|
| Measure → **Lift data** | Roping (1:1/2:1), sheave ব্যাস, gear ratio (gearless = 1), মোটর pole, roller ব্যাস, রেল দৈর্ঘ্য (সাধারণত 5 m), ব্র্যাকেট দূরত্ব দিন। একবার দিলে মনে থাকে, রেকর্ডের সঙ্গেও জমা হয় |
| Measure → **Record sound level** | ডিফল্ট চালু। প্রথমবার Android মাইক্রোফোনের অনুমতি চাইবে, **Allow** দিন |
| More → **Sound level** | পাশে একটা sound level meter রেখে স্থির শব্দে (যেমন ফ্যান) meter-এর মান লিখে **Calibrate** চাপুন। একবার করলেই হবে, পুরোনো রেকর্ডও নতুন offset নেয় |
| More → **Limits** | **Reference** = default (পড়া যায়, বদলানো যায় না)। **Manual** চাপলে নিজের মান লিখুন, যেমন চুক্তির মান। ফল, চার্ট ও PDF সব সেই সীমা নেয় |
| Results → **Charts** | ক্লিক বা ট্যাপ করলে নিচে সময়, মান, অবস্থান, গতি ও ধাপ। মাউসে টেনে জুম, **Ctrl + চাকা** জুম, **Shift + চাকা** সরানো, ফোনে দুই আঙুলে জুম ও এক আঙুলে সরানো, ডাবল-ক্লিক বা ⟲ = রিসেট। **Y** = হাতে স্কেল। **ISO-weighted / Unfiltered**, **Grid / Stacked**, **Limit lines** |
| Results → **Vibration source finder** | সম্ভাব্য কারণ (High / Medium / Low), প্রমাণ ও "Check:" তালিকা। নিচে বড় ঘটনার উচ্চতা ও spectrum peak, আর প্রতিটি peak-এর "Rolling Ø" (গাড়ির গতিতে ঘুরলে ওই অংশের ব্যাস কত হতো) |
| History → **Compare** | একই লিফটের ২টি বা বেশি রানে টিক দিয়ে **Compare selected** চাপুন। Up ও Down দুই দিকে একই উচ্চতায় কম্পন হলে = শ্যাফটের জিনিস (রেল জোড়, ব্র্যাকেট, সিল)। আলাদা গতির রানে (যেমন inspection) ফ্রিকোয়েন্সি গতির সঙ্গে বদলালে = ঘুরন্ত অংশ, না বদলালে = স্থির অনুরণন |

**উৎস খোঁজার সেরা পদ্ধতি:** একই দুই তলার মধ্যে **Up ও Down** রান নিন, সম্ভব হলে একটি রান **ভিন্ন গতিতে** (inspection) নিন, Lift data পূরণ করুন, তারপর Compare করুন।

**সীমাবদ্ধতা (সোজাসুজি):**
- ফোনের sensor প্রায় 0.5–80 Hz দেখে। bearing বা inverter carrier-এর মতো উঁচু ফ্রিকোয়েন্সি ধরা পড়ে না।
- ফোনের মাইক্রোফোন class 1/2 sound level meter নয়। ক্যালিব্রেশনের পরেও মান নির্দেশক।
- উৎস-বিশ্লেষণ **সম্ভাব্য** কারণ দেয়। যন্ত্রাংশ বদলানোর আগে সাইটে নিশ্চিত হোন।
- ISO 18738 শুধু মাপার পদ্ধতি দেয়, pass/fail সীমা দেয় না। Reference সেটে গতির 92–105 % ও acceleration 1.5 m/s² GB/T 10058 থেকে। বাকিগুলো প্রচলিত screening মান, চুক্তির সঙ্গে মিলিয়ে নিন।

---

## খ. ক্লাউড সেটআপ — একবারই (Google Sheet + Apps Script)

**১. Google Sheet বানান**

1. drive.google.com → বাঁয়ের **+ New** → **Google Sheets** → **Blank spreadsheet**।
2. ওপরের নাম `Untitled spreadsheet`-এ ক্লিক করে লিখুন `LiftRideTest`।

**২. কোড বসান**

1. Sheet-এর মেনু **Extensions → Apps Script**। নতুন ট্যাব খুলবে।
2. বাঁয়ে `Code.gs` খোলা থাকবে। ভেতরের সব লেখা মুছে প্যাকেজের **`Code.gs`** ফাইলের পুরো লেখা পেস্ট করুন।
3. ফাইলের একদম ওপরে, CloudLogic অংশের পরে `STEP 1` লেখা জায়গায় নিচের মানগুলো দিন:
    - `ADMIN_USER`: আপনার login ID, যেমন `saiful`।
    - `ADMIN_PASS`: শক্ত পাসওয়ার্ড, ৬ অক্ষরের বেশি।
    - `ADMIN_NAME`: `Md. Saiful Islam`।
    - `NOTIFY_EMAIL`: খালি রাখলে আপনার Gmail-এই অনুরোধের ইমেইল আসবে।
4. **Ctrl+S** দিয়ে সেভ করুন।

**৩. setup চালান (একবার)**

1. ওপরের টুলবারে ফাংশনের তালিকা থেকে **setup** বেছে **▶ Run** চাপুন।
2. "Authorization required" এলে **Review permissions** চাপুন, আপনার অ্যাকাউন্ট বাছুন।
3. "Google hasn't verified this app" এলে **Advanced → Go to … (unsafe) → Allow** চাপুন। এটা আপনার নিজের স্ক্রিপ্ট, তাই নিরাপদ।
4. নিচে "Execution completed" আসবে, আর আপনার Gmail-এ **"backend ready"** ইমেইল আসবে।
5. এখন `ADMIN_PASS`-এর পাসওয়ার্ড মুছে আবার `'CHANGE-ME-123'` লিখে সেভ করুন। পাসওয়ার্ড Sheet-এ hash হয়ে আছে, কোডে আর দরকার নেই।

**৪. Web app হিসেবে প্রকাশ**

1. ডানে ওপরে **Deploy → New deployment**।
2. বাঁয়ের ⚙ চাকায় ক্লিক করে **Web app** বাছুন।
3. **Execute as: Me**, আর **Who has access: Anyone** দিন। দ্বিতীয়টি বাধ্যতামূলক, নাহলে অ্যাপ ডেটা পাবে না।
4. **Deploy** চাপুন, তারপর **Web app URL** কপি করুন। এটা `/exec` দিয়ে শেষ হবে।
5. পরীক্ষা: URL-টি ব্রাউজারে খুললে `{"ok":true,"app":"Lift Ride Test backend",...}` দেখাবে।

> পরে কোড বদলালে **Deploy → Manage deployments → ✏ (Edit) → Version: New version → Deploy** চাপুন। এতে URL একই থাকে। নতুন deployment বানালে URL বদলে যায়।

**৫. URL অ্যাপে বসান (সবার জন্য একবারে)**

1. GitHub repo → `www` → `config.js` → ✏ পেন্সিল। (`config.js` না থাকলে আগে অংশ **ক১** করুন।)
2. `cloudUrl: ""`-এর দুই উদ্ধৃতির মাঝে URL পেস্ট করুন। যেমন `window.LRM_CONFIG = { cloudUrl: "https://script.google.com/macros/s/AKfy.../exec" };`
3. **Commit changes** চাপুন। নতুন APK ও PC সংস্করণ নিজে তৈরি হবে।

এরপর অ্যাপ খুললেই প্রথমে **Sign in** পাতা আসবে, আর URL কেউ বদলাতে পারবে না।

---

## গ. PC ও মোবাইল ওয়েব অ্যাপ (PWA)

**GitHub Pages (বিনামূল্যে):**

1. প্যাকেজের `pages.yml` ফাইলটি repo-তে `.github/workflows/pages.yml` হিসেবে রাখুন। দুই উপায়:
    - **Add file → Create new file**, নাম লিখুন `.github/workflows/pages.yml`, তারপর লেখা পেস্ট করুন।
    - অথবা **Actions → New workflow → set up a workflow yourself**।
2. **Settings → Pages → Build and deployment → Source: GitHub Actions** বাছুন।
3. ⚠ **GitHub Free প্ল্যানে Pages শুধু public repo-তে চলে।** আপনার repo এখন private, তাই দুটি পথ:
    - **Settings → General → নিচে Danger Zone → Change visibility → Public** করুন। কোডে কোনো পাসওয়ার্ড বা ডেটা নেই। Cloud URL দেখা গেলেও login ছাড়া কিছু পাওয়া যায় না।
    - অথবা repo private রেখে **Netlify Drop** (নিচে) ব্যবহার করুন।
4. **Actions → Deploy web app (GitHub Pages) → Run workflow** চাপুন। সবুজ হলে ঠিকানা হবে: `https://saiful44711.github.io/Lift-Ride-Test/`

**Netlify Drop (repo private রাখতে চাইলে):** app.netlify.com/drop → অ্যাকাউন্টে sign in → প্যাকেজের `LiftRideTest-web.zip` খুলে `www` ফোল্ডারটি টেনে ফেলুন। একটি `https://…netlify.app` ঠিকানা পাবেন। আপডেটের সময় আবার টেনে ফেলতে হবে।

**PC-তে ইনস্টল:** Chrome বা Edge-এ ঠিকানাটি খুলুন। ঠিকানার ঘরের ডানে **Install** আইকন চাপুন, অথবা ⋮ → **Cast, save and share → Install page as app**। Start menu ও desktop-এ "Lift Ride Test" চলে আসবে।

**মোবাইলে PWA:** Chrome-এ ঠিকানা খুলে ⋮ → **Add to Home screen → Install** চাপুন। দ্রুত দেখার জন্য ভালো, মাঠের মাপের জন্য APK।

**PWABuilder (ঐচ্ছিক):** pwabuilder.com → ঠিকানা দিন → **Package for stores**। Windows (MSIX) বা Android প্যাকেজ বানাতে পারে। PWABuilder-এর Android প্যাকেজও ব্রাউজারের sensor ব্যবহার করে, তাই native 200 Hz পাবেন না।

---

## ঘ. প্রতিদিনের ব্যবহার

**ইউজার (সাইটে, APK):**

1. অ্যাপ খুলে **Request access** চাপুন, ঘরগুলো পূরণ করে **Send request** দিন।
2. অনুমোদনের ইমেইল এলে ID ও পাসওয়ার্ড দিয়ে **Sign in** করুন। একবার sign in করলে ৩০ দিন পর্যন্ত অফলাইনেও চলে।
3. মাপুন। Results-এ **PDF**, **CSV**, **Reading file** ও **Send to admin** বোতাম আছে।
4. History-তে প্রতিটি রেকর্ডের পাশে **Send** বোতাম আছে। পাঠানো হলে লেখা আসে "☁ Sent", নেট না থাকলে "☁ Queued"।

**আপনি (admin, PC):**

1. ইমেইল এলে PC অ্যাপের **Admin → Access requests** অংশে যান, **Approve** বা **Reject** চাপুন। অ্যাপ খোলা থাকলে **Desktop alerts** চালু করলে PC-তে নোটিফিকেশনও আসবে।
2. **Team records** অংশে খোঁজা, ইউজার ও দিক দিয়ে ছাঁকা যায়। **Open** চাপলে পুরো ISO বিশ্লেষণ, ১০টি চার্ট, PDF ও CSV পাবেন। Height সংশোধন করে আবার হিসাবও করা যায়।
3. **Summary CSV** দিয়ে ছাঁকা তালিকা Excel-এ নেওয়া যায়।
4. **Users** অংশে ইউজার যোগ, পাসওয়ার্ড reset ও Disable করা যায়। Disable করলে সাথে সাথে তার login বন্ধ হয়।

**নিরাপত্তা ও সীমা (সোজাসুজি):**

- পাসওয়ার্ড salt দেওয়া, ৩০০ ধাপের SHA-256 hash হিসেবে রাখা হয়, plain text নয়। Apps Script-এ bcrypt নেই, তাই ইউজারদের আলাদা পাসওয়ার্ড দিতে বলুন।
- ৫ বার ভুল পাসওয়ার্ড দিলে ১০ মিনিট login বন্ধ থাকে। Token ৩০ দিন চলে।
- `Records` ও `Users` শিটের **কলাম বদলাবেন না**। সারি পড়া ঠিক আছে।
- সাধারণ Gmail থেকে দিনে প্রায় ১০০টি ইমেইল যায়। একেকটি রেকর্ড সর্বোচ্চ প্রায় ৬ মিনিটের।
- কাল্পনিক (DEMO) ডেটা কখনো আসল ক্লাউডে যায় না।

---

## ০. v2.0.0-এ কী বদলেছে (আপডেট সারাংশ)

| # | বদল | কেন |
|---|---|---|
| 1 | অ্যাপের পুরো UI, PDF রিপোর্ট, সতর্কবার্তা, গাইড **ইংরেজিতে** | আপনার অনুরোধ |
| 2 | ত্বরণ/মন্দন/jerk: **10 Hz, 2-pole Butterworth** low-pass; jerk = **0.5 s running least-squares ঢাল** | ISO 18738 Table 1, 5.2, 5.3 (v1-এ আমি 2 Hz ধরেছিলাম, সেটা standard-এর সাথে মেলে না) |
| 3 | কম্পন: **ISO weighted** সংকেত (Wd: X,Y; Wk: Z), **zero-crossing peak-to-peak** (Annex A): Max ও **A95**, সাথে 0-peak | ISO 18738 4.3, 5.4 (v1-এ ১ সেকেন্ডের টুকরো ধরেছিলাম) |
| 4 | **Boundary 0–3**: B1/B2 = যাত্রা শুরুর ০.৫ m পরে / থামার ০.৫ m আগে (উচ্চতা থেকে) | ISO 18738 5.1 |
| 5 | Z কম্পন **constant ও non-constant acceleration region**-এ ভাগ (Annex B: ঢাল > 0.3 m/s³, ±0.5 s) | ISO 18738 5.4.3, Annex B |
| 6 | **Max ও A95 acceleration/deceleration**, **Max ও V95 speed** | ISO 18738 5.2, 5.5 |
| 7 | রিপোর্ট ফর্ম: Building, Lift ID, From/To floor, Persons, car fan/alarm, phone placement, Measured by, Organisation, Instrument ID, last check | ISO 18738 6.1–6.5 |
| 8 | **UP ও DOWN দুটোই মাপা হয়েছে কি না** ট্র্যাক করে | ISO 18738 6.4 |
| 9 | **Sensor self-check** (10 s): sampling rate, gravity (0 Hz), noise, resolution, weighted noise floor | ISO 18738 4.6.3 (0 Hz যাচাই) |
| 10 | **FFT spectrum** + শীর্ষ কম্পাঙ্ক, **roller guide / sheave ঘূর্ণন কম্পাঙ্ক** (f = v/πD) ও মিল, **hoistway-এ বড় bump-এর অবস্থান (m)** | EVA-625 ধারণা (spectrum, distance history, roller guide diagnosis) |
| 11 | **Accelerometer-only মোড শক্ত করা**: 10 Hz সংকেতের integration, drift সূচক ও আনুমানিক height-ভুল সতর্কতা, জানা উচ্চতায় scale | আপনার অনুরোধ (বেশিরভাগ ফোনে barometer নেই) |
| 12 | Stop-বোতাম ছোঁয়ার ঝাঁকুনি এড়াতে রেকর্ডিংয়ের শেষ ০.৫ s বাদ | ফোন হাতে ছোঁয়া ধরা পড়ে |

---

## ১. এই প্যাকেজে কী আছে

| ফাইল/ফোল্ডার | কী |
|---|---|
| `www/` | অ্যাপ (HTML/CSS/JS): স্ক্রিন, signal processing (`core.js`), chart, PDF |
| `native/` | Java plugin: দ্রুত accelerometer (200 Hz পর্যন্ত) ও barometer |
| `.github/workflows/build-apk.yml` | GitHub-এ APK বানানোর workflow (v1-এর মতোই, বদলায়নি) |
| `scripts/` | build-এর সহায়ক script |
| `tests/` | স্বয়ংক্রিয় পরীক্ষা: `core.test.js` (signal processing), `e2e.js` (পুরো অ্যাপ) |
| `docs/ANALYSIS-ISO18738-EVA625-বাংলা.md` | দুটি ডকুমেন্টের বিশ্লেষণ ও অ্যাপের সাথে তুলনা |

---

## ২. অ্যাপ কী মাপে (ISO 18738:2003 অনুযায়ী)

| ফলাফল | পদ্ধতি | ISO ধারা |
|---|---|---|
| Max/A95 acceleration, deceleration | z-অক্ষ, 10 Hz low-pass; A95 = max speed-এর 5%→95% অংশে ৯৫ শতাংশ-মান | 5.2 |
| Max jerk | 10 Hz ত্বরণের 0.5 s least-squares ঢাল | 5.3 |
| Max ও V95 speed | 10 Hz ত্বরণের integration; V95 = ৯৫% গতি + 1 s থেকে ৯৫% গতি − 1 s | 5.5 |
| X, Y কম্পন (Max ও A95 pk-pk, mg) | weighted (Wd), B1–B2-এর মধ্যে | 5.4.2 |
| Z কম্পন, constant region (Max ও A95) | weighted (Wk), Annex B | 5.4.3 |
| Z কম্পন, non-constant region (Max) | weighted (Wk), Annex B | 5.4.3 |
| Sound (LAeq, max dB(A)) | **মাপা হয় না** (ফোনের mic Type 2 নয়) | 5.6 |

অতিরিক্ত (ISO 18738-এর অংশ নয়): ISO 2631-1 weighted rms ও আরামের স্কেল, 1/3-অক্টেভ বর্ণালি বনাম **ISO 2631-1 সমান-আরাম রেখা**, FFT, bump অবস্থান, roller guide diagnostics।

### ⚠ গুরুত্বপূর্ণ কথা (সোজাসুজি)
- **ISO 18738 কোনো গ্রহণযোগ্য/অগ্রহণযোগ্য সীমা বা "comparison curve" দেয় না** (Scope: "does not specify acceptable or unacceptable ride quality")। তাই অ্যাপের সীমাগুলো (acceleration 1.0, jerk 1.5, A95 উল্লম্ব 20 mg, অনুভূমিক 15 mg) **সম্পাদনযোগ্য রেফারেন্স মান**, standard-এর শর্ত নয়। আপনার প্রজেক্ট/গ্রাহকের স্পেসিফিকেশন বসান (আরও → Reference limits)। বর্ণালির সবুজ/কমলা রেখা ISO 2631-1 আরামের রেখা।
- v1-এ আমি "ISO 18738-1 / 8100-34" নাম ও 2 Hz filter ধরেছিলাম। আপনার পাঠানো আসল standard (2003) পড়ে দেখলাম সেটা ঠিক ছিল না; v2 ঠিক করেছে।
- আপনার PDF **2003 সংস্করণ**। পরে এটি ISO 18738-1:2012 হয়ে এখন ISO 8100-34:2021 দ্বারা প্রতিস্থাপিত। নতুন সংস্করণে খুঁটিনাটি বদলাতে পারে; আমি সেগুলো পড়িনি, তাই যাচাই করা নেই।

---

## ২ক. Barometer না থাকলে (Realme 8 ইত্যাদি)

- ISO 18738 নিজেই speed/height বের করে **ত্বরণের integration** দিয়ে (5.5.1) — তাই accelerometer-ই যথেষ্ট; barometer ঐচ্ছিক উন্নতি।
- অ্যাপ ধরে নেয় লিফট শুরুর আগে ও শেষে স্থির ছিল (zero-velocity সংশোধন)। তাই **শুরুতে ৩ সেকেন্ড স্থির, শেষে থামার পর অন্তত ১ সেকেন্ড স্থির** থাকা জরুরি।
- Drift বড় হলে অ্যাপ সতর্ক করে ও আনুমানিক height-ভুল (± m) দেখায়। **জানা ভ্রমণ উচ্চতা** দিলে speed ও height সেই উচ্চতায় scale হয়।
- সিমুলেশনে (barometer ছাড়া, ১২টি এলোমেলো লিফট, ২০–৫২ m, noise বিভিন্ন): height-ভুল সর্বোচ্চ **0.31 m**, গড় **0.08 m**; speed-ভুল সর্বোচ্চ **1.3%**। এটা সিমুলেশন; আসল লিফটে বেশি হতে পারে।

---

## ৩. দ্রুত দেখা (ব্রাউজার demo)

`LiftRideTest-demo.html` Chrome/Edge-এ খুলুন। কাল্পনিক ডেটা দিয়ে **Start → Results → PDF/CSV** সব দেখা যাবে (লেবেল করা: DEMO)। More → Data source থেকে demo গতি বাড়ানো যায়।

---

## ৪. APK বানানো — GitHub-এ ধাপে ধাপে (কম্পিউটারে Android Studio লাগবে না)

### ধাপ ১: repository তৈরি
1. <https://github.com> খুলে লগইন করুন।
2. উপরে ডানে **＋** চিহ্নে ক্লিক → **New repository**।
3. **Repository name** ঘরে লিখুন `lift-ride-meter`।
4. **Private** বেছে নিন (নিজের কাছে রাখতে চাইলে)। → নিচে সবুজ **Create repository**।

### ধাপ ২: ফাইল আপলোড
1. zip ফাইলটি কম্পিউটারে **Extract** করুন।
2. নতুন repository-র পাতায় **uploading an existing file** লিংকে ক্লিক করুন (না দেখলে: **Add file → Upload files**)।
3. extract করা ফোল্ডারের **ভেতরের সব ফাইল ও ফোল্ডার** (`www`, `native`, `scripts`, `tests`, `package.json`, `capacitor.config.json`, `README.md` …) সিলেক্ট করে পাতায় **ড্র্যাগ করে ছাড়ুন**।
    - ⚠ ফোল্ডারের **ভেতরের** জিনিস আপলোড করুন, বাইরের ফোল্ডারটি নয়। নাহলে GitHub-এ `www` একটি সাব-ফোল্ডারের ভেতরে চলে যাবে ও build ব্যর্থ হবে।
4. লুকানো (dot) ফাইলগুলো ড্র্যাগে না এলে **হাতে বানান** (পরের ধাপ ৩)।
5. নিচে **Commit changes** চাপুন।

### ধাপ ৩: লুকানো ফাইল হাতে বানানো (দরকার হলে)
**Add file → Create new file** ক্লিক করে:

| নামের ঘরে লিখুন | ভেতরে পেস্ট করুন |
|---|---|
| `.github/workflows/build-apk.yml` (`/` টাইপ করলেই ফোল্ডার হয়ে যায়) | আলাদা পাঠানো `build-apk.yml` ফাইলের পুরো লেখা |
| `.java-version` | শুধু `21` |
| `.gitignore` | `node_modules/` ও `android/` (দুই লাইনে) |

প্রতিটির পর **Commit changes**।

### ধাপ ৪: build চালানো
1. উপরের **Actions** ট্যাবে যান। (প্রথমবার “I understand my workflows, go ahead and enable them” দেখালে সেটি চাপুন।)
2. বাঁ পাশে **Build APK** বেছে নিন → ডানে **Run workflow** → সবুজ **Run workflow** বোতাম।
    - workflow ফাইল আপলোডের সময়ই নিজে থেকে একটি build শুরু হতে পারে; তখন নতুন করে চালাতে হয় না।
3. চলমান রানে ক্লিক করুন। প্রতিটি ধাপের পাশে ✓ আসবে। সাধারণত **৮–১৫ মিনিট** লাগে।
4. শেষ হলে পাতার নিচে **Artifacts** অংশে **`LiftRideTest-debug-apk`** ক্লিক করে নামান।
5. ব্যর্থ হলে ধাপের নামের পাশে লাল ✗ থাকবে। ওই ধাপ খুলে **লাল `Error` লাইন** পড়ুন (প্রতিটি ধাপ নিজে কারণ লিখে দেয়), তারপর নিচের **সমস্যা-সমাধান সারণি** দেখুন।

### ধাপ ৫: ফোনে ইনস্টল
1. নামানো zip ফোনে নিয়ে (Drive/USB/WhatsApp) extract করুন → `LiftRideTest-debug.apk`।
2. APK-তে ট্যাপ করুন। “অজানা উৎস থেকে ইনস্টল”-এর অনুমতি চাইলে **Settings → অনুমতি** দিন।
3. Play Protect সতর্ক করলে **Install anyway / তবুও ইনস্টল করুন**।
4. অ্যাপ খুলুন। **মাপুন** ট্যাবে Sensor অবস্থায় `নেটিভ sensor` ও `✓ Accelerometer` দেখাবে।

---

## ৫. লিফটে কীভাবে মাপবেন (ISO 18738 6.2–6.4)

1. ফোন **কার-ফ্লোরের মাঝামাঝি (১০০ mm-এর মধ্যে) সমতলভাবে** রাখুন, পর্দা উপরে, উপরের দিক দরজার দিকে। ফ্লোরের সাধারণ আচ্ছাদনের ওপরেই রাখুন; নরম জিনিসের ওপর নয়। হাতে ধরবেন না।
2. Measure ট্যাবে Building, Lift ID, From/To floor দিন। “ISO 18738 conditions” খুলে car fan/AC বন্ধ, alarm/chime বন্ধ, phone placement ঠিক কি না টিক দিন (টিক না দিলে রিপোর্টে “Not confirmed” লেখা হয়)।
3. **Start** চাপুন, **দরজা বন্ধ হওয়ার আগেই**, এবং **৩ সেকেন্ড একদম স্থির** থাকুন (বিপ হলে calibration শেষ)।
4. লিফট চালান (টার্মিনাল থেকে টার্মিনাল)। দরজা খোলার পর গাড়ি স্থির হলে **১ সেকেন্ড অপেক্ষা** করে **Stop & analyse** চাপুন।
5. গাড়িতে সর্বোচ্চ দুজন, দুজনেই স্থির ও নিঃশব্দ; ফোনের ১৫০ mm-এর মধ্যে পা নয়।
6. **অন্তত একটি UP ও একটি DOWN** যাত্রা মাপুন। Results-এ দেখাবে কয়টি UP/DOWN সংরক্ষিত।
7. মাপার আগে একবার **More → Run 10 s sensor check** চালিয়ে নিন (ফোন সমতলে স্থির)।

### Results ট্যাবে
- KPI কার্ড; **ISO ride-quality টেবিল** (X, Y, Z-constant, Z-non-constant: Max/A95/0-pk); **Performance টেবিল** (speed, acceleration, deceleration: Max ও A95/V95, jerk); রেফারেন্স সীমার সাথে তুলনা; Diagnostics (FFT শীর্ষ, roller guide মিল, বড় কম্পনের অবস্থান); ১০টি লেখচিত্র।
- **PDF রিপোর্ট** (ইংরেজি, ৪ পাতা, ISO 18738 ধারা 6.5-এর ক্রমে) ও **CSV** (weighted সংকেত ও region চিহ্নসহ)।
- উচ্চতা পরে জানলে “Correct the height and recalculate”।

### Diagnostics ব্যবহার (EVA-র ধারণা)
- More → Analysis settings-এ **roller guide ব্যাস (mm)** ও **sheave ব্যাস (mm)** দিন। অ্যাপ f = v/(π·D) হিসাব করে FFT-তে দাগ দেয়; কাছাকাছি শীর্ষ থাকলে “Possible match” লেখে (অর্থাৎ ওই অংশ সন্দেহজনক; নিশ্চিত রায় নয়)।
- “Largest vibration events”-এ বড় কম্পনের সময় ও start floor থেকে দূরত্ব দেখায় (±০.৫ m মতো), যাতে rail joint খুঁজে পাওয়া যায়।

---

## ৬. আপনার ফোন (Realme 8)

- Realme 8-এ barometer নেই (GSMArena/GSMChoice) → অ্যাপ নিজে শনাক্ত করে accelerometer-only মোডে চলে।
- ফোনের sensor noise-এর কারণে weighted কম্পনের noise floor প্রায় ৫–১০ mg হতে পারে (আপনার ফোনে **Sensor check** চালিয়ে দেখুন)। A95 সীমা ১৫–২০ mg হলে মাপ noise-এর খুব কাছে; অ্যাপ তখন সতর্ক করে।

---

## ৭. নির্ভুলতা ও সীমাবদ্ধতা

**সিমুলেশন পরীক্ষার ফল** (36 m, 2.5 m/s, 1.0 m/s², 1.2 m/s³; ফোন বাঁকা, sensor-এ bias/noise):

| মাপ | ভুল |
|---|---|
| Height (barometer সহ / ছাড়া / উচ্চতা দিয়ে) | ≈ 0.03–0.1 m / 0.07 m / 0.03 m |
| Max speed, V95 | < 1% |
| Max acceleration/deceleration (10 Hz) | ≈ +4–5% (10 Hz-এ কম্পনও ঢোকে; standard-এর নিয়মই এটা) |
| Max jerk | ≈ +4–5% |
| বেশি noise (0.05 m/s²) sensor-এ acceleration | ≈ +10% পর্যন্ত বেশি (noise 10 Hz ব্যান্ডে থাকে) |
| EVA-র মতো FFT: 8 Hz শীর্ষ, roller guide 5.2 Hz | ঠিক ধরা পড়ে |

- ⚠ সবই **কম্পিউটারে সিমুলেশন**। আসল ফোন/লিফটে যাচাই হয়নি।
- ফোনের MEMS sensor ক্যালিব্রেটেড মাপযন্ত্র নয়; ISO 18738 4.6 অনুযায়ী traceable calibration (8 Hz shaker ইত্যাদি) ফোনে সম্ভব নয়। অ্যাপ শুধু **0 Hz (gravity), noise, resolution, rate** যাচাই করে। তাই ফল **screening/তুলনা/ট্রাবলশুটিং**-এর জন্য, সনদ বা চুক্তির বিরোধ মেটানোর জন্য নয়।
- Sound মাপা হয় না।
- কম্পাঙ্ক-সীমা: 200 Hz sampling-এ ≈ 80 Hz, 100 Hz sampling-এ ≈ 40 Hz।

### EVA-625-এর সাথে ফোনের পার্থক্য (সংক্ষেপে)
| | EVA-625 | ফোন |
|---|---|---|
| Sensor | piezoresistive, DC–400 Hz | MEMS, noise বেশি |
| Resolution | 0.6 mg (13-bit, ±1.5 g) | সাধারণত ≥ ২–১০ mg (noise-সহ) |
| Sampling | 256/512 SPS, 80/160 Hz anti-alias | 50–200 Hz, anti-alias অজানা |
| Sound | Type 2, dB(A) | নেই |
| Calibration | traceable | নেই |

---

## ৮. সেটিংস (More ট্যাব)

- **Theme / Data source / DEMO speed**
- **Instrument and report details:** Measured by, Organisation, Instrument ID; **Sensor check**।
- **Reference limits:** acceleration, deceleration, jerk, A95 vertical/horizontal, ISO 2631-1 curve।
- **Analysis settings:** low-pass (ডিফল্ট **10 Hz = ISO**; noisy ফোনে 2–4 Hz দিলে মসৃণ, তবে ISO মান নয়), barometer τ, barometer চালু/বন্ধ, roller/sheave ব্যাস।

---

## ৯. (ঐচ্ছিক) Signed release APK

Debug APK সবসময় কাজ করে। Play Store বা নিজস্ব স্থায়ী signing চাইলে:
1. GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**।
2. চারটি secret যোগ করুন: `KEYSTORE_BASE64` (keystore ফাইলের base64), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`।
3. আবার **Run workflow** চালান → Artifacts-এ `LiftRideTest-release-apk` আসবে।
4. signing ব্যর্থ হলেও debug APK ঠিকই পাবেন (warning আসবে)।

---

## ১০. পুরোনো সংস্করণ থেকে আপডেট

repo আগে থেকে থাকলে নতুন repo বানাতে হবে না। অংশ **ক১**-এর ধাপগুলো করুন। নতুন ফাইল যোগ হবে আর পুরোনো ফাইল বদলে যাবে। শেষে Actions-এ নতুন build নিজে চলবে।

---

## ১১. সমস্যা-সমাধান সারণি

> ✅ চিহ্ন দেওয়া সারিগুলো **আপনার আসল build ও ফোনে ঘটা** সমস্যা। বাকিগুলো আগাম অনুমান। নতুন লাল Error এলে লাইনটি পাঠান।

| লক্ষণ | সম্ভাব্য কারণ | সমাধান |
|---|---|---|
| ✅ Actions ট্যাবে "Get started with GitHub Actions", কোনো build নেই | `.github` ফোল্ডার আপলোড হয়নি, কারণ ডট-দিয়ে-শুরু লুকানো ফোল্ডার ড্র্যাগ-আপলোডে বাদ পড়ে | **set up a workflow yourself** চাপুন, নাম `build-apk.yml` দিন, লেখা পেস্ট করে Commit |
| ✅ ধাপ ২: `নেই: .java-version` | একই কারণ: লুকানো ফাইল বাদ পড়েছে | **Add file → Create new file**, নাম `.java-version`, ভেতরে `21` |
| ✅ Sensor check "Keep the phone flat…"-এ আটকে থাকে | v2.0.0-এ native `start()` উত্তর না দিলে অপেক্ষা চলতেই থাকত | v2.0.1 থেকে ঠিক: সময়সীমা আছে, ধাপের নাম দেখায়, দরকারে WebView sensor-এ চলে যায় |
| ✅ Pages: `Found 0 artifact(s)` / `No artifacts named "github-pages"` | `pages.yml`-এ ফাইল তোলা ও প্রকাশ একই job-এ ছিল | v2.1.1 থেকে দুই job (`build`, তারপর `deploy`) এবং `actions: read` অনুমতি। নতুন `pages.yml` দিয়ে বদলান |
| ✅ PMT-র সঙ্গে তুলনায় X ও Y উল্টো, বা 4 m/s-এ এক অক্ষ PMT-র চেয়ে অনেক বেশি | v2.2.0 পর্যন্ত X নেওয়া হতো ফোনের ছোট দিক থেকে, যা উপরের দিক দরজার দিকে রাখলে আসলে পাশাপাশি | v2.2.1 থেকে ঠিক। Measure-এ **Phone top edge points to** ঠিক বাছুন, আর PMT সেন্সরের X-তীরও দরজার দিকে রাখুন |
| ✅ PMT-র "Jerk Zone Max Pk/Pk" অ্যাপের চেয়ে বেশি | চলা শুরুর আগের brake-খোলার ঝাঁকুনি অ্যাপ কোনো অঞ্চলে গুনত না | v2.2.1 থেকে চলা শুরুর ১ s আগে ও থামার ১ s পরে jerk zone-এ ধরা হয় |
| 4 m/s-এ Z বা পাশাপাশি কম্পন PMT-র চেয়ে ৪০–৬০ % বেশি (সামনে-পিছনে মেলে) | ফোন আর PMT মেঝের আলাদা জায়গায়, বা হালকা ফোন মেঝের আবরণে দোলে | ফোন PMT-র একদম পাশে, কভার ছাড়া, শক্ত মেঝেতে রাখুন; একবার double-sided tape দিয়ে আটকে মাপুন |
| ফোনে "Update available" আসে না | Signing key secrets নেই, তাই Release প্রকাশ হয়নি (Actions সারাংশে ⚠), অথবা অ্যাপটি পুরোনো debug APK | অংশ ক২-এর ধাপ ২ ও ৩। Releases পাতায় সর্বশেষ APK আছে কি না দেখুন। More → **Check for updates** চাপলে কারণ লেখা আসে |
| ধাপ 14b: `Release প্রকাশ ব্যর্থ` / `403` | Workflow-এর token-এর লেখার অনুমতি নেই | **Settings → Actions → General → Workflow permissions → Read and write → Save**, তারপর আবার চালান |
| আপডেট ইনস্টলে "App not installed" | ফোনের অ্যাপ অন্য চাবিতে sign করা (পুরোনো debug APK) | একবার uninstall করে Releases-এর APK বসান। এরপর আর হবে না |
| Sound card নেই / "Sound not recorded" | মাইক্রোফোনের অনুমতি দেওয়া হয়নি, বা "Record sound level" বন্ধ | Android **Settings → Apps → Lift Ride Test → Permissions → Microphone → Allow**। Measure-এ টিক দিন |
| শব্দের মান অস্বাভাবিক (খুব কম বা বেশি) | ক্যালিব্রেশন হয়নি (ডিফল্ট offset আনুমানিক) | More → Sound level → meter-এর মান দিয়ে **Calibrate** |
| Source finder: "No clear pattern" | Lift data নেই, বা একটিমাত্র রান | Lift data পূরণ করুন, Up ও Down রান নিয়ে **Compare** করুন |
| চার্টে মাউসের চাকা ঘোরালে জুম হয় না | ইচ্ছাকৃত: সাধারণ চাকা পাতা স্ক্রল করে | **Ctrl + চাকা** দিয়ে জুম, অথবা টেনে বাক্স জুম, বা ＋ বোতাম |
| ✅ `.github/workflows`-এর ভেতরে বাড়তি `www` ফোল্ডার | আপলোডের সময় `workflows` পাতায় ছিলেন। GitHub ফাইল রাখে যে ফোল্ডারের পাতায় আছেন সেখানে | ওই ফোল্ডারে ডানের **… → Delete directory → Commit**। আপলোডের আগে ঠিকানায় শুধু `github.com/Saiful44711/Lift-Ride-Test` আছে কি না দেখুন |
| ✅ `www` ফোল্ডারে `config.js` নেই | repo-তে এখনো আগের সংস্করণ আছে, নতুন প্যাকেজ আপলোড হয়নি | অংশ **ক১**: zip-এর ভেতরের সবকিছু repo-র মূল পাতায় **Upload files** দিয়ে তুলুন |
| ✅ পাশাপাশি রাখা দুই ফোনের ফল পুরো মেলে না | রান আলাদা (UP বনাম DOWN, আলাদা সময়)। একটি ফোনে barometer নেই বলে উচ্চতা/গতিতে drift। sensor noise আলাদা। Max p-p একটি স্পাইকেই বদলায় | দুই ফোন একসঙ্গে Start করে একই রান মাপুন। barometer নেই এমন ফোনে আসল Travel height বসান। তুলনা করুন A95 মান দিয়ে, Max দিয়ে নয় |
| ✅ Vibration গ্রাফের শুরুতে বড় spike (±250 mg), বাকি গ্রাফ চ্যাপ্টা | Start চাপার ঝাঁকুনি বা ফোনের প্রথম কয়েকটি sample ফিল্টারের মাধ্যমে still window-তে ছড়িয়ে পড়ত। এতে noise floor-ও বেশি দেখাত | v2.1.1 থেকে ঠিক: প্রথম 0.5 s ফিল্টারের আগে স্থির মানে রাখা হয় |
| ✅ GitHub-এ ফাইলের লেখা মোছা যায় না | ফাইল দেখার পাতা (`/blob/`), সম্পাদনার পাতা নয় | ✏ পেন্সিল চাপুন, অথবা **Add file → Upload files** দিয়ে একই নামের ফাইল দিন |
| Cloud: "The URL did not return data… /exec… Anyone" | Web app-এর অ্যাক্সেস "Anyone" নয়, বা URL `/dev` বা ভুল | Deploy → Manage deployments → ✏ → Who has access: **Anyone**; URL `/exec` দিয়ে শেষ |
| Cloud: "Backend not set up: run setup()" | setup চালানো হয়নি | Apps Script-এ **setup → Run** |
| setup: "Edit ADMIN_USER / ADMIN_PASS…" | নমুনা পাসওয়ার্ড বদলানো হয়নি | ওপরের তিনটি লাইন বদলে আবার Run |
| Cloud: "No connection to the server" | ইন্টারনেট নেই, বা URL ভুল টাইপ | নেট দেখুন। `config.js`-এর URL ব্রাউজারে খুলে `{"ok":true}` আসে কি না দেখুন |
| অনুরোধের ইমেইল আসে না | Gmail-এর দৈনিক সীমা, বা Spam ফোল্ডার, বা setup-এ Allow দেওয়া হয়নি | Spam দেখুন। Admin ট্যাবে অনুরোধ তবুও দেখা যায়। setup আবার Run করে Allow দিন |
| "Please sign in again" | Token-এর ৩০ দিন শেষ, বা admin অ্যাকাউন্ট বন্ধ করেছে | আবার sign in করুন। বন্ধ হলে admin-কে বলুন |
| "A request with this ID is already waiting" | আগেই অনুরোধ পাঠানো হয়েছে | Admin-এর অনুমোদনের অপেক্ষা করুন |
| Pages: 404 বা workflow-এ "Get Pages site failed" | Pages চালু নয়, অথবা repo private | Settings → Pages → Source: **GitHub Actions**; Free প্ল্যানে repo public, নাহলে Netlify Drop |
| PC-তে Install বোতাম আসে না | `http://` ঠিকানা বা ফাইল থেকে খোলা হয়েছে | শুধু `https://` (Pages বা Netlify) ঠিকানায় Install আসে |
| PWA-তে নতুন সংস্করণ আসে না | পুরনো ফাইল cache-এ আছে | অ্যাপ একবার বন্ধ করে আবার খুলুন, অথবা Ctrl+Shift+R |
| Actions-এ **Build APK** দেখা যায় না | workflow ফাইল ভুল জায়গায় | ফাইলের পথ ঠিক `.github/workflows/build-apk.yml` কি না দেখুন (ধাপ ৩) |
| ধাপ ২: `নেই: www/index.html` | ফোল্ডারের **ভেতরের** জিনিসের বদলে বাইরের ফোল্ডার আপলোড হয়েছে | repository-র মূল পাতায় `www`, `native` সরাসরি থাকতে হবে; ভুল হলে ফাইলগুলো মুছে ঠিকভাবে আবার আপলোড করুন |
| ধাপ ২: `নেই: .java-version` | dot-ফাইল আপলোড হয়নি | ধাপ ৩ অনুযায়ী হাতে বানান |
| ধাপ ৩/৪: Node/Java সংস্করণ ত্রুটি | `package.json`-এর `engines` বা `.java-version` বদলে গেছে | `engines.node` = `22.x`, `.java-version` = `21` (Capacitor 8-এর প্রয়োজন) |
| ধাপ ৫: `E404`/`ETARGET`/`ERESOLVE` (`@capacitor/...`) | কোনো প্যাকেজের ঘোষিত সংস্করণ নেই | `package.json`-এ চারটি `@capacitor/*` সংস্করণ একই major (`^8.0.0`) রাখুন; না মিললে `^8` বদলে `latest` লিখে চেষ্টা করুন |
| ধাপ ৬: `cap add android` ব্যর্থ | Node পুরনো, বা প্যাকেজ অসম্পূর্ণ | ধাপ ৫-এর লগ দেখুন; Node 22+ লাগে |
| ধাপ ৭: `native/... নেই` বা `registerPlugin নেই` | `native/` ফোল্ডার আপলোড হয়নি | `native` ফোল্ডারে দুটি `.java` ফাইল আছে কি না দেখুন |
| ধাপ ৯-এ `platforms/android-NN নেই` সতর্কতা | runner-এ ওই platform নেই | script নিজে `sdkmanager` দিয়ে ইনস্টলের চেষ্টা করে; তবু ব্যর্থ হলে লগ পাঠান |
| ধাপ ১০: `SDK location not found` | SDK পথ পাওয়া যায়নি | ধাপ ৯-এর লগে SDK ফোল্ডার ছাপা আছে কি না দেখুন; `android/local.properties` তৈরি হয় |
| ধাপ ১০: `invalid source release: 21` | Gradle পুরনো Java-য় চলছে | `.java-version` = `21` ও ধাপ ৪ সফল কি না দেখুন |
| ধাপ ১০: `Minimum supported Gradle version` | Capacitor ও Gradle মিলছে না | `android` ফোল্ডার আপলোড করে থাকলে মুছে দিন (ঠিক করে নিজে বানায়) |
| ধাপ ১০: Java compile error `LiftSensorPlugin` | plugin কোড ও Capacitor সংস্করণের অমিল | পুরো লাল লাইন পাঠান; সাধারণত এক লাইনের ঠিক |
| APK ইনস্টল হয় না / ব্লক | অজানা উৎসের অনুমতি, Play Protect | Settings-এ অনুমতি দিন; “Install anyway” |
| অ্যাপে `LiftSensor plugin not found` | ধাপ ৭ ব্যর্থ/ছাড়া পড়েছে | ধাপ ৭ সবুজ কি না দেখুন; আবার Run workflow |
| অ্যাপ খুলে সাদা পর্দা | `www` ফাইল অসম্পূর্ণ | `www/index.html`, `www/js/`, `www/css/` সব আছে কি না দেখুন |
| `– Barometer (not needed)` | ফোনে barometer নেই (Realme 8-এ স্বাভাবিক) | accelerometer-only মোড; জানা উচ্চতা দিন |
| Sample rate 50 Hz-এর নিচে | ব্যাটারি সেভার/পাওয়ার-সেভিং | সেভার বন্ধ করুন; অ্যাপকে “Unrestricted battery” দিন |
| “No lift motion was detected” | ফোন লিফটের সাথে নড়েনি বা ত্বরণ খুব কম | ফোন মেঝেতে সমতলে রাখুন; আবার মাপুন |
| “The phone was not still during the first 3 seconds” | calibration-এর সময় নড়াচড়া | ৩ সেকেন্ড একদম স্থির থাকুন |
| Height ভুল (অনেক কম/বেশি) | থামার পর অপেক্ষা কম, বা ফোন নড়েছে | থামার পর ২ সেকেন্ড অপেক্ষা; জানা উচ্চতা দিয়ে “আবার হিসাব” |
| PDF/CSV-এর শেয়ার মেনু আসে না | Share/Filesystem plugin নেই | ধাপ ৫ (npm install) সফল কি না দেখুন; ব্রাউজার-demo-তে সরাসরি ডাউনলোড হয় |

---
| “Large sensor offset drift …” | ফোনের offset/ঝোঁক যাত্রার সময় বদলেছে বা শেষে ভালো স্থির ছিল না | ফোন ফ্লোরে শক্ত করে রাখুন; থামার পর ১–২ s স্থির; জানা উচ্চতা দিয়ে “Recalculate” |
| “Vertical vibration is close to the phone sensor noise” | মাপা কম্পন ফোনের noise floor-এর কাছাকাছি | More → Sensor check চালান; মান শুধু ইঙ্গিত; ক্যালিব্রেটেড যন্ত্রে মিলিয়ে নিন |
| Sensor check-এ ⚠ Sampling rate | ফোন 95 Hz-এর কম দিচ্ছে | ব্যাটারি সেভার বন্ধ, অ্যাপে “Unrestricted battery” |
| “Not enough still time after the lift stopped” | থামার পরই Stop চাপা হয়েছে | থামার পর অন্তত ১ s অপেক্ষা (শেষ ০.৫ s বাদ যায়) |
| “No clear constant-acceleration section” | যাত্রা ছোট (≈ ২–৩ m) বা ধীর | লম্বা যাত্রা মাপুন; ছোট যাত্রায় boundary স্বয়ংক্রিয় শিথিল হয় |
| Results-এ “UP 1, DOWN 0 …” | ISO 6.4: দুই দিকই লাগে | উল্টো দিকের যাত্রাও মাপুন (Building + Lift ID একই রাখুন) |
| Roller guide “Possible match” আসে না | ব্যাস ভুল / শীর্ষ দুর্বল | ব্যাস (mm) মিলিয়ে নিন; steady-speed অংশ কম হলে FFT হয় না |

| PMT CSV খুললে কলাম ভুল ধরে বা “No table of numbers” | PMT export-এর ধাঁচ আলাদা | কলাম বাছাইয়ের ঘরে হাতে সঠিক কলাম দিন, unit মিলিয়ে নিন; তবু না হলে ফাইলটি পাঠান |
| PMT তুলনায় Y ও Z অনেক বেশি আসে | ফোনের বসানো, নিচে নরম আবরণ বা আলাদা জায়গা | দুই যন্ত্র পাশাপাশি, একই দিকে, টেপ দিয়ে আটকে আবার মাপুন |
| “The phone moved or tilted” সতর্কতা | রেকর্ডের সময় ফোন সরেছে | টেপ বা non-slip mat দিয়ে আটকে আবার মাপুন; X/Y মান ধরবেন না |
| দরজা পরীক্ষায় “No door movement was found” | দরজা বীপের আগে চলেছে, বা খুব শান্ত | বীপের পর দরজা চালান; শব্দ রেকর্ড চালু রাখুন |
| Building report-এ A95 X/Y “-” | রেকর্ডটি v2.3.0-এর আগের | নতুন রান করলে ভরবে |

---

## ১২. যা যাচাই করা হয়েছে ও যা হয়নি

**যাচাই হয়েছে (আমার কম্পিউটারে):**

- **v2.3.0:** `tests/core.test.js`-এ নতুন ৪ গুচ্ছ (ফোন কাত, দরজা পরীক্ষা, PMT পড়া ও মেলানো, প্যারামিটার সূত্র) এবং `tests/e2e-v23.js`: worker ও জমা-ফলাফল, লম্বা রেকর্ডে পর্দা না আটকানো, ৩ লক্ষ বিন্দুতে একক শিখর আঁকা, দরজা পরীক্ষা, আগে/পরে ও ভবন PDF, PMT তুলনা, সংরক্ষিত লিফট, নড়া সতর্কতা, প্যারামিটার তালিকা, v2.2 → v2.3 ডাটাবেস মাইগ্রেশন। পুরোনো e2e সবই আবার পাস। **যাচাই হয়নি:** (ক) PMT-র আসল CSV export (ধাঁচ জানা ছিল না, কৃত্রিম ফাইলে পরীক্ষা), (খ) দরজা পরীক্ষা আসল লিফটের দরজায়, (গ) নড়া-সতর্কতার সীমা (১০° ও ৩°) আসল লিফটে, (ঘ) APK ফোনে।
- **v2.2.1:** আপনার পাঠানো আসল ৪টি CSV PMT-র ৫টি PDF-এর সঙ্গে মিলিয়ে দেখা হয়েছে। নতুন পরীক্ষা: দরজার দিকে / পাশের দেয়ালের দিকে X-Y, শুরুর আগের ঝাঁকুনি jerk zone-এ, + ও o চিহ্নের অবস্থান, Apply ISO filter বোতাম। সব পুরোনো পরীক্ষাও পাস। PC ও মোবাইল, light ও dark screenshot আর PDF-এর curve পাতা চোখে দেখা হয়েছে। নতুন action সংস্করণগুলো (Node 24) আসল GitHub-এ এখনো চালানো হয়নি।

- `tests/core.test.js`: ISO 2631-1 weighting (published dB মানের সাথে), 10 Hz filter (−3 dB at 10 Hz), Annex A (sine → pk-pk = 2A), 0.5 s LSQ ঢাল, boundary 0.5 m, Annex B region, সিমুলেটেড লিফট (barometer সহ/ছাড়া, উপরে/নিচে, noise, ১২টি এলোমেলো লিফট), bump সময়/অবস্থান, roller guide কম্পাঙ্ক, ঝাঁকানো ফোন, লিফট না চললে ত্রুটি, sensor check — সব পাস।
- `tests/e2e.js`: Chromium-এ পুরো অ্যাপ (ইংরেজি UI যাচাই, রেকর্ডিং, ISO টেবিল, ১০টি চার্ট, PDF ৪ পাতা, CSV, UP/DOWN ট্র্যাকিং, sensor check, সীমা বদল, উচ্চতা সংশোধন, light/dark, মোবাইল/ডেস্কটপ screenshot) — সব পাস; PDF-এর পাতাগুলো ছবি করে চোখে দেখা হয়েছে।
- Workflow YAML পার্স হয়েছে (১৫ ধাপ), v1 থেকে অপরিবর্তিত।

- `tests/backend.test.js`: আসল `Code.gs` চালানো হয়েছে Google service-এর অনুকরণে (Sheets, Drive, Mail, Cache)। এতে ৮০টির মতো চেক পাস, যেমন:
    - login, ভুল পাসওয়ার্ড ও lock-out।
    - অনুরোধ, অনুমোদন ও প্রত্যাখ্যান, এবং ইমেইল।
    - ভূমিকা (user কেবল নিজের রেকর্ড পায়), জাল বা মেয়াদোত্তীর্ণ token প্রত্যাখ্যান, বন্ধ অ্যাকাউন্ট সাথে সাথে বন্ধ।
    - একই রেকর্ড দুবার না ঢোকা, ভুল ডেটা প্রত্যাখ্যান, gzip ফাইল ফেরত পড়া, মুছা।
- `tests/e2e-cloud.js`: ব্রাউজারে পুরো ক্লাউড প্রবাহ পাস। এর মধ্যে:
    - Request access, pending অবস্থায় login বাধা, admin badge ও Approve।
    - Send এবং অফলাইনে Queued।
    - Admin-এর Open, PDF ও CSV, ইউজার ব্যবস্থাপনা।
    - Reading file export ও import।
    - `config.js` দিয়ে URL লক।
    - PWA-র manifest ও service worker।
    - আসল `fetch` পথ দিয়ে নকল Apps Script URL-এ পরীক্ষা।
- Screenshot দেখা হয়েছে: sign in ও request (মোবাইল dark), Admin (ডেস্কটপ light ও dark, মোবাইল)। `pages.yml` পার্স হয়েছে (৫ ধাপ)।

- **v2.2:** `tests/e2e-v22.js`-এ ৪০টির মতো চেক পাস। এর মধ্যে আছে:
    - DEMO শব্দ ও চার অংশ, সীমা-সেট Reference/Manual, % Limit, স্থির রেল-জোড় খুঁজে পাওয়া।
    - চার্টে ক্লিক-readout (সময়, মান, অবস্থান, গতি, ধাপ), সব চার্টে একই cursor, ＋/←/⟲, টেনে বাক্স-জুম, Ctrl+চাকা, হাতে Y-scale, ±(সীমা÷2) রেখা, Unfiltered, Stacked।
    - নকল মাইক্রোফোনে ক্যালিব্রেশন, PDF ৫ পাতা, দুই রানের Compare (৫ m পরপর জোড় Up ও Down দুই দিকে)।
    - PC-তে Update bar ও Later, ফোনের Release-খোঁজা (নকল GitHub উত্তর), একই সংস্করণে bar না আসা।
- Source finder-এর নিয়ম Node-এ সিমুলেশনে পরীক্ষা: রেল-জোড় ছাড়া রানে ভুল "rail joint" আসেনি, জোড় থাকলে ৮টির মধ্যে ৭টিতে 4.95–5.05 m পাওয়া গেছে।
- `inject-native.sh` নকল android ফোল্ডারে চালানো (আইকন, splash, RECORD_AUDIO)। workflow-এর 7b ধাপ ও pages-এর 2b ধাপ নকল ফাইলে চালানো। YAML পার্স হয়েছে।
- Screenshot দেখা হয়েছে: চার্ট (ডেস্কটপ light ও dark, মোবাইল dark), source finder, PDF-এর পাতাগুলো, Android আইকন।

**যাচাই করা যায়নি:**

- **v2.2:** আসল APK-তে মাইক্রোফোন (Capacitor WebView অনুমতি চাওয়া), আসল ফোনের শব্দের মাত্রা, Release signing ও `gh release` আসল GitHub-এ, ফোনে ডাউনলোড ও Install প্রবাহ, আসল লিফটে source finder-এর নির্ভুলতা, নতুন আইকন ও splash আসল Android-এ কেমন দেখায়।

- **আসল Google-এ deploy**: Apps Script-এর অনুমতি, Gmail পাঠানো, Drive-এ লেখা, আসল URL-এ CORS বা redirect, আর Google-এর দৈনিক সীমা। প্রথমবার চালিয়ে কোনো ত্রুটি এলে বার্তাটি পাঠান।
- APK-এর WebView থেকে `script.google.com`-এ আসল অনুরোধ।
- GitHub Pages deploy এবং Windows-এ PWA ইনস্টল।
- আসল **Gradle compile ও APK build** (এখানে Android SDK/ইন্টারনেট নেই)। প্রথম build-এ ত্রুটি এলে লাল Error লাইন পাঠান।
- **আসল ফোনের sensor ও আসল লিফট**; ফোনের noise floor আপনার ফোনে Sensor check থেকে জানা যাবে।
- `@capacitor/share`/`filesystem` `^8`-এর উপস্থিতি (npm এখান থেকে ধরা যায়নি)।
- ISO 18738-এর **পরবর্তী সংস্করণ (2012, ISO 8100-34:2021)**-এর পার্থক্য।
- Annex A/B-এর কিছু ব্যাখ্যা: standard-এ B0/B3 দরজা-সংকেতের ওপর ভিত্তি করে (ফোন দরজা দেখতে পায় না); অ্যাপে B0 = calibration-এর পর, B3 = রেকর্ডিংয়ের শেষ। A95 acceleration-এর “প্রথম অর্ধেক” যাত্রার মাঝামাঝি ধরা হয়েছে। এগুলো আমার ব্যাখ্যা।

---

## ১৩. ডেভেলপার তথ্য

- Capacitor 8 (Node 22+, JDK 21, compileSdk/AGP/Gradle প্রজেক্ট নিজে ঠিক করে; workflow-এ SDK/build-tools সংস্করণ হাতে বসানো নেই)।
- পরীক্ষা চালানো: `node tests/core.test.js` (signal processing), `node tests/backend.test.js` (ক্লাউড সার্ভার)।
- ক্লাউড নিয়ম এক জায়গায়: `www/js/cloudlogic.js`। এটা ব্রাউজারের demo সার্ভার ও Apps Script দুটোই ব্যবহার করে। `backend/Code.gs` তৈরি হয় `node scripts/build-backend.js` দিয়ে (`cloudlogic.js` + `backend/gas.js`)। `Code.gs` হাতে সম্পাদনা করবেন না।
- ক্লাউড পরীক্ষা: `NODE_PATH=<playwright-এর পথ> node tests/e2e-cloud.js` (সার্ভার চালু থাকতে হবে)। পুরো অ্যাপের পরীক্ষা: `python3 -m http.server 8123 --directory www` চালিয়ে `NODE_PATH=<playwright-এর পথ> node tests/e2e.js`।
- `www/js/core.js` ব্রাউজার ও Node-এ একই কোড; সব হিসাব এখানে।
- `native/LiftSensorPlugin.java` সংকেত পাঠায় `batch` ইভেন্টে: `{t, ax, ay, az, pt, p}`।
- অ্যাপে backend/login নেই; সব ডেটা ফোনেই (IndexedDB)। তাই backend URL-এর সেটিং এখানে প্রযোজ্য নয়।

---

**Design & Developed by Md. Saiful Islam**
