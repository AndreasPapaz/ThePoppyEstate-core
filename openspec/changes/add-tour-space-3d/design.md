# Design

## Context

See proposal.md for motivation and specs/venue-3d-tour/spec.md for required behavior.

Current state that shapes the approach:

- Next.js 16 App Router, React 19, Tailwind v4 + styled-components. Pages are thin server components (`src/app/<route>/page.tsx`) that wrap a `*View` client component in `BrandShell`; static content lives in `src/content/*.ts`. Metadata comes from `getMetadata()` in `src/lib/metadata.ts`; the sitemap is a hard-coded list in `src/app/sitemap.ts`.
- No 3D code exists yet. The only map-like precedent is `TourDayMap.tsx` (Leaflet, client-only).
- Per this Next version's lazy-loading guide, `next/dynamic(..., { ssr: false })` only works when called from a Client Component, and Server Components dynamically importing Client Components do not get automatic code splitting.
- Source material: the published 1st/2nd floor plans (each ~10,000 sqft, outline ~2.02:1 → ~142 ft × 70 ft; column grid ~15.5 ft), three exterior photos, two interior event photos supplied for this change, plus existing `public/assets/home/` photos (`east_profile.jpeg` — same view as the supplied rear facade, `bar_view.jpg`, `lobby.jpeg`).
- Orientation derived from photos + plans: the plan's top edge is the parking-lot (east) facade; its top-left corner (stairs + elevator + patio entry) is the tower; the plan's left edge is the ghost-sign (north) end; the plan's bottom edge is the street (west) facade with ~12 window bays; the fire escape is on the east facade at the south end. The building is 4 storeys plus a tower roughly one storey taller; only floors 1–2 are event space.

## Goals / Non-Goals

**Goals:**
- A recognisable, attractive model that reads as *this* building at a glance, built entirely in code from a data description — no Blender/3D-artist dependency to iterate.
- One data source for room layout that drives the 3D model, the 2D fallback, and the room cards (and can later drive a planning tool).
- Fast first paint of the page shell; scene loads progressively, client-only.

**Non-Goals:**
- Photogrammetry or photoreal accuracy; window-by-window fidelity on facades we have no photos of (south end) — those are filled with the same window rhythm.
- Real-time shadows, reflections, or post-processing on mobile.
- Any interior detail for floors 3–4 or the basement.

## Decisions

### D1. React Three Fiber + drei, loaded client-only
Use `three`, `@react-three/fiber` (v9 targets React 19) and `@react-three/drei` (`OrbitControls`/`CameraControls`, `Html`, `useTexture`, `Bounds`, `AdaptiveDpr`, `PerformanceMonitor`).

Structure:
```
src/app/tour-space-3d/page.tsx        (server: metadata noindex, BrandShell)
  └─ src/components/TourSpaceView.tsx (client: intro copy, controls, room card, state)
       ├─ next/dynamic(() => import("./tour3d/TourScene"), { ssr: false, loading: <Loader/> })
       └─ src/components/tour3d/FloorPlanFallback.tsx (2D SVG)
```
*Alternative:* vanilla three.js in a `useEffect` (as with Leaflet). Rejected — the scene has many small parts (rooms, hover, markers, transitions) that compose better as React components, and drei supplies camera controls, HTML overlays and texture loading we would otherwise hand-roll.

### D2. Procedural model from a typed floor-plan data module
`src/content/tourSpace.ts` describes the building in feet, in plan coordinates (origin at the plan's top-left corner, x → along the 142 ft length, y → across the 70 ft width), converted to scene units (1 unit = 1 ft) with a single orientation transform.

```ts
type Floor = {
  id: "1f" | "2f";
  label: string;
  elevationFt: number;       // 0, ~16
  floorFinish: "concrete" | "hardwood";
  walls: { from: [number, number]; to: [number, number]; thickness?: number }[];
  openings: { wallIndex: number; at: number; width: number; kind: "door" | "window" }[];
  columns: [number, number][];        // generated from grid spec, with exclusions
  rooms: Room[];
};
type Room = {
  id: string; name: string; floor: Floor["id"];
  polygon: [number, number][];        // used for 3D hit area, 2D fallback, highlight
  description: string;
  capacity?: { seated?: number; standing?: number };
  photos: { src: string; alt: string }[];
  featured: boolean;                  // gets a marker + appears in keyboard list
};
```
Geometry builders: walls → extruded boxes (merged per floor); columns → one `InstancedMesh`; rooms → invisible flat meshes for raycasting plus an outline/fill for highlight; exterior shell → extruded footprint per storey with window openings placed by a bay rhythm per facade.

*Alternative:* model in Blender and ship a glTF. Rejected for v1 — nobody on the project owns a 3D tool, every layout tweak would need a re-export, and the data module doubles as the source for the fallback and room cards. A glTF can still be introduced later for hero pieces (chandeliers, fire escape) without changing the data model.

### D3. Materials: small tileable textures + a few bespoke decals
- Tileable, ≤512 px, KTX2/WebP: dark red-brown brick (upper storeys), buff brick (ground storey), whitewashed brick (interior), stained concrete (1F), hardwood (2F), tongue-and-groove ceiling.
- Bespoke textures with alpha: ghost-sign decal for the north tower face (traced from photos, "INTERNATIONAL / FARM MACHINES … / MOTOR TRUCKS …" + IH roundel), tower monogram ring, window glass (dark with warm emissive at night-ish setting).
- Simple procedural pieces: black window frames, fire escape (boxes + thin rails), patio fence (instanced pickets), hedges (instanced rounded boxes), wagon-wheel chandeliers (torus + small cylinders, low poly, instanced per floor).
- Lighting: hemisphere + one directional "late afternoon" sun; no shadow maps on mobile (a baked soft contact-shadow texture under the building instead); desktop may enable a single shadow-casting light behind `PerformanceMonitor`.

### D4. Camera as a small state machine
```
 exterior --enter--> cutaway(floor) --select(room)--> room(roomId)
    ^                    |   ^  \__switch floor__/        |
    |____back____________|   |_________close______________|
```
State lives in `TourSpaceView` (`{ mode, floor, roomId }`) so DOM controls and canvas share it. Transitions use drei `CameraControls.setLookAt(..., enableTransition)`; with `prefers-reduced-motion` transitions are disabled and auto-rotate is off. Cutaway hides the roof and all storeys above the selected floor (opacity fade, then `visible=false`) and the exterior wall of the near side is lowered to a sill height so the floor reads like a dollhouse.

*Alternative:* URL-driven state (`?floor=2f&room=celebration-hall`). Worth adding (shareable deep links) but deferred; the state shape is chosen so it can be mirrored into search params later without changes.

### D5. Fallback and failure handling
- Before mounting the canvas, a cheap WebGL capability check (create a context on an offscreen canvas). If it fails, render `FloorPlanFallback`.
- An error boundary around the dynamic scene and a `webglcontextlost` listener switch to the fallback at runtime.
- The fallback renders both floors as SVG from the same `rooms[].polygon` data — no raster floor-plan images needed, and labels/rooms always match the 3D model.

### D6. Accessible DOM overlay controls
Floor switcher, "Explore inside" / "Back to exterior", and a "Rooms on this floor" list are ordinary buttons beside/over the canvas. The room card is a dialog (focus moved in, Escape closes, focus returned). 3D room markers on touch are drei `Html` buttons that call the same handlers.

### D7. Page metadata and routing
`page.tsx` uses `getMetadata({ path: "/tour-space-3d", ... })` with `robots: { index: false, follow: false }` (same pattern as `/tour-day`). Not added to `sitemap.ts`. "Book a tour" links to `/contact`.

## Risks / Trade-offs

- [Hand-built model looks "gamey" up close] → Camera limits keep the visitor at architectural-model distance; real photos carry the eye-level impression in room cards.
- [Floor-plan tracing errors / orientation mistakes] → Single orientation transform in one place; acceptance check overlays the published plan image on the top-down cutaway during development (dev-only toggle).
- [Bundle size: three + r3f + drei ≈ 250–350 KB gz] → Client-only dynamic import on this route only; import drei helpers individually; verify with `next build` output that other routes are unchanged.
- [Low-end phones overheating / low FPS] → `AdaptiveDpr`, `PerformanceMonitor` to drop DPR and disable extras, instancing for columns/chandeliers/fence, merged static geometry, frameloop `"demand"` when idle.
- [Ghost-sign and monogram are recognisable marks] → They are part of the real building's facade being depicted, reproduced as texture on that building only, not used as branding elsewhere.
- [Photo licensing] → Only photos already owned/used by the venue site are used; supplied photos are copied into `public/assets/tour-3d/` with descriptive alt text.

## Migration Plan

Additive route; no migration. Rollback = remove the route and dependencies. Launch (remove `noindex`, add to sitemap, link from home/navigation) is a separate follow-up once reviewed.

## Open Questions

- Facing direction of the 1st-floor ceremony photo (believed to face the west/street wall) — affects only which room/marker it is attached to.
- Per-room capacities beyond the per-floor figures (350 seated / 750 standing); cards omit capacity where unknown.
- Additional photos (bridal suite, groom's suite, 2nd-floor bar, entry stairs, patio) can be added to the data module later without code changes.
- Use of floors 3–4 (rendered as exterior only either way).
