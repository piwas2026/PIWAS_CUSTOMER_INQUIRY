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
