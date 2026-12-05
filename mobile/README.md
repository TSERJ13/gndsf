# GNDSF მობილური აპი (iOS / Android)

აპი არის Capacitor-ის გარსი, რომელიც gndsf.ge-ს ხსნის აპის შიგნით. საიტზე ყველა ცვლილება აპშიც ავტომატურად ჩანს, ახალი ვერსიის გამოქვეყნება მხოლოდ სტრუქტურის (ხატულა, სახელი) ცვლილებისას სჭირდება.

- App ID: `ge.gndsf.app`
- სახელი: GNDSF
- ბმული: `capacitor.config.json` → `server.url`

## ბრძანებები
```
cd mobile
npm install
npx cap sync
npx cap open android   # Android Studio
npx cap open ios       # Xcode (მხოლოდ Mac)
```

## Google Play
1. Play Console ანგარიში ($25 ერთჯერადად).
2. Android Studio → Build → Generate Signed Bundle (AAB).
3. ატვირთე Play Console-ში, შეავსე აღწერა და სქრინშოტები.

## App Store
1. Apple Developer ანგარიში ($99/წელი).
2. Xcode → Signing & Capabilities → აირჩიე Team.
3. Product → Archive → Distribute App → App Store Connect.

ხატულები და splash: `mobile/assets` → `npx @capacitor/assets generate`.
