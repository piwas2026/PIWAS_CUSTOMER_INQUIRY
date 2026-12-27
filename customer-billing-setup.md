# PIWAS Customer Inquiry — safe GitHub Pages setup

This repository should contain only the customer inquiry page, this guide, and `CUSTOMER_BILLING_APPS_SCRIPT.js`. Do not publish the main PIWAS application, `APPS_SCRIPT_BARANGAY_SYNC.js`, spreadsheets, customer exports, local databases, PINs, or app configuration.

## Required security setup before publishing

1. In Google Drive, make sure the PIWAS billing spreadsheet is **Restricted** to approved staff. The customer service reads it as the Apps Script owner; customers do not need direct spreadsheet access.
2. Deploy the updated main `APPS_SCRIPT_BARANGAY_SYNC.js` as a new Web App version. Its unauthenticated sheet `GET` route is disabled; the updated PIWAS app authenticates staff through the existing Google Sheet user records and a short-lived session. Rebuild/install the updated app after deploying the script. Existing old app builds will no longer be able to read cloud sheets until updated.
3. Review the `PIWAS_DEMAND_LETTERS` Drive folder and existing PDFs. In the **PIWAS SYSTEM SYNC** menu of the main spreadsheet, choose **Restrict Existing Demand Letter Files** to remove public link sharing from that folder and files listed in `DEMAND_LETTER`. Review the result, then re-share only with approved staff accounts if needed; any failures require manual Drive permission review.

## Configure the customer-only Apps Script

1. Open the private PIWAS spreadsheet and create/open its bound Apps Script project using **Extensions → Apps Script**.
2. Copy `CUSTOMER_BILLING_APPS_SCRIPT.js` into that separate project and save it. Do not copy the main sync script into this project.
3. Reload the spreadsheet. From **PIWAS Customer Billing → Configure billing security**, enter the spreadsheet ID in the prompt. It is stored in Script Properties, not in this source.
4. In Apps Script, deploy as a **Web app**, execute as the spreadsheet owner, and allow **Anyone** to submit the narrow customer-billing form. `GET` never returns billing data. For registration, the customer submits their account number, the exact full name in the PIWAS account record, and a password or an 8–12 digit PIN in a `POST` body. The backend creates a private `Customer registration` sheet with registration time, account number, official customer name, and status; it never stores the password/PIN there. The credential is stored as a keyed hash in Script Properties, and failed attempts are rate limited.

## Publish this page on GitHub Pages

1. Copy `web/customer-billing.html` to this repository as `index.html`.
2. Set `CUSTOMER_BILLING_WEB_APP_URL` in `index.html` to the deployed customer-only Apps Script Web App URL. The current page is configured to the deployed endpoint; verify it belongs to the customer-only project before publishing. Never put the spreadsheet ID, customer PINs, or customer data in this file.
3. Add this guide as `README.md` and add `CUSTOMER_BILLING_APPS_SCRIPT.js` to the repository.
4. In GitHub, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save. Wait for the Pages deployment to finish before sharing its `github.io` URL.

Login, registration, and verified statements open in a new tab; account numbers, names, PINs, and passwords are sent in POST bodies, not URL query strings. The page is configured for the current customer Apps Script endpoint; it remains safe to GET without revealing billing data. Account number + full name are not strong proof of identity if those details are exposed on a bill, so use verified OTP/contact checks for stronger production protection.