# Spec Delta

## Purpose

Gives people who have just inquired an instant, non-binding price estimate for their event from the venue's rate card, alongside what every rental includes. They can email themselves a branded PDF quote, and the venue receives a copy to follow up on.

## ADDED Requirements

### Requirement: Quote builder is reached from a completed inquiry
The system SHALL show the quote builder immediately after a successful inquiry submission, in place of the form, with no extra step. It SHALL pre-fill event type, event date, and guest count from the inquiry, and carry the names and contact details through a signed hand-off. A missing, altered, or expired hand-off SHALL be refused.

#### Scenario: Straight to the builder
- **WHEN** a visitor submits a Wedding inquiry for 2027-06-12 with 150 guests
- **THEN** the page shows a thank-you line and the quote builder headed "Wedding · Saturday, June 12, 2027 · 150 guests", with no "Get your instant quote" button to press first

#### Scenario: Tampered hand-off
- **WHEN** a quote request arrives with a hand-off whose contents were changed after signing
- **THEN** the request is rejected and no quote is priced or emailed

#### Scenario: Expired hand-off
- **WHEN** a quote request uses a hand-off issued more than 24 hours earlier
- **THEN** it is rejected with a message asking the visitor to submit the inquiry again

### Requirement: Event details can be edited in the builder
The system SHALL let the visitor change the event type, event date, and guest count from the summary line at the top of the builder. Prices SHALL update immediately. The date SHALL be today or later in America/Chicago and the guest count a whole number from 1 to 1000; invalid details SHALL show an error and block saving.

#### Scenario: Editing the details
- **WHEN** the visitor changes a Wedding on June 12, 2027 for 150 guests to a Shower on December 11, 2029 for 40 guests
- **THEN** the summary reads "Shower · Tuesday, December 11, 2029 · 40 guests" and the venue rental becomes the off-season weekday rate, $5,750

#### Scenario: Invalid guest count
- **WHEN** the visitor enters 0 guests
- **THEN** "Enter a number of guests between 1 and 1000." is shown and the quote can't be emailed

### Requirement: Venue rental is priced by season and day of week
The system SHALL price venue rental from the event date's season and day of week. Off season is December–March and busy season is April–November. Weekday means Monday–Thursday.

| Day | Off season | Busy season |
|---|---|---|
| Weekday | $5,750 | $6,000 |
| Friday | $6,500 | $7,000 |
| Saturday | $7,250 | $8,250 |
| Sunday | $6,000 | $6,750 |

#### Scenario: Busy-season Saturday
- **WHEN** the event date is Saturday, June 12, 2027
- **THEN** venue rental is $8,250

#### Scenario: Off-season weekday
- **WHEN** the event date is Wednesday, January 12, 2028
- **THEN** venue rental is $5,750

#### Scenario: Season boundary
- **WHEN** the event dates are Wednesday, March 31, 2027 and Thursday, April 1, 2027
- **THEN** venue rental is $5,750 and $6,000 respectively

### Requirement: Holiday weekends are priced at the Saturday rate plus a holiday fee
The system SHALL price any Friday, Saturday, or Sunday in a holiday weekend, and any holiday that itself falls on a weekday, at that season's Saturday rate, and SHALL add a separate, untaxed Holiday fee line of $2,500 for weddings. Holiday weekends are defined in the next requirement.

#### Scenario: Labor Day weekend
- **WHEN** the event date is Sunday, September 5, 2027 (Labor Day is Monday, September 6)
- **THEN** venue rental is $8,250 instead of $6,750, and a $2,500 Holiday fee line is added

#### Scenario: Weekday holiday itself
- **WHEN** the event date is Monday, September 6, 2027 (Labor Day), or a wedding on Monday, December 25, 2028 (Christmas)
- **THEN** venue rental is the Saturday rate ($8,250, or $7,250 off season) instead of the weekday rate, and a $2,500 Holiday fee line is added

### Requirement: Holiday weekend calendar
The system SHALL compute holiday weekends for any year from these 9 holidays: New Year's Day, MLK Day, Easter, Mother's Day, Independence Day, Labor Day, Halloween, Thanksgiving, Christmas. Presidents Day, Memorial Day, Juneteenth, Columbus/Indigenous Peoples' Day and Veterans Day weekends are not holiday weekends.

#### Scenario: Monday holidays use the weekend before
- **WHEN** the holiday is Labor Day, Monday, September 6, 2027
- **THEN** Friday Sept 3 – Sunday Sept 5, 2027 is a holiday weekend

#### Scenario: Thanksgiving uses the weekend after
- **WHEN** Thanksgiving is Thursday, November 25, 2027
- **THEN** Friday Nov 26 – Sunday Nov 28, 2027 is a holiday weekend

#### Scenario: Sunday holidays use their own weekend
- **WHEN** the holiday is Easter (Sunday, March 28, 2027) or Mother's Day (Sunday, May 9, 2027)
- **THEN** March 26–28, 2027 and May 7–9, 2027 are holiday weekends

#### Scenario: Fixed-date holiday on a weekend
- **WHEN** the holiday is Christmas on Saturday, December 25, 2027
- **THEN** Friday Dec 24 – Sunday Dec 26, 2027 is a holiday weekend

#### Scenario: Fixed-date holiday early in the week
- **WHEN** the holiday is New Year's Day on Monday, January 1, 2029, or Halloween on Tuesday, October 31, 2028
- **THEN** the Friday–Sunday before it (December 29–31 and October 27–29, 2028) is a holiday weekend

#### Scenario: Fixed-date holiday late in the week
- **WHEN** the holiday is Independence Day on Wednesday, July 4, 2029, or on Thursday, July 4, 2030
- **THEN** the Friday–Sunday after it (July 6–8, 2029 and July 5–7, 2030) is a holiday weekend

### Requirement: Optional venue add-ons
The system SHALL offer Ceremony + Rehearsal at $1,500 on any day, and Early Access (an 8:00 AM start instead of 12 PM) at a flat $1,000. Neither SHALL be selected by default.

#### Scenario: Both selected
- **WHEN** the visitor adds Ceremony + Rehearsal and Early Access
- **THEN** $1,500 and $1,000 appear as separate lines and both are added to the subtotal

### Requirement: Bar package priced per guest
The system SHALL require one bar choice: Non-alcoholic / BYOB $15 per guest, Beer + Wine $29 per guest, Beer, Wine + Liquor $39 per guest, or No bar at $0. No bar means no bartenders or bar service, including non-alcoholic drinks. The builder SHALL NOT offer bar add-ons, Your Own Beer, or a catering estimate.

#### Scenario: Package total
- **WHEN** 150 guests choose Beer, Wine + Liquor
- **THEN** the bar package line is $39 × 150 = $5,850

#### Scenario: No bar
- **WHEN** the visitor chooses No bar for a Wedding on Saturday, June 12, 2027
- **THEN** the bar line is $0, no minimum adjustment is added, and the Total is the venue charges alone ($8,250)

### Requirement: Bar minimum
For every event type, the system SHALL raise any bar package other than No bar to at least $3,500. The difference SHALL appear as a separate "Bar minimum adjustment" line, shown in bold with the note "Added to meet the $3,500 bar minimum".

#### Scenario: Non-alcoholic below minimum
- **WHEN** 150 guests choose Non-alcoholic / BYOB ($2,250)
- **THEN** a bold $1,250 bar minimum adjustment is added, bringing bar charges to $3,500

#### Scenario: Any event type
- **WHEN** a Shower has 40 guests with Beer + Wine ($1,160)
- **THEN** a $2,340 bar minimum adjustment is added

#### Scenario: Already above minimum
- **WHEN** bar charges are $5,850
- **THEN** no adjustment line appears

### Requirement: Alcohol tax
The system SHALL charge alcohol tax at 10% of alcohol charges only: an alcohol package and its bar minimum adjustment. Non-alcoholic / BYOB and its adjustment, No bar, and venue charges SHALL NOT be taxed.

#### Scenario: Alcohol package
- **WHEN** bar charges are Beer, Wine + Liquor $5,850
- **THEN** alcohol tax is $585

#### Scenario: Adjustment on an alcohol package
- **WHEN** 80 guests choose Beer + Wine ($2,320 + $1,180 adjustment)
- **THEN** alcohol tax is $350

#### Scenario: Non-alcoholic package
- **WHEN** 150 guests choose Non-alcoholic / BYOB ($2,250 + $1,250 adjustment)
- **THEN** alcohol tax is $0

### Requirement: Totals update live
The system SHALL show every line item, the Subtotal (venue rental, venue add-ons, bar charges), Alcohol tax, and Total in whole US dollars, and update them immediately whenever a selection or event detail changes.

#### Scenario: Worked example
- **WHEN** a Wedding on Saturday, June 12, 2027 for 150 guests adds Ceremony + Rehearsal and chooses Beer, Wine + Liquor
- **THEN** Subtotal is $15,600, Alcohol tax is $585, and Total is $16,185

### Requirement: What's included is shown
The builder SHALL list what every rental includes, grouped as With the venue, During your ceremony, During your cocktail hour, and During your reception, from the venue's info packet. For weddings it SHALL also describe the built-in planning and coordination team.

#### Scenario: Amenities visible
- **WHEN** the quote builder is shown
- **THEN** a "What's included with your rental" section lists the four groups, including the Day-of Event Manager and complimentary coat check

### Requirement: No discounts in the public quote
The system SHALL NOT offer discounts, promo pricing, or price overrides in the quote builder or quote requests. A promo code from the inquiry SHALL NOT change any price.

#### Scenario: Promo code present
- **WHEN** the inquiry included a promo code
- **THEN** the quote prices are identical to the same selections without one

### Requirement: Server reprices every saved quote
When a quote is saved, the system SHALL validate the event details and selections and recompute every line item and total on the server. It SHALL ignore any amounts sent by the browser.

#### Scenario: Manipulated total
- **WHEN** a quote request includes a client-supplied total of $1
- **THEN** the emailed quote shows the server-computed amounts

### Requirement: PDF quote
The system SHALL produce a PDF quote styled after the venue's sample quote. It SHALL include:
- the logo, a WEDDING QUOTE or EVENT QUOTE heading, date, and guest count;
- all line items (the bar minimum adjustment in bold), totals, and a Catering row saying it is quoted separately by the caterer;
- a unique quote number, the issue date, and a valid-for-7-days date;
- a statement that it is an estimate subject to date availability and a signed contract.

#### Scenario: Wedding PDF
- **WHEN** a Wedding quote for June 12, 2027 and 150 guests is saved on December 11, 2026
- **THEN** the PDF heading reads "WEDDING QUOTE | June 12, 2027 | 150 GUESTS", it shows a quote number, and it says "Valid through December 18, 2026"

#### Scenario: Edited details on the PDF
- **WHEN** the visitor changed the details to a Shower on December 11, 2029 for 40 guests before saving
- **THEN** the PDF heading reads "EVENT QUOTE | December 11, 2029 | 40 GUESTS"

#### Scenario: Non-wedding PDF
- **WHEN** a Corporate event quote is saved
- **THEN** the PDF heading reads "EVENT QUOTE"

### Requirement: Quote is emailed to the visitor and the venue
When the visitor chooses "Email me this quote", the system SHALL email the PDF to the inquiry's email address. It SHALL send the same PDF to hello@thepoppyestate.com and rachel@thepoppyestate.com in a message that includes the visitor's name, email, phone, the quoted event type, date, and guest count, the quote number, and Total, plus what the inquiry originally said when the visitor changed those details. The visitor SHALL see a confirmation or a clear error.

#### Scenario: Successful save
- **WHEN** the visitor clicks "Email me this quote"
- **THEN** both emails are sent with the PDF attached and the builder shows "Your quote is on its way to sam@example.com"

#### Scenario: Email failure
- **WHEN** the email service fails
- **THEN** the visitor sees an error asking them to try again or email hello@thepoppyestate.com, and is not told the quote was sent

### Requirement: Quote saving resists abuse
The system SHALL send quote emails only for requests carrying a valid, unexpired inquiry hand-off. Requests SHALL also pass the same bot checks as the inquiry form: a hidden honeypot field, and a minimum time between showing the builder and saving.

#### Scenario: No hand-off
- **WHEN** a quote request arrives without a valid hand-off
- **THEN** it is refused and no email is sent

#### Scenario: Bot submission
- **WHEN** a quote request fills the honeypot field or is saved less than 3 seconds after the builder appeared
- **THEN** the visitor is shown a success message but no email is sent, matching the inquiry form's bot handling
