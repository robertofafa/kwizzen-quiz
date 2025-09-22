import { google } from "googleapis";

export const SPREADSHEET_ID = process.env.SPREADSHEET_ID || "1CSplGC-iNJ93Bv5dx3Wrqk_JsvE8sjgrYVYzBmbkIoQ";

export async function getSheets() {
  // Verwacht volledige service account JSON in één env var GOOGLE_CREDENTIALS
  const raw = process.env.GOOGLE_CREDENTIALS;
  if (!raw) {
    throw new Error("GOOGLE_CREDENTIALS env var ontbreekt");
  }

  let credentials: any;
  try {
    credentials = JSON.parse(raw);
  } catch (e) {
    throw new Error("GOOGLE_CREDENTIALS is geen geldige JSON");
  }

  // Fix voor private_key met \n
  if (credentials.private_key && typeof credentials.private_key === 'string') {
    credentials.private_key = credentials.private_key.replace(/\\n/g, "\n");
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return google.sheets({ version: "v4", auth });
}
