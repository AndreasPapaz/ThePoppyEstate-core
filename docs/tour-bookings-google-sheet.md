# Tour bookings → Google Sheet

When someone books a tour in Calendly, the webhook (`src/app/api/calendly/webhook/route.ts`)
emails them their `/tour-day` itinerary link and then adds a row to a Google Sheet through a
Google Apps Script web app bound to that sheet. Reschedules add a new row marked "Yes".
Phone Number comes from a Calendly booking question with "phone" in it, else the
text-reminder number; it's blank if the invitee gave neither.

If `TOUR_SHEET_URL` / `TOUR_SHEET_SECRET` aren't set, emails still go out and nothing is logged.
If the sheet append fails, the webhook returns 502 so Calendly retries; the email isn't sent twice
(Resend idempotency key) and the script skips an invitee it has already logged.

## One-time setup

1. Create a Google Sheet (e.g. "Tour Bookings") with these headers in row 1 of the first tab:

   | Booked At | Name | Email | Phone Number | Tour Date | Tour Time | Itinerary Link | Rescheduled | Calendly Invitee |

2. In the sheet: **Extensions → Apps Script**. Replace the contents of `Code.gs` with
   the script below and save.

3. **Project Settings (gear icon) → Script Properties → Add script property**:
   - Property: `SHARED_SECRET`
   - Value: a long random string (e.g. `openssl rand -hex 32`)

4. **Deploy → New deployment** → type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Authorize when prompted, then copy the **Web app URL** (ends in `/exec`).

5. Set these env vars in `.env.local` and in Vercel (Production + Preview), then redeploy:

   ```
   TOUR_SHEET_URL=<the /exec URL>
   TOUR_SHEET_SECRET=<the same value as SHARED_SECRET>
   ```

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**
so the URL stays the same.

## Apps Script (`Code.gs`)

```js
const COLUMNS = ["bookedAt", "name", "email", "phone", "tourDate", "tourTime", "itineraryLink", "rescheduled", "inviteeUri"];
const INVITEE_COLUMN = COLUMNS.indexOf("inviteeUri") + 1;

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty("SHARED_SECRET");
    if (!secret || data.secret !== secret) {
      return json({ ok: false, error: "unauthorized" });
    }

    // Prefix with ' so text is never interpreted as a formula.
    const row = COLUMNS.map((key) => {
      const value = String(data[key] ?? "");
      return /^[=+\-@]/.test(value) ? "'" + value : value;
    });

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
      // Calendly may retry a webhook: skip invitees already logged.
      const lastRow = sheet.getLastRow();
      if (lastRow > 1 && data.inviteeUri) {
        const seen = sheet
          .getRange(2, INVITEE_COLUMN, lastRow - 1, 1)
          .createTextFinder(String(data.inviteeUri))
          .matchEntireCell(true)
          .findNext();
        if (seen) return json({ ok: true, duplicate: true });
      }
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function json(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON
  );
}
```
