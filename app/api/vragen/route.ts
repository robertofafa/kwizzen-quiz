import { NextResponse } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";


    const sheets = google.sheets({ version: "v4", auth: (await auth.getClient()) as any });

    const spreadsheetId = "1CSplGC-iNJ93Bv5dx3Wrqk_JsvE8sjgrYVYzBmbkIoQ"; 
    const range = "vragen!A2:G";

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
    });

    const rows = res.data.values || [];

    return NextResponse.json({ vragen: rows });
  } catch (error: any) {
    console.error("API fout:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}