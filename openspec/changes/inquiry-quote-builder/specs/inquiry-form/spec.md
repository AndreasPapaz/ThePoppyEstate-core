# Spec Delta

## Purpose

Collects event inquiries from prospective clients on the public site. It notifies the venue team and confirms receipt to the sender, then hands the inquiry off to an instant price estimate.

## ADDED Requirements

### Requirement: Inquiry fields
The inquiry form SHALL collect the following fields:
- **Required:** Your Name, Last Name, Email, Phone, Event type, Event Date, Number of Guests, Message, and How did you hear about us.
- **Optional:** Fiancé Name and Fiancé Last Name.

The form SHALL NOT ask for an Event Name.
- **Promo inquiry page only:** Promo Code.

#### Scenario: Required fields missing
- **WHEN** the form is submitted without Event type
- **THEN** it is not sent and the Event type field shows "Please select the type of event."

#### Scenario: Optional fields
- **WHEN** the form is submitted with both fiancé fields blank
- **THEN** it is accepted

#### Scenario: Guest count ignores the scroll wheel
- **WHEN** the visitor scrolls the page with the pointer over a focused Number of Guests field
- **THEN** the number doesn't change (the field is a numeric text field, not a spinner)

### Requirement: Event type options
The inquiry form SHALL offer exactly these event types: Wedding, Shower, Corporate, Celebration, Other. The server SHALL reject any other value.

#### Scenario: Unknown event type
- **WHEN** a submission arrives with event type "Gala"
- **THEN** it is rejected with a field error and no email is sent

### Requirement: Inquiry field validation
The system SHALL validate inquiries on the server:
- Names contain only letters, spaces, hyphens, and apostrophes.
- Email and phone are well formed.
- Event date is today or later in venue time.
- Guests are between 1 and 1000.
- Text fields contain no links.
- "How did you hear about us" is one of the listed options.

#### Scenario: Past event date
- **WHEN** the event date is before today in America/Chicago
- **THEN** the inquiry is rejected with "Event date can't be in the past."

#### Scenario: Hear-about-us options
- **WHEN** the visitor opens "How did you hear about us"
- **THEN** the choices include Family/Friend, Facebook, Instagram, TikTok, YouTube, Search Engine, The Knot, Here Comes the Guide, Venue Report, Wedding Wire, and ChatGPT

### Requirement: Inquiry notifications
On a valid inquiry, the system SHALL email the details, including event type and fiancé name when given, to hello@thepoppyestate.com and rachel@thepoppyestate.com, and send a confirmation email to the sender.

#### Scenario: Notification content
- **WHEN** a Wedding inquiry with fiancé "Alex Chen" is submitted
- **THEN** the venue email lists "Event Type: Wedding" and "Fiancé Name: Alex Chen"

### Requirement: Inquiry bot protection
The system SHALL silently discard inquiries that fill a hidden honeypot field or arrive less than 3 seconds after the form appeared. It SHALL show the normal success message and send no email.

#### Scenario: Honeypot filled
- **WHEN** the hidden honeypot field has a value
- **THEN** the visitor sees the success message and no email is sent

### Requirement: Hand-off to the quote builder
After a valid inquiry, the system SHALL replace the form with the quote builder straight away, opening with a short thank-you line. It SHALL carry the inquiry's names, email, phone, event type, event date, and guest count to the quote builder in a signed hand-off that expires after 24 hours. When quotes aren't configured, the normal thank-you message is shown instead.

#### Scenario: Success goes straight to the quote
- **WHEN** a Wedding inquiry for June 12, 2027 succeeds
- **THEN** the page shows "Thanks, Sam! We've received your inquiry and sent a confirmation to sam@example.com." above the quote builder for June 12, 2027, with no extra button to press

#### Scenario: Discarded bot inquiry
- **WHEN** an inquiry is discarded as a bot submission
- **THEN** no valid hand-off is issued, so no quote can be emailed from it
