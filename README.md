# MD TUSHER CHICKEN FARM — Google Apps Script Edition (No Cloudflare Worker)

এই version-এ Cloudflare Worker, Cloudflare Pages Functions, আলাদা API server—কোনোটিই নেই। Google Apps Script নিজেই website serve করে এবং backend কাজ করে।

## আপনার Google Drive Folder
`https://drive.google.com/drive/folders/19SiuEIowYLhVB4OlE3jqcOqDUVBpm2d2`

Folder ID code-এ বসানো আছে:
`19SiuEIowYLhVB4OlE3jqcOqDUVBpm2d2`

## ZIP contents
- `Code.gs` — server, login, database, Drive upload, public/private permissions
- `Index.html` — public site + admin UI
- `Styles.html` — responsive professional styling
- `Client.html` — browser-side UI and google.script.run calls
- `README.md` — installation guide

## Setup (একবার করলেই হবে)
1. https://script.google.com/ খুলে New project তৈরি করুন।
2. default `Code.gs`-এ ZIP-এর `Code.gs` paste করুন।
3. + → HTML file তৈরি করুন; নাম ঠিক `Index`, `Styles`, `Client` দিন। প্রতিটিতে ZIP-এর একই নামের ফাইলের content paste করুন। `.html` extension Apps Script নিজে যোগ করে।
4. Save করুন।
5. Function dropdown থেকে `initializeFarm` নির্বাচন করে Run করুন। Google permission চাইলে নিজের account দিয়ে Allow করুন। এটি আপনার দেওয়া Drive folder যাচাই করবে, database spreadsheet তৈরি করে ওই folder-এ রাখবে।
6. Apps Script-এর Project Settings (gear icon) → Script Properties → Add script property:
   - Property: `INITIAL_ADMIN_PASSWORD`
   - Value: নিজের শক্তিশালী কমপক্ষে 12 অক্ষরের password
   Save করুন।
7. Function dropdown থেকে `setInitialAdminPassword` নির্বাচন করে Run করুন। এটি salted hash তৈরি করে এবং `INITIAL_ADMIN_PASSWORD` plaintext property মুছে দেয়।
8. Deploy → New deployment → Select type: Web app.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy চাপুন, প্রয়োজন হলে Google authorization দিন।
9. যে `/exec` URL পাবেন, সেটিই আপনার live website URL।

## Important security behaviour
- Admin password browser code-এ নেই; Apps Script server-এ salted hash দিয়ে verify হয়।
- Admin session token 6 ঘণ্টা পর্যন্ত CacheService-এ থাকে; Logout করলে token invalid হয়।
- Public page-এ শুধু `isPublic=true` করা chicken/batch দেখায়।
- Uploaded Drive files শুরুতে private থাকে। Record Public করলে তবেই Anyone with link — Viewer হয়; Unpublish করলে Private করার চেষ্টা হয়।
- Spreadsheet এবং ছবি আপনার Drive folder-এ থাকবে।
- Drive link-এ থাকা ফাইলগুলো যে কেউ দেখতে পারবে যদি সেগুলো Public করা হয়। NID, passport, bank statement বা ব্যক্তিগত কাগজ কখনো Public করবেন না।

## Current working modules
- Individual chicken profile and ID
- Multiple photos/PDF upload per record to the supplied Drive folder
- Batch records
- Income/expense ledger with total income, expense and net
- Health/vaccination records
- Publish/unpublish, edit, delete
- Public gallery and public chicken/batch pages

## Important notes / known limits
- এটি Google Apps Script-এর ওপর চলে; Apps Script quotas ও execution limits প্রযোজ্য।
- এই starter-এ ledger totals আছে; পূর্ণ PDF/Excel export, QR generation, egg production register, detailed breeding lineage, reminders/notifications, advanced audit log পরবর্তী ধাপে যোগ করতে হবে।
- Apps Script CacheService session data মেয়াদ শেষ হলে Admin-কে আবার Login করতে হবে।
- Public Drive photos use "Anyone with link" access. Unpublish action changes file permission to Private; একই ফাইল অন্য record-এ ব্যবহৃত হলে সেটিও private হয়ে যেতে পারে। একাধিক record-এ একই ছবি reuse করবেন না।
- Google Apps Script deployment ownership নিজের Google account-এ রাখুন। Apps Script project বা Drive folder অপরিচিত কাউকে Editor access দেবেন না।
- নতুন code update করলে Deploy → Manage deployments → Edit → New version → Deploy করুন।

## IDs
- Chicken: `MTCF-2026-001`
- Batch: `MTCF-BATCH-2026-001`
