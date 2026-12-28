# GNDSF Athletes (iOS / Android)

ცალკე აპი სპორტსმენისთვის: პროფილი, ციფრული ბარათი (QR + შტრიხკოდი GID-ით), რეიტინგი, შედეგები, კალენდარი.
ესეც Capacitor-ის გარსია, ოღონდ ხსნის **https://gndsf.ge/athlete** (საიტის `src/app/athlete`), ამიტომ საიტის განახლება აპშიც ავტომატურად ჩანს.

- App ID (Bundle ID): `ge.gndsf.athletes`
- სახელი: GNDSF Athletes
- შესვლა: მხოლოდ სპორტსმენის ანგარიში (კლუბის/ფედერაციის ანგარიშს აპი უარყოფს)

## პირველი გაშვება (Mac, ერთხელ)
```
cd gndsf/mobile-athletes
npm install
npx cap add ios        # ქმნის ios/ საქაღალდეს (საჭიროა Node 24)
npx cap sync ios
npx cap open ios       # Xcode
```
Xcode-ში:
1. **App** → Signing & Capabilities → Team = შენი, *Automatically manage signing* ✔.
2. **+ Capability** → **Push Notifications**; Background Modes → *Remote notifications* ✔.
3. Info → **App Uses Non-Exempt Encryption = NO** (Info.plist: `ITSAppUsesNonExemptEncryption` = false).
3a. **კამერა / ფოტოები (სავალდებულო!)** — მათ გარეშე აპი ფოტოს გადაღებისას ითიშება (Apple 2.1(a) rejection):
   ```
   cd ios/App/App
   /usr/libexec/PlistBuddy -c "Add :NSCameraUsageDescription string The camera is used to take a profile photo for the athlete licence." Info.plist
   /usr/libexec/PlistBuddy -c "Add :NSPhotoLibraryUsageDescription string The photo library is used to choose a profile photo for the athlete licence." Info.plist
   ```
4. `ios/App/App/capacitor.config.json`-ში იგივეა, რაც აქ `capacitor.config.json`-ში; ხატულა/splash იგივე წესით, რაც მთავარ აპში (`mobile/PUBLISHING.md`), `npx @capacitor/assets generate`.
5. Build ნომერი → Product → Archive → Distribute App → App Store Connect.

## Apple-ის მხარე
1. developer.apple.com → Identifiers → + → Bundle ID `ge.gndsf.athletes`, Capabilities: **Push Notifications**.
2. App Store Connect → New App: სახელი **GNDSF Athletes**, Bundle ID `ge.gndsf.athletes`, SKU `gndsf-athletes-ios`.
3. APNs გასაღები იგივე (`.p8`) გამოდგება, რაც მთავარ აპს აქვს. Vercel-ში დამატებითი ცვლადი **არ არის სავალდებულო**:
   სერვერი ამ აპის ტოკენებს `ge.gndsf.athletes` topic-ით აგზავნის (შეიძლება შეიცვალოს `APNS_ATHLETES_BUNDLE_ID`-ით).
4. App Privacy / Age Rating: იგივე პასუხები, რაც მთავარ აპზე. Privacy URL: https://gndsf.ge/privacy.
5. **App Review Information**: სატესტო ანგარიში უნდა იყოს **სპორტსმენის** (ათლეტის) ანგარიში. შენიშვნა:
   „Personal app for registered athletes of the Georgian National DanceSport Federation: digital licence card (QR + barcode), ranking points, competition results and calendar. Account deletion: Profile → Delete account."

## Android (Google Play)
`android/` საქაღალდე უკვე მზადაა (package `ge.gndsf.athletes`, ხატულები, შეტყობინების ხატულა, ხელმოწერა).
ინტრო იგივეა, რაც iOS-ზე: ლოგო + ATHLETES თეთრ ფონზე, ~3 წამი, შემდეგ რბილად გადადის შესვლის გვერდზე
(Android 12+-ის სისტემური ეკრანი სუფთა თეთრია, სურათს საიტი აჩვენებს — `AthleteIntro`, `src/components/AppIntro.tsx`).

1. **Firebase (push):** console.firebase.google.com → იგივე პროექტი, რაც მთავარ აპს აქვს → Project settings → *Add app → Android* →
   package **`ge.gndsf.athletes`** → გადმოწერე **`google-services.json`** → ჩააგდე **`mobile-athletes/android/app/`**-ში.
   Vercel-ში ახალი ცვლადი არ არის საჭირო (`FCM_SERVICE_ACCOUNT` იგივე პროექტისაა). ამ ფაილის გარეშე push არ იმუშავებს.
2. Mac-ზე:
   ```
   cd gndsf/mobile-athletes
   npm install
   npx cap sync android
   npx cap open android      # Android Studio
   ```
3. Android Studio → **Build → Generate Signed App Bundle (AAB)** → იგივე keystore (`gndsf-upload.jks`), რაც მთავარ აპს აქვს
   (ან ტერმინალიდან: `GNDSF_KEYSTORE=… GNDSF_KEYSTORE_PASSWORD=… ./gradlew bundleRelease`).
4. Play Console → **Create app** → სახელი **GNDSF Athletes** → *Testing → Closed testing* → ატვირთე `.aab`.
   ახალ აპზეც მოქმედებს წესი: 12 ტესტერი 14 დღით (პირადი დეველოპერის ანგარიში).
5. *App content*: Privacy policy = https://gndsf.ge/privacy, Data safety — იგივე, რაც მთავარ აპზე; სატესტო **ათლეტის** ანგარიში.

## შენიშვნა განხილვისთვის (Apple 4.2 / 4.3)
აპს აქვს საკუთარი ფუნქციები, რომლებიც მთავარ აპში არ არის: პირადი ბარათი QR-ით და შტრიხკოდით, ეკრანის ჩართულად დატოვება სკანირებისას,
ქულების ისტორია 12 თვიანი ვადით, push-შეტყობინებები პირადად სპორტსმენისთვის. ეს განსხვავება ახსენე App Review-ის შენიშვნაში.
