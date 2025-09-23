import { NextRequest, NextResponse } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface SpelerScore {
  speler_id: string;
  naam: string;
  scoreRonde: number;
  scoreTotaal: number;
  aantalGoed: number;
  aantalFout: number;
  positie: number;
}

interface RondeDetails {
  vraag_id: string;
  vraag: string;
  correct_antwoord: string;
  spelerAntwoorden: {
    speler_id: string;
    naam: string;
    gekozenAntwoord: string;
    isCorrect: boolean;
  }[];
}

// Helper: haal huidige quizId uit status sheet
async function getCurrentQuizId(sheets: any): Promise<string> {
  const statusResponse = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: "status!A2:J2",
  });
  const row = statusResponse.data.values?.[0] || [];
  return row[9] || ""; // kolom J = quizId
}

// GET - Haal ranglijst op
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ronde = searchParams.get("ronde");
    const details = searchParams.get("details") === "true";

    const sheets = await getSheets();
    const currentQuizId = await getCurrentQuizId(sheets);

    // Haal logboek entries op
    const logboekResponse = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "logboek!A:G", // G = quizId toegevoegd
    });

    const logboekRows = logboekResponse.data.values || [];

    if (logboekRows.length <= 1) {
      return NextResponse.json({ scores: [], rondeDetails: [] });
    }

    // Haal vragen op voor details
    const vragenResponse = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "vragen!A:G",
    });

    const vragenRows = vragenResponse.data.values || [];
    const vragenMap = new Map();
    for (let i = 1; i < vragenRows.length; i++) {
      const [id, categorie, type, vraag, opties, correct_antwoord, bron] =
        vragenRows[i];
      vragenMap.set(id, { id, categorie, type, vraag, opties, correct_antwoord, bron });
    }

    // Parse logboek entries
    const spelerScores = new Map<string, SpelerScore>();
    const rondeVragen = new Map<string, RondeDetails>();
    // Verzamel antwoorden per vraag per ronde om benaderingsvragen correct te kunnen beoordelen
    const antwoordenPerVraagPerRonde = new Map<string, { ronde: number; vraagId: string; type: string; correct: string; antwoorden: { speler_id: string; naam: string; antwoord: string }[] }>();

    for (let i = 1; i < logboekRows.length; i++) {
      const [
        speler_id,
        sessie_id,
        vraag_id,
        datum,
        gekozenAntwoord,
        isCorrect,
        quizId,
      ] = logboekRows[i];

      // Skip registraties en andere entries
      if (sessie_id === "REGISTRATIE" || !sessie_id.startsWith("RONDE_")) continue;

      // Filter op quizId → alleen huidige quiz
      if (!quizId || quizId !== currentQuizId) continue;

      // Extract ronde nummer uit sessie_id
      const rondeNummer = parseInt(sessie_id.replace("RONDE_", ""));

      // Filter op ronde als opgegeven
      if (ronde && rondeNummer !== parseInt(ronde)) continue;

      // Haal naam uit speler_id
      const naam = speler_id.split("_")[0] || speler_id;

      // Initialize speler score als nog niet bestaat
      if (!spelerScores.has(speler_id)) {
        spelerScores.set(speler_id, {
          speler_id,
          naam,
          scoreRonde: 0,
          scoreTotaal: 0,
          aantalGoed: 0,
          aantalFout: 0,
          positie: 0,
        });
      }

      const spelerScore = spelerScores.get(speler_id)!;
      const isCorrectBool = isCorrect === "1" || isCorrect === 1;

      // Verzamel antwoorden per vraag/ronde voor benaderingslogica
      const vraagData = vragenMap.get(vraag_id);
      const key = `${rondeNummer}:${vraag_id}`;
      if (!antwoordenPerVraagPerRonde.has(key)) {
        antwoordenPerVraagPerRonde.set(key, {
          ronde: rondeNummer,
          vraagId: vraag_id,
          type: vraagData?.type || "",
          correct: vraagData?.correct_antwoord || "",
          antwoorden: [],
        });
      }
      antwoordenPerVraagPerRonde.get(key)!.antwoorden.push({ speler_id, naam, antwoord: gekozenAntwoord });

      // Voor niet-benaderingsvragen kunnen we direct optellen
      if ((vraagData?.type || '').toLowerCase() !== 'benaderingsvraag') {
        if (isCorrectBool) {
          spelerScore.aantalGoed++;
          if (ronde && rondeNummer === parseInt(ronde)) {
            spelerScore.scoreRonde++;
          }
          spelerScore.scoreTotaal++;
        } else {
          spelerScore.aantalFout++;
        }
      }

      // Verzamel details voor de ronde als gevraagd
      if (details) {
        const rondeVraagKey = `${rondeNummer}:${vraag_id}`;
        if (!rondeVragen.has(rondeVraagKey)) {
          const vraagDataLocal = vragenMap.get(vraag_id);
          rondeVragen.set(rondeVraagKey, {
            vraag_id,
            vraag: vraagDataLocal?.vraag || "Onbekende vraag",
            correct_antwoord: vraagDataLocal?.correct_antwoord || "Onbekend",
            spelerAntwoorden: [],
          });
        }

        const rondeVraag = rondeVragen.get(rondeVraagKey)!;
        rondeVraag.spelerAntwoorden.push({
          speler_id,
          naam,
          gekozenAntwoord,
          isCorrect: isCorrectBool,
        });
      }
    }

    // Verwerk benaderingsvragen: alle spelers met gelijke minimale afstand winnen
    for (const entry of antwoordenPerVraagPerRonde.values()) {
      if ((entry.type || '').toLowerCase() !== 'benaderingsvraag') continue;

      const correctValue = parseFloat((entry.correct || '').toString().replace(',', '.'));
      if (isNaN(correctValue)) continue;

      // Bepaal kleinste absolute afwijking
      let minDelta: number = Number.POSITIVE_INFINITY;
      const deltas: { speler_id: string; delta: number }[] = [];
      for (const ant of entry.antwoorden) {
        const given = parseFloat((ant.antwoord || '').toString().replace(',', '.'));
        if (isNaN(given)) continue;
        const delta = Math.abs(given - correctValue);
        deltas.push({ speler_id: ant.speler_id, delta });
        if (delta < minDelta) minDelta = delta;
      }

      if (isFinite(minDelta)) {
        const EPS = 1e-9;
        const winnaarIds = new Set(
          deltas.filter(d => Math.abs(d.delta - minDelta) <= EPS).map(d => d.speler_id)
        );

        // Ken punten toe aan alle winnaars
        for (const id of winnaarIds) {
          const score = spelerScores.get(id);
          if (score) {
            score.aantalGoed++;
            score.scoreRonde++;
            score.scoreTotaal++;
          }
        }

        // Update details: markeer alle winnaars als isCorrect=true, anderen false
        const rd = rondeVragen.get(entry.vraagId);
        if (rd) {
          rd.spelerAntwoorden = rd.spelerAntwoorden.map(sa => ({
            ...sa,
            isCorrect: winnaarIds.has(sa.speler_id),
          }));
        }
      }
    }

    // Converteer naar array en sorteer op score
    const scores = Array.from(spelerScores.values());

    // Sorteer op totaalscore (hoogste eerst), dan op ronde score
    scores.sort((a, b) => {
      if (b.scoreTotaal !== a.scoreTotaal) {
        return b.scoreTotaal - a.scoreTotaal;
      }
      return b.scoreRonde - a.scoreRonde;
    });

    // Voeg posities toe
    scores.forEach((score, index) => {
      score.positie = index + 1;
    });

    const rondeDetails = details ? Array.from(rondeVragen.values()) : [];

    return NextResponse.json({
      scores,
      rondeDetails,
      totaalSpelers: scores.length,
      ronde: ronde ? parseInt(ronde) : null,
    });
  } catch (error: any) {
    console.error("Fout bij ophalen scores:", error);
    return NextResponse.json(
      { error: "Kon scores niet ophalen: " + error.message },
      { status: 500 }
    );
  }
}

// POST - Bereken scores voor benaderingsvragen (optioneel, voor later)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { vraag_id, ronde } = body;

    return NextResponse.json({
      success: true,
      message: "Benaderingsvragen herberekening komt later",
    });
  } catch (error: any) {
    console.error("Fout bij herberekenen scores:", error);
    return NextResponse.json(
      { error: "Kon scores niet herberekenen: " + error.message },
      { status: 500 }
    );
  }
}
