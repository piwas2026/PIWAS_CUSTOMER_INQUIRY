var CUSTOMER_BILLING_SPREADSHEET_PROPERTY_ = "PIWAS_CUSTOMER_BILLING_SPREADSHEET_ID";
var CUSTOMER_BILLING_PEPPER_PROPERTY_ = "PIWAS_CUSTOMER_BILLING_PIN_PEPPER";
var CUSTOMER_BILLING_PIN_PREFIX_ = "PIWAS_CUSTOMER_BILLING_PIN_";
var CUSTOMER_BILLING_ATTEMPT_PREFIX_ = "PIWAS_CUSTOMER_BILLING_ATTEMPT_";
var CUSTOMER_BILLING_MAX_FAILURES_ = 5;
var CUSTOMER_BILLING_LOCK_SECONDS_ = 900;

function onOpen() {
  SpreadsheetApp.getUi().createMenu("PIWAS Customer Billing")
    .addItem("Configure billing security", "initializeCustomerBillingSecurityFromPrompt")
    .addItem("Issue customer PIN", "issueCustomerPortalPinFromPrompt")
    .addItem("Revoke customer PIN", "revokeCustomerPortalPinFromPrompt")
    .addToUi();
}

function initializeCustomerBillingSecurityFromPrompt() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.prompt(
    "Configure customer billing",
    "Paste the private Google Spreadsheet ID. It will be stored in Script Properties, not in this source file.",
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;
  var result = setupCustomerBillingSecurity(response.getResponseText());
  ui.alert(result.success ? "Billing security configured." : result.message);
}

function issueCustomerPortalPinFromPrompt() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.prompt(
    "Issue customer PIN",
    "Enter the exact customer account number. The PIN is displayed once; deliver it privately.",
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;
  var result = generateCustomerPortalPin(response.getResponseText());
  ui.alert(result.success
    ? "Account: " + result.account_no + String.fromCharCode(10) + "Customer PIN: " + result.pin + String.fromCharCode(10) + String.fromCharCode(10) + "Share this PIN privately and do not save or post it publicly."
    : result.message);
}

function revokeCustomerPortalPinFromPrompt() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.prompt(
    "Revoke customer PIN",
    "Enter the exact customer account number whose billing access should be revoked.",
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;
  var result = removeCustomerPortalPin(response.getResponseText());
  ui.alert(result.success ? "Customer billing PIN revoked." : result.message);
}

function setupCustomerBillingSecurity(spreadsheetId) {
  var properties = PropertiesService.getScriptProperties();
  var id = String(spreadsheetId || properties.getProperty(CUSTOMER_BILLING_SPREADSHEET_PROPERTY_) || "").trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: "Provide a valid private spreadsheet ID." };
  }
  properties.setProperty(CUSTOMER_BILLING_SPREADSHEET_PROPERTY_, id);
  if (!properties.getProperty(CUSTOMER_BILLING_PEPPER_PROPERTY_)) {
    properties.setProperty(
      CUSTOMER_BILLING_PEPPER_PROPERTY_,
      Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()
    );
  }
  return { success: true, message: "Customer billing PIN security is configured." };
}

function generateCustomerPortalPin(accountInput) {
  var accountNo = customerBillingNormalize_(accountInput);
  var ss = customerBillingSpreadsheet_();
  var account = customerBillingFindAccount_(ss, accountNo);
  var pepper = PropertiesService.getScriptProperties().getProperty(CUSTOMER_BILLING_PEPPER_PROPERTY_);
  if (!account || !customerBillingAccountIsActive_(account) || !pepper) {
    return { success: false, message: "Could not set a billing PIN for this account." };
  }

  var randomHex = customerBillingBytesToHex_(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + Utilities.getUuid()
  ));
  var pin = String(parseInt(randomHex.slice(0, 12), 16) % 10000000000).padStart(10, "0");
  var properties = PropertiesService.getScriptProperties();
  properties.setProperty(customerBillingPinPropertyKey_(accountNo), customerBillingPinHash_(accountNo, pin, pepper));
  return { success: true, account_no: accountNo, pin: pin };
}

function setCustomerPortalPin(accountInput, pinInput) {
  var accountNo = customerBillingNormalize_(accountInput);
  var pin = String(pinInput == null ? "" : pinInput).trim();
  var ss = customerBillingSpreadsheet_();
  var account = customerBillingFindAccount_(ss, accountNo);
  var pepper = PropertiesService.getScriptProperties().getProperty(CUSTOMER_BILLING_PEPPER_PROPERTY_);
  if (!account || !customerBillingAccountIsActive_(account) || !pepper || !/^[0-9]{8,12}$/.test(pin)) {
    return { success: false, message: "Could not set a billing PIN for this account." };
  }
  PropertiesService.getScriptProperties().setProperty(
    customerBillingPinPropertyKey_(accountNo),
    customerBillingPinHash_(accountNo, pin, pepper)
  );
  return { success: true, account_no: accountNo };
}

function removeCustomerPortalPin(accountInput) {
  var accountNo = customerBillingNormalize_(accountInput);
  if (!accountNo) return { success: false, message: "Invalid account number." };
  PropertiesService.getScriptProperties().deleteProperty(customerBillingPinPropertyKey_(accountNo));
  return { success: true, account_no: accountNo };
}

function customerBillingSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty(CUSTOMER_BILLING_SPREADSHEET_PROPERTY_);
  if (!id || !/^[A-Za-z0-9_-]{20,}$/.test(id)) throw new Error("Customer billing spreadsheet is not configured.");
  return SpreadsheetApp.openById(id);
}

function customerBillingNormalize_(value) {
  return String(value == null ? "" : value).trim().toUpperCase().split(" ").join("");
}

function customerBillingHeaderIndex_(headers, aliases) {
  for (var i = 0; i < aliases.length; i++) {
    var index = headers.indexOf(String(aliases[i]).trim().toUpperCase());
    if (index >= 0) return index;
  }
  return -1;
}

function customerBillingBytesToHex_(bytes) {
  var hex = "";
  for (var i = 0; i < bytes.length; i++) {
    hex += (Number(bytes[i]) & 255).toString(16).padStart(2, "0");
  }
  return hex;
}

function customerBillingDigest_(value) {
  return customerBillingBytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value)));
}

function customerBillingPinPropertyKey_(accountNo) {
  return CUSTOMER_BILLING_PIN_PREFIX_ + customerBillingDigest_(accountNo);
}

function customerBillingPinHash_(accountNo, pin, pepper) {
  return customerBillingBytesToHex_(Utilities.computeHmacSha256Signature(accountNo + ":" + pin, pepper));
}

function customerBillingConstantTimeEquals_(left, right) {
  left = String(left || "");
  right = String(right || "");
  if (left.length !== right.length) return false;
  var difference = 0;
  for (var i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

function customerBillingFindAccount_(ss, accountNo) {
  if (!ss || !accountNo || accountNo.length > 64) return null;
  var sheets = ss.getSheets();
  var matches = [];
  for (var s = 0; s < sheets.length; s++) {
    var sheet = sheets[s];
    var sheetName = String(sheet.getName() || "").trim().toUpperCase();
    if (["MA", "READING", "PAYMENT", "REKLAMO", "NEWS_FEED", "ADMIN_POSTS", "MESSAGE_INBOX", "RECYCLE_BIN", "DEMAND_LETTER", "SYSTEM_USERS"].indexOf(sheetName) >= 0 || sheetName.indexOf("_PIWAS_") === 0) continue;
    var lastRow = sheet.getLastRow();
    var lastColumn = sheet.getLastColumn();
    if (lastRow < 2 || lastColumn < 1) continue;
    var rows = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
    var headers = rows[0].map(function(value) { return String(value || "").trim().toUpperCase(); });
    var accountIndex = customerBillingHeaderIndex_(headers, ["ACCOUNT NO", "ACC NO", "ACCOUNT NUMBER"]);
    if (accountIndex < 0) continue;
    for (var r = 1; r < rows.length; r++) {
      if (customerBillingNormalize_(rows[r][accountIndex]) === accountNo) {
        matches.push({ row: rows[r], headers: headers });
      }
    }
  }
  return matches.length === 1 ? matches[0] : null;
}

function customerBillingAccountIsActive_(account) {
  if (!account) return false;
  var statusIndex = customerBillingHeaderIndex_(account.headers, ["STATUS"]);
  var status = statusIndex < 0 ? "" : String(account.row[statusIndex] || "").trim().toUpperCase();
  return ["DELETED", "CLOSED", "INACTIVE"].indexOf(status) < 0;
}

function customerBillingIsRateLimited_(accountNo, recordFailure) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return true;
  try {
    var cache = CacheService.getScriptCache();
    var key = CUSTOMER_BILLING_ATTEMPT_PREFIX_ + customerBillingDigest_(accountNo || "INVALID");
    var failures = Number(cache.get(key) || 0);
    if (recordFailure) {
      cache.put(key, String(Math.min(failures + 1, CUSTOMER_BILLING_MAX_FAILURES_)), CUSTOMER_BILLING_LOCK_SECONDS_);
      return false;
    }
    if (failures >= CUSTOMER_BILLING_MAX_FAILURES_) return true;
    return false;
  } finally {
    lock.releaseLock();
  }
}

function customerBillingResetRateLimit_(accountNo) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return false;
  try {
    CacheService.getScriptCache().remove(CUSTOMER_BILLING_ATTEMPT_PREFIX_ + customerBillingDigest_(accountNo));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function customerBillingAuthenticate_(ss, accountInput, pinInput) {
  var accountNo = customerBillingNormalize_(accountInput);
  var pin = String(pinInput == null ? "" : pinInput).trim();
  var rateKey = accountNo || "INVALID";
  if (customerBillingIsRateLimited_(rateKey, false)) {
    return { success: false, message: "Account or PIN could not be verified. If you need help, contact the PIWAS office." };
  }

  var account = customerBillingFindAccount_(ss, accountNo);
  var pepper = PropertiesService.getScriptProperties().getProperty(CUSTOMER_BILLING_PEPPER_PROPERTY_);
  if (!pepper) return { success: false, unavailable: true };
  var storedHash = account ? PropertiesService.getScriptProperties().getProperty(customerBillingPinPropertyKey_(accountNo)) : "";
  var candidateHash = customerBillingPinHash_(accountNo, /^[0-9]{8,12}$/.test(pin) ? pin : "00000000", pepper);
  var pinMatches = storedHash && customerBillingConstantTimeEquals_(storedHash, candidateHash);
  if (!account || !customerBillingAccountIsActive_(account) || !/^[0-9]{8,12}$/.test(pin) || !pinMatches) {
    customerBillingIsRateLimited_(rateKey, true);
    return { success: false, message: "Account or PIN could not be verified. If you need help, contact the PIWAS office." };
  }

  if (!customerBillingResetRateLimit_(rateKey)) return { success: false, unavailable: true };
  return { success: true, data: customerBillingGetBillingData_(ss, account) };
}

function customerBillingValue_(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  }
  return String(value == null ? "" : value).trim();
}

function customerBillingNumber_(value) {
  if (typeof value === "number") return isFinite(value) ? value : 0;
  var parsed = Number(String(value == null ? "" : value).replace(/,/g, "").trim());
  return isFinite(parsed) ? parsed : 0;
}

function customerBillingGetBillingData_(ss, account) {
  var accountHeaders = account.headers;
  var accountRow = account.row;
  function accountField(aliases) {
    var index = customerBillingHeaderIndex_(accountHeaders, aliases);
    return index < 0 ? "" : accountRow[index];
  }
  function accountNumber(aliases) {
    return customerBillingNumber_(accountField(aliases));
  }
  var current = {
    month_bill: accountNumber(["MONTH BILL"]),
    old_balance: accountNumber(["OLD BALANCE"]),
    present_reading: accountNumber(["PRESENT READING"]),
    previous_reading: accountNumber(["PREVIOUS READING"]),
    consumption: accountNumber(["CONSUMPTION"]),
    penalty: accountNumber(["PENALTY"]),
    total_due: accountNumber(["TOTAL DUE"]) || accountNumber(["NEW BALANCE"]),
    due_date: customerBillingValue_(accountField(["DUE DATE"]))
  };
  var bills = [];
  var readingSheet = ss.getSheetByName("READING");
  if (readingSheet && readingSheet.getLastRow() > 1 && readingSheet.getLastColumn() > 0) {
    var rows = readingSheet.getRange(1, 1, readingSheet.getLastRow(), readingSheet.getLastColumn()).getValues();
    var headers = rows[0].map(function(value) { return String(value || "").trim().toUpperCase(); });
    var indexes = {
      account: customerBillingHeaderIndex_(headers, ["ACC NO", "ACCOUNT NO"]),
      date: customerBillingHeaderIndex_(headers, ["DATE"]),
      month: customerBillingHeaderIndex_(headers, ["MONTH", "BILLING MONTH"]),
      present: customerBillingHeaderIndex_(headers, ["PRES", "PRESENT READING"]),
      previous: customerBillingHeaderIndex_(headers, ["PREV", "PREVIOUS READING"]),
      consumption: customerBillingHeaderIndex_(headers, ["CONS", "CONSUMPTION"]),
      unit: customerBillingHeaderIndex_(headers, ["UNIT"]),
      bill: customerBillingHeaderIndex_(headers, ["BILL", "MONTH BILL"]),
      oldBalance: customerBillingHeaderIndex_(headers, ["OLD BAL", "OLD BALANCE"]),
      penalty: customerBillingHeaderIndex_(headers, ["PEN", "PENALTY"]),
      total: customerBillingHeaderIndex_(headers, ["TOTAL", "TOTAL DUE"]),
      due: customerBillingHeaderIndex_(headers, ["DUE", "DUE DATE"])
    };
    if (indexes.account >= 0) {
      for (var r = 1; r < rows.length; r++) {
        var row = rows[r];
        if (customerBillingNormalize_(row[indexes.account]) !== customerBillingNormalize_(accountField(["ACCOUNT NO", "ACC NO"]))) continue;
        function value(key) {
          var index = indexes[key];
          return index < 0 ? "" : row[index];
        }
        var date = customerBillingValue_(value("date"));
        var month = customerBillingValue_(value("month"));
        bills.push({
          sortDate: Date.parse(String(value("date") || month || "")) || 0,
          sourceIndex: r,
          bill: {
            date: date,
            month: month || date || "Billing cycle",
            present_reading: customerBillingNumber_(value("present")),
            previous_reading: customerBillingNumber_(value("previous")),
            consumption: customerBillingNumber_(value("consumption")),
            unit: customerBillingValue_(value("unit")) || (String(accountField(["ACCOUNT TYPE"]).toUpperCase()) === "ELECTRIC" ? "kWh" : "m³"),
            bill_amount: customerBillingNumber_(value("bill")),
            old_balance: customerBillingNumber_(value("oldBalance")),
            penalty: customerBillingNumber_(value("penalty")),
            total_due: customerBillingNumber_(value("total")),
            due_date: customerBillingValue_(value("due"))
          }
        });
      }
    }
  }
  bills.sort(function(a, b) { return b.sortDate - a.sortDate || b.sourceIndex - a.sourceIndex; });
  bills = bills.slice(0, 36).map(function(item) { return item.bill; });
  if (bills.length === 0 && (current.month_bill || current.total_due || current.present_reading || current.previous_reading)) {
    bills.push({
      date: current.due_date,
      month: "Current billing cycle",
      present_reading: current.present_reading,
      previous_reading: current.previous_reading,
      consumption: current.consumption,
      unit: String(accountField(["ACCOUNT TYPE"]).toUpperCase()) === "ELECTRIC" ? "kWh" : "m³",
      bill_amount: current.month_bill,
      old_balance: current.old_balance,
      penalty: current.penalty,
      total_due: current.total_due,
      due_date: current.due_date
    });
  }
  return {
    account: {
      account_no: customerBillingValue_(accountField(["ACCOUNT NO", "ACC NO"])),
      name: customerBillingValue_(accountField(["NAME"])),
      barangay: customerBillingValue_(accountField(["BARANGAY"])),
      account_type: customerBillingValue_(accountField(["ACCOUNT TYPE"])) || "WATER",
      current: current
    },
    bills: bills
  };
}

function customerBillingEscapeHtml_(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(new RegExp(String.fromCharCode(39), "g"), "&#39;");
}

function customerBillingMoney_(value) {
  var amount = customerBillingNumber_(value);
  return "₱" + amount.toFixed(2);
}

function customerBillingHtmlResponse_(data, errorMessage) {
  var content = "";
  if (errorMessage) {
    content = `<section class="panel"><h1>Hindi ma-verify ang billing</h1><p>${customerBillingEscapeHtml_(errorMessage)}</p><p>Isara ang tab na ito para bumalik sa PIWAS portal.</p></section>`;
  } else {
    var account = data.account || {};
    var current = account.current || {};
    var billHtml = (data.bills || []).map(function(bill) {
      var dateRow = bill.date
        ? `<p>Petsa ng reading <strong>${customerBillingEscapeHtml_(bill.date)}</strong></p>`
        : "";
      var dueRow = bill.due_date
        ? `<p>Due date <strong>${customerBillingEscapeHtml_(bill.due_date)}</strong></p>`
        : "";
      return `<article class="bill"><h2>${customerBillingEscapeHtml_(bill.month || bill.date || "Billing cycle")}</h2>${dateRow}` +
        `<p>Reading (dati → bago) <strong>${customerBillingEscapeHtml_(bill.previous_reading)} → ${customerBillingEscapeHtml_(bill.present_reading)}</strong></p>` +
        `<p>Konsumo (${customerBillingEscapeHtml_(bill.unit || "m³")}) <strong>${customerBillingEscapeHtml_(bill.consumption)}</strong></p>` +
        `<p>Monthly bill <strong>${customerBillingMoney_(bill.bill_amount)}</strong></p>` +
        `<p>Dating balanse <strong>${customerBillingMoney_(bill.old_balance)}</strong></p>` +
        `<p>Penalty <strong>${customerBillingMoney_(bill.penalty)}</strong></p>` +
        `<p class="total">Kabuuang due <strong>${customerBillingMoney_(bill.total_due)}</strong></p>${dueRow}</article>`;
    }).join("");
    if (!billHtml) billHtml = `<p class="empty">Wala pang monthly billing record na available para sa account na ito.</p>`;
    var barangayLabel = account.barangay
      ? ` · Brgy. ${customerBillingEscapeHtml_(account.barangay)}`
      : "";
    content = `<section class="panel"><h1>${customerBillingEscapeHtml_(account.name || "Customer")}</h1>` +
      `<p class="meta">Account ${customerBillingEscapeHtml_(account.account_no)} · ${customerBillingEscapeHtml_(account.account_type || "WATER")}${barangayLabel}</p>` +
      `<div class="balance"><span>Kasalukuyang kabuuang babayaran</span><strong>${customerBillingMoney_(current.total_due)}</strong></div>` +
      `${billHtml}<p class="meta">Isara ang tab na ito para bumalik sa PIWAS portal.</p></section>`;
  }
  var html = `<!doctype html><html lang="tl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta http-equiv="Cache-Control" content="no-store, no-cache, must-revalidate"><meta http-equiv="Pragma" content="no-cache"><meta http-equiv="Expires" content="0">` +
    `<title>PIWAS Customer Billing</title><style>body{margin:0;padding:20px;background:#f1f5f9;color:#0f172a;font:16px system-ui,sans-serif}.panel{max-width:680px;margin:0 auto;padding:22px;background:#fff;border:1px solid #dbe3ec;border-radius:16px}.meta,.empty{color:#64748b}.balance{margin:18px 0;padding:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px}.balance span,.balance strong{display:block}.balance span{color:#075985;font-size:.85rem}.balance strong{margin-top:5px;color:#0c4a6e;font-size:1.55rem}.bill{margin-top:12px;padding:14px;border:1px solid #dbe3ec;border-radius:12px}.bill h2{color:#075985;font-size:1rem}.bill p{display:flex;justify-content:space-between;gap:14px;padding:6px 0;margin:0;border-bottom:1px solid #f1f5f9}.bill .total{font-weight:800;border:0}</style></head><body>${content}</body></html>`;
  return HtmlService.createHtmlOutput(html).setTitle("PIWAS Customer Billing");
}

function doGet() {
  return customerBillingHtmlResponse_(null, "Billing details are available only after secure POST verification.");
}

function doPost(e) {
  var params = e && e.parameter ? e.parameter : {};
  if (String(params.action || "") !== "customer_billing") {
    return customerBillingHtmlResponse_(null, "This page accepts customer billing verification only.");
  }
  try {
    var ss = customerBillingSpreadsheet_();
    var result = customerBillingAuthenticate_(ss, params.account_no, params.pin);
    if (!result.success) {
      var message = result.unavailable
        ? "Billing service is temporarily unavailable. Please contact the PIWAS office."
        : result.message;
      return customerBillingHtmlResponse_(null, message || "Account or PIN could not be verified. If you need help, contact the PIWAS office.");
    }
    return customerBillingHtmlResponse_(result.data, "");
  } catch (error) {
    return customerBillingHtmlResponse_(null, "Billing service is temporarily unavailable. Please contact the PIWAS office.");
  }
<<<<<<< HEAD
}
=======
}

function customerBillingBytesToHex_(bytes) {
  var hex = "";
  for (var i = 0; i < bytes.length; i++) {
    hex += (Number(bytes[i]) & 255).toString(16).padStart(2, "0");
  }
  return hex;
}

function customerBillingDigest_(value) {
  return customerBillingBytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value)));
}

function customerBillingPinPropertyKey_(accountNo) {
  return CUSTOMER_BILLING_PIN_PREFIX_ + customerBillingDigest_(accountNo);
}

function customerBillingPinHash_(accountNo, pin, pepper) {
  return customerBillingBytesToHex_(Utilities.computeHmacSha256Signature(accountNo + ":" + pin, pepper));
}

function customerBillingConstantTimeEquals_(left, right) {
  left = String(left || "");
  right = String(right || "");
  if (left.length !== right.length) return false;
  var difference = 0;
  for (var i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

function customerBillingFindAccount_(ss, accountNo) {
  if (!ss || !accountNo || accountNo.length > 64) return null;
  var sheets = ss.getSheets();
  var matches = [];
  var excluded = ["MA", "READING", "PAYMENT", "REKLAMO", "NEWS_FEED", "ADMIN_POSTS", "MESSAGE_INBOX", "RECYCLE_BIN", "DEMAND_LETTER", "SYSTEM_USERS"];
  for (var s = 0; s < sheets.length; s++) {
    var sheet = sheets[s];
    var sheetName = String(sheet.getName() || "").trim().toUpperCase();
    if (excluded.indexOf(sheetName) >= 0 || sheetName.indexOf("_PIWAS_") === 0) continue;
    var lastRow = sheet.getLastRow();
    var lastColumn = sheet.getLastColumn();
    if (lastRow < 2 || lastColumn < 1) continue;
    var rows = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
    var headers = rows[0].map(function(value) { return String(value || "").trim().toUpperCase(); });
    var accountIndex = customerBillingHeaderIndex_(headers, ["ACCOUNT NO", "ACC NO", "ACCOUNT NUMBER"]);
    if (accountIndex < 0) continue;
    for (var r = 1; r < rows.length; r++) {
      if (customerBillingNormalize_(rows[r][accountIndex]) === accountNo) {
        matches.push({ row: rows[r], headers: headers });
      }
    }
  }
  return matches.length === 1 ? matches[0] : null;
}

function customerBillingAccountIsActive_(account) {
  if (!account) return false;
  var statusIndex = customerBillingHeaderIndex_(account.headers, ["STATUS"]);
  var status = statusIndex < 0 ? "" : String(account.row[statusIndex] || "").trim().toUpperCase();
  return ["DELETED", "CLOSED", "INACTIVE"].indexOf(status) < 0;
}

function customerBillingIsRateLimited_(accountNo, recordFailure) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return true;
  try {
    var cache = CacheService.getScriptCache();
    var key = CUSTOMER_BILLING_ATTEMPT_PREFIX_ + customerBillingDigest_(accountNo || "INVALID");
    var failures = Number(cache.get(key) || 0);
    if (recordFailure) {
      cache.put(key, String(Math.min(failures + 1, CUSTOMER_BILLING_MAX_FAILURES_)), CUSTOMER_BILLING_LOCK_SECONDS_);
      return false;
    }
    return failures >= CUSTOMER_BILLING_MAX_FAILURES_;
  } finally {
    lock.releaseLock();
  }
}

function customerBillingResetRateLimit_(accountNo) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return false;
  try {
    CacheService.getScriptCache().remove(CUSTOMER_BILLING_ATTEMPT_PREFIX_ + customerBillingDigest_(accountNo));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function customerBillingAuthenticate_(ss, accountInput, pinInput) {
  var accountNo = customerBillingNormalize_(accountInput);
  var pin = String(pinInput == null ? "" : pinInput).trim();
  if (customerBillingIsRateLimited_(accountNo || "INVALID", false)) {
    return { success: false, message: "Account or PIN could not be verified. If you need help, contact the PIWAS office." };
  }
  var account = customerBillingFindAccount_(ss, accountNo);
  var properties = PropertiesService.getScriptProperties();
  var pepper = properties.getProperty(CUSTOMER_BILLING_PEPPER_PROPERTY_);
  if (!pepper) return { success: false, unavailable: true };
  var storedHash = account ? properties.getProperty(customerBillingPinPropertyKey_(accountNo)) : "";
  var validPin = /^[0-9]{8,12}$/.test(pin);
  var candidateHash = customerBillingPinHash_(accountNo, validPin ? pin : "00000000", pepper);
  var matches = storedHash && customerBillingConstantTimeEquals_(storedHash, candidateHash);
  if (!account || !customerBillingAccountIsActive_(account) || !validPin || !matches) {
    customerBillingIsRateLimited_(accountNo || "INVALID", true);
    return { success: false, message: "Account or PIN could not be verified. If you need help, contact the PIWAS office." };
  }
  if (!customerBillingResetRateLimit_(accountNo)) return { success: false, unavailable: true };
  return { success: true, data: customerBillingGetBillingData_(ss, account) };
}

function customerBillingValue_(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  }
  return String(value == null ? "" : value).trim();
}

function customerBillingNumber_(value) {
  if (typeof value === "number") return isFinite(value) ? value : 0;
  var parsed = Number(String(value == null ? "" : value).replace(/,/g, "").trim());
  return isFinite(parsed) ? parsed : 0;
}

function customerBillingGetBillingData_(ss, account) {
  var accountHeaders = account.headers;
  var accountRow = account.row;
  function accountField(aliases) {
    var index = customerBillingHeaderIndex_(accountHeaders, aliases);
    return index < 0 ? "" : accountRow[index];
  }
  function accountNumber(aliases) {
    return customerBillingNumber_(accountField(aliases));
  }
  var current = {
    month_bill: accountNumber(["MONTH BILL"]),
    old_balance: accountNumber(["OLD BALANCE"]),
    present_reading: accountNumber(["PRESENT READING"]),
    previous_reading: accountNumber(["PREVIOUS READING"]),
    consumption: accountNumber(["CONSUMPTION"]),
    penalty: accountNumber(["PENALTY"]),
    total_due: accountNumber(["TOTAL DUE"]) || accountNumber(["NEW BALANCE"]),
    due_date: customerBillingValue_(accountField(["DUE DATE"]))
  };
  var bills = [];
  var readingSheet = ss.getSheetByName("READING");
  if (readingSheet && readingSheet.getLastRow() > 1 && readingSheet.getLastColumn() > 0) {
    var rows = readingSheet.getRange(1, 1, readingSheet.getLastRow(), readingSheet.getLastColumn()).getValues();
    var headers = rows[0].map(function(value) { return String(value || "").trim().toUpperCase(); });
    var indexes = {
      account: customerBillingHeaderIndex_(headers, ["ACC NO", "ACCOUNT NO"]),
      date: customerBillingHeaderIndex_(headers, ["DATE"]),
      month: customerBillingHeaderIndex_(headers, ["MONTH", "BILLING MONTH"]),
      present: customerBillingHeaderIndex_(headers, ["PRES", "PRESENT READING"]),
      previous: customerBillingHeaderIndex_(headers, ["PREV", "PREVIOUS READING"]),
      consumption: customerBillingHeaderIndex_(headers, ["CONS", "CONSUMPTION"]),
      unit: customerBillingHeaderIndex_(headers, ["UNIT"]),
      bill: customerBillingHeaderIndex_(headers, ["BILL", "MONTH BILL"]),
      oldBalance: customerBillingHeaderIndex_(headers, ["OLD BAL", "OLD BALANCE"]),
      penalty: customerBillingHeaderIndex_(headers, ["PEN", "PENALTY"]),
      total: customerBillingHeaderIndex_(headers, ["TOTAL", "TOTAL DUE"]),
      due: customerBillingHeaderIndex_(headers, ["DUE", "DUE DATE"])
    };
    if (indexes.account >= 0) {
      for (var r = 1; r < rows.length; r++) {
        var row = rows[r];
        if (customerBillingNormalize_(row[indexes.account]) !== customerBillingNormalize_(accountField(["ACCOUNT NO", "ACC NO"]))) continue;
        function value(key) {
          var index = indexes[key];
          return index < 0 ? "" : row[index];
        }
        var date = customerBillingValue_(value("date"));
        var month = customerBillingValue_(value("month"));
        bills.push({
          sortDate: Date.parse(String(value("date") || month || "")) || 0,
          sourceIndex: r,
          bill: {
            date: date,
            month: month || date || "Billing cycle",
            present_reading: customerBillingNumber_(value("present")),
            previous_reading: customerBillingNumber_(value("previous")),
            consumption: customerBillingNumber_(value("consumption")),
            unit: customerBillingValue_(value("unit")) || (String(accountField(["ACCOUNT TYPE"]).toUpperCase()) === "ELECTRIC" ? "kWh" : "m³"),
            bill_amount: customerBillingNumber_(value("bill")),
            old_balance: customerBillingNumber_(value("oldBalance")),
            penalty: customerBillingNumber_(value("penalty")),
            total_due: customerBillingNumber_(value("total")),
            due_date: customerBillingValue_(value("due"))
          }
        });
      }
    }
  }
  bills.sort(function(a, b) { return b.sortDate - a.sortDate || b.sourceIndex - a.sourceIndex; });
  bills = bills.slice(0, 36).map(function(item) { return item.bill; });
  if (bills.length === 0 && (current.month_bill || current.total_due || current.present_reading || current.previous_reading)) {
    bills.push({
      date: current.due_date,
      month: "Current billing cycle",
      present_reading: current.present_reading,
      previous_reading: current.previous_reading,
      consumption: current.consumption,
      unit: String(accountField(["ACCOUNT TYPE"]).toUpperCase()) === "ELECTRIC" ? "kWh" : "m³",
      bill_amount: current.month_bill,
      old_balance: current.old_balance,
      penalty: current.penalty,
      total_due: current.total_due,
      due_date: current.due_date
    });
  }
  return {
    account: {
      account_no: customerBillingValue_(accountField(["ACCOUNT NO", "ACC NO"])),
      name: customerBillingValue_(accountField(["NAME"])),
      barangay: customerBillingValue_(accountField(["BARANGAY"])),
      account_type: customerBillingValue_(accountField(["ACCOUNT TYPE"])) || "WATER",
      current: current
    },
    bills: bills
  };
}
>>>>>>> d108911c26a47e34f7d39b957706efce935f9c12
