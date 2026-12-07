# AppLIQ

**Satellite Field Measurement & QR-Based Pesticide Identification Prototype**

AppLIQ is a static web prototype for drawing field boundaries on satellite imagery, estimating area, scanning pesticide QR images, checking configured crop/pesticide pairs, and displaying a calculation log.

## Features
- Satellite imagery and street-map toggle
- Place search through Photon / OpenStreetMap
- Field boundary drawing and approximate acreage calculation
- QR image scanning with jsQR
- Crop/pesticide rule matching
- Prototype concentrate, water and 15-litre tank calculations
- Evaluation log and incompatible-pair alert
- Responsive layout

## Technology
HTML5, CSS3, JavaScript ES modules, MapLibre GL JS, Esri World Imagery, Photon geocoding, jsQR and GitHub Pages.

## Run locally
Run this command inside the project directory:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. Do not open `index.html` directly using a `file://` URL because JavaScript modules and JSON fetch require an HTTP server.

## GitHub Pages deployment
1. Create a GitHub repository named `AppLIQ`.
2. Upload the contents of this folder to the repository root.
3. Open **Settings → Pages**.
4. Choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
5. Save and wait for deployment.

Expected URL: `https://YOUR-GITHUB-USERNAME.github.io/AppLIQ/`

## Structure
```text
AppLIQ/
├── index.html
├── assets/
│   ├── images/
│   └── icons/
├── css/
│   ├── style.css
│   └── responsive.css
├── js/
│   ├── config.js
│   ├── map.js
│   ├── qr-scanner.js
│   ├── dosage-engine.js
│   ├── dashboard.js
│   └── app.js
├── data/
│   ├── compatibility.json
│   └── pesticide-database.json
├── .gitignore
├── LICENSE
└── README.md
```

## Safety and accuracy notice
**This is an experimental software prototype, not an agronomic recommendation system.** The example crop/pesticide pairs, numerical rates and scores were carried over from the original prototype and have not been independently verified against registered product labels. A prototype rule score is not an ML confidence score, field-trial result or evidence of efficacy.

Do not use the displayed concentrate or water calculations to prepare or apply pesticides. Before real-world use, replace example data with verified, product-specific label instructions and applicable local agricultural guidance. Verify formulation, crop, target pest, application method, water volume, maximum application rate, pre-harvest interval, re-entry interval and local legal restrictions with a qualified agricultural professional.

Field acreage is an approximation based on points drawn on the map and is not an official land survey.

## Third-party services
- MapLibre GL JS: https://maplibre.org/
- Esri World Imagery: https://www.arcgis.com/
- Photon: https://photon.komoot.io/
- jsQR: https://github.com/cozmo/jsQR
