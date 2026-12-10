# سجل القرارات — Nawy To Do

صيغة القرار: **السياق ← القرار ← البدائل المرفوضة ← الحالة**. لا يُعدَّل قديم؛ يُضاف قرار جديد يشير إليه.

> **هذا السجل مغلق عند D-040.** القرارات الجديدة ملفات في [`decisions/`](decisions/README.md) بالقالب الرسمي (الحالة/السياق/القرار/البدائل/النتائج/الدليل).

## D-001 — مستودع مستقل بمكدّس حديث (2026-10-27) · مُعتمد

**السياق:** تطبيق `nawy.app` الحالي vanilla JS ويبقى كما هو. المنتجات الأخرى (Today، Notes، Focus) مبنية بـ React/TS/Vite/Dexie.
**القرار:** Nawy To Do مستودع جديد نظيف: Vite + React + TypeScript صارم + Dexie + Vitest (وPlaywright لاحقًا). لا كود منقول من التطبيق القديم.
**مرفوض:** تحويل `nawy.app` الحالي (يخالف قاعدة «تغييرات تدريجية لا إعادة كتابة» هناك).

## D-002 — لا تذكيرات وهو مغلق (2026-10-27) · مُعتمد

**القرار:** لا نعرض أي وعد بتذكير لا نستطيع الوفاء به. تذكيرات الـ PWA تعمل فقط وهو مفتوح أو حسب النظام؛ أي ميزة تذكير تُبنى لاحقًا بصياغة صادقة. (مأخوذ من قرار Nawy Today D-002.)

## D-003 — الاسم والعبارة (2026-10-27) · مُعتمد

**القرار:** «ناوي تو دو» / Nawy To Do، العبارة «ناوي تعمل إيه؟»، المهمة تُسمّى «نية». ناوي هو المظلة، ومعه Today وNotes وFocus. الرابط المخطط: `nawy.to/do`.

## D-004 — فصل الطبقات بقواعد lint (2026-10-27) · مُعتمد

`core ← data ← features ← ui ← app` بـ `no-restricted-imports`، مع اختبار `tests/layers.test.ts` كشبكة أمان.

## D-005 — الوقت يُمرَّر ولا يُقرأ (2026-10-27) · مُعتمد

`core` و`data` لا يستدعيان `new Date()` ولا `Date.now()` (قاعدة lint). التواريخ المدنية نصوص `YYYY-MM-DD` بلا منطقة زمنية. وعند الحاجة لحساب تواريخ يُبنى `core/time` بقرار جديد.

## D-006 — tombstones ودمج على مستوى السجل (2026-10-27) · مُعتمد

**القرار:** الحذف يستبدل السجل بـ tombstone بلا محتوى. الدمج: الأحدث `updatedAt` يفوز؛ عند التعادل يفوز tombstone؛ ثم ترتيب ثابت لا يعتمد على ترتيب المعاملات. `updatedAt` يزيد دائمًا بدقة (`nextUpdatedAt`).

## D-007 — لا lockfile بعد (2026-10-27) · مؤقت

**السياق:** المستودع أُنشئ من بيئة بلا وصول لـ npm registry، فلم يُولَّد `package-lock.json`.
**القرار:** CI يستخدم `npm install` مؤقتًا. **شرط المراجعة:** أول commit للـ lockfile، ثم التحويل إلى `npm ci`.

## D-008 — إصدار المخطط وصيغة الملف (2026-10-27) · مُعتمد

تغيير المخطط = `db.version(n)` جديد (لا تعديل لقديم) + اختبار ترحيل. ملف التصدير بصيغة `nawy-do` برقم إصدار؛ الأحدث يُرفض، والأقدم يُرقّى خطوة بخطوة، والاستيراد يتحقق قبل الكتابة ثم **يدمج** ولا يستبدل. حد لعدد السجلات. tombstones تُنظَّف فقط بعد 90 يومًا (`data/purge.ts`).
**مؤجل:** لقطات احتياطية قبل الترحيل — تُبنى مع أول إصدار v2.

## D-009 — النطاق (2026-10-27) · مُعتمد

**القرار:** `do.nawy.app` (نطاق فرعي أنشأه صاحب المشروع). ملف `public/CNAME` يحمل النطاق. يحتاج: سجل DNS من نوع CNAME إلى `inawy.github.io`، وتفعيل Pages (Source = GitHub Actions) وإدخال النطاق المخصص في إعدادات المستودع. `nawy.to/do` يُوجَّه لاحقًا إلى هذا النطاق من `nawy.to/public/links.json`.

## D-010 — سلوك القائمة الأول (2026-10-27) · مُعتمد

النية الجديدة تظهر في الأعلى. المنجزة في قسم مطوي «المنجزة (n)» أسفل القائمة. الحذف يكتب tombstone ويعرض «تراجع» 7 ثوانٍ؛ التراجع يعيد السجل بـ `updatedAt` أحدث من tombstone فيفوز في الدمج. ساعة النظام تُقرأ في `app/clock.ts` فقط.

## D-011 — تفاصيل النية والتواريخ (2026-10-27) · مُعتمد

**القرار:** لكل نية `notes` و`due` (تاريخ مدني `YYYY-MM-DD` بلا منطقة زمنية). التواريخ تُحسب بأعداد صحيحة في `core/model/civil.ts` بلا `Date` ولا `Intl`. «اليوم» يُمرَّر من `app/clock.ts` (منطقة الجهاز). التسميات: النهارده/بكرة/امبارح ثم «5 نوفمبر» بأرقام لاتينية (تنسيق عربي كامل مؤجل).
**قواعد التعديل:** عنوان فارغ أو تاريخ غير صالح يُتجاهل (تبقى القيمة القديمة)؛ مسح الملاحظات أو التاريخ يحذف الحقل. التحقق من التاريخ يرفض ما لا وجود له في التقويم (30 فبراير).
**عرض «مجدولة»:** النوايا المفتوحة التي لها تاريخ، مقسّمة: متأخرة / النهارده / قادمة، بترتيب التاريخ.
**لا تذكيرات** (D-002): التاريخ للعرض فقط.

## D-012 — PWA بـ vite-plugin-pwa وتحديث بموافقة (2026-10-27) · مُعتمد

**السياق:** يلزم عمل بلا إنترنت وتثبيت. الـ precache يحتاج قائمة ملفات مُجزَّأة بالـ hash من البناء، فكتابة service worker يدويًا أخطر. نفس الإضافة مستخدمة في ناوي نوت وفوكس وnawy.to.
**القرار:** `vite-plugin-pwa` (`generateSW`) بـ `registerType: 'prompt'`: النسخة الجديدة تنتظر ضغطة «حدّث» ولا تعيد تحميل الصفحة تحت ورقة تعديل مفتوحة. التسجيل في `src/main.tsx` بعد أول رسم. المسارات نسبية (`./`).
**أيقونات:** مولّدة محليًا (علامة صح على أزرق الهوية)، أصلية لهذا المنتج.
**بانتظار تحقق:** العمل بلا إنترنت على نسخة مبنية في متصفح حقيقي (e2e) — لم يُختبر بعد.

## D-013 — الخطوات داخل سجل النية (2026-10-27) · مُعتمد

**القرار:** `steps: [{id, title, done}]` حقل اختياري داخل `Task` (حد 50 خطوة، 500 حرف للعنوان). يُحرَّر في ورقة التفاصيل ويُحفظ مع باقي الحقول؛ صف النية يعرض «خطوات 1/3».
**لماذا داخل السجل:** لا مخطط Dexie جديد، والـ tombstone يمسحها مع النية، والتراجع عن الحذف يعيدها، والتصدير يحملها.
**الثمن المقبول:** الدمج على مستوى السجل (D-006): تعديل نفس النية من تبويبين في نفس اللحظة يفوز فيه الأحدث بكل الخطوات، لا دمج بين خطوة وخطوة. نسخة أقدم من التطبيق تُسقط الحقل عند الاستيراد (parseTask يتجاهل المجهول).
**مرفوض:** جدول `steps` منفصل (مخطط v2 + ترحيل) قبل أن تظهر حاجة فعلية.
**لا إصدار جديد لصيغة الملف:** الحقل اختياري ولا يغيّر معنى القديم.

## D-014 — واجهة بأسلوب Google Tasks (2026-10-28) · مُعتمد

**السياق:** طلب صاحب المشروع واجهة بسيطة ومألوفة على نمط Google Tasks / Microsoft To Do.
**القرار:**

- **التخطيط:** شاشة عريضة (≥ 880px): قائمة جانبية (نواياي / المفضلة / مجدولة مع عدّاد) ومحتوى مركزي. الهاتف: شريط تنقل سفلي. عنصر `nav` واحد تحرّكه CSS.
- **الصف:** دائرة إنجاز، النص يفتح التفاصيل، نجمة في الطرف. السطر الثاني: أول سطر من الملاحظات ثم شارات التاريخ والخطوات.
- **التفاصيل:** ورقة سفلية على الهاتف، بطاقة في المنتصف على الشاشة العريضة. الحذف من داخل الورقة («حذف النية») مع «تراجع».
- **المفضلة:** عرض جديد (`starred` موجود في النموذج أصلًا، فلا تغيير بيانات).
- **الأيقونات:** SVG مضمّنة (مسارات Material-style) بلا حزمة أيقونات جديدة.
- **الفصل:** `ui/TasksScreen` دالة نقية من خصائصها، لا تعرف قاعدة البيانات؛ `app/App` يربطها بالـ hooks.
  **تحقق:** صور فعلية عبر حزمة esbuild محلية (فاتح/داكن، 390px و1200px، ورقة التفاصيل، حالة فارغة، تراجع). لم تُجرَّب على جهاز حقيقي.
  **مؤجل:** القوائم المتعددة، السحب لإعادة الترتيب، اختصارات الكيبورد.

## D-015 — وحدات بواجهة index.ts (2026-10-28) · مُعتمد

**السياق:** المشروع سينمو (قوائم، ترتيب، مزامنة لاحقًا). ملفات مسطّحة في `ui/` و`features/` تصعّب الفصل والاستبدال.
**القرار:** `ui/` مقسّمة إلى `primitives/ tasks/ details/ shell/ styles/` و`features/<ميزة>/`؛ كل وحدة لها `index.ts` وتُستخدم عبره فقط (قاعدة lint `no-restricted-imports` على `@/ui/*/*` و`@/features/*/*`). الـ CSS مقسّم حسب المنطقة مع tokens في ملف واحد. وصف كامل في `docs/ARCHITECTURE.md`.
**اختبارات:** `tests/lint-layers.test.ts` يشغّل ESLint على مقاطع كود ويؤكد أن كل قاعدة تفشل فعلًا حين تُخالف (طبقات، deep import، الساعة، الحذف الفعلي، `dangerouslySetInnerHTML`).
**لا تغيير سلوك:** نقل ملفات وتقسيم CSS فقط.

## D-016 — إعادة ترتيب النوايا (2026-10-28) · مُعتمد

**القرار:** السحب بمقبض (⋮⋮) في عرض «نواياي» فقط (يعرض كل النوايا المفتوحة فلا التباس في الموضع). لوحة المفاتيح: Alt+↑/↓ على المقبض، ويُعلَن الموضع الجديد في منطقة `aria-live`. Esc يلغي السحب.
**الخوارزمية (`core/model/order.ts`، نقية):** القائمة تُعرض بـ `sortOrder` تنازليًا؛ `planMove` تُرجع تغييرًا واحدًا (نقطة المنتصف بين الجارين) أو، إن ضاق الفراغ عن `MIN_GAP`، إعادة ترقيم كاملة بخطوة 1000. الدقة العشرية عند قيم بحجم الطابع الزمني (≈1.7e12) تسمح بنحو 2e-4، ولذلك `MIN_GAP = 0.01`. اختبار خاصية: 300 حركة عشوائية تطابق نموذج مصفوفة عادية؛ واختبار 200 حركة متتالية في نفس الفجوة.
**التخزين:** `data.saveOrder` تكتب كل التغييرات في معاملة واحدة وترفع `updatedAt`، فيدمج الترتيب مع غيره بقاعدة D-006 (الأحدث يفوز). تغيير ترتيب من جهازين يفوز فيه الأحدث لكل نية، وليس دمجًا لتسلسل كامل.
**الواجهة (`ui/sortable`، بلا مكتبة):** Pointer Events مع التقاط المؤشر، الصف المسحوب يتبع المؤشر بـ transform والقائمة تُعاد ترتيبها حيًا؛ تمرير تلقائي قرب حافة الشاشة؛ `touch-action: none` على المقبض فقط فلا يتعطل تمرير الصفحة؛ المقبض يظهر عند المرور بالماوس ودائمًا على اللمس.
**مرفوض:** مكتبة dnd (اعتماد جديد لا نستطيع معاينته هنا)، وترتيب في عرضَي «المفضلة» و«مجدولة» (الأول يخلط ترتيبًا جزئيًا بالكلي، والثاني مرتب بالتاريخ).
**لم يُتحقق:** السحب باللمس على جهاز حقيقي (جُرّب بالماوس في Chromium فقط). لا حركة انتقالية (FLIP) بين الصفوف بعد؛ التبديل فوري.

## D-017 — القوائم المتعددة ومخطط Dexie v2 (2026-10-28) · مُعتمد

**القرار:**

- **النموذج:** `TaskList {id, name, sortOrder, createdAt, updatedAt, deletedAt?}` (حد 50 قائمة، 100 حرف للاسم) و`Task.listId?`. **القائمة الرئيسية «نواياي» ضمنية بلا سجل**: نية بلا `listId` تنتمي إليها، فلا حاجة لإعادة كتابة أي سجل قديم.
- **القاعدة المركزية `listOf(task, lists)`:** القائمة الفعلية للنية هي `listId` _إن كانت تلك القائمة حية_، وإلا الرئيسية. ينتج عنها: حذف قائمة = tombstone للقائمة فقط، ونواياها تظهر في «نواياي» فورًا بلا فقد، والتراجع عن الحذف يعيدها إلى قائمتها تلقائيًا؛ وحذف قائمة من جهاز آخر لا يُخفي نوايا أبدًا.
- **المخطط:** `db.version(2)`: جدول `lists` وفهرس `tasks.listId`. إضافي بحت (لا ترحيل بيانات)، واختبار ترحيل حقيقي من قاعدة v1 (فتح فعلي ببيانات، التأكد من بقاء كل السجلات وعمل الفهرس الجديد).
- **نسخة أمان قبل الترقية:** `snapshotBeforeUpgrade` تقرأ القاعدة القديمة (بلا ترقية) وتحفظ ملفًا بصيغة ذلك الإصدار في قاعدة منفصلة (آخر 3)، قابلًا للاستعادة بـ `importBackup`. أفضل جهد، ولا يحجب الفتح أكثر من 3 ثوانٍ (`app/bootstrap.ts`). لا واجهة استعادة بعد.
- **ملف التصدير:** `SCHEMA_VERSION = 2` بحقل `lists`. ملف v1 يُرقّى بخطوة `MIGRATIONS[1]` (قائمة فارغة) وعليه اختبار. الاستيراد: القوائم أولًا ثم النوايا. ملف v2 في تطبيق أقدم يُرفض (`newer-version`).
- **الدمج:** `mergeRecord/mergeRecords` عامة لأي سجل له `id/updatedAt/deletedAt`؛ القوائم تدخلها بنفس القاعدة (D-006). `purge` ينظّف tombstones القوائم أيضًا.
- **الواجهة:** تنقل: نواياي / المفضلة / مجدولة ثم القوائم و«قائمة جديدة» (شريط سفلي قابل للتمرير أفقيًا على الهاتف). ورقة `ListSheet` للإنشاء وإعادة التسمية والحذف (تأكيد بخطوة إضافية يذكر ما سيحدث للنوايا). نقل نية لقائمة من ورقة تفاصيلها. إضافة نية داخل «المفضلة» تجعلها مميزة، وداخل «مجدولة» تجعلها مستحقة اليوم.
- **الترتيب بالسحب:** في «نواياي» وفي كل قائمة (تعرض كل نواياها المفتوحة).
  **مؤجل:** نقل مجموعة نوايا، واجهة لاستعادة نسخ الأمان.

## D-018 — السحب بمكتبة dnd-kit (2026-10-29) · مُعتمد

**السياق:** السحب في D-016 كان كودًا مكتوبًا يدويًا؛ طلب المالك مكتبة احترافية معتمدة بدل صيانة منطق لمس ولوحة مفاتيح بأنفسنا.

**القرار:**

- `@dnd-kit/core` و`sortable` و`utilities` و`modifiers` (الإصدارات المستقرة). تُستخدم **داخل `ui/sortable` فقط** عبر `SortableList`/`SortableItem`؛ لا يستورد أي موديول آخر المكتبة.
- القلب لم يتغير: `planMove` واختباراته كما هي (D-016)، والمكتبة تعطي فقط موضع الإفلات.
- مقبض السحب بمؤشر ولمس (تفعيل بعد 5 بكسل) ولوحة مفاتيح (مسافة، أسهم، مسافة، Esc) وتمرير تلقائي وإعلانات قارئ الشاشة بالعربية.
- اختبارات jsdom لا تستطيع محاكاة حركة dnd-kit (لا قياسات)، فتُختبر الحركة في e2e بفأرة حقيقية ولوحة مفاتيح؛ وjsdom يتأكد من وجود المقبض فقط.
- **غير مختبر:** لمس حقيقي على هاتف.

## D-019 — ترتيب القوائم يدويًا (2026-10-29) · مُعتمد

- من خيارات القائمة: «قدّم» و«أخّر» (زرّان، بلا سحب) لتبديل مكانها مع جارتها. أنسب للهاتف وللوصول بالكيبورد من سحب قائمة أفقية، ولا يحتاج مكتبة.
- القلب: `planListMove` تبدّل `sortOrder` بين القائمتين فيتغير سجلّان فقط (دمج السجلات يبقى سليمًا)، وعند تساوي القيمتين تُعاد ترقيم القائمة كلها.
- `saveListOrder` تكتب في معاملة واحدة وتتجاوز قائمة حُذفت في الأثناء.

## D-020 — شاشة «بياناتي»: تصدير واستيراد واسترجاع نسخ الأمان (2026-10-29) · مُعتمد

- **السياق:** البيانات على الجهاز فقط، ولم تكن هناك أي واجهة لتصديرها أو استيرادها؛ أي فقد للمتصفح يعني فقد كل شيء.
- **القرار:** زر «بياناتي» بجوار العنوان يفتح ورقة: تنزيل نسخة (`nawy-do-YYYY-MM-DD.json`)، استيراد من ملف، وقائمة نسخ الأمان (D-017) بزر استرجاع.
- **الأمان:** الاستيراد والاسترجاع **دمج** بقاعدة السجلات (D-006) ولا يحذفان شيئًا؛ الملف يُفحص كاملًا قبل أي كتابة فملف سيئ لا يغيّر شيئًا؛ ملف أكبر من 20 مليون حرف أو من تطبيق آخر أو من إصدار أحدث يُرفض برسالة عربية.
- **الطبقات:** `features/backup` (المنطق ونتيجة آخر عملية كنوع) و`ui/backup` (عرض فقط، يحوّل النتيجة إلى كلمات)، وتنزيل الملف في `app/files.ts` وحده.
- **غير مختبر:** منتقي الملفات والتنزيل على موبايل حقيقي (iOS PWA بالذات).

## D-021 — وضع التحديد: نقل وإنجاز مجموعة نوايا (2026-10-29) · مُعتمد

- زر «تحديد» بجوار العنوان يبدّل الصفوف إلى خانات اختيار (بدل الإنجاز والنجمة والسحب) ويستبدل مربع الكتابة بشريط: عدد المحدد، «نقل إلى…» (نواياي أو أي قائمة)، «إنجاز المحدد». التنقل بين العروض يلغي التحديد.
- كل عملية في معاملة Dexie واحدة (`moveTasksToList`، `completeTasksByIds`) تتخطى المحذوف والمجهول وتكرار المعرّفات، وتمر على `updateTask` فيبقى `updatedAt` والدمج سليمين.
- **مؤجل عمدًا:** حذف مجموعة (التراجع الحالي لعنصر واحد)، تحديد الكل.

## D-022 — البحث في النوايا (2026-10-29) · مُعتمد

- زر البحث بجوار العنوان يفتح خانة؛ البحث في **كل** النوايا الحية (كل القوائم، المنجزة أيضًا) وليس العرض الحالي فقط، وكل الكلمات مطلوبة بأي ترتيب في العنوان أو الملاحظات أو عناوين الخطوات. تغيير العرض أو إغلاق الخانة يعيد العرض العادي.
- `foldText` في القلب توحّد الإملاء العربي: حذف التشكيل والتطويل، أ إ آ ← ا، ى ← ي، ة ← ه، وحروف لاتينية صغيرة. بلا مكتبة، وبلا فهرس: عدد النوايا صغير والمسح الخطي لحظي.
- أثناء البحث لا سحب ولا نجمة مفلترة؛ والنتيجة الفارغة لها رسالتها. لا تظليل لموضع الكلمة (مؤجل).

## D-023 — سلامة البيانات بعد المراجعة المستقلة (A0) (2026-10-31) · مُعتمد

من [`REVIEWS.md`](REVIEWS.md) (مراجعة 1، الملاحظات 2 و3 و4):

- **تقييد الزمن عند الاستيراد:** `parseEnvelope({ now })` يسحب `updatedAt/deletedAt` الأبعد من «الآن + يوم» إلى هذا الحد (`clampFuture`). سبب: دمج السجل «الأحدث يفوز»؛ ملف بتاريخ 2100 كان سيفوز دائمًا ويجمّد السجل. يُطبَّق في الاستيراد والاسترجاع (يمرّان من `useBackup`).
- **استيراد ذرّي:** القوائم والنوايا في معاملة Dexie واحدة؛ إما يُدمج الملف كله أو لا شيء.
- **نسخة الأمان تحفظ كل الجداول** بأسمائها، فلا تفقد جدولًا يضيفه مخطط مستقبلي؛ وأُعيدت تسمية `migrate.ts` إلى `snapshot.ts` (لا ترحيل فيه). الاستثناء من منع الحذف الفعلي صار لـ `purge.ts` و`snapshot.ts`.
- **حماية التخزين:** `navigator.storage.persist()` عند الفتح، وحالته تظهر في «بياناتي» (محمي / قد يمسحه المتصفح مع نصيحة التثبيت والنسخ). المتصفح هو من يقرر؛ لا نعد بما لا نملكه.
- **لم يُعالَج:** حدث `blocked` عند الترقية: Dexie يغلق الاتصال القديم تلقائيًا عند `versionchange`؛ لم أجد حالة تستدعي معالجة إضافية ولم أخترع واحدة.

## D-024 — منافذ التخزين (قلب الاعتماد) (2026-10-31) · مُعتمد

من المراجعة المستقلة (الملاحظة 1: الطبقات اسمية).

- **المشكلة:** `features` كانت تستورد `NawyDoDb` (Dexie) ودوال `data` مباشرة، فالتخزين غير قابل للاستبدال، والـ hooks غير قابلة للاختبار بدونه، وقاعدة «لا حذف فعلي» تُتجاوز بنداء `db.tasks.clear()`.
- **القرار:** واجهات `TaskRepository` و`ListRepository` و`BackupRepository` في `core/ports`؛ محوّل Dexie واحد `createDexieRepositories(db)` في `data/repos.ts`؛ الـ hooks تأخذ الواجهة، و**`now` و`newId` مُحقنان**. `app` وحدها تعرف Dexie وتركّب الأجزاء. ESLint يمنع `features` من استيراد `@/data` كليًا.
- **الإثبات:** `tests/support/memory-repositories.ts` محوّل ذاكرة يعيد استخدام قواعد القلب، و`tests/features/hooks.test.tsx` يشغّل الـ hooks به بلا IndexedDB. أي استيراد جديد لـ Dexie من `features` يكسر اللينت.
- **ما لم يتغير:** دوال `data` نفسها (ومعاملات Dexie) كما هي واختباراتها؛ المحوّل غلاف رقيق فوقها.

## D-025 — قواعد العرض في القلب وتقسيم الشاشة وقيود لينت جديدة (2026-10-31) · مُعتمد

من المراجعة المستقلة (الملاحظتان 4b و5 و6):

- **`core/model/view.ts`:** `resolveSelection` (قائمة محذوفة ← الرئيسية، كانت مكررة في `App` وفي الشاشة)، و`canReorder` (كانت `canSort` داخل مكوّن)، و`newTaskDefaults` (كانت `optionsFor` في `app`). نقية ومختبرة.
- **`TasksScreen` 300 ← 141 سطرًا:** `TitleBar`، `InputBar` (الكتابة/البحث/التحديد)، `ListSheets` (إنشاء/خيارات القائمة وأخطاؤها)، `useScreenState` (الحالة العابرة)، و`types.ts`. السلوك لم يتغير؛ اختبارات التكامل نفسها تمر.
- **لينت:** `max-lines` = 220 على `src`؛ والحذف الفعلي (`.tasks/.lists/.snapshots.delete`، `bulkDelete`، `clear`، `Dexie.delete`) ممنوع في **كل** `src` (كان في `data` فقط) عدا `purge.ts` و`snapshot.ts`، بلا إنذار كاذب على `Set.delete` (اختبار).
- **مؤجل:** تراجع بمكدّس (يُبنى مع الإيماءات في المرحلة D لأنه الذي يحتاجه) وحد تغطية (يحتاج قفل التبعيات أولًا).

## D-026 — `inawy/design-system` مرجع ناوي تو دو الأعلى (2026-10-31) · مُعتمد

- **السياق:** طلب المالك أخذ نظام التصميم في الاعتبار في المعمارية. قُرئ المستودع كاملًا (المعايير، الستاك، الرموز، الأيقونات، الحوكمة، القالب).
- **القرار:** المنتج يلتزم به ما لم يُكتب انحراف مبرَّر. الجرد في `docs/DESIGN-SYSTEM-CONFORMANCE.md`: ما هو **مطابق** مثبت بالكود، و**الفجوات** (pnpm+قفل وNode 24 وتثبيت دقيق — A3؛ رموز `--nawy-*` وCairo وأيقونات Material **الأصلية** — B0؛ Tailwind — B؛ LTR — H)، و**الانحرافات** المعلنة (Zod: مدققات نقية مكافئة؛ بنية المجلدات: طبقاتنا أدق؛ TypeScript 6 مؤقتًا؛ سجل القرارات يُرحَّل للقالب الرسمي عند القرار التالي).
- **اعتراف بمخالفة قائمة:** أيقونات الواجهة الحالية مسارات كتبتها بيدي «على طريقة Material» وليست ملفات المصدر؛ هذا ما تمنعه قاعدة الأيقونات عندهم، ويُصحَّح في B0.
- **نتائج:** `AGENTS.md` يشير إلى المرجع وترتيب مصادر الحقيقة عنده؛ `docs/KNOWN-LIMITATIONS.md` جديد؛ الخارطة أُعيد ترتيبها (A3 وB0 قبل C).

## D-027 — pnpm 12 وNode 24 وقفل مولَّد في CI (2026-10-31) · مُعتمد (التنفيذ على مرحلتين)

- **السياق:** المرجع `inawy/design-system` يحدد Node 24 LTS وpnpm 12.x وlockfile محفوظًا وإصدارات مثبّتة بالضبط (ADR 0001، `TECHNOLOGY-STACK` §9). نحن على npm بلا قفل بسبب حجب npm في بيئة العمل.
- **القرار:** مرحلة 1 (هذا الـ PR): `packageManager: pnpm@12.7.0` و`engines.node >=24.15.0`، وCI على Node 24 مع `pnpm/action-setup`. في غياب `pnpm-lock.yaml` يحلّ CI التبعيات وينشر **القفل مع قائمة الإصدارات المحلولة** على الفرع `ci-lockfile`. مرحلة 2 (PR تالٍ): أضيف القفل للمستودع، وأثبّت كل الإصدارات بالضبط (بلا `^`) من القائمة المحلولة، ويتحول CI وpages إلى `--frozen-lockfile`، وأضيف Dependabot.
- **لماذا هكذا:** لا أستطيع تشغيل pnpm هنا ولا أريد اختراع أرقام إصدارات؛ الأرقام تأتي من حلّ فعلي.
- **غير مثبت:** وجود pnpm 12.7.0 فعليًا (مصدره وثيقة المرجع). إن فشل CI بسببه نعدّل الإصدار ونسجّل ذلك.

- **اكتشاف أثناء التنفيذ:** مع pnpm (تخطيط صارم) فشل البناء: `virtual:pwa-register` يستورد `workbox-window` وهو peer لـ `vite-plugin-pwa` لم نعلنه (npm كان «يرفعه» ضمنيًا — phantom dependency). أُضيف صراحة `workbox-window` (مطلوب لتسجيل الـ service worker، ترخيص MIT)، و`@types/node` ← 24 ليطابق Node 24.

- **المرحلة 2 (نُفذت):** القفل `pnpm-lock.yaml` مولَّد من CI فعليًا (pnpm 12.7.0 وNode 24.22.1 وقت التوليد) ومُودَع في المستودع؛ كل التبعيات **مثبّتة بالضبط** من القائمة المحلولة (بلا `^`/`~`)؛ CI وpages بـ `--frozen-lockfile`؛ Dependabot أسبوعي مجمّع. أُزيلت خطوة نشر القفل.
- **المحلول فعليًا:** React 19.3.1 · Vite 8.3.5 · Vitest 5.0.5 · Dexie 4.4.7 · Playwright 1.64.1 · TypeScript 6.0.3 (المرجع يوصي بـ 7.0.2: انحراف مؤقت معلن في `DESIGN-SYSTEM-CONFORMANCE.md`).

## D-028 — Design-system tokens and self-hosted Cairo

`nawy-tokens.css` is a verbatim copy of `inawy/design-system` `tokens/tokens.css` (excluded from Prettier). Product tokens (`--page`, `--ink`, …) in `tokens.css` alias `--nawy-*`; dark mode follows the OS via `prefers-color-scheme` (the design system itself uses `[data-theme="dark"]`), with brand/danger lightened in dark for contrast. Cairo is self-hosted as a subset variable WOFF (Arabic + Latin, OFL) and precached by the PWA; no CDN. WOFF2 deferred (no brotli locally).

## D-029 — Tailwind v4 (utilities only), module by module

Tailwind 4.3.3 via `@tailwindcss/vite`, as the design system prescribes. Only `theme` and `utilities` are imported (no preflight) so unmigrated screens are untouched; `@theme inline` maps utilities to the design-system tokens, so no raw colours in classes. Utilities live in a CSS layer and lose to unlayered legacy CSS, therefore a module's old rules are deleted in the same PR that migrates it. Migrated: `Chip`, `Button`, `IconButton` (sheets, title bar, more menu; their legacy rules deleted), `Field`, `TextInput`, `TextArea`, `Select`. Next: rows, nav, sheet frame.

## D-030 — Repeating tasks keep one record

`Task.repeat` (`daily` | `weekly` | `monthly`, needs `due`). Completing a repeating task does not create a "done" copy: its `due` moves to the first occurrence after both the old date and today (so a task missed for days does not return as a pile of overdue copies), its steps reset, and it stays open. One record means the record-level merge (D-006) stays valid, and two devices completing the same occurrence converge on the same date instead of duplicating it. Cost: no history of past occurrences. `completeTask` and the `complete`/`completeMany` ports now take `today` explicitly (the core never reads the clock, D-005). Envelope `schemaVersion` 3 (a new optional field; version 2 files still import, and an older app refuses a version-3 file rather than dropping `repeat`). Limitation: a monthly task on the 29th–31st stays on the shorter month's last day after it (the anchor day is not remembered).

## D-031 — Sort mode is a per-device preference, not data

Manual / by date / alphabetical applies to open tasks in the main list, a list and favourites (scheduled and today are always by date). It is stored in `localStorage` (guarded; the app works without it), never in the database or the backup file, so it cannot conflict in a merge and does not change the schema. Sorting is a stable, pure view over the manual order (`core/model/sorting.ts`); dragging is available in manual order only, because a drop position means nothing in a sorted list.

## D-032 — Due time is a civil time of day

`Task.dueTime` (`HH:MM`, 24 h, no time zone, needs `due`), like the date: «9:30 صباحًا where the user is». It is stored in the record (envelope `schemaVersion` 4; versions 2 and 3 still import), shown on the row, and used to order tasks within a day (all-day before timed). It does not by itself make a task overdue (the core has no clock, D-005) and it fires nothing: reminders are a separate decision, because without a server they can only run while the app is open or through limited browser mechanisms. Completing a repeating task keeps its time.

## D-033 — List colours are palette names

`TaskList.color` is one of eight names (`blue`, `green`, …), never a free colour: the values live in the design tokens (`--list-*`, built on the semantic colours), so a list colour follows the theme and an imported file cannot inject arbitrary CSS (`parseList` refuses anything outside the palette). Envelope `schemaVersion` 5 (versions 2–4 still import). The list repository's `rename` became `edit(id, patch)`: a name and a colour change in one write.

## D-034 — Drop on a list in the navigation by hit-testing, not a shared drag context

The drag context stays inside `SortableList` (D-018). While a row is dragged, `useDropTargets` follows the pointer, finds the navigation item under it (`[data-drop-list]`, via `elementsFromPoint`), lights it up and, on drop, calls `onDropOnList` instead of re-ordering. This avoids lifting the context to the whole screen (a much larger change to a library integration that works) and keeps the navigation free of the drag library. In the main list and in a list the vertical-axis/parent modifiers are off so the row can follow the pointer out of the list. Not covered: keyboard and screen-reader users cannot drop on the navigation; their ways to move a task are the list field in the details sheet and «تحديد» then move. No confirmation or undo toast yet: the task leaves the view and is in the target list.

## D-035 — More repeat kinds: workdays (Sunday–Thursday) and yearly

`Repeat` gains `workdays` and `yearly` (envelope v6; v2–v5 files import unchanged, a v6 file is refused by older builds as «newer»). `workdays` follows the Sunday–Thursday week of the Arabic-speaking users this app is for (weekend Friday–Saturday) — a regional default, not configurable yet; a configurable week start/weekend and arbitrary custom weekday sets are a later step if asked for. Like the others it keeps one record and moves `due` to the first occurrence after both the due date and today. `yearly` keeps the day and month; 29 February lands on the 28th in other years (the anchor is not remembered, as in monthly).

## D-036 — Steps nest one level, stored in the same list

A step may carry `level: 1` and then shows under the step before it (indent/lift buttons in the details sheet; envelope v7, older files import unchanged). One level only, like Google Tasks: deeper trees cost UI and merge complexity for little use, and steps stay inside the task record (D-013), so there is no new entity or sync path. A step cannot be indented if it is first or already has nested steps; lifting never loses data. Completing a parent does not complete its children (and the progress chip counts all steps). Steps reorder with up/down buttons (a parent moves with its nested steps; a nested step stays inside its parent) rather than drag: it is keyboard- and screen-reader-friendly and avoids drag-and-drop over a two-level list. A parent with nested steps can be folded in the sheet (view-only state, not saved). Not done: and real sub-tasks as separate records.

## D-037 — A rolling local copy, honest about what it protects

The app takes at most one automatic copy a day (3 s after start, only when there is data and it changed since the previous one), keeps the newest seven, and lists them in «بياناتي» beside the pre-upgrade copies, restorable with the same merge. They live in the same origin as the data, so they protect against a bad import, a bug or a wrong delete — **not** against the browser clearing the whole site; backup files (and the 14-day nudge) cover that. `daily` copies are pruned separately so they never push out `upgrade` copies. Cloud backup (phase G) stays deferred by decision.

## D-039 — Budgets the build enforces

CI fails when (a) the gzip size of the first-visit download passes its budget — JS 160 kB, CSS 8 kB, total 180 kB (today about 136 / 5.4 / 142; the 75 kB Cairo font is cached separately and not counted) — or (b) coverage of `core`, `data` and `features` falls below 93 % lines, 93 % functions, 87 % branches, 92 % statements (today 98 / 98 / 92 / 95). The UI layer is left out of coverage on purpose: the end-to-end tests exercise it. Limits are raised only with a written reason in this file, never to turn a red build green.

## D-040 — TypeScript 7 trial: it passes; we stay on 6 for now

TypeScript 7.0 (the native compiler; package `typescript`) type-checks this project with **0 errors, in about 0.55 s against 2.7 s** for 6.0.3 on the CI runner. We do not switch yet because 7.0 has no programmatic API (expected in 7.1), and typescript-eslint, which enforces our layer rules, needs one. Until then CI runs both: 6 gates the build, 7 runs as a non-blocking trial (`pnpm --package=typescript@7 dlx tsc`) so a regression on the native compiler shows early. Switching `typecheck` to 7 while keeping 6 for ESLint is the likely first step once it is worth the two-compiler setup; revisit with 7.1.
