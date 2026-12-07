# منصتي الذكية — شرح المشروع

منصة ذكاء اصطناعي عربية (مصرية) شغالة على الويب كتطبيق PWA. الواجهة ملفات ثابتة، والذكاء الاصطناعي كله على السيرفر، والبيانات على Supabase.

## المعمارية
- **الواجهة:** `public/` (HTML + JS عادي بدون framework). الملف الرئيسي `public/index.html`، والكود في `public/app.js`, `auth.js`, `agent.js`, `voice.js`, `chats2.js`, `prefs.js`, `reply-actions.js`, `screens.js`, `nav.js`, `chat-task.js`.
- **السيرفر:** Vercel Functions في `api/` (ESM). كل ملف في `api/` مسار API.
- **قاعدة البيانات:** Supabase (Postgres + Auth + RLS). المشروع: `giulbepopzghtzvqaudt`.
- **الاستضافة:** Vercel، فرع `main` هو اللي بينشر تلقائيًا. أي commit على `main` = نشر.

## مسارات API
| المسار | الوظيفة |
| --- | --- |
| `POST /api/chat` | المحادثة (رد عادي أو streaming) + بحث + مكتبة معرفة |
| `POST /api/reply` | إعادة صياغة/تبسيط/تفصيل/تلخيص إجابة موجودة |
| `POST /api/agent` | الوكيل الذكي: `action=plan` ثم `action=step` |
| `POST /api/kb` | المكتبة: `ping`, `search`, `list` (عامة) و`add`, `ingest`, `stats`, `delete` (بمفتاح إدارة) |
| `POST /api/image` | إنشاء صورة |
| `POST /api/extract` | استخراج نص من PDF/Word |
| `GET /api/tts?t=...` | تحويل نص لمقطع صوتي MP3 |
| `GET /api/usage` | استهلاك صاحب التوكن اليومي |
| `GET /api/version` | إثبات النسخة المنشورة (sha/deployment) |
| `GET|POST /api/delete-account` | حذف الحساب (بتوكن المستخدم) |

## الحدود (كلها في `api/_lib.js`)
- مستخدم مسجّل: 250 طلب/يوم لكل حساب (محادثة + وكيل + صورة على نفس العدّاد)، محسوبة في `usage_user_daily` بمفتاح `auth.uid()`.
- ضيف: 10 طلبات/يوم لكل جهاز، و40 لكل IP كحد أمان.
- قاطع عام للمنصة: 800 طلب/يوم. لو العدّاد المشترك وقع، كل instance بيسمح بـ50 طلب بس وبيسجلها في اللوج، وبعدها بيقفل.
- أي طلب مش قادرين نعدّه = 503 (مش بنخلي الاستهلاك مفتوح).
- حد المعرفة (KB): 200 طلب/يوم.
- التحديث اليومي الساعة 00:00 UTC (2 صباحًا بتوقيت القاهرة).

## Project Builder
- الجداول: `builder_projects`, `builder_files`, `builder_runs` (RLS مفعّل على التلاتة، كل مستخدم بيشوف صفوفه بس).
- كل نداء بيتنفذ بتوكن المستخدم نفسه، والمفتاح الخدمي مش مستخدم في مسارات الـbuilder.
- بيانات اللوحة الداخلية (مهام/نشاط) متخزنة في `builder_files` تحت مجلد `.builder/` ومخفية عن المستخدم.

## متغيرات البيئة على السيرفر (مش في الريبو)
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY` (أو `SUPABASE_SERVICE_ROLE_KEY`), `KB_ADMIN_KEY`, `CF_ACCOUNT_ID`, `CF_API_TOKEN`, ومفاتيح الموديلات. وكل حدود الاستهلاك قابلة للتعديل بـ`LIMIT_USER`, `LIMIT_GUEST`, `LIMIT_GLOBAL`, `LIMIT_KB`, `LIMIT_GLOBAL_FALLBACK`.

**ممنوع** تحط أي مفتاح سري في `public/` أو في الريبو. اللي في الواجهة هو رابط Supabase والمفتاح العام (publishable) بس، وده مقصود.

## قاعدة البيانات
- RLS مفعّل على كل الجداول. `user_data` كل سياساتها `auth.uid() = user_id`.
- العدّادات: `usage_user_daily` (لكل مستخدم)، `usage_daily` (للضيوف والقاطع العام)، `usage_project_daily`.
- المكتبة: `kb_docs` و`kb_chunks`.
- الدوال المهمة: `bump_user`, `bump_usage`, `bump_global`, `my_usage`, `kb_search`, `kb_stats`.

## التشغيل محليًا
`npm install` ثم `npx vercel dev` (مش `node server.js`؛ مفيش سيرفر Node مستقل في النسخة الحالية).

## حدود معروفة
- الخطة المجانية على Supabase **مفيهاش نسخ احتياطي تلقائي**.
- النماذج مجانية ولها سقف يومي؛ لو خلص، الرد بيقف لحد ما يتجدد.
- المنهج المدمج فيه الصف الأول والثاني الثانوي بمساراته؛ الصف الثالث لسه «مواد المسار» بدون تفصيل.
