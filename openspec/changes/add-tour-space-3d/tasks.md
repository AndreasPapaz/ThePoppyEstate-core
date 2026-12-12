# Tasks

## 1. Setup

- [x] 1.1 Add `three`, `@react-three/fiber` (v9), `@react-three/drei` and `@types/three`; verify `npm install` succeeds and `npm run build` still passes with no other route's First Load JS changing
- [x] 1.2 Copy the supplied photos (`ext_back_1.jpg`, `ext_back.jpg`, `ext_north_2.webp`, `int_1st_floor_north.jpg`, `int_2nd_floor_north.jpg`) into `public/assets/tour-3d/`, resized to ≤2000 px wide WebP; verify each file opens and totals under 2 MB

## 2. Floor-plan data module

- [x] 2.1 Define the `Floor`/`Room` types and orientation transform in `src/content/tourSpace.ts` (design D2); verify `tsc --noEmit` passes
- [x] 2.2 Trace the 1st floor from the published plan: outline (~142 × 70 ft), column grid, internal walls, doors/entries, stairs/elevator core, and room polygons for Main Hall, Bar, Kitchen, Women's/Men's, Storage, Coat Check, Lounge, Bridal Suite, Patio Entry; verify with a unit test that room polygons lie inside the outline and do not overlap
- [x] 2.3 Trace the 2nd floor the same way (Celebration Hall, Kitchen & Pantry, Bar, Groom's Suite, Women's/Men's, core, the two shafts on the east wall); verify with the same unit test
- [x] 2.4 Fill room content (name, description, capacity where known, photos with alt text, `featured` flag) reusing `public/assets/home/` and `public/assets/tour-3d/` photos; verify with a unit test that every `photos[].src` exists under `public/` and every featured room has a description

## 3. Page shell, state and controls

- [x] 3.1 Create `src/app/tour-space-3d/page.tsx` using `getMetadata` with `robots: { index: false, follow: false }` inside `BrandShell`; verify `/tour-space-3d` renders header/footer and the HTML contains `noindex`, and `sitemap.ts` does not list it
- [x] 3.2 Build `TourSpaceView` client component holding `{ mode, floor, roomId }` state with DOM controls: "Explore inside", floor switcher, "Back to exterior", per-floor room list; verify with a unit test of the state transitions (exterior → cutaway → room → close → cutaway → back)
- [x] 3.3 Build the room card dialog (name, description, capacity, photo strip, "Book a tour" → `/contact`; no image area when there are no photos; Escape closes and focus returns); verify manually with keyboard only and with a room that has no photos
- [x] 3.4 Wire `next/dynamic(() => import(...TourScene), { ssr: false })` from the client view with a branded loading state; verify the loader shows on a throttled connection and that `next build` reports the 3D chunk only on `/tour-space-3d`

## 4. 2D fallback

- [x] 4.1 Build `FloorPlanFallback` rendering both floors as SVG from room polygons with selectable rooms opening the same room card; verify by forcing the fallback via a dev query flag and selecting every featured room
- [x] 4.2 Add WebGL capability check, error boundary around the scene, and `webglcontextlost` handling that switch to the fallback; verify in Chrome with WebGL disabled (`--disable-webgl`) and by triggering `WEBGL_lose_context` in devtools

## 5. 3D scene: building exterior

- [x] 5.1 Scene scaffold: canvas, camera, hemisphere + directional light, ground plane with parking-lot and street areas, `CameraControls` with ground/zoom limits and auto-rotate (off under reduced motion); verify orbit cannot go below ground or lose the building
- [x] 5.2 Exterior shell: 4 storeys + tower from the footprint, buff-brick ground storey, red-brown brick above with band course, window bays per facade with black frames; verify side-by-side against `east_profile.jpeg` and `ext_north_2` from matching camera angles
- [x] 5.3 Exterior details: ghost-sign decal on the north end, tower monogram, rear fire escape, patio with fence and hedges, gooseneck lamps; verify against the supplied exterior photos
- [x] 5.4 Surroundings: simplified neighbouring blocks and streets around the venue using the site plan/aerial as reference; verify the initial camera view reads as the parking-lot facade + tower three-quarter view from the spec

## 6. 3D scene: interior cutaway and rooms

- [x] 6.1 Generate floor geometry from the data module: floors with concrete (1F) / hardwood (2F), whitewashed interior walls, instanced white timber columns, ceiling beams, low-poly instanced wagon-wheel chandeliers; add a dev-only overlay of the published plan image on the top-down view and verify walls/columns line up
- [x] 6.2 Cutaway transitions: hide roof and storeys above the selected floor, lower the near exterior wall, camera moves per design D4, instant under reduced motion; verify enter, floor switch and back-to-exterior scenarios from the spec
- [ ] 6.3 Room interaction: invisible room hit areas, hover highlight + label on pointer devices, `Html` markers on touch for featured rooms, select → camera frames room → card opens, close → back to floor; verify on desktop and an iOS/Android phone

## 7. Performance and polish

- [x] 7.1 Textures as ≤512 px tileables (KTX2 or WebP), merged static geometry, instancing, `AdaptiveDpr` + `PerformanceMonitor`, frameloop on demand when idle; verify total scene download < 5 MB compressed in the network panel
- [ ] 7.2 Verify 30+ FPS while orbiting and during transitions on a mid-range phone (remote devtools FPS meter), and fix any hotspots found

## 8. Integration check

- [ ] 8.1 Run `npm run lint`, `npm test` and `npm run build`; walk every scenario in `specs/venue-3d-tour/spec.md` on desktop Chrome, Safari and one phone and record the results in the PR description

## Workflow follow-up

- Review the page with the venue team; decide launch (remove `noindex`, add to sitemap, link from home).
- Archive the change after review.
