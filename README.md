# PIWAS Customer Inquiry

This public repository contains the customer billing inquiry page and its isolated Apps Script backend. It does not contain customer records.

## Current status

- `index.html` asks for the customer account number and private PIN, then sends them in a `POST` body.
- `CUSTOMER_BILLING_APPS_SCRIPT.js` verifies the PIN server-side, limits failed attempts, and returns billing only for the matching active account.
- The Web App URL in `index.html` is still a placeholder. The billing service is not configured or deployed, so the form stays disabled until setup is complete.

## Before going live

1. Keep the Google billing spreadsheet restricted to approved staff; do not make it public or share it with anyone who has the link.
2. Follow the setup steps in this README to configure the customer-only Apps Script, set its private spreadsheet ID in Script Properties, and deploy it as a Web App that executes as the owner.
3. Issue a separate customer PIN for each active account and deliver it privately.
4. Replace `PASTE_DEPLOYED_CUSTOMER_BILLING_WEB_APP_URL_HERE` in `index.html` with the deployed customer-only Web App URL.
5. Deploy the main staff Apps Script and rebuild the PIWAS app with the authenticated Google Sheets sync changes before using cloud staff sync.
6. Enable GitHub Pages from `main` and the repository root only after reviewing the public files.

Never commit spreadsheet IDs, customer data, PINs, passwords, local databases, `app.properties`, or the main PIWAS Apps Script to this public repository. The customer service `GET` route intentionally returns no billing data; billing requests use `POST` only.
