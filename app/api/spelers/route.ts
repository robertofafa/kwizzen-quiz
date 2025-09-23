import { NextRequest, NextResponse } from 'next/server'
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET - Haal alle geregistreerde spelers op
export async function GET() {
  try {
    const sheets = await getSheets()
    
    // Lees spelers uit logboek (unieke speler_id's)
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: 'logboek!A:F', // speler_id, sessie_id, vraag_id, datum, gekozenAntwoord, isCorrect
    })

    const rows = response.data.values || []
    
    if (rows.length <= 1) { // Alleen header of geen data
      return NextResponse.json({ spelers: [] })
    }

    // Zoek de laatste CLEAR_ALL entry om te bepalen welke registraties geldig zijn
    let lastClearIndex = -1
    for (let i = rows.length - 1; i >= 1; i--) { // Van achter naar voren zoeken
      const row = rows[i]
      if (row[0] === 'CLEAR_ALL' && row[1] === 'CLEAR_ALL') {
        lastClearIndex = i
        break
      }
    }
    
    // Unieke spelers verzamelen (speler_id in kolom A) - alleen na laatste CLEAR_ALL
    const spelerMap = new Map()
    
    for (let i = Math.max(1, lastClearIndex + 1); i < rows.length; i++) { // Start na laatste CLEAR_ALL
      const row = rows[i]
      const spelerId = row[0]
      const sessieId = row[1]  
      const datum = row[3]
      
      // Alleen registraties met REGISTRATIE sessie (niet CLEAR_ALL of VERWIJDERD)
      if (spelerId && sessieId === 'REGISTRATIE' && datum) {
        // Haal speler naam uit speler_id (format: "Naam_RandomID")
        const naam = spelerId.split('_')[0] || spelerId
        
        if (!spelerMap.has(spelerId)) {
          spelerMap.set(spelerId, {
            id: spelerId,
            naam: naam,
            registratieTijd: datum
          })
        }
      }
    }

    const spelers = Array.from(spelerMap.values())
    
    return NextResponse.json({ 
      spelers: spelers,
      aantal: spelers.length 
    })

  } catch (error) {
    console.error('Fout bij ophalen spelers:', error)
    return NextResponse.json(
      { error: 'Kon spelers niet ophalen' }, 
      { status: 500 }
    )
  }
}

// POST - Registreer nieuwe speler
export async function POST(request: NextRequest) {
  try {
    const { naam } = await request.json()
    
    if (!naam || naam.trim().length === 0) {
      return NextResponse.json(
        { error: 'Naam is verplicht' }, 
        { status: 400 }
      )
    }

    // Genereer unieke speler ID
    const randomId = Math.random().toString(36).substring(2, 8)
    const spelerId = `${naam.trim()}_${randomId}`
    
    // Huidige datum/tijd
    const registratieTijd = new Date().toISOString()
    
    const sheets = await getSheets()
    
    // Check of speler al bestaat (zelfde naam) - alleen in huidige sessie
    const existingResponse = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: 'logboek!A:B',
    })
    
    const existingRows = existingResponse.data.values || []
    
    // Zoek de laatste CLEAR_ALL entry
    let lastClearIndex = -1
    for (let i = existingRows.length - 1; i >= 1; i--) {
      const row = existingRows[i]
      if (row[0] === 'CLEAR_ALL' && row[1] === 'CLEAR_ALL') {
        lastClearIndex = i
        break
      }
    }
    
    // Check alleen registraties na laatste CLEAR_ALL
    const existingNames = existingRows.slice(Math.max(1, lastClearIndex + 1))
      .filter(row => row[1] === 'REGISTRATIE') // Alleen REGISTRATIE entries
      .map(row => {
        const id = row[0] || ''
        return id.split('_')[0]
      })
    
    if (existingNames.includes(naam.trim())) {
      return NextResponse.json(
        { error: 'Deze naam is al in gebruik' }, 
        { status: 409 }
      )
    }
    
    // Voeg registratie-entry toe aan logboek
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'logboek!A:F',
      valueInputOption: 'RAW',
      requestBody: {
        values: [[
          spelerId,           // speler_id
          'REGISTRATIE',      // sessie_id  
          'REG_001',          // vraag_id
          registratieTijd,    // datum
          naam.trim(),        // gekozenAntwoord (naam voor registratie)
          1                   // isCorrect (1 voor succesvolle registratie)
        ]]
      }
    })

    return NextResponse.json({ 
      success: true,
      speler: {
        id: spelerId,
        naam: naam.trim(),
        registratieTijd: registratieTijd
      }
    })

  } catch (error) {
    console.error('Fout bij registreren speler:', error)
    return NextResponse.json(
      { error: 'Kon speler niet registreren' }, 
      { status: 500 }
    )
  }
}

// DELETE - Verwijder speler of wis alle registraties
export async function DELETE(request: NextRequest) {
  try {
    const { spelerId, actie } = await request.json()
    
    const sheets = await getSheets()
    
    if (actie === 'clear_all') {
      // Wis alle registraties door een CLEAR_ALL entry toe te voegen
      const clearTijd = new Date().toISOString()
      
      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: 'logboek!A:F',
        valueInputOption: 'RAW',
        requestBody: {
          values: [[
            'CLEAR_ALL',      // speler_id
            'CLEAR_ALL',      // sessie_id  
            'CLEAR_001',      // vraag_id
            clearTijd,        // datum
            'Alle registraties gewist door host', // gekozenAntwoord
            0                 // isCorrect
          ]]
        }
      })

      return NextResponse.json({ 
        success: true,
        message: 'Alle registraties gewist'
      })
    }
    
    if (!spelerId) {
      return NextResponse.json(
        { error: 'Speler ID is verplicht' }, 
        { status: 400 }
      )
    }

    // Markeer speler als verwijderd in logboek
    const verwijderTijd = new Date().toISOString()
    
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'logboek!A:F',
      valueInputOption: 'RAW',
      requestBody: {
        values: [[
          spelerId,           // speler_id
          'VERWIJDERD',       // sessie_id  
          'DEL_001',          // vraag_id
          verwijderTijd,      // datum
          'Speler verwijderd door host', // gekozenAntwoord
          0                   // isCorrect
        ]]
      }
    })

    return NextResponse.json({ 
      success: true,
      message: 'Speler verwijderd'
    })

  } catch (error) {
    console.error('Fout bij verwijderen speler:', error)
    return NextResponse.json(
      { error: 'Kon speler niet verwijderen' }, 
      { status: 500 }
    )
  }
}
