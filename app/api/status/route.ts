import { NextRequest, NextResponse } from 'next/server'
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'


interface QuizStatus {
  actief: boolean
  ronde: number
  vraagIndex: number
  totaalRondes: number
  huidigVraag?: any
  fase: 'setup' | 'wachten' | 'vraag' | 'antwoorden' | 'ronde-samenvatting' | 'ranglijst' | 'gepauzeerd'
  categorien?: string[]
  sessieId?: string
  quizId?: string
  datum: string
  rondeVragen?: any[] // Opslag van alle vragen van de huidige ronde
}

// Cache voor vragen om herhaalde API calls te voorkomen
let vragenCache: any[] | null = null

// GET - Haal huidige quiz status op
export async function GET() {
  try {
    const sheets = await getSheets()
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: 'status!A2:K2', // Kolom K toegevoegd voor totaalRondes
    })

    const row = response.data.values?.[0] || []
    
    // Parse status uit sheet kolommen: ronde, vraag, datum, actief, fase, categorien, sessieId, huidigVraagId, rondeVragen
    const status: QuizStatus = {
      ronde: parseInt(row[0]) || 0,
      vraagIndex: parseInt(row[1]) || 0,
      datum: row[2] || new Date().toISOString().split('T')[0],
      actief: row[3] === 'true' || row[3] === '1',
      fase: (row[4] as any) || 'setup',
      categorien: row[5] ? row[5].split(',') : [],
      sessieId: row[6] || '',
      totaalRondes: parseInt(row[10]) || 1,
      rondeVragen: row[8] ? JSON.parse(row[8]) : [],
      quizId: row[9] || ''
    }

    // Haal huidige vraag op als er een actieve vraag is
    if (row[7] && status.actief) {
      status.huidigVraag = await getVraagById(row[7])
    }

    return NextResponse.json(status)

  } catch (error) {
    console.error('Fout bij ophalen quiz status:', error)
    return NextResponse.json({
      actief: false,
      ronde: 0,
      vraagIndex: 0,
      totaalRondes: 1,
      fase: 'setup',
      datum: new Date().toISOString().split('T')[0],
      rondeVragen: []
    })
  }
}

// POST - Update quiz status
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { actie, categorien, rondes, hostSpeeltMee, hostNaam } = body
    
    const sheets = await getSheets()

    switch (actie) {
      case 'start':
        return await startQuiz(sheets, categorien || [], rondes || 1, hostSpeeltMee || false, hostNaam || 'Host (Quizmaster)')
      
      case 'volgende':
        return await volgendeVraag(sheets)
      
      case 'toon_ronde_samenvatting':
        return await toonRondeSamenvatting(sheets)
      
      case 'toon_ranglijst':
        return await toonRanglijst(sheets)
      
      case 'volgende_ronde':
        return await volgendeRonde(sheets)
      
      case 'pauzeer':
        return await updateStatus(sheets, { fase: 'gepauzeerd' })
      
      case 'hervat':
        return await updateStatus(sheets, { fase: 'vraag' })
      
      case 'stop':
        return await stopQuiz(sheets)
      
      default:
        if (body.ronde !== undefined || body.vraagIndex !== undefined) {
          return await updateStatus(sheets, {
            ronde: body.ronde,
            vraagIndex: body.vraagIndex
          })
        }
        
        return NextResponse.json(
          { error: 'Onbekende actie' }, 
          { status: 400 }
        )
    }

  } catch (error) {
    console.error('Fout bij updaten quiz status:', error)
    return NextResponse.json(
      { error: 'Kon quiz status niet updaten' }, 
      { status: 500 }
    )
  }
}

// Helper functies
async function startQuiz(sheets: any, categorien: string[], rondes: number, hostSpeeltMee: boolean = false, hostNaam: string = 'Host (Quizmaster)') {
  try {
    console.log('Starting quiz with:', { categorien, rondes })
    
    const sessieId = `SESS${Date.now()}`
    const quizId = `QUIZ_${Date.now()}`;

    // Note: Registraties worden niet gewist bij start, alleen bij beëindiging

    // Auto-registreer host als speler als hostSpeeltMee true is
    if (hostSpeeltMee) {
      const hostSpelerId = `HOST_${Date.now()}`
      // hostNaam wordt nu als parameter doorgegeven
      
      // Check of host al geregistreerd is
      const existingHost = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'logboek!A:B',
      })
      
      const hasExistingHost = existingHost.data.values?.some((row: any[]) => 
        row[0] === hostSpelerId && row[1] === 'REGISTRATIE'
      )
      
      if (!hasExistingHost) {
        // Registreer host als speler
        await sheets.spreadsheets.values.append({
          spreadsheetId: SPREADSHEET_ID,
          range: 'logboek!A:F',
          valueInputOption: 'RAW',
          requestBody: {
            values: [[
              hostSpelerId,
              'REGISTRATIE',
              'HOST_REG',
              new Date().toISOString(),
              hostNaam,
              0
            ]]
          }
        })
        console.log('Host geregistreerd als speler:', hostNaam)
      }
    }

    // Haal vragen op uit Google Sheets op basis van categorieën
    const rondeVragen = await selecteerVragenVoorRonde(categorien, 1)
    
    if (rondeVragen.length === 0) {
      return NextResponse.json(
        { error: 'Geen vragen gevonden voor geselecteerde categorieën' }, 
        { status: 400 }
      )
    }
    
    await updateStatusSheet(sheets, {
      actief: true,
      ronde: 1,
      vraagIndex: 0,
      totaalRondes: rondes,
      fase: 'vraag',
      categorien: categorien.join(','),
      sessieId: sessieId,
      huidigVraagId: rondeVragen[0].id,
      rondeVragen: JSON.stringify(rondeVragen),
      quizId: quizId
    })

    return NextResponse.json({
      success: true,
      actief: true,
      ronde: 1,
      vraagIndex: 0,
      totaalRondes: rondes,
      fase: 'vraag',
      huidigVraag: rondeVragen[0],
      sessieId: sessieId,
      rondeVragen: rondeVragen,
      quizId: quizId
    })

  } catch (error: any) {
    console.error('Error in startQuiz:', error)
    return NextResponse.json(
      { error: 'Kon quiz niet starten: ' + error.message }, 
      { status: 500 }
    )
  }
}

async function volgendeVraag(sheets: any) {
  const currentResponse = await GET()
  const status = await currentResponse.json()
  
  const nieuweVraagIndex = status.vraagIndex + 1
  
  // Check of er nog vragen zijn in deze ronde (10 vragen per ronde)
  if (nieuweVraagIndex >= 10) {
    return await toonRondeSamenvatting(sheets)
  } else {
    // Ga naar volgende vraag
    const rondeVragen = status.rondeVragen || []
    const volgendeVraag = rondeVragen[nieuweVraagIndex]
    
    if (!volgendeVraag) {
      return NextResponse.json(
        { error: 'Geen volgende vraag gevonden' }, 
        { status: 400 }
      )
    }
    
    return await updateStatus(sheets, {
      vraagIndex: nieuweVraagIndex,
      fase: 'vraag',
      huidigVraagId: volgendeVraag.id
    })
  }
}

async function toonRondeSamenvatting(sheets: any) {
  return await updateStatus(sheets, { 
    fase: 'ronde-samenvatting'
  })
}

async function toonRanglijst(sheets: any) {
  return await updateStatus(sheets, { 
    fase: 'ranglijst'
  })
}

async function volgendeRonde(sheets: any) {
  const currentResponse = await GET()
  const status = await currentResponse.json()
  
  const nieuweRonde = status.ronde + 1
  
  // Check of we nog rondes hebben
  if (nieuweRonde > status.totaalRondes) {
    return await stopQuiz(sheets)
  }
  
  // Start nieuwe ronde
  const rondeVragen = await selecteerVragenVoorRonde(status.categorien, nieuweRonde)
  
  return await updateStatus(sheets, {
    ronde: nieuweRonde,
    vraagIndex: 0,
    fase: 'vraag',
    huidigVraagId: rondeVragen[0].id,
    rondeVragen: JSON.stringify(rondeVragen)
  })
}

async function updateStatus(sheets: any, updates: any) {
  await updateStatusSheet(sheets, updates)
  
  const response = await GET()
  const status = await response.json()
  
  // Voeg huidige vraag toe als er een huidigVraagId is
  if (updates.huidigVraagId) {
    status.huidigVraag = await getVraagById(updates.huidigVraagId)
  }
  
  return NextResponse.json({
    success: true,
    ...status
  })
}

async function stopQuiz(sheets: any) {
  // Clear alle registraties bij beëindiging quiz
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
        'Quiz beëindigd - registraties gewist', // gekozenAntwoord
        0                 // isCorrect
      ]]
    }
  })

  await updateStatusSheet(sheets, {
    actief: false,
    ronde: 0,
    vraagIndex: 0,
    fase: 'setup',
    huidigVraagId: '',
    sessieId: '',
    rondeVragen: JSON.stringify([])
  })

  return NextResponse.json({
    success: true,
    actief: false,
    fase: 'setup'
  })
}

async function updateStatusSheet(sheets: any, updates: any) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'status!A2:K2',
  })

  const currentRow = response.data.values?.[0] || ['0', '0', new Date().toISOString().split('T')[0], 'false', 'setup', '', '', '', '[]', '', '1']
  
  const newRow = [
    updates.ronde !== undefined ? updates.ronde.toString() : currentRow[0],
    updates.vraagIndex !== undefined ? updates.vraagIndex.toString() : currentRow[1], 
    updates.datum || currentRow[2],
    updates.actief !== undefined ? updates.actief.toString() : currentRow[3],
    updates.fase || currentRow[4],
    updates.categorien || currentRow[5],
    updates.sessieId !== undefined ? updates.sessieId : currentRow[6],
    updates.huidigVraagId !== undefined ? updates.huidigVraagId : currentRow[7],
    updates.rondeVragen || currentRow[8],
    updates.quizId || currentRow[9] || '',
    updates.totaalRondes !== undefined ? updates.totaalRondes.toString() : (currentRow[10] || '1')
  ]

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: 'status!A2:K2',
    valueInputOption: 'RAW',
    requestBody: { values: [newRow] }
  })
}

async function selecteerVragenVoorRonde(categorien: string[], rondeNummer?: number): Promise<any[]> {
  try {
    // Haal alle vragen op als we dat nog niet hebben gedaan
    if (!vragenCache) {
      const sheets = await getSheets()
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'vragen!A2:G', // Skip header
      })
      
      const rows = response.data.values || []
      vragenCache = rows.map(row => ({
        id: row[0],
        categorie: row[1],
        type: row[2],
        vraag: row[3],
        opties: row[4],
        correct_antwoord: row[5],
        bron: row[6]
      }))
    }
    
    // Normaliseer helper
    const normalize = (val: string) => (val || '').toString().trim().toLowerCase()

    // Filter vragen op categorieën (case-insensitive, extra spaties negeren)
    let beschikbareVragen = vragenCache.filter(vraag => {
      if (!categorien || categorien.length === 0) return true
      const vraagCat = normalize(vraag.categorie)
      return categorien.some((c: string) => normalize(c) === vraagCat)
    })

    // Verdeling per type (totaal 10): 5 MK, 1 W/NW, 2 BEN, 1 ZOV, 1 COMB
    const totalPerRonde = 10
    const desiredCounts: Record<string, number> = {
      'meerkeuze': 5,
      'waar/niet waar': 1,
      'benaderingsvraag': 2,
      'zet-op-volgorde': 1,
      'combinatie': 1,
    }

    // Groepeer op genormaliseerd type
    const typeKey = (t: string) => normalize(t)
    const buckets: Record<string, any[]> = {
      'meerkeuze': [],
      'waar/niet waar': [],
      'benaderingsvraag': [],
      'zet-op-volgorde': [],
      'combinatie': [],
    }

    // Map verschillende schrijfwijzen naar keys
    const mapTypeToKey = (raw: string) => {
      const t = normalize(raw).replace('waar/niet waar', 'waar/niet waar')
      if (t.includes('meerkeuze')) return 'meerkeuze'
      if (t.includes('waar') && (t.includes('niet') || t.includes('/'))) return 'waar/niet waar'
      if (t.includes('benader')) return 'benaderingsvraag'
      if (t.includes('zet') || t.includes('volgorde')) return 'zet-op-volgorde'
      if (t.includes('combin')) return 'combinatie'
      return 'meerkeuze'
    }

    for (const v of beschikbareVragen) {
      const key = mapTypeToKey(v.type)
      if (!buckets[key]) buckets[key] = []
      buckets[key].push(v)
    }

    // Shuffle elke bucket
    const shuffle = <T,>(arr: T[]) => arr.sort(() => Math.random() - 0.5)
    Object.keys(buckets).forEach(k => { buckets[k] = shuffle(buckets[k]) })

    // Selecteer volgens gewenste aantallen, vul tekorten later bij
    const gekozen: any[] = []
    const already = new Set<string>()
    const takeFromBucket = (k: string, n: number) => {
      const list = buckets[k] || []
      let count = 0
      for (const v of list) {
        if (already.has(v.id)) continue
        gekozen.push(v)
        already.add(v.id)
        count++
        if (count >= n) break
      }
      return count
    }

    const actualCounts: Record<string, number> = { 'meerkeuze': 0, 'waar/niet waar': 0, 'benaderingsvraag': 0, 'zet-op-volgorde': 0, 'combinatie': 0 }
    for (const k of Object.keys(desiredCounts)) {
      actualCounts[k] += takeFromBucket(k, desiredCounts[k])
    }

    // Vul tekorten vanuit alle overige vragen die nog niet gekozen zijn
    if (gekozen.length < totalPerRonde) {
      const rest = shuffle(beschikbareVragen.filter(v => !already.has(v.id)))
      for (const v of rest) {
        if (gekozen.length >= totalPerRonde) break
        gekozen.push(v)
        already.add(v.id)
        const k = mapTypeToKey(v.type)
        actualCounts[k] = (actualCounts[k] || 0) + 1
      }
    }

    // Als er meer dan 10 zijn door afronding, snij af
    let geselecteerd = gekozen.slice(0, totalPerRonde)

    // Maak een type-volgorde die afwisselt; rotatie per rondeNummer
    const typeOrderBase = [
      ...Array(actualCounts['meerkeuze']).fill('meerkeuze'),
      ...Array(actualCounts['waar/niet waar']).fill('waar/niet waar'),
      ...Array(actualCounts['benaderingsvraag']).fill('benaderingsvraag'),
      ...Array(actualCounts['zet-op-volgorde']).fill('zet-op-volgorde'),
      ...Array(actualCounts['combinatie']).fill('combinatie'),
    ]

    // Interleave om herhalingen te beperken
    const uniqueTypes = ['meerkeuze','waar/niet waar','benaderingsvraag','zet-op-volgorde','combinatie']
    const startOffset = ((rondeNummer || 1) - 1) % uniqueTypes.length
    const rotatedTypes = uniqueTypes.slice(startOffset).concat(uniqueTypes.slice(0, startOffset))

    const interleaved: string[] = []
    const countsLeft = { ...actualCounts }
    while (interleaved.length < geselecteerd.length) {
      let progressed = false
      for (const t of rotatedTypes) {
        if (countsLeft[t] > 0) {
          interleaved.push(t)
          countsLeft[t]--
          if (interleaved.length >= geselecteerd.length) break
          progressed = true
        }
      }
      if (!progressed) break
    }

    // Map de interleaved type volgorde naar daadwerkelijke vragen
    const byType: Record<string, any[]> = {
      'meerkeuze': [], 'waar/niet waar': [], 'benaderingsvraag': [], 'zet-op-volgorde': [], 'combinatie': []
    }
    for (const v of geselecteerd) {
      byType[mapTypeToKey(v.type)].push(v)
    }
    Object.keys(byType).forEach(k => { byType[k] = shuffle(byType[k]) })

    const ordered: any[] = []
    for (const t of interleaved) {
      const arr = byType[t]
      if (arr && arr.length) {
        ordered.push(arr.shift())
      }
    }

    // Fallback: als ordered tekort komt, vul aan met random rest
    if (ordered.length < geselecteerd.length) {
      const restLeft = shuffle(geselecteerd.filter(v => !ordered.includes(v)))
      for (const v of restLeft) {
        if (ordered.length >= geselecteerd.length) break
        ordered.push(v)
      }
    }

    return ordered
    
  } catch (error) {
    console.error('Fout bij selecteren vragen:', error)
    return []
  }
}

async function getVraagById(vraagId: string) {
  try {
    if (!vragenCache) {
      await selecteerVragenVoorRonde([]) // Dit laadt de cache
    }
    
    return vragenCache?.find(vraag => vraag.id === vraagId) || null
    
  } catch (error) {
    console.error('Fout bij ophalen vraag:', error)
    return null
  }
}