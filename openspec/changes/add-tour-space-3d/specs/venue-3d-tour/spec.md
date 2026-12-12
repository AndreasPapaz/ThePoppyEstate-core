# Spec Delta

## Purpose

Lets prospective couples explore The Poppy Estate's building and its two event floors in an interactive 3D view, understand the layout and character of each room, and move on to booking a tour.

## ADDED Requirements

### Requirement: Tour page route
The site SHALL serve the 3D tour at `/tour-space-3d` within the standard site shell (header and footer). The page SHALL be excluded from search indexing and from the sitemap until it is explicitly launched.

#### Scenario: Visitor opens the tour page
- **WHEN** a visitor navigates to `/tour-space-3d`
- **THEN** the page renders inside the site header and footer with a title and short intro for the 3D tour

#### Scenario: Page is not indexed before launch
- **WHEN** a crawler requests `/tour-space-3d`
- **THEN** the response carries `noindex` robots metadata
- **AND** `/tour-space-3d` is not listed in the sitemap

### Requirement: Exterior view of the building
The tour SHALL open on an exterior view of the venue building in its surroundings, recognisable from the venue's photography: four storeys plus the corner tower with the monogram, two-tone brick, painted ghost signs on the tower-end facade, black-framed windows, the rear fire escape, the patio with its fence, the parking lot, and simplified neighbouring buildings and streets.

#### Scenario: Initial exterior view
- **WHEN** the 3D scene finishes loading
- **THEN** the visitor sees the whole building from an elevated three-quarter angle showing the parking-lot facade and the tower

#### Scenario: Visitor orbits the exterior
- **WHEN** the visitor drags (mouse or touch) in the exterior view
- **THEN** the camera orbits around the building
- **AND** the camera cannot go below ground level or zoom so far out that the building leaves the view

### Requirement: Building proportions match the floor plans
Each event floor SHALL be modelled to scale from the venue's floor plans: a footprint of roughly 142 ft by 70 ft (about 10,000 sqft), a regular column grid, and the rooms, internal walls, stairs, elevator, and entries in the positions the plans show, oriented so the tower and patio entry sit on the parking-lot side.

#### Scenario: Floor plan correspondence
- **WHEN** the visitor views either event floor from directly above in the cutaway
- **THEN** room positions, internal walls, and the column grid visually match the corresponding published floor plan

### Requirement: Floor cutaway
The tour SHALL provide a cutaway ("dollhouse") view in which the roof and floors above the selected floor are hidden, and the visitor can switch between the 1st floor and the 2nd floor.

#### Scenario: Entering the cutaway
- **WHEN** the visitor activates "Explore inside" (or taps the building) from the exterior view
- **THEN** the camera moves to the cutaway view of the 1st floor with the roof and upper storeys hidden

#### Scenario: Switching floors
- **GIVEN** the visitor is in the cutaway view
- **WHEN** they choose "2nd floor"
- **THEN** the 2nd floor becomes visible with the roof and storeys above it hidden
- **AND** the floor control shows "2nd floor" as selected

#### Scenario: Returning outside
- **GIVEN** the visitor is in the cutaway view
- **WHEN** they choose "Back to exterior"
- **THEN** the full building, including roof and upper storeys, is shown again in the exterior view

### Requirement: Room identification
In the cutaway view, each named room on the visible floor SHALL be identifiable: hovering (pointer devices) or the room's on-screen marker SHALL show the room name. Named rooms include Main Hall, Bar, Kitchen, Bridal Suite, Lounge, Coat Check, Patio Entry and Restrooms on the 1st floor, and Celebration Hall, Kitchen & Pantry, Bar, Groom's Suite and Restrooms on the 2nd floor.

#### Scenario: Hovering a room
- **WHEN** a pointer-device visitor hovers over the Main Hall in the 1st floor cutaway
- **THEN** the Main Hall is highlighted and labelled "Main Hall"

#### Scenario: Room markers on touch devices
- **WHEN** a touch-device visitor views a floor in the cutaway
- **THEN** each featured room shows a tappable marker with its name

### Requirement: Room focus and room card
Selecting a room SHALL move the camera to frame that room and open a room card with the room's name, a short description, capacity where known, one or more real photos of the room when available, and a "Book a tour" action linking to the contact page.

#### Scenario: Selecting a room with photos
- **WHEN** the visitor selects the Celebration Hall
- **THEN** the camera glides to frame the Celebration Hall
- **AND** a card opens showing "Celebration Hall", its description, its capacity, and its photos
- **AND** the card contains a "Book a tour" link to `/contact`

#### Scenario: Selecting a room without photos
- **WHEN** the visitor selects a room that has no photos yet
- **THEN** the card opens with name and description only, without an empty image area

#### Scenario: Closing the room card
- **WHEN** the visitor closes the room card
- **THEN** the camera returns to the cutaway view of the current floor

### Requirement: No-WebGL fallback
When the visitor's device cannot render the 3D scene, the page SHALL show a 2D floor-plan view of both floors offering the same rooms and room cards, instead of a blank or broken area.

#### Scenario: WebGL unavailable
- **WHEN** the page loads on a browser where WebGL is disabled or unsupported
- **THEN** the visitor sees the 1st and 2nd floor plans with selectable rooms
- **AND** selecting a room opens the same room card as in the 3D view

#### Scenario: 3D scene fails while loading
- **WHEN** the 3D scene throws an error or loses its rendering context
- **THEN** the page switches to the 2D floor-plan fallback without reloading

### Requirement: Loading and performance budget
The 3D scene SHALL load only on the tour page, show a loading state until ready, and stay usable on a mid-range phone. The initial download for the scene (code, textures, models) SHALL stay under 5 MB compressed.

#### Scenario: Loading state
- **WHEN** the visitor opens the page and the scene is still loading
- **THEN** a branded loading indicator is shown in the scene area

#### Scenario: Other pages are unaffected
- **WHEN** a visitor loads any other page of the site
- **THEN** no 3D library code or tour textures are downloaded

#### Scenario: Smooth on a mid-range phone
- **WHEN** the tour runs on a mid-range phone (e.g. a three-year-old iPhone or Pixel)
- **THEN** orbiting and camera transitions remain smooth (target 30+ frames per second)

### Requirement: Accessible controls
All tour actions (enter cutaway, switch floor, select room, close card, back to exterior) SHALL be available through regular, keyboard-focusable page controls with text labels, not only through gestures on the 3D canvas. Camera movements SHALL be instant when the visitor prefers reduced motion.

#### Scenario: Keyboard-only navigation
- **WHEN** a keyboard-only visitor tabs through the page
- **THEN** they can enter the cutaway, switch floors, open each featured room's card, and close it

#### Scenario: Reduced motion preference
- **GIVEN** the visitor's system requests reduced motion
- **WHEN** they select a room
- **THEN** the camera jumps to the room without an animated glide
- **AND** the exterior view does not auto-rotate
