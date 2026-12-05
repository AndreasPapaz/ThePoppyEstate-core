# VW waitlist → Google Sheet

The `/vw` waitlist form (`src/app/vw/actions.ts`) saves each signup as a row in a
Google Sheet. It posts to a Google Apps Script web app bound to that sheet.

## One-time setup

1. Create a Google Sheet (e.g. "VW Bus Waitlist") with these headers in row 1 of the first tab:

   | Submitted At | Full Name | Email | Phone | Event Date | Rental Type | Details |

2. In the sheet: **Extensions → Apps Script**. Replace the contents of `Code.gs` with
   the script below and save.

3. **Project Settings (gear icon) → Script Properties → Add script property**:
   - Property: `SHARED_SECRET`
   - Value: a long random string (e.g. run `openssl rand -hex 32`)

4. **Deploy → New deployment** → type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Authorize when prompted, then copy the **Web app URL** (ends in `/exec`).

5. Set these env vars in `.env.local` and in Vercel (Production + Preview):

   ```
   VW_WAITLIST_SHEET_URL=<the /exec URL>
   VW_WAITLIST_SHEET_SECRET=<the same value as SHARED_SECRET>
   ```

   Redeploy on Vercel after adding them.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**
so the URL stays the same.

## Apps Script (`Code.gs`)

```js
const COLUMNS = ["submittedAt", "fullName", "email", "phone", "eventDate", "rentalType", "details"];

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty("SHARED_SECRET");
    if (!secret || data.secret !== secret) {
      return json({ ok: false, error: "unauthorized" });
    }

    // Prefix with ' so user input is never interpreted as a formula.
    const row = COLUMNS.map((key) => {
      const value = String(data[key] ?? "");
      return /^[=+\-@]/.test(value) ? "'" + value : value;
    });

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(row);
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
