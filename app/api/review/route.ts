import { NextRequest, NextResponse } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'


// POST - Markeer vraag voor review
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    
    // Validatie
    if (!body.vraag_id) {
      return NextResponse.json(
        { error: "Vraag ID is verplicht" },
        { status: 400 }
      );
    }

    const sheets = await getSheets();

    // Haal extra vraag details op voor complete logging
    let vraagDetails = null;
    try {
      const vragenResponse = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: "vragen!A:G",
      });
      
      const vragenRows = vragenResponse.data.values || [];
      for (let i = 1; i < vragenRows.length; i++) {
        const [id, categorie, type, vraag, opties, correct_antwoord, bron] = vragenRows[i];
        if (id === body.vraag_id) {
          vraagDetails = { id, categorie, type, vraag, opties, correct_antwoord, bron };
          break;
        }
      }
    } catch (error) {
      console.warn('Kon vraag details niet ophalen:', error);
    }

    const values = [[
      body.vraag_id,                              // A: vraag_id
      body.ronde || 'Onbekend',                   // B: ronde
      new Date().toISOString(),                   // C: datum (volledige timestamp)
      body.reden || "Gemarkeerd door host tijdens quiz", // D: reden
      vraagDetails?.vraag || 'Onbekende vraag',  // E: vraag tekst
      vraagDetails?.categorie || 'Onbekend',      // F: categorie
      vraagDetails?.type || 'Onbekend'            // G: type
    ]];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: "review!A:G",
      valueInputOption: "RAW",
      requestBody: { values },
    });

    return NextResponse.json({ 
      success: true,
      reviewEntry: {
        vraag_id: body.vraag_id,
        ronde: body.ronde,
        reden: body.reden,
        vraag: vraagDetails?.vraag,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error: any) {
    console.error("Review fout:", error);
    return NextResponse.json(
      { error: "Kon vraag niet markeren voor review: " + error.message },
      { status: 500 }
    );
  }
}

// GET - Haal review lijst op (voor admin/host overzicht)
export async function GET() {
  try {
    const sheets = await getSheets();
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "review!A:G",
    });

    const rows = response.data.values || [];
    
    if (rows.length <= 1) {
      return NextResponse.json({ reviews: [] });
    }

    // Parse review entries
    const reviews = [];
    for (let i = 1; i < rows.length; i++) { // Skip header
      const [vraag_id, ronde, datum, reden, vraag, categorie, type] = rows[i];
      
      reviews.push({
        vraag_id,
        ronde,
        datum,
        reden,
        vraag,
        categorie,
        type
      });
    }

    // Sorteer op datum (nieuwste eerst)
    reviews.sort((a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime());

    return NextResponse.json({ 
      reviews: reviews,
      total: reviews.length 
    });

  } catch (error: any) {
    console.error("Fout bij ophalen reviews:", error);
    return NextResponse.json(
      { error: "Kon review lijst niet ophalen: " + error.message },
      { status: 500 }
    );
  }
}