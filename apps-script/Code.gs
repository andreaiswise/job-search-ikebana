/**
 * Application Garden: the small script that lives inside your tracker sheet.
 *
 * When the website asks (once a day), this script reads your Applications tab and answers with
 * only three things per application: a scrambled company code, the date, and whether it ended
 * in a rejection. Company names, roles, notes and every other column never leave your sheet.
 *
 * Setup: in your sheet choose Extensions > Apps Script, paste this whole file over what is there,
 * save, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Copy the web app address it gives you into your Vercel project as SHEET_SCRIPT_URL.
 *
 * @OnlyCurrentDoc  (limits the script to this one spreadsheet, not all your sheets)
 */

// Change these if your tab or columns are named differently.
const TAB = 'Applications';
const COMPANY_COLUMN = 'Company';
const APPLIED_COLUMN = 'Applied';
const STATUS_COLUMN = 'Status';
// A status matching this counts as a rejection. Anything else counts as still waiting.
const REJECTED = /not selected|reject|declin|no longer|filled/i;   // "filled" covers "Position filled"

function doGet() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(TAB);
  if (!sheet) return reply({ error: 'There is no tab named "' + TAB + '" in this sheet.' });
  const [header, ...rows] = sheet.getDataRange().getValues();
  const col = name => header.findIndex(h => String(h).trim().toLowerCase() === name.toLowerCase());
  const ci = col(COMPANY_COLUMN), ai = col(APPLIED_COLUMN), si = col(STATUS_COLUMN);
  if (ci < 0 || ai < 0) return reply({ error: 'Could not find the "' + COMPANY_COLUMN + '" and "' + APPLIED_COLUMN + '" columns in the first row.' });

  const tz = Session.getScriptTimeZone();
  const salt = secretSalt();
  const applications = [];
  for (const row of rows) {
    const company = String(row[ci] || '').trim();
    const applied = row[ai] instanceof Date ? row[ai] : (row[ai] ? new Date(row[ai]) : null);
    if (!company || !applied || isNaN(applied)) continue;
    const d = Utilities.formatDate(applied, tz, 'yyyy-MM-dd');
    const status = si >= 0 ? String(row[si] || '') : '';
    const app = { f: code(company, salt), d: d };
    if (REJECTED.test(status)) app.r = 1;
    applications.push(app);
  }
  applications.sort((a, b) => a.d.localeCompare(b.d) || a.f.localeCompare(b.f));
  return reply({ applications: applications });
}

// Anything in parentheses is ignored, so "Acme (via an agency)" grows the same flower as "Acme".
function code(name, salt) {
  const clean = name.replace(/\([^)]*\)/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + clean, Utilities.Charset.UTF_8);
  return bytes.slice(0, 4).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

// A random secret made once and kept inside this script, so nobody can work out which code is which company.
// It never changes, so each company keeps its flower. Don't delete it from Project Settings > Script properties.
function secretSalt() {
  const props = PropertiesService.getScriptProperties();
  let salt = props.getProperty('NAME_SALT');
  if (!salt) { salt = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('NAME_SALT', salt); }
  return salt;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this from the editor (select "preview" above and press Run) to check what the website will receive.
function preview() {
  Logger.log(doGet().getContent());
}
