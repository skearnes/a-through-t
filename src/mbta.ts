/**
 * Live station data from the MBTA V3 API.
 *
 * The authoritative source for the completion checklist is the set of canonical
 * route patterns: each pattern's representative trip carries the full ordered
 * list of physical stops on a branch — including infrequently served and
 * temporarily closed ones, which is exactly what a completion checklist wants.
 * The static list in `data.ts` stays as an offline fallback.
 *
 * One unauthenticated GET is enough (the API allows 20 req/min, CORS-enabled).
 */

import { SILVER_LINE, type Line, type Route } from "./data";

/**
 * Display lines and the API route ids that roll up into each. Mattapan is a Red
 * Line trolley branch, and the four Green branches are one line — both are
 * grouped here rather than surfaced as separate top-level lines. Order is the
 * order lines and their branches render in.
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
];

const ROUTES = LINE_META.flatMap((l) => l.routeIds);

const API_URL =
  "https://api-v3.mbta.com/route_patterns" +
  `?filter[route]=${ROUTES.join(",")}` +
  "&filter[canonical]=true" +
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
 *   canonical route pattern with stations in physical order.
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

  // Group canonical patterns by route, preferring direction 0 and falling back
  // to direction 1 only for routes that have no canonical pattern in direction 0.
  const byRoute = new Map<string, Resource[]>();
  for (const pattern of body.data ?? []) {
    if (pattern.attributes?.canonical !== true) continue;
    const routeId = relRef(pattern, "route")?.id;
    if (!routeId) continue;
    (byRoute.get(routeId) ?? byRoute.set(routeId, []).get(routeId)!).push(pattern);
  }

  const routesForRoute = (routeId: string): Route[] => {
    const patterns = byRoute.get(routeId) ?? [];
    const dir0 = patterns.filter((p) => p.attributes?.direction_id === 0);
    const chosen = dir0.length > 0 ? dir0 : patterns;
    const routes: Route[] = [];
    for (const pattern of chosen) {
      const stations = stationsFor(pattern);
      if (stations.length === 0) continue;
      routes.push({
        id: `${routeId}-${pattern.id}`,
        label: `${stations[0]} – ${stations[stations.length - 1]}`,
        stations,
      });
    }
    return routes;
  };

  const lines: Line[] = [];
  for (const meta of LINE_META) {
    const routes = meta.routeIds.flatMap(routesForRoute);
    if (routes.length === 0) continue;
    lines.push({ id: meta.id, name: meta.name, color: meta.color, routes });
  }

  if (lines.length === 0) throw new Error("MBTA API returned no usable station data");

  // The Silver Line (BRT) has no canonical patterns to sync, so carry the
  // curated map-style list through alongside the freshly fetched rail lines.
  lines.push(SILVER_LINE);
  return lines;
}
