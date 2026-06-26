/**
 * Static MBTA rapid-transit station data — the offline fallback / seed.
 *
 * This is a hand-built starting point. The live MBTA V3 API
 * (canonical route patterns) is the authoritative source and will replace this
 * as the primary feed; these lists stay as an offline fallback. Verify branch
 * terminals against the API before treating them as gospel — the Green Line in
 * particular keeps shifting with the GLX extension.
 */

export interface Route {
  id: string;
  label: string;
  stations: string[];
}

export interface Line {
  id: string;
  name: string;
  color: string;
  routes: Route[];
}

/**
 * The Silver Line, as the map-style key stations rather than every bus stop.
 *
 * The Silver Line is bus rapid transit, so unlike the four rail lines it has no
 * canonical route patterns in the V3 API — its representative trips are a mix of
 * grade-separated stations and dozens of surface "Washington St @ …" bus stops.
 * This is a hand-curated list of the recognizable stations the rapid-transit map
 * shows; it is static and does not live-sync (the sync re-appends it as-is).
 */
export const SILVER_LINE: Line = {
  id: "silver",
  name: "Silver Line",
  color: "#7C878E",
  routes: [
    {
      id: "sl1",
      label: "SL1 — Logan Airport",
      stations: [
        "South Station",
        "Courthouse",
        "World Trade Center",
        "Silver Line Way",
        "Logan Terminal A",
        "Logan Terminal B",
        "Logan Terminal C",
        "Logan Terminal E",
      ],
    },
    {
      id: "sl2",
      label: "SL2 — Design Center",
      stations: [
        "South Station",
        "Courthouse",
        "World Trade Center",
        "Silver Line Way",
        "Design Center",
      ],
    },
    {
      id: "sl3",
      label: "SL3 — Chelsea",
      stations: [
        "South Station",
        "Courthouse",
        "World Trade Center",
        "Silver Line Way",
        "Eastern Avenue",
        "Box District",
        "Bellingham Square",
        "Chelsea",
      ],
    },
    {
      // SL4 (South Station) and SL5 (Downtown Crossing) both run the Washington
      // Street corridor to Nubian; map-style keeps only the named endpoints.
      id: "sl45",
      label: "SL4 / SL5 — Nubian",
      stations: ["South Station", "Nubian"],
    },
  ],
};

export const LINES: Line[] = [
  {
    id: "red",
    name: "Red Line",
    color: "#DA291C",
    routes: [
      {
        id: "red-trunk",
        label: "Alewife – JFK/UMass",
        stations: [
          "Alewife",
          "Davis",
          "Porter",
          "Harvard",
          "Central",
          "Kendall/MIT",
          "Charles/MGH",
          "Park Street",
          "Downtown Crossing",
          "South Station",
          "Broadway",
          "Andrew",
          "JFK/UMass",
        ],
      },
      {
        id: "red-ashmont",
        label: "Ashmont branch",
        stations: ["Savin Hill", "Fields Corner", "Shawmut", "Ashmont"],
      },
      {
        id: "red-braintree",
        label: "Braintree branch",
        stations: [
          "North Quincy",
          "Wollaston",
          "Quincy Center",
          "Quincy Adams",
          "Braintree",
        ],
      },
      {
        // The Mattapan Line is a Red Line trolley extension off Ashmont. It rides
        // under the Red family here rather than as its own line. Ashmont is shared
        // with the Ashmont branch and counts once (visited state is keyed by name).
        id: "mattapan",
        label: "Mattapan trolley (Ashmont – Mattapan)",
        stations: [
          "Ashmont",
          "Cedar Grove",
          "Butler",
          "Milton",
          "Central Avenue",
          "Valley Road",
          "Capen Street",
          "Mattapan",
        ],
      },
    ],
  },
  {
    id: "orange",
    name: "Orange Line",
    color: "#ED8B00",
    routes: [
      {
        id: "orange",
        label: "Oak Grove – Forest Hills",
        stations: [
          "Oak Grove",
          "Malden Center",
          "Wellington",
          "Assembly",
          "Sullivan Square",
          "Community College",
          "North Station",
          "Haymarket",
          "State",
          "Downtown Crossing",
          "Chinatown",
          "Tufts Medical Center",
          "Back Bay",
          "Massachusetts Avenue",
          "Ruggles",
          "Roxbury Crossing",
          "Jackson Square",
          "Stony Brook",
          "Green Street",
          "Forest Hills",
        ],
      },
    ],
  },
  {
    id: "blue",
    name: "Blue Line",
    color: "#003DA5",
    routes: [
      {
        id: "blue",
        label: "Wonderland – Bowdoin",
        stations: [
          "Wonderland",
          "Revere Beach",
          "Beachmont",
          "Suffolk Downs",
          "Orient Heights",
          "Wood Island",
          "Airport",
          "Maverick",
          "Aquarium",
          "State",
          "Government Center",
          "Bowdoin",
        ],
      },
    ],
  },
  {
    id: "green",
    name: "Green Line",
    color: "#00843D",
    routes: [
      {
        id: "green-core",
        label: "North & central trunk",
        stations: [
          "Medford/Tufts",
          "Ball Square",
          "Magoun Square",
          "Gilman Square",
          "East Somerville",
          "Union Square",
          "Lechmere",
          "Science Park/West End",
          "North Station",
          "Haymarket",
          "Government Center",
          "Park Street",
          "Boylston",
          "Arlington",
          "Copley",
          "Hynes Convention Center",
          "Kenmore",
        ],
      },
      {
        id: "green-b",
        label: "B — Boston College",
        stations: [
          "Blandford Street",
          "Boston University East",
          "Boston University Central",
          "Amory Street",
          "Babcock Street",
          "Packards Corner",
          "Harvard Avenue",
          "Griggs Street",
          "Allston Street",
          "Warren Street",
          "Washington Street",
          "Sutherland Road",
          "Chiswick Road",
          "Chestnut Hill Avenue",
          "South Street",
          "Boston College",
        ],
      },
      {
        id: "green-c",
        label: "C — Cleveland Circle",
        stations: [
          "Saint Mary's Street",
          "Hawes Street",
          "Kent Street",
          "Saint Paul Street",
          "Coolidge Corner",
          "Summit Avenue",
          "Brandon Hall",
          "Fairbanks Street",
          "Washington Square",
          "Tappan Street",
          "Dean Road",
          "Englewood Avenue",
          "Cleveland Circle",
        ],
      },
      {
        id: "green-d",
        label: "D — Riverside",
        stations: [
          "Fenway",
          "Longwood",
          "Brookline Village",
          "Brookline Hills",
          "Beaconsfield",
          "Reservoir",
          "Chestnut Hill",
          "Newton Centre",
          "Newton Highlands",
          "Eliot",
          "Waban",
          "Woodland",
          "Riverside",
        ],
      },
      {
        id: "green-e",
        label: "E — Heath Street",
        stations: [
          "Prudential",
          "Symphony",
          "Northeastern University",
          "Museum of Fine Arts",
          "Longwood Medical Area",
          "Brigham Circle",
          "Fenwood Road",
          "Mission Park",
          "Riverway",
          "Back of the Hill",
          "Heath Street",
        ],
      },
    ],
  },
  SILVER_LINE,
];

/** Set of every unique physical station name across all lines/branches. */
export function allStations(lines: Line[] = LINES): Set<string> {
  const s = new Set<string>();
  lines.forEach((l) => l.routes.forEach((r) => r.stations.forEach((n) => s.add(n))));
  return s;
}

/** Set of the unique station names served by a single line (across its branches). */
export function lineStations(line: Line): Set<string> {
  const s = new Set<string>();
  line.routes.forEach((r) => r.stations.forEach((n) => s.add(n)));
  return s;
}
