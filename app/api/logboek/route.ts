import { NextRequest, NextResponse } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// POST - Log antwoord naar logboek
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Validatie
    if (!body.speler_id || !body.vraag_id || !body.gekozenAntwoord) {
      return NextResponse.json(
        { error: "Speler ID, vraag ID en gekozen antwoord zijn verplicht" },
        { status: 400 }
      );
    }

    const sheets = await getSheets();

    const datum = body.datum || new Date().toISOString();
    const isCorrect = body.isCorrect ? 1 : 0;

    // QuizId ophalen (uit body of uit status)
    const quizId = body.quiz_id || (await getCurrentQuizId());

    const values = [[
      body.speler_id,             // A: speler_id
      body.sessie_id || "QUIZ",   // B: sessie_id
      body.vraag_id,              // C: vraag_id
      datum,                      // D: datum
      body.gekozenAntwoord,       // E: gekozenAntwoord
      isCorrect,                  // F: isCorrect
      quizId                      // G: quiz_id
    ]];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: "logboek!A:G", // nu 7 kolommen
      valueInputOption: "RAW",
      requestBody: { values },
    });

    return NextResponse.json({
      success: true,
      logged: {
        speler_id: body.speler_id,
        vraag_id: body.vraag_id,
        gekozenAntwoord: body.gekozenAntwoord,
        isCorrect,
        datum,
        quizId
      }
    });

  } catch (error: any) {
    console.error("Logboek fout:", error);
    return NextResponse.json(
      { error: "Kon antwoord niet loggen: " + error.message },
      { status: 500 }
    );
  }
}

// GET - Haal logboek entries op
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const spelerId = searchParams.get("speler_id");
    const sessieId = searchParams.get("sessie_id");
    const quizId = searchParams.get("quiz_id");

    const sheets = await getSheets();
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "logboek!A:G",
    });

    const rows = response.data.values || [];
    if (rows.length <= 1) return NextResponse.json({ entries: [] });

    const entries = [];
    for (let i = 1; i < rows.length; i++) {
      const [speler_id, sessie_id, vraag_id, datum, gekozenAntwoord, isCorrect, qid] = rows[i];

      if (spelerId && speler_id !== spelerId) continue;
      if (sessieId && sessie_id !== sessieId) continue;
      if (quizId && qid !== quizId) continue;

      entries.push({
        speler_id,
        sessie_id,
        vraag_id,
        datum,
        gekozenAntwoord,
        isCorrect: isCorrect === "1" || isCorrect === 1,
        quiz_id: qid
      });
    }

    return NextResponse.json({ entries, total: entries.length });

  } catch (error: any) {
    console.error("Fout bij ophalen logboek:", error);
    return NextResponse.json(
      { error: "Kon logboek niet ophalen: " + error.message },
      { status: 500 }
    );
  }
}

// Helper om huidig quizId uit status te halen
async function getCurrentQuizId(): Promise<string> {
  try {
    const sheets = await getSheets();
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "status!A2:J2",
    });
    const row = response.data.values?.[0] || [];
    return row[9] || "QUIZ_DEFAULT";
  } catch {
    return "QUIZ_DEFAULT";
  }
}
