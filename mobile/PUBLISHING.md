# CSI Mudalur Church — Mobile App Build & Store Publishing Guide

## 1. App Identity
- **App Name**: CSI Mudalur Church
- **Android Package / iOS Bundle ID**: `com.csimudalur.church`
- **Backend API**: `https://mudalur-church.onrender.com`

## 2. Run Locally (Expo Go)
```bash
cd mobile
npx expo start
```
Scan the QR code with **Expo Go** on Android or iPhone.

## 3. Build Android APK (Testing) & AAB (Google Play Store)
```bash
npm install -g eas-cli
eas login
cd mobile

# Testing APK
eas build -p android --profile preview

# Google Play Store Release (.aab)
eas build -p android --profile production
```

## 4. Build iOS (App Store Connect)
> **Note**: iOS App Store distribution requires an active **Apple Developer Program** account (\$99/year) and Apple review.
```bash
cd mobile
eas build -p ios --profile production
```

## 5. Store Submission Checklist
- **Admin Separation**: Zero admin routes, screens, or credentials exist in `mobile/`.
- **Data Safety / Privacy**: Email/phone OTP tokens are stored encrypted in `expo-secure-store`.
- **Icons & Splash**: Configured in `mobile/assets/images/` and `mobile/app.json`.
