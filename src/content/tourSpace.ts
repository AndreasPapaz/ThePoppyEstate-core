/**
 * The Poppy Estate building, described as data for the /tour-space-3d page.
 *
 * One source drives the 3D model, the 2D fallback and the room cards.
 *
 * Coordinates are in FEET, in "plan" space, matching the published floor plans:
 *   x: along the building's length, from the NW (tower / ghost-sign) end toward the SE end (River St side)
 *   y: across the building, from the NE (parking lot / patio) side toward the SW (Gale St) side
 * The plans were traced in image pixels and converted with one scale per floor (see `plan()`),
 * so a dev overlay of the plan image lines up exactly with the model.
 *
 * Real-world orientation (from the OpenStreetMap footprint, way 656620271): the long axis runs
 * on a 133° bearing, so the parking-lot facade faces roughly north-east.
 */

export type Pt = [number, number];
/** Axis-aligned rectangle: [x0, y0, x1, y1]. */
export type Rect = [number, number, number, number];
export type Seg = [Pt, Pt];
export type FloorId = "1f" | "2f";
export type Facade = "ne" | "sw" | "nw" | "se";

export type RoomPhoto = { src: string; alt: string };

export type Room = {
  id: string;
  name: string;
  floor: FloorId;
  /** Floor area outline, used for the 3D hit area, highlight and the 2D fallback. */
  polygon: Pt[];
  description: string;
  capacity?: { seated?: number; standing?: number };
  photos: RoomPhoto[];
  /** Featured rooms get a prominent marker and appear first in the room list. */
  featured: boolean;
};

export type Floor = {
  id: FloorId;
  label: string;
  elevationFt: number;
  ceilingFt: number;
  floorFinish: "concrete" | "hardwood";
  /** Interior partition walls (door gaps are simply left out). */
  walls: Seg[];
  /** Full-height solid blocks: elevator shafts, chases. */
  shafts: Rect[];
  /** Waist-high blocks: bar counters. */
  counters: Rect[];
  stairs: Rect[];
  columns: Pt[];
  rooms: Room[];
  /** Published floor-plan image (cropped to the outer wall line) for the dev overlay. */
  planImage: { src: string; widthFt: number; heightFt: number };
};

export const BUILDING_LENGTH_FT = 146;

/** Pixel → feet converter for one traced plan image. */
function plan(originX: number, originY: number, lengthPx: number) {
  const s = BUILDING_LENGTH_FT / lengthPx;
  const r = (n: number) => Math.round(n * 100) / 100;
  const pt = (x: number, y: number): Pt => [r((x - originX) * s), r((y - originY) * s)];
  return {
    scale: s,
    pt,
    rect: (x0: number, y0: number, x1: number, y1: number): Rect => [...pt(x0, y0), ...pt(x1, y1)],
    seg: (x0: number, y0: number, x1: number, y1: number): Seg => [pt(x0, y0), pt(x1, y1)],
    poly: (...xy: number[]): Pt[] => {
      const out: Pt[] = [];
      for (let i = 0; i < xy.length; i += 2) out.push(pt(xy[i], xy[i + 1]));
      return out;
    },
    grid: (xs: number[], ys: number[], skip: Pt[] = []): Pt[] =>
      ys.flatMap((y) => xs.filter((x) => !skip.some(([sx, sy]) => sx === x && sy === y)).map((x) => pt(x, y))),
  };
}

// Outer wall lines in the plan images: 1F x 106–1951, y 202–1121 px; 2F x 67–1906, y 219–1137 px.
const P1 = plan(106, 202, 1845);
const P2 = plan(67, 219, 1839);

export const BUILDING_WIDTH_FT = Math.round(919 * P1.scale * 10) / 10; // ≈ 72.7 ft

/** Storey heights, ground up (ground storey is taller, matching the facade's buff-brick base). */
export const STOREY_HEIGHTS_FT = [14.5, 12, 12, 12] as const;
export const ROOF_FT = STOREY_HEIGHTS_FT.reduce((a, b) => a + b, 0);
export const storeyBase = (i: number) => STOREY_HEIGHTS_FT.slice(0, i).reduce((a, b) => a + b, 0);

/** Stair/elevator core, which rises above the roof as the brick tower. */
export const TOWER: { rect: Rect; topFt: number } = {
  rect: [0, 0, P1.pt(343, 0)[0], P1.pt(0, 490)[1]],
  topFt: ROOF_FT + 14,
};

const TOUR_IMG = "/assets/tour-3d";
const HOME_IMG = "/assets/home";

const photos = {
  ceremony: { src: `${TOUR_IMG}/main-hall-ceremony.webp`, alt: "Ceremony in the Main Hall, guests seated either side of an aisle between white timber columns" },
  reception: { src: `${TOUR_IMG}/celebration-hall-reception.webp`, alt: "Long reception table under a hanging floral installation in the Celebration Hall" },
  bar: { src: `${HOME_IMG}/bar_view.jpg`, alt: "The marble-topped bar with a fluted front, brass sconces and a wagon-wheel chandelier" },
  lounge: { src: `${HOME_IMG}/lobby.jpeg`, alt: "Lounge with velvet sofas, marble tables and paneled white walls" },
  patio: { src: `${TOUR_IMG}/exterior-tower-corner.webp`, alt: "The tower corner of the building with the fenced patio and entry doors" },
} satisfies Record<string, RoomPhoto>;

const HALL_CAPACITY = { seated: 350, standing: 750 };

const floor1: Floor = {
  id: "1f",
  label: "1st floor",
  elevationFt: 0,
  ceilingFt: 13.5,
  floorFinish: "concrete",
  walls: [
    // stair & elevator core
    P1.seg(232, 204, 232, 325),
    P1.seg(108, 325, 291, 325),
    P1.seg(329, 325, 372, 325),
    P1.seg(372, 280, 372, 325),
    P1.seg(340, 325, 340, 490),
    P1.seg(108, 490, 235, 490),
    P1.seg(262, 490, 343, 490),
    // kitchen
    P1.seg(108, 756, 164, 756),
    P1.seg(203, 756, 471, 756),
    P1.seg(519, 756, 519, 1037),
    P1.seg(108, 866, 471, 866),
    // restrooms & storage
    P1.seg(403, 866, 403, 1037),
    P1.seg(403, 1036, 519, 1036),
    P1.seg(108, 992, 166, 992),
    P1.seg(176, 992, 252, 992),
    P1.seg(296, 992, 354, 992),
    P1.seg(325, 992, 325, 1055),
    P1.seg(197, 992, 197, 1080),
    // bridal suite & private restroom
    P1.seg(1737, 204, 1737, 313),
    P1.seg(1737, 355, 1737, 604),
    P1.seg(1737, 302, 1787, 302),
    P1.seg(1826, 204, 1826, 302),
    P1.seg(1737, 604, 1948, 604),
    // lounge / street entry / coat check
    P1.seg(1737, 806, 1948, 806),
    P1.seg(1800, 907, 1886, 907),
    P1.seg(1737, 897, 1737, 1118),
    P1.seg(1880, 907, 1880, 1118),
  ],
  shafts: [P1.rect(108, 204, 232, 325)],
  counters: [P1.rect(108, 490, 136, 756), P1.rect(234, 546, 261, 756)],
  stairs: [P1.rect(108, 325, 340, 490), P1.rect(1884, 910, 1926, 1118)],
  columns: P1.grid([318, 520, 726, 929, 1132, 1335, 1538, 1739], [375, 566, 756, 948], [[318, 375]]),
  rooms: [
    {
      id: "main-hall",
      name: "Main Hall",
      floor: "1f",
      polygon: P1.poly(372, 204, 1737, 204, 1737, 1118, 519, 1118, 519, 756, 300, 756, 300, 490, 343, 490, 343, 327, 372, 327),
      description:
        "The heart of the first floor: whitewashed brick, original white timber columns and beams, and polished concrete floors under wagon-wheel chandeliers. Room for your ceremony or a full reception.",
      capacity: HALL_CAPACITY,
      photos: [photos.ceremony],
      featured: true,
    },
    {
      id: "bar-1f",
      name: "Bar",
      floor: "1f",
      polygon: P1.poly(108, 490, 300, 490, 300, 756, 108, 756),
      description: "The grand marble bar, set against black-painted brick with brass sconces, opening straight onto the Main Hall.",
      photos: [photos.bar],
      featured: true,
    },
    {
      id: "bridal-suite",
      name: "Bridal Suite",
      floor: "1f",
      polygon: P1.poly(1737, 204, 1948, 204, 1948, 604, 1737, 604),
      description:
        "A private suite with its own restroom and an antique wood and marble three-chair barber cabinet imported from Italy, so the whole bridal party can get ready together.",
      photos: [],
      featured: true,
    },
    {
      id: "lounge",
      name: "Lounge",
      floor: "1f",
      polygon: P1.poly(1737, 604, 1948, 604, 1948, 806, 1737, 806),
      description: "A paneled lounge off the Main Hall with velvet seating and marble tables, for quieter moments during the party.",
      photos: [photos.lounge],
      featured: true,
    },
    {
      id: "patio-entry",
      name: "Patio Entry",
      floor: "1f",
      polygon: P1.poly(232, 204, 372, 204, 372, 325, 232, 325),
      description: "The entrance from the fenced patio and private parking lot, at the foot of the brick tower, next to the elevator.",
      photos: [photos.patio],
      featured: true,
    },
    {
      id: "street-entry",
      name: "Street Entry",
      floor: "1f",
      polygon: P1.poly(1737, 806, 1948, 806, 1948, 907, 1737, 907),
      description: "The street-side entrance at the south-east end of the building, opening into the Main Hall.",
      photos: [],
      featured: false,
    },
    {
      id: "coat-check",
      name: "Coat Check",
      floor: "1f",
      polygon: P1.poly(1737, 907, 1880, 907, 1880, 1118, 1737, 1118),
      description: "Coat check beside the street entry, staffed during your event.",
      photos: [],
      featured: false,
    },
    {
      id: "kitchen-1f",
      name: "Kitchen",
      floor: "1f",
      polygon: P1.poly(108, 756, 519, 756, 519, 866, 108, 866),
      description: "Catering kitchen behind the bar for your caterer's team.",
      photos: [],
      featured: false,
    },
    {
      id: "storage-1f",
      name: "Storage",
      floor: "1f",
      polygon: P1.poly(403, 866, 519, 866, 519, 1036, 403, 1036),
      description: "Back-of-house storage.",
      photos: [],
      featured: false,
    },
    {
      id: "womens-1f",
      name: "Women's Restroom",
      floor: "1f",
      polygon: P1.poly(108, 866, 403, 866, 403, 992, 108, 992),
      description: "First-floor women's restroom.",
      photos: [],
      featured: false,
    },
    {
      id: "mens-1f",
      name: "Men's Restroom",
      floor: "1f",
      polygon: P1.poly(108, 992, 325, 992, 325, 1118, 108, 1118),
      description: "First-floor men's restroom.",
      photos: [],
      featured: false,
    },
    {
      id: "core-1f",
      name: "Stairs & Elevator",
      floor: "1f",
      polygon: P1.poly(108, 204, 232, 204, 232, 325, 343, 325, 343, 490, 108, 490),
      description: "Stairs and elevator up to the Celebration Hall on the second floor.",
      photos: [],
      featured: false,
    },
  ],
  planImage: { src: `${TOUR_IMG}/plans/plan-1f.webp`, widthFt: BUILDING_LENGTH_FT, heightFt: BUILDING_WIDTH_FT },
};

const floor2: Floor = {
  id: "2f",
  label: "2nd floor",
  elevationFt: storeyBase(1),
  ceilingFt: 11,
  floorFinish: "hardwood",
  walls: [
    // stair & elevator core
    P2.seg(192, 219, 192, 339),
    P2.seg(67, 339, 251, 339),
    P2.seg(301, 339, 301, 501),
    // kitchen & pantry
    P2.seg(67, 501, 483, 501),
    P2.seg(481, 501, 481, 638),
    P2.seg(481, 718, 481, 882),
    P2.seg(67, 882, 590, 882),
    // restrooms & groom's suite
    P2.seg(364, 882, 364, 1054),
    P2.seg(588, 882, 588, 1054),
    P2.seg(414, 1052, 590, 1052),
    P2.seg(67, 1004, 314, 1004),
    P2.seg(282, 1004, 282, 1071),
  ],
  shafts: [P2.rect(67, 219, 192, 339), P2.rect(656, 219, 712, 485), P2.rect(1265, 219, 1320, 485)],
  counters: [P2.rect(483, 773, 508, 882), P2.rect(560, 773, 590, 882)],
  stairs: [P2.rect(67, 339, 301, 501)],
  columns: P2.grid(
    [277, 481, 683, 885, 1089, 1291, 1495, 1694],
    [392, 584, 774, 964],
    [
      [277, 392],
      [683, 392],
      [1291, 392],
    ],
  ),
  rooms: [
    {
      id: "celebration-hall",
      name: "Celebration Hall",
      floor: "2f",
      polygon: P2.poly(301, 219, 1901, 219, 1901, 1133, 590, 1133, 590, 773, 483, 773, 483, 501, 301, 501),
      description:
        "A wide-open second-floor hall with original hardwood floors, white timber columns and tall windows on every side. Ideal for a seated dinner, dancing, or both.",
      capacity: HALL_CAPACITY,
      photos: [photos.reception],
      featured: true,
    },
    {
      id: "bar-2f",
      name: "Bar",
      floor: "2f",
      polygon: P2.poly(483, 773, 590, 773, 590, 882, 483, 882),
      description: "The second-floor bar, steps from the dance floor.",
      photos: [],
      featured: true,
    },
    {
      id: "grooms-suite",
      name: "Groom's Suite",
      floor: "2f",
      polygon: P2.poly(364, 882, 590, 882, 590, 1052, 364, 1052),
      description: "A private suite with a large TV, a stocked whiskey bar and vintage games.",
      photos: [],
      featured: true,
    },
    {
      id: "kitchen-2f",
      name: "Kitchen & Pantry",
      floor: "2f",
      polygon: P2.poly(67, 501, 481, 501, 481, 882, 67, 882),
      description: "A full kitchen and pantry serving the Celebration Hall.",
      photos: [],
      featured: true,
    },
    {
      id: "womens-2f",
      name: "Women's Restroom",
      floor: "2f",
      polygon: P2.poly(67, 882, 364, 882, 364, 1004, 67, 1004),
      description: "Second-floor women's restroom.",
      photos: [],
      featured: false,
    },
    {
      id: "mens-2f",
      name: "Men's Restroom",
      floor: "2f",
      polygon: P2.poly(67, 1004, 282, 1004, 282, 1133, 67, 1133),
      description: "Second-floor men's restroom.",
      photos: [],
      featured: false,
    },
    {
      id: "core-2f",
      name: "Stairs & Elevator",
      floor: "2f",
      polygon: P2.poly(67, 219, 301, 219, 301, 501, 67, 501),
      description: "Stairs and elevator down to the Main Hall and the patio entry.",
      photos: [],
      featured: false,
    },
  ],
  planImage: { src: `${TOUR_IMG}/plans/plan-2f.webp`, widthFt: BUILDING_LENGTH_FT, heightFt: Math.round(918 * P2.scale * 10) / 10 },
};

export const floors: readonly Floor[] = [floor1, floor2];
export const allRooms: readonly Room[] = floors.flatMap((f) => f.rooms);
export const roomById = (id: string) => allRooms.find((r) => r.id === id);
export const floorById = (id: FloorId) => floors.find((f) => f.id === id)!;

/* ---------------------------------------------------------------- exterior */

/** A window or door opening on a facade. `at` is the centre, in feet along the facade (see FACADE_AXIS). */
export type Opening = { at: number; width: number; kind: "window" | "door" | "glass-door" };

/**
 * Facades are measured along their length:
 *   ne / sw: along x (0 = NW end)      nw / se: along y (0 = NE side)
 */
export const FACADE_AXIS: Record<Facade, "x" | "y"> = { ne: "x", sw: "x", nw: "y", se: "y" };

const swBays = Array.from({ length: 12 }, (_, i) => 8 + i * ((BUILDING_LENGTH_FT - 16) / 11));

/**
 * Window rhythm per facade and storey (index 0 = ground storey), traced from the exterior photos:
 *   ne: exterior-parking-facade.webp (tower at the NW end, fire escape at the SE end)
 *   nw: exterior-tower-corner.webp (the ghost-sign end)
 *   sw: exterior-corner-before-renovation.webp (Gale St side, regular bays)
 *   se: no photo, so the same regular rhythm is assumed.
 */
export const FACADE_OPENINGS: Record<Facade, Opening[][]> = {
  ne: [
    [
      { at: 14.5, width: 5, kind: "door" },
      { at: 26, width: 9, kind: "glass-door" },
      { at: 39.1, width: 7.3, kind: "window" },
      { at: 55, width: 7.3, kind: "window" },
      { at: 71.1, width: 7.3, kind: "window" },
      { at: 87.3, width: 7.3, kind: "window" },
      { at: 103.6, width: 7.3, kind: "window" },
      { at: 120, width: 7.3, kind: "window" },
      { at: 136.8, width: 3.6, kind: "window" },
    ],
    ...Array.from({ length: 3 }, () => [
      { at: 24.7, width: 3.6, kind: "window" as const },
      { at: 39.1, width: 7.3, kind: "window" as const },
      { at: 55, width: 7.3, kind: "window" as const },
      { at: 71.1, width: 7.3, kind: "window" as const },
      { at: 87.3, width: 7.3, kind: "window" as const },
      { at: 103.6, width: 7.3, kind: "window" as const },
      { at: 120, width: 7.3, kind: "window" as const },
      { at: 136.8, width: 3.6, kind: "window" as const },
    ]),
  ],
  nw: Array.from({ length: 4 }, () => [
    { at: 16, width: 3.6, kind: "window" as const },
    { at: 34, width: 4.2, kind: "window" as const },
    { at: 49, width: 4.2, kind: "window" as const },
    { at: 63, width: 4.2, kind: "window" as const },
  ]),
  sw: Array.from({ length: 4 }, () => swBays.map((at) => ({ at, width: 4.4, kind: "window" as const }))),
  se: [
    [
      { at: 14, width: 4.2, kind: "window" },
      { at: 30, width: 4.2, kind: "window" },
      { at: 51.9, width: 6.5, kind: "glass-door" },
    ],
    ...Array.from({ length: 3 }, () => [12, 28, 44, 60].map((at) => ({ at, width: 4.2, kind: "window" as const }))),
  ],
};

/** Fenced, raised patio on the parking-lot side, below the tower. */
export const PATIO: Rect = [0, -14, 57, 0];
/** Black steel fire escape on the parking-lot facade, near the SE end. */
export const FIRE_ESCAPE: Rect = [100, -8, 134.5, 0];
/** Private parking lot on the NE side (not mapped in OpenStreetMap; placed from photos). */
export const PARKING_LOT: Rect = [-10, -95, 175, -14];
/** Ghost-sign lines painted on the NW end, top to bottom. */
export const GHOST_SIGN = ["INTERNATIONAL", "FARM MACHINES · WAGONS", "MOTOR TRUCKS · OIL TRACTORS · OIL ENGINES"] as const;

/* --------------------------------------------------------------- page copy */

export const tourSpaceCopy = {
  title: "Explore The Poppy Estate in 3D",
  intro:
    "Walk around our 1908 International Harvester building, then lift the roof to see both event floors. Tap any room for photos and details.",
  exploreInside: "Explore inside",
  backToExterior: "Back to exterior",
  roomsHeading: "Rooms on this floor",
  bookTour: "Book a tour",
  bookTourHref: "/contact",
  loading: "Loading the 3D tour…",
  fallbackNote: "Your browser can’t show the 3D tour, so here are the floor plans. Select a room for photos and details.",
  attribution: "Surroundings © OpenStreetMap contributors",
  close: "Close",
} as const;
