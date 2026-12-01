# CSI Mudalur Church — Android & iOS Publishing Guide

## 1. Prerequisites
- **Android**: Windows/macOS/Linux with **Android Studio** + Google Play Developer Account (\$25 one-time).
- **iOS**: **macOS with Xcode** + Apple Developer Program (\$99/year).

## 2. Capacitor Setup (Run inside `frontend/`)
```bash
npm install @capacitor/core @capacitor/cli
npx cap add android
npx cap add ios
npx cap sync
```

## 3. Android App Bundle (AAB) for Google Play Store
1. Open `frontend/android` in **Android Studio**: `npx cap open android`.
2. Verify `applicationId` is `com.csimudalur.church` in `android/app/build.gradle`.
3. Generate a release keystore (`Build` → `Generate Signed Bundle / APK` → `Android App Bundle`).
4. Upload the signed `.aab` to **Google Play Console**.

## 4. iOS Archive for Apple App Store
1. On a Mac, open `frontend/ios/App/App.xcworkspace` in **Xcode**: `npx cap open ios`.
2. Set Bundle Identifier to `com.csimudalur.church` and select your Apple Developer Team.
3. Select **Any iOS Device (arm64)** → `Product` → `Archive` → `Distribute App` to **App Store Connect**.
