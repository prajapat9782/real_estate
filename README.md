# Propzy: Property app (students aur shift hone waalon ke liye)

> App ka naam **Propzy** hai (app ID `app.propzy`). Naam badalna ho to: web mein `NEXT_PUBLIC_APP_NAME`, mobile mein `--dart-define=APP_NAME=...` aur Android `android:label` / iOS `CFBundleDisplayName`.

| Folder | Kya hai | Tech |
|---|---|---|
| `backend/` | REST API (`/api/v1/...`) + Swagger docs | NestJS 11, TypeORM, PostgreSQL 16 + PostGIS |
| `web/` | Website (buyer + seller) aur Admin panel (`/admin`) | Next.js 15, Tailwind 4 |
| `mobile/` | Android + iOS app (buyer + seller) | Flutter |

---

## 1. Local pe chalana

### Zaroori software
- Node.js 22+
- Docker Desktop (database ke liye), ya PostgreSQL 16 + PostGIS khud install karein
- Flutter SDK (mobile ke liye), Xcode (iOS), Android Studio (Android)

### Step 1: Database
```bash
docker compose up -d db
```

### Step 2: Backend
```bash
cd backend
cp .env.example .env          # JWT_ACCESS_SECRET mein ek lamba random string daalein
npm install
npm run migration:run         # tables banata hai
npm run seed                  # admin + sample listings (Kota, Jaipur, Sikar, Ajmer, Delhi)
npm run start:dev
```
- API: http://localhost:3000/api/v1
- Swagger: http://localhost:3000/docs (production mein band rehta hai)
- Poore flow ka test (server chalte hue): `node scripts/smoke-test.mjs`

### Step 3: Website + Admin panel
```bash
cd web
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3001
```
Website ka design mobile app jaisa hi hai (Midnight + Teal + Saffron). Pages: home, search + filters, property detail, login/signup, saved, profile, enquiries, notifications, help, coaching, My listings aur 4-step "Add property" wizard. Phone par niche 4 tabs aate hain, desktop par upar nav. Shared UI pieces `web/src/components/ui.tsx` aur dialogs `web/src/components/dialogs.tsx` mein hain.

### Smart search, tags aur owner ki shartein
- Search box Hinglish/Hindi samajhta hai ("ladko ka pg talwandi 8k tak", "पीजी कोटा"), BHK aur budget nikaal leta hai, aur spelling galti par bhi match karta hai (PostgreSQL `pg_trgm`).
- Shabdon ka matlab `search_keywords` table mein hai. Admin panel → Search se naye shabd jodo; turant (~5 min) lagu hote hain.
- Exact result na mile to search dheere-dheere dheela hota hai (response mein `relaxed`), aur buyer "Mujhe batana" alert laga sakta hai. Listing approve hote hi match wale alerts ko notification jaati hai.
- Admin → Search: kaunsi searches khaali gayi (yahan listing ki demand hai) aur top searches.
- Listing par seller **tags** (max 10) aur **owner ki shartein** (documents, ghar ke niyam, note) jod sakta hai; ye property page par dikhte hain aur search mein bhi aate hain.
- **Area ki demand:** seller (owner, broker, PG owner, builder) My listings → "Demand in your area" se apne shehar/ilake chunta hai. Jo searches khaali gayi aur jo alerts lage hain, unhe area aur type ke hisaab se joda jaata hai. Rozana 10:00 IST par har seller ko max 1 message jaata hai ("Talwandi mein 5 log girls PG, ₹7,000 tak dhoondh rahe hain"), aur ek hi demand 7 din mein dobara nahi jaati. Admin → Search → "Demand by area" se turant bhi bhej sakte hain. Message kholne par Add property pehle se bhara khulta hai. Buyer ka naam/number kabhi share nahi hota. Bina login wale log ek baar hi gine jaate hain: app/browser ka random device ID (hostel ke shared WiFi mein bhi sahi), na ho to IP + browser ka hash. Settings: `DEMAND_ALERTS=on|off`, `DEMAND_MIN_PEOPLE=3`.

### Admin se notification bhejna
Admin → **Notifications**:
- **Kisko bhejna hai:** Broadcast (sab users, ya groups: buyers, sab sellers, owners, PG owners, brokers, builders, support, admins) ya Single (users ki list se search karke multi-select).
- **Message:** title, description, image (upload ya https link) aur priority (High/Normal). Title ya description mein se ek zaroori hai. "Opens on tap" se chuno ki tap karne par app ki kaunsi screen khule.
- Bhejne se pehle dikhta hai kitne log aur kitne phones tak jaayegi. Broadcast se pehle confirm poocha jaata hai. Har message users ke in-app notifications mein bhi jaata hai, aur neeche history mein sent/failed ginti dikhti hai.
- **Test a phone token:** app ke log se FCM token paste karke seedha backend se test bhejo. Agar push na jaaye to page par Google ka asli error code dikhta hai.
- Image phone par tabhi dikhti hai jab link public https ho. Local `localhost` wali image phone nahi khol sakta (live server ya S3 par chalegi).

### App icon aur logo
Design `branding/propzy-icon.svg` mein hai: teal background par chamakdaar safed location pin, andar teal ghar aur saffron chhat ("property, aapke paas"). Android 13 ka themed icon `branding/propzy-monochrome.svg` se banta hai. Preview: `branding/preview.png`.

Design badlo to saare sizes dobara banao (Android legacy/round/adaptive/monochrome, iOS ke 19 sizes, website favicon, app aur website ka logo):
```bash
node branding/generate.mjs
```

### Hindi / English
English text hi translation ki key hai. Hindi yahan hai: website `web/src/lib/i18n/hi.json`, app `mobile/assets/i18n/hi.json`. Naya text jodte waqt web par `t('...')` aur app mein `'...'.tr` lagao, phir dono JSON mein Hindi line jodo (line na ho to English dikhega, kuch khaali nahi). Admin panel jaan-boojh kar sirf English mein hai.

### Step 4: Mobile app
```bash
cd mobile
flutter pub get
flutter run                                   # Android emulator / iOS simulator
flutter run --dart-define=API_URL=http://192.168.1.10:3000/api/v1   # asli phone: apne computer ka LAN IP
```

### Test logins (local, `OTP_BYPASS=true`, OTP hamesha `123456`)
| Number | Role |
|---|---|
| 9999999999 | Admin (`ADMIN_PHONE` in `.env`) |
| 9000000001 | Support team |
| 9000000002 | Owner (verified) |
| 9000000003 | PG / Hostel owner (verified) |
| 9000000004 | Broker |
| 9000000005 | Buyer |

---

## 2. Local vs Live: kya badalna hai

Sab kuch `.env` se control hota hai. Code mein koi address hardcoded nahi hai.

| Cheez | Local | Live |
|---|---|---|
| OTP | `OTP_BYPASS=true`, `SMS_PROVIDER=console` | `OTP_BYPASS=false`, `SMS_PROVIDER=msg91` + `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (DLT approved template, `##OTP##` ke saath) |
| Images | `STORAGE_DRIVER=local` | Wahi rakh sakte hain (server pe disk), ya `STORAGE_DRIVER=s3` + `S3_*` (AWS S3 / Cloudflare R2 / DO Spaces) |
| Image URL | `STORAGE_PUBLIC_BASE_URL=http://localhost:3000/uploads` | `https://cdn.aapkadomain.in` ya `https://api.aapkadomain.in/uploads` |
| Web → API | `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1` | `https://api.aapkadomain.in/api/v1` |
| Mobile → API | default (10.0.2.2 / localhost) | `flutter build apk --dart-define=API_URL=https://api.aapkadomain.in/api/v1` |
| Push | `FIREBASE_SERVICE_ACCOUNT_PATH` khaali: notifications sirf log hoti hain | Firebase service account JSON ka path |

**Safety:** `NODE_ENV=production` mein agar `OTP_BYPASS=true` ya `SMS_PROVIDER=console` hai to server start hi nahi hoga.

**Images ko local se S3 pe shift karna:** database mein sirf key save hoti hai (jaise `properties/<id>/<file>.webp`), poora URL nahi. Isliye `uploads/` folder ko bucket mein same path pe copy karein aur `.env` mein `STORAGE_DRIVER` aur `STORAGE_PUBLIC_BASE_URL` badal dein. Database mein kuch badalna nahi padega.

---

## 3. Firebase push notifications setup

Code aur native setup ho chuka hai: Android Google services plugin, "Updates" notification channel, iOS Push Notifications capability (`Runner.entitlements`) aur background notifications. Bas ye files aur keys chahiye, jo git mein **nahi** jaati:

| Kya | Kahan rakhein | Kahan se |
|---|---|---|
| `google-services.json` | `mobile/android/app/` | Firebase → Android app (package `app.propzy`) |
| `GoogleService-Info.plist` | `mobile/ios/Runner/` **aur Xcode mein Runner target mein add** | Firebase → iOS app (bundle id `app.propzy`) |
| Service account JSON | `backend/secrets/firebase-service-account.json` (poora `secrets/` folder git se bahar) | Firebase → Project settings → Service accounts → Generate new private key |

Steps:
1. **iOS plist ko Xcode mein jodo:** `open mobile/ios/Runner.xcworkspace` → plist ko Runner folder mein drag karo → "Copy items if needed" aur target **Runner** tick karo. Sirf Finder mein copy karne se app ke andar nahi jaati.
2. **Xcode → Runner → Signing & Capabilities:** apni Team chuno. "Push Notifications" aur "Background Modes → Remote notifications" pehle se dikhne chahiye.
3. **APNs key:** Apple Developer → Keys → naya key (Apple Push Notifications service) → `.p8` download → Firebase → Project settings → Cloud Messaging → Apple app configuration mein upload (Key ID + Team ID ke saath).
4. **Backend:** service account JSON ko `backend/secrets/firebase-service-account.json` par copy karo (ye folder git mein nahi jaata, isliye har computer/server par khud rakhna padta hai) aur `backend/.env` mein `FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json` likho. Backend start hone par log mein `Firebase messaging ready (project …)` aana chahiye. File na mile to laal error aata hai, aur Admin → Notifications par "Push is off" chetavni dikhti hai. Agar apna banaya hua service account use kar rahe ho (default `firebase-adminsdk-…` nahi), to Google Cloud → IAM mein use **Firebase Cloud Messaging API Admin** role do, aur "Firebase Cloud Messaging API (V1)" enabled ho. Warna bhejte waqt `cloudmessaging.messages.create denied` aata hai.
5. `cd mobile && flutter pub get && cd ios && pod install && cd ..` phir `flutter run`. Notifications sirf **asli iPhone** par aati hain (simulator par nahi); Android emulator mein Google Play wala image chahiye.

App jab khuli ho to `flutter_local_notifications` se normal notification dikhti hai (Android aur iPhone dono par, "Updates" channel, safed ghar wala icon). Notification tap karne par seedha sahi screen khulti hai: listing approve/reject → My listings, search alert → property, area demand → Add property pehle se bhara hua.

Device ko uske Firebase Installation ID (FID) se pehchana jaata hai, jo app `onRegistered` se leti hai. Backend `sendEachForMulticast({ fids })` se Android channel `propzy_updates` aur iOS sound ke saath bhejta hai.

## 4. API ka overview (`/api/v1`)

| Area | Endpoints |
|---|---|
| Auth | `POST auth/otp/request`, `POST auth/otp/verify`, `POST auth/refresh`, `POST auth/logout`, `POST auth/logout-all` |
| User | `GET/PATCH/DELETE users/me`, `POST users/me/seller-role` |
| Buyer | `GET properties` (filters incl. `verifiedOnly` + distance search), `GET properties/:id`, `POST properties/:id/view`, `PUT/DELETE/GET saved`, `POST enquiries`, `GET enquiries/mine` |
| Seller | `POST properties`, `PATCH properties/:id`, `PATCH properties/:id/status` (pause / active / rented / sold), `DELETE properties/:id`, `GET properties/mine`, `GET properties/:id/stats`, `POST/DELETE properties/:id/images`, `PATCH properties/:id/images/order` |
| Admin | `GET admin/dashboard`, `GET admin/properties?status=pending`, `POST admin/properties/:id/approve`, `POST admin/properties/:id/reject`, `GET/PATCH admin/users`, `GET/PATCH admin/enquiries` (support role bhi) |
| Notifications | `GET notifications` (in-app list + unread count), `POST notifications/read-all`, `POST/DELETE notifications/devices` |
| Meta | `GET meta/cities`, `GET meta/options`, `GET meta/support`, `GET health` |

### Main rules (backend inhe enforce karta hai)
- Har nayi listing **pending** rehti hai; admin approve kare tabhi buyers ko dikhti hai.
- Live listing mein **price, deposit, availability** badalne se wo live hi rehti hai. Title, photos ya location badalne par wo dobara review mein jaati hai.
- Seller ka phone number buyers ko kabhi nahi dikhta. Saari calls aur WhatsApp **support team** ko jaati hain, aur har enquiry admin panel mein record hoti hai.
- Views ek viewer ke liye din mein ek baar gine jaate hain (India ki date se). Owner aur admin ke views count nahi hote.
- Photos: server pe resize hoti hain (max 1600px, webp mein) aur thumbnail banta hai. **EXIF/GPS data hata diya jaata hai.** Ek listing pe max 15 photos.
- Refresh token har baar rotate hota hai. Agar purana token dobara use hua to user ke saare sessions band ho jaate hain.
- OTP: 5 minute mein expire, 5 galat try ke baad block, resend 60 second baad. Ek IP se ek minute mein 5 OTP requests.

---

## 5. Database migrations
```bash
cd backend
npm run migration:generate -- src/database/migrations/AddSomething   # entity badalne ke baad
npm run migration:run
npm run migration:revert
```
`synchronize` hamesha `false` hai, taaki production mein data kabhi apne aap delete na ho.

---

## Mobile app (Flutter): screens

Design: "Midnight + Teal + Saffron" (design canvases: Login & Signup · Final, App Screens).
Theme aur shared widgets: `mobile/lib/theme.dart`, `mobile/lib/widgets/ui.dart`.

| Flow | Screens (file) |
|---|---|
| Login / signup | Welcome, Mobile number, OTP, Signup (`screens/auth_screens.dart`) |
| Search | Home, Results, Filters sheet, Map (`screens/search_screens.dart`), Property detail (`screens/detail_screen.dart`) |
| Account | Saved, My enquiries, Notifications, Profile, Edit profile, Set coaching, Help, Terms (`screens/account_screens.dart`) |
| Seller | My listings, Add / edit property in 4 steps (`screens/seller_screens.dart`) |
| Dialogs | Contact support, City, Location, Language, Log out, Delete account, Mark rented, Submitted (`dialogs/dialogs.dart`) |

Notes:
- Guests can browse; Saved / My listings / Profile ask for login first. New users see Signup once after OTP.
- City, coaching/college location and language are saved on the phone (`state/prefs.dart`). Distance on cards and detail uses the saved coaching.
- Map uses OpenStreetMap tiles (`flutter_map`). For a big launch, switch to a paid tile provider or Google Maps.
- Fonts come from Google Fonts at runtime. To work fully offline, add the Inter and Space Grotesk files under `assets/fonts` and set `GoogleFonts.config.allowRuntimeFetching = false`.
- Hindi: the choice is saved, but the screens are still English. Translations are a later step.

---

## 6. Abhi kya baaki hai (agle steps)
- MSG91 account aur DLT template (live OTP ke liye)
- Firebase files (upar section 3) aur APNs key
- Privacy Policy aur Terms pages (Play Store / App Store ke liye zaroori)
- Broker / builder ke ID documents ka private upload (abhi admin sirf "verified" mark kar sakta hai)
- Saved search alerts, in-app chat, visit booking, reviews (Phase 2)
- Purani listings ka auto-expire (jaise 60 din baad seller se confirm karwana ki property abhi available hai)
