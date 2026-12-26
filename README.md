<<<<<<< HEAD
# PIWAS Customer Inquiry — safe GitHub Pages setup

This repository contains only the customer inquiry page, this guide, and `CUSTOMER_BILLING_APPS_SCRIPT.js`. Do not publish the main PIWAS application, `APPS_SCRIPT_BARANGAY_SYNC.js`, spreadsheets, customer exports, local databases, PINs, or app configuration.

## Required security setup before publishing

1. In Google Drive, make sure the PIWAS billing spreadsheet is **Restricted** to approved staff. The customer service reads it as the Apps Script owner; customers do not need direct spreadsheet access.
2. Deploy the updated main `APPS_SCRIPT_BARANGAY_SYNC.js` as a new Web App version. Its unauthenticated sheet `GET` route is disabled; the updated PIWAS app authenticates staff through the existing Google Sheet user records and a short-lived session. Rebuild/install the updated app after deploying the script. Existing old app builds will no longer be able to read cloud sheets until updated.
3. Review the `PIWAS_DEMAND_LETTERS` Drive folder and existing PDFs. In the **PIWAS SYSTEM SYNC** menu of the main spreadsheet, choose **Restrict Existing Demand Letter Files** to remove public link sharing from that folder and files listed in `DEMAND_LETTER`. Review the result, then re-share only with approved staff accounts if needed; any failures require manual Drive permission review.

## Configure the customer-only Apps Script

1. Open the private PIWAS spreadsheet and create/open its bound Apps Script project using **Extensions → Apps Script**.
2. Copy `CUSTOMER_BILLING_APPS_SCRIPT.js` into that separate project and save it. Do not copy the main sync script into this project.
3. Reload the spreadsheet. From **PIWAS Customer Billing → Configure billing security**, enter the spreadsheet ID in the prompt. It is stored in Script Properties, not in this source.
4. Choose **PIWAS Customer Billing → Issue customer PIN** for each account. Give the generated PIN to that customer privately; it is stored only as a keyed hash. Use **Revoke customer PIN** to cancel access.
5. In Apps Script, deploy as a **Web app**, execute as the spreadsheet owner, and allow **Anyone** to submit the narrow customer-billing form. `GET` never returns billing data; billing is returned only after account number + PIN verification in a `POST` body.

## Publish this page on GitHub Pages

1. Copy `web/customer-billing.html` to this repository as `index.html`.
2. Replace `PASTE_DEPLOYED_CUSTOMER_BILLING_WEB_APP_URL_HERE` in `index.html` with the deployed customer-only Apps Script Web App URL. Never put the spreadsheet ID, customer PINs, or customer data in this file.
3. Add this guide as `README.md` and add `CUSTOMER_BILLING_APPS_SCRIPT.js` to the repository.
4. In GitHub, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save. Wait for the Pages deployment to finish before sharing its `github.io` URL.

The form opens its verified statement in a new tab; it does not put the account number or PIN in the URL or browser query string. The public page remains unavailable until the customer Apps Script has been configured and its Web App URL has been set in `index.html`.
=======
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
>>>>>>> d108911c26a47e34f7d39b957706efce935f9c12
