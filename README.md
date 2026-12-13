<p align="center">
  <img src="assets/logoRemoveBg.png" alt="FloodGuard logo" width="160">
</p>

# FloodGuard

A React Native app that helps residents, relief centers and a command center respond to floods. Final Year Project, Universiti Tunku Abdul Rahman (UTAR), 2025.

**Key idea:** every resident gets a flood risk score, and the app assigns them to a nearby relief center by risk, distance and free capacity, so higher-risk people get places first.

## Screenshots

| Home | Flood risk map | Risk score | Weather |
| :-: | :-: | :-: | :-: |
| <img src="docs/screenshots/home.png" width="190" alt="Home screen with risk score, weather and active flood areas"> | <img src="docs/screenshots/flood-map.png" width="190" alt="Flood risk map with flood areas and relief centers"> | <img src="docs/screenshots/risk-score.png" width="190" alt="Risk score calculation"> | <img src="docs/screenshots/weather.png" width="190" alt="3-day weather forecast"> |

| Report a flood | Water level by body height | Relief center | Command center dashboard |
| :-: | :-: | :-: | :-: |
| <img src="docs/screenshots/report-flood.png" width="190" alt="Flood report form"> | <img src="docs/screenshots/water-level.png" width="190" alt="Human-scale water level measurement"> | <img src="docs/screenshots/relief-center.png" width="190" alt="Assigned relief center with directions and I'm on the way button"> | <img src="docs/screenshots/admin-dashboard.png" width="190" alt="Flood summary dashboard with charts"> |

## Features

- **Flood map and alerts:** GPS tracking shows flood areas and relief centers, and alerts users within 5 km of a flood area.
- **Risk score:** 0.3 × personal priority (age, health, mobility, housing) + 0.4 × local flood severity + 0.3 × exposure.
- **Relief-center assignment:** centers within 20 km, sorted by distance; higher-risk residents keep the free places.
- **Verified flood reports:** residents report with photos and a water level measured against their body height; an admin approves each report before it is published.
- **Three roles:** residents, relief center staff and command center admins.
- **Real-time updates** through Cloud Firestore and Firebase Realtime Database listeners.

## Tech stack

React Native (Expo SDK 53) · React Hooks · Redux Toolkit · Firebase (Auth, Firestore, Realtime Database, Storage) · expo-location · react-native-maps · WeatherAPI

## Run locally

```bash
npm install
cp .env.example .env   # add your own Firebase and API keys
npx expo start
```

- A new Firebase project starts with no data; the screenshots show test data.
- The emergency contacts server is in `server/` (`node --env-file=../.env server.js`, port 3002). Set `serverIP` in `screens/Emergency.js` to your computer's IP address.

An academic project; not released to app stores.
