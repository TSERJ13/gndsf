# GNDSF აპის გამოქვეყნება — App Store და Google Play

**ერთი აპი ორივესთვის.** ათლეტი შედის თავისი ანგარიშით (კაბინეტი), კლუბის მენეჯერი და ფედერაციის თანამშრომელი — თავისით
(პორტალი). ადმინის ცალკე აპი არ არის საჭირო: ერთი აპი ნაკლები მუშაობაა და Apple-ის განხილვაც ერთხელ გადის.

---

## ნაწილი 1. მომზადება (ერთხელ)

1. **Mac** + **Xcode** (Mac App Store-იდან, უფასო).
2. **Node.js** (nodejs.org, LTS) და **CocoaPods არ არის საჭირო** (პროექტი SPM-ს იყენებს).
3. პროექტის გადმოწერა:
   ```
   git clone https://github.com/TSERJ13/gndsf.git
   cd gndsf/mobile
   npm install
   npx cap sync
   ```

## ნაწილი 2. Apple-ის მხარე (App Store)

### 2.1 App ID და ხელმოწერა
1. developer.apple.com → Account → **Certificates, Identifiers & Profiles → Identifiers → +** → *App IDs* → *App* →
   Bundle ID (Explicit): **`ge.gndsf.app`**, Capabilities-ში მონიშნე **Push Notifications** → Register.
2. Xcode-ში გახსენი პროექტი: `npx cap open ios`.
3. მარცხნივ **App** → **Signing & Capabilities** → *Automatically manage signing* ✔ → **Team**: აირჩიე შენი.
   თუ **+ Capability** → **Push Notifications** უკვე არ არის სიაში, დაამატე. **Background Modes** → *Remote notifications* ✔ (უკვე ჩართულია).

### 2.2 Push-ის გასაღები (APNs)
1. developer.apple.com → **Keys → +** → სახელი „GNDSF Push“ → მონიშნე **Apple Push Notifications service (APNs)** → Continue → Register → **Download** (`AuthKey_XXXXXXXXXX.p8`, მხოლოდ ერთხელ იტვირთება!).
2. ჩაიწერე **Key ID** (10 სიმბოლო) და **Team ID** (Account → Membership details).
3. Vercel → gndsf → Settings → **Environment Variables** (Production + Preview) დაამატე:
   - `APNS_KEY_P8` = `.p8` ფაილის მთელი შიგთავსი (`-----BEGIN PRIVATE KEY-----`-დან `-----END...`-მდე)
   - `APNS_KEY_ID` = Key ID
   - `APNS_TEAM_ID` = Team ID
   - `APNS_BUNDLE_ID` = `ge.gndsf.app`
4. Vercel → Deployments → ბოლო დეპლოი → **Redeploy**.

### 2.3 აპის ჩანაწერი App Store Connect-ში
1. appstoreconnect.apple.com → **Apps → + → New App**: Platform iOS, Name **GNDSF** (თუ დაკავებულია — „GNDSF Georgia"), Primary Language *Georgian* (თუ არ არის — English),
   Bundle ID `ge.gndsf.app`, SKU `gndsf-ios`.
2. **App Privacy**: Privacy Policy URL = **https://gndsf.ge/privacy**. მონაცემები: Contact Info (სახელი, ელფოსტა, ტელეფონი),
   User Content (ფოტო), Identifiers (Device ID — push-ისთვის). Tracking: **No**.
3. **Age Rating**: შეავსე კითხვარი (არაფერი შემაშფოთებელი — 4+).
4. აღწერა, საკვანძო სიტყვები, **Support URL** = https://gndsf.ge/contact, სქრინშოტები (საჭიროა 6.7" iPhone ზომა: 1290×2796; Xcode Simulator-ში გადაიღე).
5. **App Review Information**: მიუთითე **სატესტო ანგარიში** (ათლეტის ან კლუბის მენეჯერის ელფოსტა + პაროლი), რომ Apple-მა კაბინეტი ნახოს. შენიშვნაში დაწერე:
   „App for the Georgian National DanceSport Federation: athlete cabinet with e-card (Apple Wallet), competition calendar, rankings, seminar registration, push notifications."

### 2.4 ატვირთვა
1. Xcode-ში ზევით აირჩიე **Any iOS Device (arm64)**.
2. **Product → Archive** (რამდენიმე წუთი).
3. გაიხსნება Organizer → **Distribute App → App Store Connect → Upload** → Next-ები.
4. 5–15 წუთში build გამოჩნდება App Store Connect-ში (აპი → **TestFlight**). ჯერ **TestFlight**-ით გამოსცადე საკუთარ ტელეფონზე
   (Internal Testing → შენი Apple ID) — **აქ შეამოწმე push-იც**: ადმინი → „შეტყობინებები (აპი)" → გაგზავნე ტესტი.
5. შემდეგ აპის გვერდზე **Build** → აირჩიე ატვირთული → **Add for Review → Submit**. განხილვა 1–3 დღე.

> **მნიშვნელოვანი (Apple Guideline 4.2):** აპი მხოლოდ საიტის გარსი არ უნდა იყოს. ჩვენთან არის: push-შეტყობინებები,
> სპორტსმენის კაბინეტი ელექტრონული ბარათით (Wallet), სემინარებზე რეგისტრაცია, კალენდარი/რეიტინგი. ამიტომ განხილვაში
> შენიშვნაში ეს ჩამოთვალე. თუ უარს გეტყვიან, პასუხი დაწერე იმავე შენიშვნიდან, ან გამომიგზავნე მიზეზი და გავასწორებ.

## ნაწილი 3. Android (Google Play) და push

1. **Firebase** (console.firebase.google.com, უფასო): *Add project* → „GNDSF". Project settings → *Add app → Android*:
   package **`ge.gndsf.app`** → გადმოწერე **`google-services.json`** და ჩააგდე **`mobile/android/app/`**-ში.
2. Firebase → Project settings → **Service accounts → Generate new private key** → გადმოვა JSON.
   Vercel-ში დაამატე `FCM_SERVICE_ACCOUNT` = ამ JSON-ის მთელი შიგთავსი → Redeploy.
3. Google Play Console ($25) → **Create app** → სახელი GNDSF, ენა ქართული/ინგლისური, App/Free.
4. Android Studio → `npx cap open android` → **Build → Generate Signed App Bundle (AAB)** → *Create new keystore* (**შეინახე ფაილი და პაროლები სამუდამოდ!**).
5. Play Console → *Testing → Internal testing → Create release* → ატვირთე `.aab` → Save → Review → Rollout. შემდეგ Production-ზე გადაიტანე.
6. *Policy → App content*: Privacy policy = https://gndsf.ge/privacy, Data safety ფორმა (იგივე ინფორმაცია, რაც Apple-ზე), სატესტო ანგარიში.
   ახალი პირადი Google Play ანგარიშებისთვის სავალდებულოა 12 ტესტერი 14 დღით — ორგანიზაციის ანგარიშზე ეს არ მოქმედებს.

## ნაწილი 4. შეტყობინებები ყოველდღიურად
- **ადმინი → შეტყობინებები (აპი)**: ნებისმიერი ტექსტის გაგზავნა (ყველას / ათლეტებს / კლუბის მენეჯერებს / თანამშრომლებს), გახსნის გვერდით.
- **სიახლის შექმნისას** ჩანს უჯრა „აპის შეტყობინება (push) ყველას" — მონიშნე და გამოქვეყნებისას ავტომატურად გაიგზავნება.
- **კალენდარში ივენთის დამატებისას** — იგივე უჯრა.

## ხშირი პრობლემები
| პრობლემა | გამოსავალი |
|---|---|
| Push არ მოდის iOS-ზე | შეამოწმე 2.2: `APNS_*` ცვლადები და Redeploy; ტესტი **რეალურ ტელეფონზე** (სიმულატორზე push არ მუშაობს) |
| Push არ მოდის Android-ზე | `google-services.json` ჩაიდო? `FCM_SERVICE_ACCOUNT` არის? აპი თავიდან აგე (`npx cap sync`) |
| „No signing certificate" | Xcode → Signing → Team არჩეულია? |
| Apple უარს ამბობს (4.2) | იხილე ზემოთ შენიშვნა |
| ახალი ვერსია საიტიდან აპში არ ჩანს | აპი საიტს ცოცხლად ხსნის — განახლება არ სჭირდება, უბრალოდ გადატვირთე |
