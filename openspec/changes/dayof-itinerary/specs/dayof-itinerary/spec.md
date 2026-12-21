# Spec Delta

## Purpose

Lets couples picture their wedding day at The Poppy Estate by building a timed day-of timeline from their start time, event length, ceremony choice and dinner style, including their own custom moments. Staff see the same timeline with the behind-the-scenes details added.

## ADDED Requirements

### Requirement: Timeline is built from the couple's event choices
The system SHALL build a wedding-day timeline from three choices: event type (onsite ceremony or reception only), start time and dinner style (plated or buffet). Every row's time SHALL be a fixed offset from the start time, as listed in the scenarios. Times SHALL be shown in 12-hour format, and times after midnight SHALL be shown as am.

#### Scenario: Onsite ceremony, plated, 7 hours, 5:00pm
- **WHEN** a couple chooses onsite ceremony, 5:00pm and plated
- **THEN** the couple timeline reads: 5:00pm Ceremony onsite; 5:30pm Ceremony ends + cocktail hour begins (note: plate of apps + drink of choice in bridal suite for couple); 6:15pm 15 minute call for cocktail hour bar; 6:30pm Cocktail hour ends, DJ invites guests upstairs; 6:45pm Guests seated upstairs, wedding party gets ready for introductions; 6:50pm Wedding party + family introductions; 6:55pm Cake cutting; 7:00pm Welcome toast + blessing; 7:05pm Salads cleared; 7:15pm Entrees served; 7:35pm After last table is plated, speeches; 7:45pm Guests invited back downstairs for dancing, dessert + coffee; 8:00pm First dance (notes: father/daughter dance, mother/son dance); 8:15pm Open dance floor; 11:30pm Last call for bar; 12:00am Party is over!

#### Scenario: Buffet dinner rows
- **WHEN** a couple chooses onsite ceremony, 5:00pm and buffet
- **THEN** the timeline matches the plated one except that the dinner rows are 7:05pm Tables dismissed to buffet in numerical order, starting with head table, and 7:30pm After last table goes through buffet, speeches, with no salad or entree rows

#### Scenario: Start time moves every row
- **WHEN** a couple changes the start time from 5:00pm to 4:00pm with the other choices unchanged
- **THEN** every row moves one hour earlier and the party ends at 11:00pm

### Requirement: Events are estimated at 7 hours and only the dance floor stretches
The system SHALL treat every event as an estimated 7-hour event: the party SHALL end exactly 7 hours after the start time, and last call SHALL be 30 minutes before the end. The system SHALL NOT offer a choice of event length, and SHALL label the timeline as an estimated 7-hour event. Only the time between the open dance floor and last call SHALL change when custom events are added.

#### Scenario: Party end
- **WHEN** a couple chooses onsite ceremony at 5:00pm
- **THEN** last call is at 11:30pm, the party is over at 12:00am, and the page says the timeline is for an estimated 7-hour event

#### Scenario: Old link with a length
- **WHEN** a link carries `hours=6`
- **THEN** the value is ignored and the timeline is still 7 hours

#### Scenario: Dancing time is shown
- **WHEN** a timeline is shown
- **THEN** it states the total open dancing time, for example "3h 15m of open dancing" for an onsite ceremony with no custom events

### Requirement: Reception only starts the clock at guest arrival
For a reception-only event, the system SHALL treat the start time as guest arrival and the start of cocktail hour. It SHALL leave out the ceremony row, label the first row "Guests arrive + cocktail hour begins", and place every later row 30 minutes earlier relative to the start than in the onsite-ceremony timeline. The end time SHALL still be 7 hours after the start.

#### Scenario: Reception only, 7 hours, 5:00pm
- **WHEN** a couple chooses reception only, 5:00pm and plated
- **THEN** the timeline starts with 5:00pm Guests arrive + cocktail hour begins, has no ceremony row, shows 5:45pm 15 minute call for cocktail hour bar, 7:45pm Open dance floor, 11:30pm Last call for bar and 12:00am Party is over!

### Requirement: Accepted start times
The system SHALL accept start times from 10:00am to 6:00pm inclusive, in 5-minute steps. The start-time control SHALL offer only those times.

#### Scenario: Earliest and latest start
- **WHEN** a couple picks 10:00am or 6:00pm
- **THEN** each is accepted and a timeline is built

#### Scenario: Off-step time in the link
- **WHEN** a link carries a start time of 17:03
- **THEN** it is treated as invalid and the default timeline is shown

### Requirement: Optional wedding date and names
The system SHALL let the couple optionally enter a wedding date and their names. With a date, the timeline SHALL show it in full (for example "Saturday, October 7, 2028"). Names SHALL be shown only as plain text, trimmed and limited to 60 characters.

#### Scenario: Date and names shown
- **WHEN** a couple enters names "Sam & Alex" and date 2028-10-07
- **THEN** the timeline is headed with "Sam & Alex" and shows "Saturday, October 7, 2028" for the wedding day

#### Scenario: Markup in names
- **WHEN** names contains `<script>alert(1)</script>`
- **THEN** the text is shown literally and no script runs

### Requirement: Rehearsal day placeholder
The system SHALL offer a rehearsal toggle, off by default. When on, the timeline SHALL show a "Rehearsal day" section before the wedding day saying the rehearsal is onsite and its time will be confirmed with our team. With a wedding date, the section SHALL show the day before that date.

#### Scenario: Rehearsal on with a date
- **WHEN** the rehearsal toggle is on and the wedding date is 2028-10-07
- **THEN** a "Rehearsal day" section for Friday, October 6, 2028 appears above the wedding day, marked onsite with time to be confirmed

#### Scenario: Rehearsal off
- **WHEN** the rehearsal toggle is off
- **THEN** no rehearsal section is shown

### Requirement: Couples can add custom events
The system SHALL let the couple add custom events, each with a description (1 to 60 characters), a time in 5-minute steps and an optional duration from 5 to 60 minutes in 5-minute steps. A timeline SHALL hold at most 8 custom events. Each custom event SHALL be visibly marked as the couple's own and SHALL be editable and removable.

#### Scenario: Adding an event
- **WHEN** a couple adds "Tea ceremony" at 7:05pm with a 20-minute duration
- **THEN** it appears in the timeline marked as a custom event, with edit and remove controls

#### Scenario: Limit reached
- **WHEN** a timeline already has 8 custom events
- **THEN** the control to add another is disabled with a message saying the limit is reached

### Requirement: Custom events without a duration are notes
A custom event with no duration SHALL be placed at its time and SHALL NOT move any other row.

#### Scenario: Note between rows
- **WHEN** a couple adds "Money dance" at 8:05pm with no duration to a 5:00pm onsite ceremony
- **THEN** it appears between 8:00pm First dance and 8:15pm Open dance floor, and no other row changes time

### Requirement: Custom events with a duration shift later rows and shrink dancing
A custom event with a duration, timed at or after the start and before the open dance floor, SHALL move every later row up to and including the open dance floor later by its duration. Last call, the end of the party and any rows after them SHALL NOT move. An event timed during open dancing SHALL move nothing but SHALL reduce the stated dancing time by its duration. A custom event placed at the same time as a template row SHALL come before it.

#### Scenario: Event before dinner
- **WHEN** a couple adds "Tea ceremony" at 7:05pm for 20 minutes to a plated 5:00pm onsite ceremony
- **THEN** the timeline shows 7:00pm Welcome toast + blessing, 7:05pm Tea ceremony, 7:25pm Salads cleared, 7:35pm Entrees served, 8:35pm Open dance floor, 11:30pm Last call for bar, 12:00am Party is over!, and 2h 55m of open dancing

#### Scenario: Event during open dancing
- **WHEN** a couple adds "Hora" at 9:30pm for 15 minutes to the same timeline with no other custom events
- **THEN** no row moves and the dancing time reads 3h 0m

### Requirement: Custom events outside the event window
A custom event timed before the start SHALL be shown at the top of the wedding day and SHALL NOT move any row, even with a duration. A custom event timed at or after last call SHALL be placed by its time and SHALL NOT move any row. A custom event timed after the end of the party SHALL be rejected with a message that it falls after the party ends.

#### Scenario: First look before the ceremony
- **WHEN** a couple adds "First look photos" at 3:30pm for 30 minutes to a 5:00pm onsite ceremony
- **THEN** it appears above 5:00pm Ceremony onsite and the ceremony stays at 5:00pm

#### Scenario: After the party
- **WHEN** a couple adds an event at 12:30am to a timeline that ends at 12:00am
- **THEN** the event is not added and a message says it falls after the party ends

### Requirement: Short dancing is warned about and impossible fits are refused
When custom events leave less than 90 minutes of open dancing, the system SHALL show a friendly warning suggesting the couple talk to our team about extending their event. When a custom event would leave less than 0 minutes of open dancing, the system SHALL NOT add it and SHALL say it does not fit in the 7-hour event.

#### Scenario: Under 90 minutes
- **WHEN** custom events leave 70 minutes of open dancing
- **THEN** the timeline shows a warning that only 1h 10m of dancing remains, with a suggestion to talk to us about adding time

#### Scenario: Does not fit
- **WHEN** a couple adds a 60-minute event that would leave less than 0 minutes of dancing
- **THEN** the event is not added and a message says it does not fit in their 7-hour event

### Requirement: Custom events can be placed by drag and drop or by time
The system SHALL let the couple drag a custom event onto a position in the timeline. Dropping it between two rows SHALL set its time to the time of the row below the drop point. Every custom event SHALL also have a time field that places it by time, so the feature works without dragging, on touch screens and by keyboard.

#### Scenario: Drop between rows
- **WHEN** a couple drags "Tea ceremony" between 7:00pm Welcome toast + blessing and 7:05pm Salads cleared
- **THEN** its time becomes 7:05pm and the timeline is recalculated as if it had been entered at 7:05pm

#### Scenario: Placing by time field
- **WHEN** a couple types 7:05pm into a custom event's time field without dragging
- **THEN** the event is placed exactly as if it had been dropped there

### Requirement: Couples see the behind-the-scenes rows
The couple page SHALL show the behind-the-scenes rows (venue access, vendor arrival, bar closes, bar reopens, salads pre-set and TPE closes) like any other row, unless staff make a row staff-only.

#### Scenario: Couple sees the behind-the-scenes rows
- **WHEN** a couple views a plated onsite-ceremony timeline
- **THEN** venue access at 12:00pm, vendor arrival TBD, 6:45pm Bar closes and Salads pre-set, 7:45pm Bar reopens, 11:45pm Bar closes and 1:00am TPE closes appear among their rows

### Requirement: Timeline choices are kept in the link
The system SHALL keep every choice, including custom events, in the page URL and update it as the couple makes changes, so that opening the same URL rebuilds the same timeline. The page SHALL offer a control that copies the link. Missing or invalid URL values SHALL fall back to defaults (onsite ceremony, 5:00pm, plated, rehearsal off) and the page SHALL never fail to render because of them. Invalid custom events SHALL be dropped individually.

#### Scenario: Reopening a link
- **WHEN** a couple builds a reception-only, buffet, 4:00pm timeline with one custom event and opens the copied link in a new browser
- **THEN** the same timeline with the same custom event is shown

#### Scenario: Bad values in the link
- **WHEN** the link has an unknown event type, a start time of 25:00 and one custom event with an empty description
- **THEN** the page shows the default event type and 5:00pm, keeps the other valid choices and leaves out the invalid custom event

### Requirement: Couple page is unlisted
The couple page SHALL be served at `/dayof-itinerary`, SHALL NOT be linked from any other page, SHALL be excluded from search indexing and from the sitemap, and SHALL be usable on 360px-wide screens and by keyboard.

#### Scenario: Not indexed
- **WHEN** a crawler requests `/dayof-itinerary`
- **THEN** the page tells it not to index or follow, and the sitemap does not list it

### Requirement: Staff view
The system SHALL offer a staff version at `/admin/dayof-itinerary`, available only to signed-in staff and listed on the admin home. It SHALL accept the same choices and URL values as the couple page and show the same rows, plus any staff-only rows and events, which are visibly distinguished ("Behind the scenes").

#### Scenario: Behind-the-scenes rows for plated onsite ceremony at 5:00pm
- **WHEN** staff view this timeline
- **THEN** it shows venue access at the chosen time with the note vendor arrival TBD, 6:45pm Bar closes and Salads pre-set, 7:45pm Bar reopens, 11:45pm Bar closes and 1:00am TPE closes

#### Scenario: Buffet has no salad pre-set
- **WHEN** staff view a buffet timeline
- **THEN** Salads pre-set does not appear

#### Scenario: Not signed in
- **WHEN** someone not signed in opens `/admin/dayof-itinerary`
- **THEN** they are sent to the admin login, as with other admin tools

### Requirement: Staff choose the venue access time
The staff view SHALL let staff choose the venue access time from a list of times between 8:00am and the start time in 30-minute steps, defaulting to 12:00pm, or the earliest listed time if 12:00pm is not before the start. Couples SHALL see venue access and vendor arrival at the time staff chose; couple links carry that time as a row time, not as the access setting.

#### Scenario: Default venue access
- **WHEN** staff open a 5:00pm timeline without choosing venue access
- **THEN** venue access shows 12:00pm

#### Scenario: Staff change venue access
- **WHEN** staff choose 9:30am
- **THEN** the venue access row shows 9:30am, on the staff page and in the couple's link, view page and PDF

### Requirement: Staff can open a couple's link
The staff view SHALL offer a field where staff paste a couple's `/dayof-itinerary` link. It SHALL then show that couple's timeline with the behind-the-scenes rows added.

#### Scenario: Pasting a couple's link
- **WHEN** staff paste a couple's link with a 4:00pm reception-only buffet timeline and two custom events
- **THEN** the staff view shows the same timeline and custom events, plus the behind-the-scenes rows

### Requirement: Staff can edit any row in edit mode
The staff view SHALL offer an "Edit timeline" button that turns edit mode on and off. In edit mode, staff SHALL be able to rename any template row, give it a custom time in 5-minute steps, reset it to its default, remove it, and restore removed rows. A custom time SHALL pin only that row; no other row SHALL move because of it, and the timeline SHALL re-sort. Staff add notes and moments with the custom event form. The couple page SHALL NOT offer edit mode.

#### Scenario: Retiming a row pins only that row
- **WHEN** staff set "Cake cutting" to 7:30pm on a plated 5:00pm onsite ceremony
- **THEN** "Cake cutting" shows 7:30pm between 7:15pm Entrees served and 7:35pm After last table is plated, speeches, and every other row keeps its time

#### Scenario: Renaming a row
- **WHEN** staff rename "Welcome toast + blessing" to "Welcome toast by the father of the bride"
- **THEN** the row shows the new label at the same time

#### Scenario: Removing and restoring a row
- **WHEN** staff remove "Cake cutting"
- **THEN** it disappears from the timeline and is listed as removed with a restore control, and restoring it brings it back at its time

#### Scenario: Resetting a row
- **WHEN** staff reset an edited row
- **THEN** its default label and time come back

#### Scenario: Couples cannot edit
- **WHEN** a couple opens the couple page
- **THEN** there is no "Edit timeline" button and template rows have no edit controls

### Requirement: Staff edits travel with the link
Row edits and removals SHALL be kept in the link like every other choice, SHALL be included in the couple's link that staff copy, and SHALL be applied on the couple page and in both PDFs. Edits naming an unknown row, or with an invalid time or label, SHALL be ignored individually. When an edit pins the open dance floor or last call, the stated dancing time SHALL use the pinned times.

#### Scenario: Couple sees staff edits
- **WHEN** staff rename "Cake cutting", remove "Salads cleared" and copy the couple's link
- **THEN** the couple page opened from that link shows the renamed row and no "Salads cleared" row, with no edit controls

#### Scenario: Bad edits in the link
- **WHEN** a link contains an edit for an unknown row and an edit with time 19:07
- **THEN** both edits are ignored and the rest of the timeline is unchanged

#### Scenario: Pinned dance floor
- **WHEN** staff pin "Open dance floor" to 8:30pm on a 5:00pm onsite ceremony with no custom events
- **THEN** the dancing time reads 3h 0m

### Requirement: Timeline can be saved as a PDF
The couple page and the staff page SHALL each offer a control that downloads the current timeline as a PDF styled in the site's design language (cream page, centered logo, burgundy serif headings, the site's colors). The PDF SHALL show the names, the rehearsal section when on, the wedding date when given, each row's time and label, notes in italics, and the couple's own events marked "Your moment"; the staff PDF SHALL also include and tag staff-only rows.

#### Scenario: Couple downloads a PDF
- **WHEN** a couple with a reception-only, buffet, 4:00pm timeline and a 15-minute "Hora" at 6:00pm chooses to save a PDF
- **THEN** a PDF file downloads showing the same rows and times as the page, with "Hora" marked as their own moment

#### Scenario: Couple PDF has no staff-only rows
- **WHEN** staff make "TPE closes" staff-only and a couple downloads a PDF
- **THEN** it contains the other behind-the-scenes rows but not TPE closes

#### Scenario: Staff PDF includes behind-the-scenes rows
- **WHEN** staff download a PDF from the staff page with venue access at 9:30am
- **THEN** the PDF includes the behind-the-scenes rows, with venue access at 9:30am

#### Scenario: Staff PDF needs sign-in
- **WHEN** someone not signed in requests the staff PDF
- **THEN** they are sent to the admin login and no PDF is returned

#### Scenario: Bad link values
- **WHEN** the PDF is requested with invalid link values
- **THEN** it falls back per value exactly as the page does and still returns a PDF

#### Scenario: PDF is not indexed
- **WHEN** a crawler requests the couple PDF
- **THEN** the response tells it not to index the file

### Requirement: View-only share link
Next to the PDF control, the couple page and the staff page SHALL each offer a control that copies a view-only link at `/dayof-itinerary/view`. The view page SHALL show the couple timeline (with staff edits and custom moments) and a PDF download, and SHALL NOT show choice, add, edit, remove or drag controls, behind-the-scenes rows, or a link to the builder. It SHALL NOT be indexed.

#### Scenario: Copying a view-only link
- **WHEN** a couple with a reception-only, buffet, 4:00pm timeline and a "Hora" moment copies the view-only link
- **THEN** the link opens `/dayof-itinerary/view` with the same timeline, and the page has no buttons or fields for changing it

#### Scenario: Staff share a tailored timeline
- **WHEN** staff rename "Cake cutting", set venue access to 9:30am and copy the view-only link
- **THEN** the view page shows the renamed row and venue access at 9:30am, and no staff-only rows or notes

#### Scenario: Saving from the view page
- **WHEN** someone on the view page chooses to save a PDF
- **THEN** they get the couple PDF of the same timeline

#### Scenario: Not indexed
- **WHEN** a crawler requests `/dayof-itinerary/view`
- **THEN** the page tells it not to index or follow, and the sitemap does not list it

### Requirement: Staff can add events and choose who sees them
On the staff page, staff SHALL be able to add, edit, move and remove their own events, each with a time, an optional length of up to 3 hours, and a visibility of Everyone or Staff only. Staff-only events SHALL have no length. Couples SHALL see events marked Everyone as plain rows they cannot edit, and SHALL never receive staff-only events.

#### Scenario: Adding a staff-only event
- **WHEN** staff add "Flip ceremony room" at 5:45pm, Staff only
- **THEN** it appears on the staff timeline tagged behind the scenes and is absent from the couple's link, view page and PDF

#### Scenario: Adding an event everyone sees
- **WHEN** staff add a 30-minute "Photo booth opens" at 6:00pm for Everyone
- **THEN** later rows move 30 minutes later and couples see the row without edit controls

### Requirement: Staff can edit any row and who sees it
In edit mode, staff SHALL be able to rename, retime, remove, restore, or change the visibility (Everyone or Staff only) of any row, including venue access and vendor arrival. A couple row made staff-only SHALL be left out of couple links without carrying its edits.

#### Scenario: Hiding a row from the couple
- **WHEN** staff set "Cake cutting" to Staff only
- **THEN** the staff timeline tags it behind the scenes and the couple's link leaves it out

#### Scenario: Hiding a behind-the-scenes row from the couple
- **WHEN** staff set "Bar closes" to Staff only
- **THEN** the staff timeline tags it behind the scenes and couples no longer see it

### Requirement: Staff notes on rows and events
Staff SHALL be able to add a note of up to 200 characters to any row or event. Notes SHALL appear highlighted under the row on the staff page and in the staff PDF, and SHALL never appear in couple links, the couple page, the view page or the couple PDF.

#### Scenario: Assigning a task
- **WHEN** staff add the note "Nathan: Stock liquor room" to "Bar closes"
- **THEN** the staff timeline and staff PDF show the note under that row, and the copied couple link does not contain it

### Requirement: Staff can customize the whole timeline
Staff SHALL be able to set the event length (5 to 12 hours in 30-minute steps; 7 by default), shift every time earlier or later in 15- or 30-minute steps, write timeline notes everyone sees and staff notes only staff see, and set a rehearsal time and details. The length, timeline notes and rehearsal details SHALL travel in couple links; staff notes SHALL NOT.

#### Scenario: Longer event
- **WHEN** staff set an 8-hour event starting at 5:00pm
- **THEN** the party ends at 1:00am, the open dancing grows by an hour, and the couple's link shows the same

#### Scenario: Shifting the day
- **WHEN** staff move the day 30 minutes earlier
- **THEN** the start, every added event, every pinned row and venue access all move 30 minutes earlier

#### Scenario: A shift that doesn't fit
- **WHEN** the start is 6:00pm and staff move the day later
- **THEN** nothing changes and staff see why

