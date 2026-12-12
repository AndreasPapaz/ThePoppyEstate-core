# Proposal

## Why

Prospective couples judge a venue on its space long before they book a tour, and today the site only offers flat photos and a 2D floor plan. An interactive 3D view of The Poppy Estate — the historic brick building in downtown Aurora and both event floors inside it — lets them understand scale, flow, and character (two 10,000 sqft floors, the tower, the patio, the white-timber halls) and nudges them toward booking a tour.

## What Changes

- Add a new public page at `/tour-space-3d` that renders an interactive three.js scene of the building and its two event floors.
- The experience is a guided showpiece, not a planning tool:
  - **Exterior**: orbit the building in its block (street, parking lot, simplified neighbouring buildings).
  - **Dollhouse**: enter a cutaway where floors 3–4 and the roof fade away and the visitor switches between the 1st and 2nd floor.
  - **Room focus**: tapping a room glides the camera to it and opens a card with the room's name, short description, capacity (where known), real photos, and a "Book a tour" call to action.
- The building is modelled as a textured architectural model, generated in code from a floor-plan data file traced from the venue's existing 1st- and 2nd-floor plans, with materials and details matched to existing photography (two-tone brick, ghost signs, tower monogram, black windows, fire escape, patio fence; whitewashed brick, white heavy-timber columns and ceilings, wagon-wheel chandeliers, concrete 1F floor, hardwood 2F floor).
- Devices without usable WebGL get a 2D floor-plan fallback that exposes the same rooms and room cards.
- Venue photos supplied for this work are added under `public/assets/tour-3d/` and reused alongside existing assets.
- New runtime dependencies: `three`, `@react-three/fiber`, `@react-three/drei`.

**Out of scope (v1):** free first-person walk mode; layout planning (tables, ceremony configurations); Google Photorealistic 3D Tiles or any paid map/3D API; interiors of floors 3–4.

## Capabilities

### New Capabilities
- `venue-3d-tour`: The interactive 3D tour of the venue building and its event floors — exterior view, floor cutaway, room selection with room cards, the no-WebGL fallback, and the performance and accessibility expectations of the page.

### Modified Capabilities
<!-- none -->

## Impact

- **Code**: new route `src/app/tour-space-3d/page.tsx`; new client components for the scene, camera states, room card, and fallback; a new content module describing floors, rooms, and their photos (alongside `src/content/`).
- **Assets**: new `public/assets/tour-3d/` folder (exterior and interior photos, generated textures such as the ghost-sign decal and monogram).
- **Dependencies**: `three`, `@react-three/fiber` (v9, React 19 compatible), `@react-three/drei`; the scene is loaded client-side only so other pages' bundles are unaffected.
- **SEO/Navigation**: page ships `noindex` until polished; linking from the home page is a follow-up decision. `sitemap.ts` unchanged while noindexed.
- **No backend, API, or data-model changes.**
