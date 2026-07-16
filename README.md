# a through t

A personal MBTA rapid-transit **completion tracker**. Tap a station the day you
ride it; lines fill in as you finish them, A through T. Built to be fun, and to
make a nice share card for [@a.through.t](https://instagram.com/a.through.t).

## Stack

- Vite + React + TypeScript
- `localStorage` persistence (no backend)
- Static station data as an offline fallback; the [MBTA V3 API](https://api-v3.mbta.com)
  (canonical route patterns) will be wired in as the authoritative live source.

## Develop

```bash
npm install
npm run dev        # local dev server
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
```

`npm run dev` serves under the GitHub Pages base path (`/a-through-t/`). Visit the
URL Vite prints (it includes the base path).

## Design notes

- **Visited state is keyed by station name**, so transfer stations (Park Street,
  Downtown Crossing, State, …) count once and fill across every line they touch.
- The **Mattapan trolley rides under the Red Line** as a branch off Ashmont.
- The brand mark is a row of station bullets — the "collect the dots" mechanic —
  not the MBTA "T" roundel.
- Removing a visit is a deliberate, confirmed action so a stray tap can't wipe a
  recorded date.

The `mbta_rapid_transit/` shapefiles and `map.html` are reference GIS assets for a
future real-geography map view; they are not part of the app build.
