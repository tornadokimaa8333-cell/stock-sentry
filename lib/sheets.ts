import { google, sheets_v4 } from "googleapis";

export type Item = {
  row: number;
  name: string;
  quantity: number;
  threshold: number;
};

// Alert states we track per product so we never send the same email twice.
// OK -> above threshold, LOW -> at/below threshold, OUT -> zero
export type StockState = "OK" | "LOW" | "OUT";

const ALERT_TAB = "_alerts";

function client(): sheets_v4.Sheets {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    },
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}

const SHEET_ID = () => process.env.SHEET_ID as string;
const INVENTORY_TAB = () => process.env.INVENTORY_TAB || "Sheet1";
const DEFAULT_THRESHOLD = () => Number(process.env.DEFAULT_THRESHOLD || 10);

/**
 * Reads the inventory tab. Expected columns (row 1 = headers):
 * A: Product | B: Quantity | C: Threshold (optional, falls back to DEFAULT_THRESHOLD)
 */
export async function readInventory(): Promise<Item[]> {
  const sheets = client();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `${INVENTORY_TAB()}!A2:C`,
  });

  const rows = res.data.values || [];
  const items: Item[] = [];

  rows.forEach((r, i) => {
    const name = (r[0] || "").toString().trim();
    if (!name) return;
    const quantity = Number(r[1]);
    if (Number.isNaN(quantity)) return; // skip malformed rows
    const threshold = r[2] !== undefined && r[2] !== "" ? Number(r[2]) : DEFAULT_THRESHOLD();
    items.push({ row: i + 2, name, quantity, threshold });
  });

  return items;
}

export function stateOf(item: Item): StockState {
  if (item.quantity <= 0) return "OUT";
  if (item.quantity <= item.threshold) return "LOW";
  return "OK";
}

/** Ensures the hidden _alerts tab exists, returns last-known states keyed by product name. */
export async function readAlertState(): Promise<Record<string, StockState>> {
  const sheets = client();

  const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID() });
  const exists = meta.data.sheets?.some((s) => s.properties?.title === ALERT_TAB);

  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID(),
      requestBody: {
        requests: [
          { addSheet: { properties: { title: ALERT_TAB, hidden: true } } },
        ],
      },
    });
    return {};
  }

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `${ALERT_TAB}!A:B`,
  });

  const out: Record<string, StockState> = {};
  for (const r of res.data.values || []) {
    if (r[0]) out[r[0]] = (r[1] as StockState) || "OK";
  }
  return out;
}

/** Overwrites the _alerts tab with the current state map. */
export async function writeAlertState(states: Record<string, StockState>) {
  const sheets = client();
  const values = Object.entries(states).map(([name, state]) => [name, state]);

  await sheets.spreadsheets.values.clear({
    spreadsheetId: SHEET_ID(),
    range: `${ALERT_TAB}!A:B`,
  });

  if (values.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID(),
      range: `${ALERT_TAB}!A1`,
      valueInputOption: "RAW",
      requestBody: { values },
    });
  }
}
