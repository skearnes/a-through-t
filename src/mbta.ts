/**
 * Live station data from the MBTA V3 API.
 *
 * The authoritative source for the completion checklist is each route's
 * representative trip, whose ordered stops are the full set of physical stops on
 * a branch — including infrequently served and temporarily closed ones, exactly
 * what a completion checklist wants. Rail lines expose this as canonical route
 * patterns; the Silver Line (BRT) has none, so its most complete typical pattern
 * is used instead. The static list in `data.ts` stays as an offline fallback.
 *
 * One unauthenticated GET is enough (the API allows 20 req/min, CORS-enabled).
 */

import type { Line, Route } from "./data";

/**
 * Display lines and the API route ids that roll up into each. Mattapan is a Red
 * Line trolley branch, the four Green branches are one line, and the six Silver
 * Line bus routes are one line — each is grouped here rather than surfaced as a
 * separate top-level line. Order is the order lines and their branches render in.
 */
const LINE_META: { id: string; name: string; color: string; routeIds: string[] }[] = [
  { id: "red", name: "Red Line", color: "#DA291C", routeIds: ["Red", "Mattapan"] },
  { id: "orange", name: "Orange Line", color: "#ED8B00", routeIds: ["Orange"] },
  { id: "blue", name: "Blue Line", color: "#003DA5", routeIds: ["Blue"] },
  {
    id: "green",
    name: "Green Line",
    color: "#00843D",
    routeIds: ["Green-B", "Green-C", "Green-D", "Green-E"],
  },
  {
    id: "silver",
    name: "Silver Line",
    color: "#7C878E",
    routeIds: ["741", "742", "743", "751", "749", "746"],
  },
];

/** Clear branch labels for the Silver Line's numeric API route ids. */
const SILVER_LABELS: Record<string, string> = {
  "741": "SL1 · Logan Airport",
  "742": "SL2 · Design Center",
  "743": "SL3 · Chelsea",
  "751": "SL4 · Nubian",
  "749": "SL5 · Nubian",
  "746": "SLW · Silver Line Way",
};

/** Branch letters for the Green Line's per-branch route ids. */
const GREEN_LETTERS: Record<string, string> = {
  "Green-B": "B",
  "Green-C": "C",
  "Green-D": "D",
  "Green-E": "E",
};

const ROUTES = LINE_META.flatMap((l) => l.routeIds);

const API_URL =
  "https://api-v3.mbta.com/route_patterns" +
  `?filter[route]=${ROUTES.join(",")}` +
  "&include=representative_trip.stops" +
  "&fields[stop]=name";

/** A JSON:API resource identifier ({ type, id }). */
interface Ref {
  type: string;
  id: string;
}

interface Resource {
  type: string;
  id: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: Ref | Ref[] | null }>;
}

interface ApiResponse {
  data?: Resource[];
  included?: Resource[];
}

function relRef(res: Resource, name: string): Ref | null {
  const data = res.relationships?.[name]?.data;
  return data && !Array.isArray(data) ? data : null;
}

function relRefs(res: Resource, name: string): Ref[] {
  const data = res.relationships?.[name]?.data;
  return Array.isArray(data) ? data : [];
}

/**
 * Fetch the canonical station lists from the MBTA V3 API.
 *
 * @returns Lines in the same shape as the static `data.ts` list, one branch per
 *   route pattern with stations in physical order.
 * @throws If the request fails or the response can't be parsed into any lines.
 */
export async function fetchLines(): Promise<Line[]> {
  const res = await fetch(API_URL, { headers: { Accept: "application/vnd.api+json" } });
  if (!res.ok) throw new Error(`MBTA API returned ${res.status} ${res.statusText}`);
  const body: ApiResponse = await res.json();

  const trips = new Map<string, Resource>();
  const stopNames = new Map<string, string>();
  for (const inc of body.included ?? []) {
    if (inc.type === "trip") trips.set(inc.id, inc);
    else if (inc.type === "stop") {
      const name = inc.attributes?.name;
      if (typeof name === "string") stopNames.set(inc.id, name);
    }
  }

  // Ordered stop names for a pattern's representative trip, dropping any stop we
  // couldn't resolve a name for and collapsing accidental adjacent repeats.
  const stationsFor = (pattern: Resource): string[] => {
    const trip = trips.get(relRef(pattern, "representative_trip")?.id ?? "");
    if (!trip) return [];
    const names: string[] = [];
    for (const ref of relRefs(trip, "stops")) {
      const name = stopNames.get(ref.id);
      if (name && name !== names[names.length - 1]) names.push(name);
    }
    return names;
  };

  // Group every returned pattern by route; selection (canonical vs. typical)
  // happens per route below.
  const byRoute = new Map<string, Resource[]>();
  for (const pattern of body.data ?? []) {
    const routeId = relRef(pattern, "route")?.id;
    if (!routeId) continue;
    (byRoute.get(routeId) ?? byRoute.set(routeId, []).get(routeId)!).push(pattern);
  }

  const toRoute = (id: string, label: string, stations: string[]): Route => ({
    id,
    label,
    stations,
  });

  // Default branch label: the Silver Line's named services, the Green Line's
  // branch letter + terminal, otherwise the two endpoints.
  const branchLabel = (routeId: string, stations: string[]): string => {
    if (SILVER_LABELS[routeId]) return SILVER_LABELS[routeId];
    const letter = GREEN_LETTERS[routeId];
    if (letter) return `${letter} — ${stations[stations.length - 1]}`;
    return `${stations[0]} – ${stations[stations.length - 1]}`;
  };

  const routesForRoute = (routeId: string): Route[] => {
    const patterns = byRoute.get(routeId) ?? [];

    // Rail routes have canonical patterns. Prefer direction 0, falling back to
    // 1 only if a route has no canonical dir-0.
    const canonical = patterns.filter((p) => p.attributes?.canonical === true);
    if (canonical.length > 0) {
      const dir0 = canonical.filter((p) => p.attributes?.direction_id === 0);
      const chosen = dir0.length > 0 ? dir0 : canonical;
      const built = chosen
        .map((p) => ({ id: p.id, stations: stationsFor(p) }))
        .filter((b) => b.stations.length > 0);
      if (built.length === 0) return [];

      // A route with several canonical branches (the Red Line's Ashmont +
      // Braintree) shares a northern trunk. Factor the common leading stops
      // into one section and give each branch only its divergent tail, so the
      // trunk isn't repeated — matching how the map draws it.
      if (built.length >= 2) {
        const lists = built.map((b) => b.stations);
        const minLen = Math.min(...lists.map((l) => l.length));
        let prefix = 0;
        while (prefix < minLen && lists.every((l) => l[prefix] === lists[0][prefix])) {
          prefix += 1;
        }
        const routes: Route[] = [];
        if (prefix > 0) {
          const trunk = lists[0].slice(0, prefix);
          routes.push(
            toRoute(`${routeId}-trunk`, `${trunk[0]} – ${trunk[trunk.length - 1]}`, trunk),
          );
        }
        for (const b of built) {
          const tail = b.stations.slice(prefix);
          if (tail.length > 0) {
            routes.push(toRoute(`${routeId}-${b.id}`, `${tail[tail.length - 1]} branch`, tail));
          }
        }
        return routes;
      }

      const only = built[0];
      return [toRoute(`${routeId}-${only.id}`, branchLabel(routeId, only.stations), only.stations)];
    }

    // Bus routes (Silver Line) have no canonical patterns, so use the single
    // most complete typical pattern — that captures every stop on the branch.
    const typical = patterns.filter((p) => p.attributes?.typicality === 1);
    const pool = typical.length > 0 ? typical : patterns;
    let best: Resource | null = null;
    let bestStations: string[] = [];
    for (const pattern of pool) {
      const stations = stationsFor(pattern);
      if (stations.length > bestStations.length) {
        best = pattern;
        bestStations = stations;
      }
    }
    return best ? [toRoute(`${routeId}-${best.id}`, branchLabel(routeId, bestStations), bestStations)] : [];
  };

  const lines: Line[] = [];
  for (const meta of LINE_META) {
    const routes = meta.routeIds.flatMap(routesForRoute);
    if (routes.length === 0) continue;
    lines.push({ id: meta.id, name: meta.name, color: meta.color, routes });
  }

  if (lines.length === 0) throw new Error("MBTA API returned no usable station data");
  return lines;
}
