# FloodGuard – Geo-based Flood Monitoring App

Final Year Project, Bachelor of Information Systems (Honours), Universiti Tunku Abdul Rahman (UTAR), 2025.

FloodGuard is a cross-platform (Android/iOS) mobile app for crowdsourced flood reports, flood vulnerability assessment and relief-center coordination. It was built as an academic project and was not released to app stores.

## Features

- **Flood reports:** residents post flood reports with photos; reports are validated, scored for severity and aggregated into locality-level risk.
- **Maps and alerts:** GPS location tracking shows flood zones on a map and sends a local notification when the user is within 5 km of a flood area.
- **Personal risk score:** combines health, mobility, housing and flood exposure into one score per user.
- **Relief centers:** users are assigned to relief centers by distance, center capacity and risk score, so higher-risk users get places first.
- **Real-time updates:** reports, notifications and relief-center data update live through Cloud Firestore and Firebase Realtime Database listeners.
- **Weather and emergency contacts:** a 3-day forecast for the user's location, and emergency contacts by state and city.
- **Admin dashboard:** report review and relief-center management.

## Tech stack

- React Native 0.79 with Expo SDK 53
- React Hooks, Redux Toolkit, React Navigation
- NativeWind (Tailwind CSS for React Native)
- Firebase Authentication, Cloud Firestore, Firebase Realtime Database, Firebase Storage
- expo-location, react-native-maps, expo-notifications
- WeatherAPI.com forecast API
- A small Node.js + Express server in `server/` that serves emergency contacts

## Run it locally

You need Node.js 20+, the Expo Go app or an emulator, and your own Firebase project and API keys.

```bash
npm install
cp .env.example .env    # then fill in your own keys
npx expo start
```

The emergency contacts server:

```bash
cd server
npm install
node --env-file=../.env server.js
```

No keys are stored in this repository; they are read from `.env`, which git ignores.
