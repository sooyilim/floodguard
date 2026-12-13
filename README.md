<p align="center">
  <img src="assets/logoRemoveBg.png" alt="FloodGuard logo" width="180">
</p>

# FloodGuard – Geo-based Flood Monitoring App

Final Year Project, Bachelor of Information Systems (Honours) Business Information Systems, Universiti Tunku Abdul Rahman (UTAR), 2025. Report title: *Flood Management System: Geo-based Information and Monitoring Module*.

FloodGuard is a cross-platform (Android/iOS) mobile app for flood monitoring, community flood reporting and relief-center coordination. Its main idea is automatic relief-center assignment: every resident gets a risk score, and residents are assigned to nearby relief centers by risk, distance and free capacity, instead of searching for a center themselves.

It was built and tested as an academic project and was not released to app stores.

## Screenshots

| Home | Flood risk map | Risk score | Weather |
| :-: | :-: | :-: | :-: |
| <img src="docs/screenshots/home.png" width="190" alt="Home screen with risk score, weather and active flood areas"> | <img src="docs/screenshots/flood-map.png" width="190" alt="Flood risk map with flood areas and relief centers"> | <img src="docs/screenshots/risk-score.png" width="190" alt="Risk score calculation"> | <img src="docs/screenshots/weather.png" width="190" alt="3-day weather forecast"> |

| Report a flood | Water level by body height | Relief center | Command center dashboard |
| :-: | :-: | :-: | :-: |
| <img src="docs/screenshots/report-flood.png" width="190" alt="Flood report form"> | <img src="docs/screenshots/water-level.png" width="190" alt="Human-scale water level measurement"> | <img src="docs/screenshots/relief-center.png" width="190" alt="Assigned relief center with directions and I'm on the way button"> | <img src="docs/screenshots/admin-dashboard.png" width="190" alt="Flood summary dashboard with charts"> |

## User roles

- **Residents** see flood areas and their own risk score, report floods, follow the community feed, and get assigned to a relief center.
- **Relief center staff** see the residents assigned to their center, confirm arrivals, and update their center's details and capacity.
- **Command center admins** review and approve or reject flood reports before they reach the community feed, and watch a flood summary dashboard plus resident and relief-center information.

## Features

- **Flood reports:** residents submit a report with photos, coverage area, water level and location (current GPS or picked on a map). An admin approves it before it is published; other users can comment on and support published reports.
- **Human-scale water level:** users enter their height and choose where the water reaches on their body (knee, waist, chest or head), which turns into a water depth estimate.
- **Risk score:** risk = 0.3 × personal priority + 0.4 × local flood severity + 0.3 × exposure. Personal priority comes from age, health, mobility and housing; exposure comes from the distance to the nearest flood area.
- **Maps and alerts:** GPS location updates every 5 minutes or 100 m; the map shows flood areas and relief centers; a local notification fires when the user is within 5 km of a flood area.
- **Relief-center assignment:** nearby centers (within 20 km) are sorted by distance. Free places are the capacity minus residents on the way or already arrived; higher-risk residents keep the places and the rest move to the next center. Residents tap "I'm on the way", and staff mark them as arrived.
- **Directions and emergency contacts:** route guidance and call buttons for each relief center, plus emergency contacts by category, state and city.
- **Real-time updates:** reports, notifications and relief-center status update live through Cloud Firestore and Firebase Realtime Database listeners.
- **Weather:** current conditions, a 3-day forecast and an hourly forecast for the user's location.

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

The emergency contacts server runs on port 3002:

```bash
cd server
npm install
node --env-file=../.env server.js
```

Before you try it on a phone:

- **Server address:** the Emergency screen calls the server at a fixed IP address. Change `serverIP` in `screens/Emergency.js` to your computer's IP address, with the phone on the same Wi-Fi.
- **Data:** a new Firebase project starts empty, so the app shows no flood areas, reports or relief centers until data is added; the screenshots above show it with test data. To load the emergency contacts, run `node --env-file=../.env config/addData.js` inside `server/` (it signs in with `SEED_EMAIL` and `SEED_PASSWORD`).

No keys are stored in this repository; they are read from `.env`, which git ignores.
