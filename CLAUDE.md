# a through t — project context

A personal MBTA rapid-transit **completion tracker**: tap a station the day you visit
it, lines light up as you finish them, and a share card exports progress for Instagram
(@a.through.t). Hobby/side project; "fun to build" is an explicit goal. Brand-led
monetization later (print-on-demand completed-map posters, tip jar) — not a SaaS grind.

## Session handoff — start here

**Where things stand:** the app is scaffolded from a prototype and builds clean. The four
brand/UX corrections (see the original handoff) are applied: renamed to "a through t", no T
roundel, Mattapan folded under the Red Line, and undo is a deliberate confirmed action.

- **Branch:** `scaffold-app`. The scaffold is **not committed yet** — `src/`, configs,
  `package.json`, etc. are untracked. Existing `mbta_rapid_transit/`, `map.html`, `LICENSE`
  are reference assets, untouched. Run `git status` to confirm before you commit.
- **First steps in a fresh clone/session:** `npm install`, then `npm run dev` (serves at
  `http://localhost:5173/`). `npm run build` runs the typecheck + production build.
- **Immediate next task:** wire the live MBTA V3 fetch + "Sync from MBTA" button, replacing
  the static `src/data.ts` (keep it as the offline fallback). Parser recipe is below under
  "Next: live data from the MBTA V3 API."
- **After that:** per-station visit dates (storage already uses the date-map shape, so no
  migration). See "Then: per-station visit dates."
- `npm audit` flags 2 advisories, both in Vite's dev-only esbuild toolchain — not shipped
  code, safe to ignore for now.

## Brand

- The name is **"a through t"** (lower-case), matching the @a.through.t handle — a play on
  collecting stations *A through T*. Not "Through the T."
- **Do not use the MBTA "T" roundel** or any T-in-a-circle mark — it's trademarked. The
  brand mark is a row of station bullets ("collect the dots"), see `.att__logo` in `App.tsx`.
- Official-ish line colors: Red `#DA291C`, Orange `#ED8B00`, Blue `#003DA5`,
  Green `#00843D`. The **Mattapan trolley rides under the Red Line** (red family) as a
  branch off Ashmont — not a separate top-level line.

## Current state

Scaffolded Vite + React + TypeScript app (`src/`), `localStorage` persistence. Renders the
MBTA as a strip-map — each branch is a colored spine with tappable station bullets — plus a
progress header, per-line tabs, a line-complete celebration banner, and a share card.
Station data is currently the **static fallback** in `src/data.ts`.

## Key design decisions (carry these forward)

- **Visited state is keyed by station NAME, not by line**, stored as a map
  `{ stationName: ISODate | null }` (`src/storage.ts`). Transfer stations (Park Street,
  Downtown Crossing, State, Government Center, Haymarket, North Station, JFK/UMass, Kenmore,
  Copley, Ashmont, Lechmere…) count once and fill across every branch they appear on. The
  overall count is unique stations; per-line/branch counts derive from the same set.
- **Marking is one tap; un-marking is not.** Tapping an unvisited station marks it with
  today's date. Tapping a visited station does NOT remove it — removal is a separate,
  confirmed action (the `✕` on a visited row) so a stray tap can't wipe a recorded date.
- **Strip-map over dashboard cards.** Lean into the MBTA's visual language. The "collect the
  map" mechanic is the whole point.
- **Mobile-first.** Tap targets ≥ 40px, responsive, respect `prefers-reduced-motion`.

## Next: live data from the MBTA V3 API (authoritative, no key needed)

Replace the static `src/data.ts` list with a live fetch (keep the static list as an offline
fallback + a "Sync from MBTA" button with a "last synced" timestamp). Because the MBTA keeps
changing the map, **live sync is the feature, not a nicety.**

Use **canonical route patterns**, whose representative trip's stops are the full ordered set
of physical stops on each branch (including infrequently served / closed ones — exactly what
a completion checklist wants). Single request:

```
https://api-v3.mbta.com/route_patterns
  ?filter[route]=Red,Mattapan,Orange,Blue,Green-B,Green-C,Green-D,Green-E
  &filter[canonical]=true
  &include=representative_trip.stops
  &fields[stop]=name
```

Parse (JSON:API):
- `data[]` = route patterns. Use `attributes.canonical === true`; prefer
  `attributes.direction_id === 0` (fall back to 1 if a route has no dir-0 canonical).
  `relationships.route.data.id` → route id; `relationships.representative_trip.data.id` → trip id.
- `included[]` mixes `type:"trip"` (has `relationships.stops.data` = **ordered** stop ids) and
  `type:"stop"` (has `attributes.name`).
- For each canonical pattern: trip → ordered stop ids → map to names = the branch's ordered
  station list. Red yields two patterns (Ashmont + Braintree). **Mattapan** comes back as its
  own route id — group it under the Red Line here. Green-B/C/D/E are four route ids → group
  all four under one "Green" line.

No API key required (20 req/min unauthenticated — one call is plenty); CORS enabled for
browser GETs.

### Verified current facts (June 2026 — don't re-derive)

- Green branch terminals: **B** Government Center ↔ Boston College; **C** Government Center ↔
  Cleveland Circle; **D** Union Square ↔ Riverside; **E** Medford/Tufts ↔ Heath Street.
- GLX **Union Square** branch is operated as part of **D**; **Medford/Tufts** as part of **E**.
  B and C terminate downtown at Government Center (they do NOT run to North Station).
- GLX stations: Lechmere (relocated/elevated), East Somerville, Gilman Square, Magoun Square,
  Ball Square, Medford/Tufts, and Union Square.
- **Symphony** (E) is bypassed June 2026 → May 2029 for reconstruction — trains pass through
  but don't stop. The station still exists; keep it in the checklist.
- Pending B-branch accessibility work (≈2026–2027) will close Blandford Street, consolidate
  Allston St + Warren St, consolidate Chestnut Hill Ave + South St, and relocate Boston
  College — another reason to source stations live.

## Then: per-station visit dates

- The storage shape is already the map `{ stationName: ISODate | null }` — no migration needed.
- Each visited row gets an editable `<input type="date">` (native picker on mobile). Editing
  the date must not toggle/remove the row (`stopPropagation`).
- Share card additions: visit **date range** (earliest → latest, "Mon YYYY") and a small
  cumulative **completion-over-time** sparkline (skip if < 2 dated visits).
- Photos are explicitly **out of scope**.

## Roadmap (after dates)

- Real geographic coordinates (the API can include them; `mbta_rapid_transit/` shapefiles and
  `map.html` are reference assets) so the strip-map can become an actual schematic map.
- Commuter Rail + Silver Line for true completionists (separate toggle; big station jump).
- Milestone moments worth screenshotting when a line is closed out.
- Export/share polish for @a.through.t; optional poster export.

## Stack / deploy

Vite + React + TypeScript; `localStorage`; single-page app, no backend. `vite.config.ts` sets
the production `base` to `/a-through-t/` for GitHub Pages; dev/preview serve from root.
