# Smart Flood Watch — Android MVP

A small Android app (Expo, React Native, TypeScript) that shows residents the water level the flood wall sensors
report to the existing NestJS server in `../server`. It reuses that server's sign-in, roles, devices, readings and
alerts. There is no second backend.

> Smart Flood Watch is a monitoring aid. Readings can be late when a sensor, the server or the internet is down, and
> the app does not replace official warnings from the barangay, DRRMO or PAGASA.

## What it does

| Screen | Shows | Server endpoint (existing) |
| --- | --- | --- |
| Sign in | Email and password. Accounts given a temporary password must choose their own first. | `POST /api/auth/login`, `POST /api/auth/password` |
| Dashboard | Current level in cm, Normal / Warning / Critical (icon and word, not colour alone), a tank drawn to the wall's height with both lines, last update time, ESP32 Online / Offline / Not connected / Maintenance, alert lines, how far the water is below the top of the (fixed) flood wall, the latest Warning/Critical alert and the last 5 readings. When the reading is not live (sensor offline or server unreachable) it says "Last known water level" and greys out. Refresh button, pull to refresh, automatic refresh every 10 s. Picker when there are several walls. | `GET /api/devices`, `GET /api/devices/:id/readings`, `GET /api/alerts` |
| History | The wall's Warning and Critical alerts, and its latest 40 readings. | `GET /api/alerts`, `GET /api/devices/:id/readings` |
| Hotlines | Tap-to-call list, built into the app so it works with no signal (also reachable from the sign-in screen and the "cannot reach the server" screen). | none |
| Settings | Account, server address and whether it answers, notifications (not in this version), app version and disclaimer, sign out. | `GET /api/auth/me` |

Status and Online/Offline come from the server (`server/src/report.ts` `statusOf`, `server/src/admin-api.ts` `isOnline`),
using each wall's Warning and Critical heights set by an admin in the app (Admin Dashboard → Devices). The app does not invent thresholds.
When the server cannot be reached, the app keeps the last data on screen, says so, and re-checks the sensor's
Online/Offline from the time of its last reading (3 missed reports, at least 90 s: the server's default rule).

## Design

Tokens live in `src/theme.ts` (colours, spacing, radius, type); components in `src/ui.tsx`; screens only compose
components. Brand blue `#2563EB` on a pale `#F4F8FC` background with white surfaces. Status colours are kept apart from
the brand: Normal teal, Warning amber, Critical red, each with its own icon. The app tells "this phone has no internet"
(via `expo-network`) apart from "the server is not answering". Previews: `docs/preview/`.

## Who signs in

- **Residents do not sign in or register.** The app opens straight on the live dashboard: water levels, history,
  alerts and hotlines are public on the server (`GET /devices`, `/devices/:id/readings`, `/devices/:id/series`,
  `/alerts`), without device keys or Wi-Fi passwords.
- **Admins** tap **Settings → Admin sign in** and land on the **Admin Dashboard** (Overview, Devices, Hotlines, Admins, System).
  The first admin account comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env` when the database has no admin.
  More admins are added in the app (Admins → Admin) with a temporary password they replace at first sign-in. A
  non-admin account is refused at sign-in; there is no sign-up.

Every admin action is checked by the server (`@Roles('admin')`): without an admin sign-in the API answers 401.

### What the admin can do in the app

| Tab | What |
|---|---|
| Overview | System status, resident accounts, devices and how many are reporting, Warning and Critical alerts in the last 24 h, each wall's level and state, a 24 h chart with the alert lines, recent alerts and recent admin activity |
| Devices | Each ESP32's state (Healthy, Warning, Critical, Offline, Not connected, Maintenance) from its real last report. Add a device; edit name, location, Warning and Critical levels, wall height, report interval, Wi-Fi, pins (TRIG/ECHO or analog/power, buzzer) and sensor height; start or end maintenance; **Connect the ESP32**: the full Arduino sketch to share and upload; remove (type the code to confirm) |
| Admins | Only the **super admin** (admin@floodwall.local) can change accounts; other admins see the list read-only. Search and filter (All, Active, Disabled, Admins), account details, add an admin, make admin or resident, set a temporary password, disable or turn on, remove (confirmation). Your own account and the primary admin cannot be changed |
| Hotlines | The numbers residents can call: add, edit name, number and note, show or hide, move up or down, delete (confirmation). Starter placeholders are flagged until a real number is saved |
| System | Which alerts are raised (Warning, Critical, back to normal, sensor offline), the wait between repeat alerts, when a sensor counts as offline, how long readings are kept; server info; change your password; sign out |

The alert settings are used by the server when readings arrive: a type that is switched off is not raised, and the same
alert for the same wall is not repeated within the wait time (0 sends every one).

SMS contacts are not used (the boards have no GSM module). The admin website was removed; everything is in the app.

## Run it on a computer (browser preview)

```bash
cd server && npm install && npm run dev          # API on http://localhost:3000/api
cd mobile && npm install
cp .env.example .env                             # EXPO_PUBLIC_API_URL=http://localhost:3000/api
npx expo start --web                             # opens http://localhost:8081
```

Use the browser's device toolbar for phone and tablet sizes. The browser cannot place phone calls, so the hotline
buttons do nothing there.

## Point the app at the server

`EXPO_PUBLIC_API_URL` in `mobile/.env` is built into the app. Change it, then rebuild the APK.

- **Online (current):** `https://smart-flood-watch-api.onrender.com/api`. The server runs on Render's free plan
  (repository `av-ralph/smart-flood-watch-api`, settings in `server/render.yaml`) and uses the Supabase database.
  Works on mobile data and any Wi-Fi.
- Testing against the server on this PC: `http://localhost:3000/api` in the browser preview, or
  `http://192.168.x.x:3000/api` for a phone on the same Wi-Fi (allow port 3000 through the Windows firewall).

The free Render service sleeps after 15 minutes without requests; the first request then takes up to about a minute.
ESP32 reports keep it awake, and an uptime monitor (for example UptimeRobot) calling
`https://smart-flood-watch-api.onrender.com/api/health` every 5 minutes covers the times no board is online.
Run only one copy of the server against the database: a second copy would also run the simulator and the offline
watchdog.

Plain `http://` is allowed in the APK (`usesCleartextTraffic` in `app.json`) so it works on a home network. Use
`https://` once the server is public.

## Build the APK

This computer has no Android SDK, so no APK has been built yet. Either:

**A. On a computer with Android Studio (free):**

```bash
cd mobile
npx expo prebuild --platform android
cd android
./gradlew assembleRelease          # on Windows: gradlew.bat assembleRelease
```

The APK is `mobile/android/app/build/outputs/apk/release/app-release.apk`. Expo signs this release build with the
Android debug key, which is fine for sideloading a prototype but not for the Play Store.

**B. In Expo's cloud (free account at expo.dev, nothing to install locally):**

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

EAS prints a download link for the APK when it finishes (profile `preview` in `eas.json` makes an `.apk`).

Install: copy the APK to the phone, open it, and allow "Install unknown apps" for the file manager when Android asks.

## Flood alerts on phones (local notifications, no Firebase)

- The first time the app opens it offers **"Get flood alerts on this phone"**, then Android's own permission popup.
  No account and no outside push service.
- While the app is running (on screen, or in the background after pressing Home), it checks `GET /alerts` every
  15 seconds and right away when it comes back to the front. Each new alert the person chose is shown as a real
  Android notification on the `flood-alerts` channel (sound, vibration, lock screen). Old alerts are never replayed,
  and at most three are shown at once.
- **Settings → Flood alerts on this phone**: on/off, **Warning and Critical** or **Critical only**. Tapping a
  notification opens that wall on the dashboard. Admins have the same section on the System tab.
- Which alerts exist at all is the admin's choice (System tab: Warning, Critical, back to normal, sensor offline, and
  the wait between repeats).
- **Limit:** when the app is closed, or Android puts it to sleep, no checks run and no notification appears until it
  is opened again. That is why the exit sheet warns before leaving. Getting alerts with the app fully closed would
  need Firebase Cloud Messaging; the server already has that path (`server/src/push.ts`, `/push/*`) unused.

### Loud alarm, even on silent

Warning and Critical use the Android channel `flood-alarm`: the siren `assets/sounds/flood_siren.wav` (12 s, made for
this app) played on the **alarm** audio stream, which silent and vibrate mode do not mute. Residents can turn it off
(Settings → Loud alarm sound), and then Warning and Critical use the normal `flood-alerts` channel. Android still
silences it when the alarm volume is at zero or Do Not Disturb is set to block alarms. Android fixes a channel's
sound when it is first created, so changing the siren later needs a new channel id.

## Language: English and Filipino

Settings → Language switches everything residents see (dashboard, history, hotlines, settings, alerts, notifications,
prompts) between English and Filipino; the choice is remembered on the phone. The words are in `src/i18n.tsx`
(Normal / Babala / Kritikal). Alert messages come from the server in English; in Filipino the app rebuilds them from
the alert's level and the wall's lines. The admin dashboard stays in English.

## Leaving the app

On Android, Back first returns to the home tab (Dashboard, or Overview for admins). On the home tab it opens a
bottom sheet, **Leave Smart Flood Watch?**, with **Stay** and **Exit app**. When alerts are on it warns that exiting
stops them and suggests pressing Home instead during a storm.

## Hotline numbers

No rebuild needed: an admin manages them in the app (**Admin Dashboard → Hotlines**): add, edit the name, number and
note, show or hide, move up or down, delete. They are stored on the server (`hotlines` table; `GET /hotlines` is public,
changes are admin-only and recorded in the activity log). Residents' phones load the list when they open Hotlines and
keep the last copy, so it still shows with no signal.

A new server starts with five placeholder numbers marked **NUMBER NOT SET YET**; tapping one offers 911 instead. 911 is
built into the app, always shown first, and cannot be changed.

## Not in this MVP

Sound or full-screen alarms that override silent mode,
forgot password, PDF export
language, editing hotlines from the server, deployment for mobile data.

## Files

```
App.tsx                  session restore, sign-in gate, role routing (admin or resident), bottom tabs
src/api.ts               the API client: timeouts, and network / server / signed-out errors told apart
src/storage.ts           sign-in token in the phone's secure storage (localStorage in the browser preview)
src/useFeed.ts           devices, refreshed every 10 s; keeps the last data when a refresh fails
src/theme.ts, ui.tsx     colours, cards, notices, buttons, status badge, tank, wall picker
src/format.ts            Philippine time and "12 s ago"
src/screens/*.tsx        Admin sign in, Dashboard, History, Hotlines, Settings
src/admin/*.tsx          Admin Dashboard: Overview, Devices, Users, System, Connect (ESP32 sketch), adminApi.ts, parts
src/admin/firmware/      Arduino sketch generator (from the former admin website)
assets/                  wave icon, Android adaptive icon layers, splash, favicon
```
