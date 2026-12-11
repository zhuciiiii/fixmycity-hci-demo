# FixMyCity — Visual & Audio Standard-API Web Demo

> **Academic prototype, not official.** This is a university Human-Computer Interaction (HCI) assignment prototype modelled for **Majlis Bandaraya Subang Jaya (MBSJ)** (one-line config constant in `shared.js`). No real municipal branding, logos, or backend services are used.

This repository provides a complete, dependency-free, two-page web demonstration showing how **FixMyCity** incorporates visual and audio interaction techniques for a local council organisation using standard browser Web APIs:

- **Citizen App (`index.html` + `citizen.js`)**: Mobile-first guided 4-step issue reporting flow (Camera + Canvas 2D capture, Geolocation + interactive map pin, Web Speech dictation in EN / BM / 中文, 150 m duplicate check, Review & Submit with urgency-coded Web Audio tones), live **My Reports** status timeline, **Notifications**, and a standalone **API Lab** for rapid examiner verification.
- **Staff Dashboard (`staff.html` + `staff.js`)**: Desktop-first responsive council dashboard with live KPI cards, real interactive map with urgency-coded pulsing markers, client-side 150 m **Hotspot** overlay, multi-criteria filtering & sorting, strict step-by-step lifecycle progression with in-page Resolve confirmation, live incoming report alerts via Web Audio, and a simulation toggle.

---

## Feature-to-Figma, Functional Requirements & Nielsen Heuristics Map

| Feature | Demo Page / Tab | Figma Screen | Functional Req. | Nielsen Heuristic |
|---|---|---|---|---|
| Camera capture + Canvas 2D resize + file fallback | Citizen (`Report` Step 1, `API Lab`) | Screen 01 — Photo Capture | **FR01** Photo capture | H5 Error Prevention; H3 User Control |
| Interactive map pin + Geolocation + accuracy circle | Citizen (`Report` Step 2, `API Lab`) | Screen 02 — Location Picker | **FR03** Location | H1 Visibility of System Status |
| Category, Urgency, Privacy, Web Speech (EN/BM/中文) | Citizen (`Report` Step 2, `API Lab`) | Screen 02 — Issue Details | **FR04** Details & urgency; **FR05** Privacy | H7 Flexibility & Efficiency of Use |
| 150 m Haversine duplicate radius check & map highlight | Citizen (`Report` Step 3) | Screen 03 — Duplicate Check | **FR06** Duplicate check | H5 Error Prevention |
| Support existing report / Add info or photo | Citizen (`Report` Step 3) | Screen 03 — Duplicate Actions | **FR07** Support or add info | H6 Recognition Rather Than Recall |
| Review summary, edit links, `#FMC-XXXX` reference, urgency tone | Citizen (`Report` Step 4) | Screen 04 — Review & Confirmation | **FR08** Review & ref. number | H1 Visibility of System Status |
| Report list, status filter, 5-step timeline, non-interactive map | Citizen (`My Reports`) | Screen 05 — My Reports | **FR09** My Reports & timeline | H1 Visibility of System Status |
| Live status-change alerts + chime + unread badge | Citizen (`Notifications`) | Screen 06 — Notifications | **FR10** Notifications | H1 Visibility of System Status |
| Nearby issues displayed as urgency-coded pins | Citizen (`Report` Step 2) | Screen 02 — Nearby Issues Map | **FR11** Nearby issues map | H6 Recognition Rather Than Recall |
| Council KPIs, filters, queue, team assign, step-by-step update | Staff (`staff.html`) | Screen 13 — Staff Dashboard | **FR13** Staff dashboard | H5 Error Prevention; H4 Consistency |
| Client-side 150 m grid hotspot overlay & legend | Staff (`staff.html` Hotspots) | Screen 14 — Hotspot Analytics | **FR14** Hotspot analytics | H8 Aesthetic & Minimalist Design |
| *AI image classification* | *Not implemented here* | *Designed in Figma only* | *FR02 (out of scope)* | — |
| AR availability check + map fallback | Citizen (`API Lab` Card 5) | Screen 12 — AR Discovery (planned) | **FR12** *(availability check only; AR not implemented here)* | H5 Error Prevention |

> **Scope note:** **FR02 (AI image classification)** and **FR12 (AR discovery)** are designed in the Figma prototype and report, and are **not implemented or faked** in this web demo. The API Lab includes an honest WebXR availability check (`navigator.xr.isSessionSupported('immersive-ar')`) that falls back to the map view; full AR is planned for the Android beta with the ARCore Geospatial API.

---

## How to Run

### Option 1: Local Web Server (Recommended)
Standard browser APIs (Camera, Geolocation, Web Speech) require a secure context (`http://localhost` or `https://`). From inside this repository folder, run:

```powershell
python -m http.server 8000
# or: py -m http.server 8000
```

Then open in Chrome or Edge:
- Citizen App: `http://localhost:8000/index.html`
- Staff Dashboard: `http://localhost:8000/staff.html`

### Option 2: GitHub Pages
Open the published GitHub Pages URLs (served over HTTPS so Camera, Geolocation, and Web Speech work directly in the browser).

---

## Demo Mode (Scripted Presentation Walkthrough)

Both pages include a collapsible **Demo mode** bar fixed at the bottom of the screen for live presentations:

- **What it does:** Runs an automated, captioned end-to-end walkthrough (~60–75 seconds at `1x`) using a visible pointer, target highlight ring, typing animation, and step captions showing the **Standard API**, **FR number**, and **Nielsen heuristic**. Demo Mode exercises the exact same real handlers and storage paths as manual use.
- **How to start:** Click **▶ Play citizen demo** on `index.html` or **▶ Play staff demo** on `staff.html`. Use **Pause / Resume**, **Next step**, **Stop**, and the **Speed** selector (`1x`, `1.5x`, `2x`). Ticking **Reset demo data first** (default ON) ensures a clean starting state.
- **Honest simulation boundary:** Inside Demo Mode, camera capture (synthetic Canvas 2D road image), geolocation coordinates, and speech transcription are **simulated and explicitly labelled** so no browser permission popups interrupt a live presentation. To test the **real** Camera, Geolocation, Web Audio, Web Speech, and WebXR availability APIs, open the **API Lab** tab.
- **Keyboard shortcuts (while playing):** `Space` pauses or resumes playback; `Esc` stops playback immediately and restores normal interaction.
- **Two-window presentation tip:** Open `index.html` in Window 1 and `staff.html` in Window 2 of the **same browser** side by side. Play the Citizen demo first, watch the new High-urgency report arrive live on the Staff window (with `880 Hz × 3` tone and pulsing marker), then play the Staff demo and watch the live notification chime appear back on the Citizen window.

---

## Two-Tab Live Demo Flow to Try

1. Open **`index.html`** (Citizen App) in Tab 1 and **`staff.html`** (Staff Dashboard) in Tab 2 of the **same browser** (side by side).
2. Click anywhere on the Staff tab once (or toggle Alert sounds) to unlock the browser's `AudioContext`.
3. In Tab 1 (Citizen), walk through **Step 1 → Step 4** and submit a **High** urgency report (e.g., Pothole near SS15).
4. Watch Tab 2 (Staff): the new `#FMC-XXXX` report appears live via the `storage` event, flashes in the table, displays a pulsing arrival ring on the map, shows the banner `"New High urgency report #FMC-XXXX - 880 Hz x 3"`, and plays three 880 Hz pulses.
5. In Tab 2 (Staff), select the report, assign a team, and click **Move to Verified** (and advance through to **Resolved** with its in-page confirmation).
6. Watch Tab 1 (Citizen): a live notification (`"#FMC-XXXX is now Verified"`) appears with the 523.25 Hz → 783.99 Hz chime, updating the unread badge and the **My Reports** timeline.

---

## Browser Compatibility Notes

- **Recommended:** Desktop or mobile **Google Chrome** or **Microsoft Edge**.
- **Web Speech API:** Not supported in Firefox; the app detects unavailability and falls back cleanly to keyboard typing with a status notice. Note that Chrome may send audio to the browser vendor's speech service.
- **Map Tiles:** OpenStreetMap raster tiles require an internet connection. If offline or blocked, the map falls back gracefully to a light-grey canvas with `"Map tiles unavailable (offline). Markers still work."` and all markers/circles remain usable.

---

## What Is Real vs. Simulated

- **Real (Standard Browser APIs):**
  - **Web Audio API** (`AudioContext`, `OscillatorNode`, `GainNode`) — real-time synthesised urgency tones (`440 / 660 / 880 Hz × 1 / 2 / 3`) and confirmation chime (`523.25 → 783.99 Hz`).
  - **Geolocation API** (`navigator.geolocation.getCurrentPosition`) — reads real device coordinates and displays only the browser-reported accuracy radius (never hard-coded).
  - **MediaDevices API** (`navigator.mediaDevices.getUserMedia`) + **Canvas 2D** — live camera preview and client-side JPEG thumbnail capture.
  - **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) — live voice-to-text dictation in `en-MY`, `ms-MY`, and `zh-CN`.
  - **Web Storage API** (`localStorage` + `storage` event / `BroadcastChannel`) — real cross-tab state persistence and live synchronisation.
- **Mapping Library:** Real interactive map powered by **OpenStreetMap** raster tiles through **Leaflet** (vendored locally in `lib/leaflet/` — no runtime CDN). Note: the Figma prototype and report refer to **Google Maps**, whereas this web demo uses **OpenStreetMap + Leaflet** to avoid API keys and billing.
- **Simulated (No Backend):** All reports, staff team assignments, role-based access label, notifications, and the 150 m client-side hotspot grid (illustrative, not BigQuery) run entirely in the browser with no external server.

---

## Platform Limitation & Planned Android Beta APIs

This repository is a browser-based proof-of-concept demo, whereas the planned production beta described in the HCI report targets a native **Android** application. Equivalent native Android APIs for each web technique are:

| Web Demo API / Library | Planned Android Beta Equivalent |
|---|---|
| Web Audio API (`OscillatorNode`) | `ToneGenerator` or `AudioTrack` |
| Web Speech API (`SpeechRecognition`) | Android `SpeechRecognizer` |
| Geolocation API | Google Play Services `FusedLocationProviderClient` |
| MediaDevices `getUserMedia` + Canvas 2D | Android Jetpack `CameraX` |
| Leaflet + OpenStreetMap | Google Maps SDK for Android |

---

## Attribution & Licences

- **Map Data:** Map tiles and data by **© OpenStreetMap contributors**, available under the Open Database License (ODbL). Attribution is displayed on every map instance.
- **Mapping Library:** **Leaflet 1.9.4** (BSD 2-Clause License, vendored in `lib/leaflet/` alongside its full `LICENSE`).
- **Demo Source Code:** MIT License (see `LICENSE`).

---

Parts of this code were generated with an AI tool and reviewed and edited by the author; see the report's Gen AI declaration.
