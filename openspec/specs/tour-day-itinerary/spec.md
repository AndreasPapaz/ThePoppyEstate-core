# tour-day-itinerary Specification

## Purpose

Gives couples who have booked a venue tour a personalized, timed itinerary for their visit to Aurora. It places the tour among nearby food, drink and attraction stops, all shown on an interactive map.

## Requirements

### Requirement: Itinerary page reads tour details from the link
The system SHALL serve a tour-day itinerary page whose tour time comes from a `time` link parameter in 24-hour `HH:MM` venue time (America/Chicago). It SHALL also accept an optional `date` (`YYYY-MM-DD`) and an optional `names` greeting.

#### Scenario: Link with a valid time
- **WHEN** a visitor opens `/tour-day?time=11:00`
- **THEN** the page shows an itinerary whose venue tour stop starts at 11:00 AM

#### Scenario: Link with date and names
- **WHEN** a visitor opens `/tour-day?time=14:00&date=2027-03-14&names=Sam%20%26%20Alex`
- **THEN** the page heading reads "Congratulations Sam & Alex!", shows the date as "Sunday, March 14, 2027", and builds the itinerary for a 2:00 PM tour

### Requirement: Invalid or missing link details fall back safely
The system SHALL never fail to render because of bad link parameters. A missing or invalid `time` SHALL produce an example itinerary for 11:00 AM, clearly labeled as an example. An invalid `date` SHALL be ignored. `names` SHALL be shown only as plain text, trimmed and limited to 60 characters.

#### Scenario: No names
- **WHEN** a visitor opens `/tour-day?time=11:00` without `names`
- **THEN** the page heading reads "Make a Day of It in Aurora"

#### Scenario: Missing time
- **WHEN** a visitor opens `/tour-day` with no parameters
- **THEN** the page shows an 11:00 AM example itinerary, labeled as an example

#### Scenario: Time outside tour hours
- **WHEN** a visitor opens `/tour-day?time=03:00`
- **THEN** the page treats the time as invalid and shows the 11:00 AM example itinerary

#### Scenario: Markup in names
- **WHEN** `names` contains `<script>alert(1)</script>`
- **THEN** the text is shown literally (escaped) and no script runs

#### Scenario: Invalid date
- **WHEN** `date=2027-02-30`
- **THEN** no date is shown and the itinerary is built without day-specific opening hours

### Requirement: Accepted tour time range
The system SHALL accept tour start times from 09:00 to 19:00 inclusive, at any minute. Times outside this range SHALL be treated as invalid.

#### Scenario: Boundary times
- **WHEN** `time` is `09:00` or `19:00`
- **THEN** each is accepted and an itinerary is built

#### Scenario: Just outside range
- **WHEN** `time` is `19:01`
- **THEN** it is treated as invalid

### Requirement: Itinerary timing around the tour
The system SHALL build the itinerary relative to tour start T: a "before" stop at T−30 min, the venue tour from T to T+60 min, an "after" stop at T+75 min, and a closing attraction at T+150 min. Times SHALL be shown in 12-hour format.

#### Scenario: 11:00 AM tour
- **WHEN** the tour time is 11:00
- **THEN** the stops are listed in order at 10:30 AM, 11:00 AM (The Poppy Estate tour), 12:15 PM and 1:30 PM

### Requirement: Stop types depend on time of day
The system SHALL choose the type of the before and after stops from the tour start's time-of-day band, per the scenarios below.

#### Scenario: Morning tour (09:00–11:59)
- **WHEN** the tour starts at 10:00
- **THEN** the before stop is a coffee shop and the after stop is a lunch or brewery spot

#### Scenario: Afternoon tour (12:00–15:59)
- **WHEN** the tour starts at 14:00
- **THEN** the before stop is a coffee shop or bakery and the after stop is a brewery or taproom

#### Scenario: Evening tour (16:00–19:00)
- **WHEN** the tour starts at 17:30
- **THEN** the before stop is a drinks spot and the after stop is a dinner restaurant

### Requirement: Places respect opening hours when known
When the link has a valid date, the system SHALL pick for each stop a place whose recorded hours include that stop's whole visit window (arrival through the next stop, or a 60-minute visit for the last stop). Without a date, it SHALL use each place's general daily hours. If nothing in the category is open, the stop SHALL show a "free time / explore downtown" suggestion instead of a closed place.

#### Scenario: Preferred place closed that day
- **WHEN** the tour date is a Monday and the first-choice brewery is closed on Mondays
- **THEN** the after stop shows the next listed brewery that is open at that time

#### Scenario: Nothing open
- **WHEN** no place in the after-stop category is open at that time
- **THEN** the after stop shows a free-time suggestion and no closed business is recommended

### Requirement: Couple chooses the closing attraction
The system SHALL let the visitor pick the closing attraction from the categories shopping, casino, park, and theater, inside the closing stop itself. It SHALL offer only categories with a place open at that slot, default to the first available one for the time-of-day band, and hide the choice when only one is available. Changing the choice SHALL update that stop and the map without reloading.

#### Scenario: Switch attraction
- **WHEN** the visitor selects "Casino" in the closing stop
- **THEN** that stop changes to the casino, and its map pin moves to match

#### Scenario: Park unavailable in the evening
- **WHEN** the closing attraction falls after the park's recorded closing time
- **THEN** "Park" is not offered as a choice

#### Scenario: Only one option
- **WHEN** only one attraction category is open at that slot
- **THEN** no choice is shown and that attraction is listed

### Requirement: Attraction choice is labeled by its time of day
The system SHALL label the attraction choice "Pick your morning", "Pick your afternoon", or "Pick your evening" according to the closing stop's start time: before 12:00, 12:00–16:59, or 17:00 and later.

#### Scenario: Labels follow the tour time
- **WHEN** tours start at 09:00, 11:00, and 14:30 (closing stops at 11:30 AM, 1:30 PM, and 5:00 PM)
- **THEN** the labels read "Pick your morning", "Pick your afternoon", and "Pick your evening"

### Requirement: Tour time is fixed by the link
The system SHALL show the tour time (and date, when given) as read-only text, and SHALL NOT offer any control on the itinerary page for changing the tour time. Only the link sets the time.

#### Scenario: No time control
- **WHEN** a visitor opens `/tour-day?time=14:30&date=2027-03-14`
- **THEN** the page shows "Sunday, March 14, 2027 · Tour at 2:30 PM" and has no editable time field

### Requirement: Interactive map of all stops
The system SHALL show an interactive map with a numbered pin for each stop that has a location, matching the itinerary order. The venue pin SHALL be visually distinct. The map SHALL support pan and zoom and show the required map-data attribution. Selecting a stop SHALL focus its pin.

#### Scenario: Pins match the list
- **WHEN** the itinerary has four located stops
- **THEN** the map shows pins numbered 1–4 at each stop's location, with the venue pin styled differently

#### Scenario: Select a stop
- **WHEN** the visitor selects the brewery stop in the list
- **THEN** the map centers on that stop's pin and opens its label

#### Scenario: Map fails to load
- **WHEN** map tiles or the map script fail to load
- **THEN** the itinerary list, addresses and directions links remain fully usable

### Requirement: Each stop gives practical details
Each stop SHALL show its time, name, a short description, its address, and its walking or driving distance from the venue. It SHALL have a "Directions" link that opens a maps app or site, and a website link when one is recorded.

#### Scenario: Directions link
- **WHEN** the visitor taps "Directions" on the coffee stop
- **THEN** a maps destination for that stop's address opens in a new tab or the native maps app

### Requirement: Page is link-only
The itinerary page SHALL be excluded from search indexing and from the sitemap. It SHALL be usable on mobile screens 360px wide and keyboard accessible.

#### Scenario: Not indexed
- **WHEN** a crawler fetches `/tour-day`
- **THEN** the response carries a `noindex` robots directive and `/tour-day` is absent from `sitemap.xml`
