import { NextResponse } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const sheets = await getSheets();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "vragen!A2:G",
    });

    const rows = res.data.values || [];
    return NextResponse.json({ vragen: rows });
  } catch (error: any) {
    console.error("API fout:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}