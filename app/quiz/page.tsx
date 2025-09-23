'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd'

interface Vraag {
  id: string
  categorie: string
  vraag: string
  opties: string
  correct_antwoord: string
  type: string
  bron?: string
}

interface QuizStatus {
  actief: boolean
  ronde: number
  vraagIndex: number
  fase: string
  huidigVraag?: Vraag
  totaalRondes: number
  rondeVragen?: Vraag[]
}

interface SpelerScore {
  speler_id: string
  naam: string
  scoreRonde: number
  scoreTotaal: number
  aantalGoed: number
  aantalFout: number
  positie: number
}

interface RondeDetails {
  vraag_id: string
  vraag: string
  correct_antwoord: string
  spelerAntwoorden: {
    speler_id: string
    naam: string
    gekozenAntwoord: string
    isCorrect: boolean
  }[]
}

interface DragItem {
  id: string
  content: string
}

interface CombinatieItem {
  id: string
  left: string
  right: string
}

export default function QuizPage() {
  const [spelerNaam, setSpelerNaam] = useState<string>('')
  const [spelerId, setSpelerId] = useState<string>('')
  const [quizStatus, setQuizStatus] = useState<QuizStatus>({
    actief: false,
    ronde: 0,
    vraagIndex: 0,
    fase: 'setup',
    totaalRondes: 1
  })
  const [gekozenAntwoord, setGekozenAntwoord] = useState<string>('')
  const [antwoordVerstuurd, setAntwoordVerstuurd] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [lastVraagId, setLastVraagId] = useState<string>('')
  const [inactiveStreak, setInactiveStreak] = useState<number>(0)
  
  // Scores data
  const [scores, setScores] = useState<SpelerScore[]>([])
  const [rondeDetails, setRondeDetails] = useState<RondeDetails[]>([])
  const [activeVraag, setActiveVraag] = useState<number>(0)
  const [scoresLoading, setScoresLoading] = useState(false)
  
  // Drag & Drop states
  const [volgordeItems, setVolgordeItems] = useState<DragItem[]>([])
  const [combinatieMatches, setCombinatieMatches] = useState<CombinatieItem[]>([])
  const [availableRightItems, setAvailableRightItems] = useState<DragItem[]>([])
  
  const router = useRouter()

  useEffect(() => {
    // Check of speler is ingelogd
    const naam = localStorage.getItem('spelerNaam')
    const id = localStorage.getItem('spelerId')
    
    if (!naam || !id) {
      router.push('/registreer')
      return
    }
    
    setSpelerNaam(naam)
    setSpelerId(id)

    // Poll quiz status elke 3 seconden
    const interval = setInterval(() => {
      checkQuizStatus()
    }, 3000)

    // Initial check
    checkQuizStatus()

    return () => clearInterval(interval)
  }, [router])

  // Fetch scores when in ronde-samenvatting or ranglijst fase
  useEffect(() => {
    if (quizStatus.fase === 'ronde-samenvatting' || quizStatus.fase === 'ranglijst') {
      fetchScores()
    }
  }, [quizStatus.fase, quizStatus.ronde])

  // Reset antwoord zodra er een nieuwe vraag geladen wordt
  useEffect(() => {
    if (quizStatus.huidigVraag?.id) {
      console.log('Nieuwe vraag geladen:', quizStatus.huidigVraag.type, quizStatus.huidigVraag.id)
      setGekozenAntwoord("")
      setAntwoordVerstuurd(false)
      
      // Initialize drag & drop states for nieuwe vraag
      if (quizStatus.huidigVraag.type === 'Zet-op-volgorde') {
        console.log('Initializing volgorde items...')
        initializeVolgordeItems()
      } else if (quizStatus.huidigVraag.type === 'Combinatie') {
        console.log('Initializing combinatie items...')
        initializeCombinatieItems()
      }
    }
  }, [quizStatus.huidigVraag?.id])

  const initializeVolgordeItems = () => {
    if (!quizStatus.huidigVraag) return
    
    const opties = parseOpties(quizStatus.huidigVraag.opties)
    const items: DragItem[] = opties.map((optie, index) => ({
      id: `item-${index}`,
      content: optie
    }))
    
    console.log('Opties gevonden:', opties)
    console.log('Items gemaakt:', items)
    
    // Shuffle items voor random volgorde
    const shuffled = [...items].sort(() => Math.random() - 0.5)
    setVolgordeItems(shuffled)
    console.log('Shuffled items ingesteld:', shuffled)
    
    // Reset gekozen antwoord
    setGekozenAntwoord('')
  }

  const initializeCombinatieItems = () => {
    if (!quizStatus.huidigVraag) return
    
    console.log('Combinatie opties string:', quizStatus.huidigVraag.opties)
    
    // Robuustere parsing - probeer verschillende delimiters
    let opties: string[] = []
    if (quizStatus.huidigVraag.opties.includes(';')) {
      opties = quizStatus.huidigVraag.opties.split(';')
    } else if (quizStatus.huidigVraag.opties.includes('\n')) {
      opties = quizStatus.huidigVraag.opties.split('\n')
    } else {
      // Fallback: splits op basis van | patronen
      const matches = quizStatus.huidigVraag.opties.match(/[^|]+\|[^|]+/g)
      if (matches) {
        opties = matches
      } else {
        console.error('Kan combinatie opties niet parsen:', quizStatus.huidigVraag.opties)
        return
      }
    }
    
    const leftItems: CombinatieItem[] = []
    const rightItems: DragItem[] = []
    
    console.log('Split opties:', opties)
    
    opties.forEach((optie, index) => {
      const trimmedOptie = optie.trim()
      if (!trimmedOptie) return
      
      // Probeer eerst pipe |, dan koppelteken -
      let pipeIndex = trimmedOptie.indexOf('|')
      let delimiter = '|'
      
      if (pipeIndex === -1) {
        pipeIndex = trimmedOptie.indexOf('-')
        delimiter = '-'
      }
      
      if (pipeIndex === -1) {
        console.warn('Geen | of - gevonden in optie:', trimmedOptie)
        return
      }
      
      const left = trimmedOptie.substring(0, pipeIndex).trim()
      const right = trimmedOptie.substring(pipeIndex + 1).trim()
      
      console.log(`Processing optie ${index}:`, `"${trimmedOptie}"`, `delimiter: "${delimiter}"`, 'left:', `"${left}"`, 'right:', `"${right}"`)
      
      if (left && right) {
        leftItems.push({
          id: `combo-${index}`,
          left: left,
          right: ''
        })
        rightItems.push({
          id: `right-${index}`,
          content: right
        })
      } else {
        console.warn('Empty left or right for optie:', trimmedOptie, 'left:', left, 'right:', right)
      }
    })
    
    console.log('Left items created:', leftItems)
    console.log('Right items created:', rightItems)
    
    if (leftItems.length === 0 || rightItems.length === 0) {
      console.error('Geen items gemaakt! Check je Excel format.')
      return
    }
    
    // Shuffle right items
    const shuffledRight = [...rightItems].sort(() => Math.random() - 0.5)
    console.log('Shuffled right items:', shuffledRight)
    
    setCombinatieMatches(leftItems)
    setAvailableRightItems(shuffledRight)
  }

  const onVolgordeeDragEnd = (result: DropResult) => {
    if (!result.destination) return
    
    const items = Array.from(volgordeItems)
    const [reorderedItem] = items.splice(result.source.index, 1)
    items.splice(result.destination.index, 0, reorderedItem)
    
    setVolgordeItems(items)
    
    // Update antwoord - gebruik de originele letter van elk item
    const originalOrder = parseOpties(quizStatus.huidigVraag?.opties || '')
    const antwoord = items.map(item => {
      const originalIndex = originalOrder.findIndex(orig => orig === item.content)
      return String.fromCharCode(65 + originalIndex) // A, B, C, D gebaseerd op originele positie
    }).join(', ')
    
    console.log('Volgorde antwoord gegenereerd:', antwoord)
    setGekozenAntwoord(antwoord)
  }

  const onCombinatieDragEnd = (result: DropResult) => {
    const { source, destination } = result
    
    if (!destination) return

    if (source.droppableId === 'available-right' && destination.droppableId.startsWith('combo-')) {
      // Dragging from available to combo slot
      const draggedItem = availableRightItems[source.index]
      const comboIndex = parseInt(destination.droppableId.replace('combo-', ''))
      
      // Remove from available
      const newAvailable = availableRightItems.filter((_, index) => index !== source.index)
      
      // Add old item back to available if there was one
      const updatedCombos = [...combinatieMatches]
      if (updatedCombos[comboIndex].right) {
        newAvailable.push({
          id: `returned-${Date.now()}`,
          content: updatedCombos[comboIndex].right
        })
      }
      
      // Update combo
      updatedCombos[comboIndex].right = draggedItem.content
      
      setAvailableRightItems(newAvailable)
      setCombinatieMatches(updatedCombos)
      
      // Update antwoord
      const antwoord = updatedCombos
        .map(item => `${item.left} - ${item.right}`)
        .filter(match => match.includes(' - ') && !match.endsWith(' - '))
        .join('; ')
      setGekozenAntwoord(antwoord)
      
    } else if (source.droppableId.startsWith('combo-') && destination.droppableId === 'available-right') {
      // Dragging from combo back to available
      const comboIndex = parseInt(source.droppableId.replace('combo-', ''))
      const updatedCombos = [...combinatieMatches]
      const returnedContent = updatedCombos[comboIndex].right
      
      updatedCombos[comboIndex].right = ''
      
      const newAvailable = [...availableRightItems]
      newAvailable.splice(destination.index, 0, {
        id: `returned-${Date.now()}`,
        content: returnedContent
      })
      
      setCombinatieMatches(updatedCombos)
      setAvailableRightItems(newAvailable)
      
      // Update antwoord
      const antwoord = updatedCombos
        .map(item => `${item.left} - ${item.right}`)
        .filter(match => match.includes(' - ') && !match.endsWith(' - '))
        .join('; ')
      setGekozenAntwoord(antwoord)
    }
  }

  const checkQuizStatus = async () => {
    try {
      const response = await fetch('/api/status')
      if (response.ok) {
        const status = await response.json()
        
        if (status.huidigVraag) {
          setLastVraagId(status.huidigVraag.id)
        }
        
        setQuizStatus(status)
        // Beperk jitter: alleen redirecten na 2 opeenvolgende "inactief/setup" polls
        if (!status.actief || status.fase === 'setup') {
          setInactiveStreak(prev => {
            const next = prev + 1
            if (next >= 2) {
              router.push('/wachten')
            }
            return next
          })
        } else {
          if (inactiveStreak !== 0) setInactiveStreak(0)
        }
      }
    } catch (error) {
      console.error('Fout bij ophalen quiz status:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchScores = async () => {
    setScoresLoading(true)
    try {
      const response = await fetch(`/api/scores?ronde=${quizStatus.ronde}&details=true`)
      if (response.ok) {
        const data = await response.json()
        setScores(data.scores || [])
        setRondeDetails(data.rondeDetails || [])
      }
    } catch (err) {
      console.error('Fout bij ophalen scores:', err)
    } finally {
      setScoresLoading(false)
    }
  }

  const verstuurAntwoord = async () => {
    if (!gekozenAntwoord || !quizStatus.huidigVraag) return

    setSubmitLoading(true)

    try {
      // Bereken of het antwoord correct is
      let isCorrect = false
      
      if (quizStatus.huidigVraag.type === 'Benaderingsvraag') {
        const correctAntwoord = parseFloat(quizStatus.huidigVraag.correct_antwoord)
        const gegevenAntwoord = parseFloat(gekozenAntwoord)
        if (!isNaN(correctAntwoord) && !isNaN(gegevenAntwoord)) {
          isCorrect = Math.abs(correctAntwoord - gegevenAntwoord) === 0
        }
      } else {
        isCorrect = gekozenAntwoord.trim().toLowerCase() === quizStatus.huidigVraag.correct_antwoord.trim().toLowerCase()
      }

      // Log antwoord naar logboek
      const response = await fetch('/api/logboek', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          speler_id: spelerId,
          sessie_id: `RONDE_${quizStatus.ronde}`,
          vraag_id: quizStatus.huidigVraag.id,
          gekozenAntwoord: gekozenAntwoord,
          isCorrect: isCorrect ? 1 : 0
        })
      })

      if (response.ok) {
        setAntwoordVerstuurd(true)
      }
    } catch (error) {
      console.error('Fout bij versturen antwoord:', error)
    }

    setSubmitLoading(false)
  }

  const parseOpties = (opties: string): string[] => {
    if (!opties) return []
    return opties.split(';').map(optie => optie.trim()).filter(optie => optie.length > 0)
  }

  const getCategoryVar = (categorie: string): string => {
    const key = (categorie || '').toLowerCase()
    if (key.includes('geschiedenis')) return 'var(--cat-geschiedenis)'
    if (key.includes('wetenschap') || key.includes('technologie')) return 'var(--cat-wetenschap)'
    if (key.includes('sport')) return 'var(--cat-sport)'
    if (key.includes('eten') || key.includes('drinken')) return 'var(--cat-eten)'
    if (key.includes('muziek') || key.includes('film')) return 'var(--cat-muziekfilm)'
    if (key.includes('merken') || key.includes('logo')) return 'var(--cat-merken)'
    if (key.includes('economie')) return 'var(--cat-economie)'
    if (key.includes('kunst') || key.includes('literatuur')) return 'var(--cat-kunst)'
    return 'var(--accent)'
  }

  const renderVraagType = () => {
    if (!quizStatus.huidigVraag) return null

    const vraag = quizStatus.huidigVraag
    const opties = parseOpties(vraag.opties)

    console.log('Rendering vraagtype:', vraag.type)
    console.log('volgordeItems:', volgordeItems)

    switch (vraag.type) {
      case 'Meerkeuze':
        return (
          <div className="space-y-3">
            {opties.map((optie, index) => (
              <button
                key={index}
                onClick={() => !antwoordVerstuurd && setGekozenAntwoord(optie)}
                disabled={antwoordVerstuurd}
                className={`w-full p-4 text-left rounded-lg btn-accent ${
                  gekozenAntwoord === optie ? 'selected' : ''
                } ${antwoordVerstuurd ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <span className="font-medium text-sm mr-3">
                  {String.fromCharCode(65 + index)}.
                </span>
                <span className="font-medium">
                  {optie}
                </span>
              </button>
            ))}
          </div>
        )

      case 'Waar/niet waar':
      case 'Waar/Niet waar':
        return (
          <div className="space-y-3">
            <button
              onClick={() => !antwoordVerstuurd && setGekozenAntwoord('Waar')}
              disabled={antwoordVerstuurd}
              className={`w-full p-4 text-left rounded-lg btn-accent ${
                gekozenAntwoord === 'Waar' ? 'selected' : ''
              } ${antwoordVerstuurd ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <span className="font-medium text-lg">✓ Waar</span>
            </button>
            
            <button
              onClick={() => !antwoordVerstuurd && setGekozenAntwoord('Niet waar')}
              disabled={antwoordVerstuurd}
              className={`w-full p-4 text-left rounded-lg btn-accent ${
                gekozenAntwoord === 'Niet waar' ? 'selected' : ''
              } ${antwoordVerstuurd ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <span className="font-medium text-lg">✗ Niet waar</span>
            </button>
          </div>
        )

      case 'Benaderingsvraag':
        return (
          <div className="space-y-4">
            <div className="text-sm panel-accent p-3 rounded">
              <span className="font-medium">💡 Schattingsvraag:</span> Geef je beste schatting. Het dichtstbijzijnde antwoord wint punten!
            </div>
            <input
              type="number"
              value={gekozenAntwoord}
              onChange={(e) => !antwoordVerstuurd && setGekozenAntwoord(e.target.value)}
              disabled={antwoordVerstuurd}
              placeholder="Vul je schatting in..."
              className="w-full p-4 text-lg border-2 border-gray-200 rounded-lg focus:outline-none disabled:bg-gray-100 disabled:text-gray-700"
            />
          </div>
        )

      case 'Zet-op-volgorde':
        console.log('Rendering Zet-op-volgorde met items:', volgordeItems.length)
        if (volgordeItems.length === 0) {
          return (
            <div className="text-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p>Items worden geladen...</p>
            </div>
          )
        }
        
        return (
          <DragDropContext onDragEnd={onVolgordeeDragEnd}>
            <div className="space-y-4">
              <div className="text-sm panel-accent p-3 rounded">
                <span className="font-medium">📝 Volgorde vraag:</span> Sleep de items in de juiste volgorde
              </div>
              
              <Droppable droppableId="volgorde-list" isDropDisabled={antwoordVerstuurd}>
                {(provided, snapshot) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className={`space-y-2 p-4 rounded-lg border-2 ${
                      snapshot.isDraggingOver ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    {volgordeItems.map((item, index) => (
                      <Draggable 
                        key={item.id} 
                        draggableId={item.id} 
                        index={index}
                        isDragDisabled={antwoordVerstuurd}
                      >
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`p-4 bg-white rounded-lg border-2 shadow-sm transition-all ${
                              snapshot.isDragging ? 'border-blue-500 shadow-lg rotate-2' : 'border-gray-200'
                            } ${antwoordVerstuurd ? 'opacity-60' : 'hover:border-blue-300 cursor-move'}`}
                          >
                            <div className="flex items-center">
                              <span className="font-bold text-gray-600 mr-3 text-lg">
                                {(() => {
                                  // Toon de originele letter van dit item
                                  const originalOrder = parseOpties(quizStatus.huidigVraag?.opties || '')
                                  const originalIndex = originalOrder.findIndex(orig => orig === item.content)
                                  return String.fromCharCode(65 + originalIndex)
                                })()}.
                              </span>
                              <span className="font-medium text-gray-900">{item.content}</span>
                              {!antwoordVerstuurd && (
                                <span className="ml-auto text-gray-400">⋮⋮</span>
                              )}
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
              
              {gekozenAntwoord && (
                <div className="text-sm p-3 rounded border-l-4" style={{ borderLeftColor: 'var(--category-color)' }}>
                  <span className="font-medium">Jouw volgorde:</span> {gekozenAntwoord}
                </div>
              )}
            </div>
          </DragDropContext>
        )

      case 'Combinatie':
        return (
          <DragDropContext onDragEnd={onCombinatieDragEnd}>
            <div className="space-y-4">
              <div className="text-sm panel-accent p-3 rounded">
                <span className="font-medium">🔗 Combinatie vraag:</span> Sleep de juiste koppeling tussen items
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left side - items to match */}
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-700">Items om te koppelen:</h4>
                  {combinatieMatches.map((combo, index) => (
                    <div key={combo.id} className="bg-gray-50 rounded-lg p-3 border-2 border-gray-200">
                      <div className="font-medium text-gray-900 mb-2">{combo.left}</div>
                      <Droppable droppableId={`combo-${index}`} isDropDisabled={antwoordVerstuurd}>
                        {(provided, snapshot) => (
                          <div
                            {...provided.droppableProps}
                            ref={provided.innerRef}
                            className={`min-h-[50px] p-3 rounded border-2 border-dashed transition-all ${
                              snapshot.isDraggingOver 
                                ? 'border-[var(--category-color)] bg-white/40' 
                                : combo.right
                                ? 'border-[var(--category-color)] bg-white/60'
                                : 'border-gray-300 bg-white'
                            }`}
                          >
                            {combo.right ? (
                              <Draggable 
                                draggableId={`combo-item-${index}`} 
                                index={0}
                                isDragDisabled={antwoordVerstuurd}
                              >
                                {(provided) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className="p-2 rounded font-medium cursor-move"
                                    style={{ background: 'color-mix(in srgb, var(--category-color) 20%, white)', color: 'var(--foreground)' }}
                                  >
                                    {combo.right}
                                  </div>
                                )}
                              </Draggable>
                            ) : (
                              <div className="text-gray-400 text-center py-2">
                                Sleep hier...
                              </div>
                            )}
                            {provided.placeholder}
                          </div>
                        )}
                      </Droppable>
                    </div>
                  ))}
                </div>
                
                {/* Right side - available items */}
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-700">Beschikbare opties:</h4>
                  <Droppable droppableId="available-right" isDropDisabled={antwoordVerstuurd}>
                    {(provided, snapshot) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`min-h-[200px] p-4 rounded-lg border-2 border-dashed space-y-2 ${
                          snapshot.isDraggingOver ? 'border-blue-400 bg-blue-50' : 'border-gray-300 bg-gray-50'
                        }`}
                      >
                        {availableRightItems.map((item, index) => (
                          <Draggable 
                            key={item.id} 
                            draggableId={item.id} 
                            index={index}
                            isDragDisabled={antwoordVerstuurd}
                          >
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`p-3 bg-white rounded border-2 shadow-sm transition-all ${
                                  snapshot.isDragging ? 'border-blue-500 shadow-lg' : 'border-gray-200'
                                } ${antwoordVerstuurd ? 'opacity-60' : 'hover:border-blue-300 cursor-move'}`}
                              >
                                <span className="font-medium text-gray-900">{item.content}</span>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              </div>
              
              {gekozenAntwoord && (
                <div className="text-sm text-gray-600 bg-green-50 p-3 rounded border-l-4 border-green-400">
                  <span className="font-medium">Jouw combinaties:</span> {gekozenAntwoord}
                </div>
              )}
            </div>
          </DragDropContext>
        )

      default:
        return <div>Onbekend vraagtype: {vraag.type}</div>
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: 'var(--accent)' }}></div>
          <p>Verbinden met quiz...</p>
        </div>
      </div>
    )
  }

  // Ronde Samenvatting View
  if (quizStatus.fase === 'ronde-samenvatting') {
    return (
      <div className="min-h-screen p-4" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Ronde {quizStatus.ronde} Samenvatting</h1>
            <p className="text-gray-600 mb-4">Hallo {spelerNaam}! Bekijk de resultaten van deze ronde.</p>
            
            {scoresLoading ? (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 mr-3" style={{ borderColor: 'var(--accent)' }}></div>
                <span>Laden...</span>
              </div>
            ) : (
              <>
                {/* Top 5 Scores */}
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3">Top 5 van deze ronde</h3>
                  <div className="space-y-2">
                    {scores.slice(0, 5).map((speler, index) => (
                      <div key={speler.speler_id} className="flex justify-between items-center p-3 bg-gray-50 rounded">
                        <div className="flex items-center space-x-3">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${
                            index === 0 ? 'bg-yellow-400 text-white' :
                            index === 1 ? 'bg-gray-400 text-white' :
                            index === 2 ? 'bg-orange-400 text-white' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {index + 1}
                          </span>
                          <span className="font-medium">{speler.naam}</span>
                          {speler.naam === spelerNaam && (
                            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Jij</span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-green-600">
                            {speler.scoreRonde} punt{speler.scoreRonde !== 1 ? 'en' : ''}
                          </div>
                          <div className="text-sm text-gray-500">
                            Totaal: {speler.scoreTotaal}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Vragen Details */}
                {rondeDetails.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-3">Vragen en Antwoorden</h3>
                    
                    {/* Vraag Selector */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {rondeDetails.map((_, index) => (
                        <button
                          key={index}
                          onClick={() => setActiveVraag(index)}
                          className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                            activeVraag === index
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          Vraag {index + 1}
                        </button>
                      ))}
                    </div>

                    {/* Actieve Vraag Details */}
                    {rondeDetails[activeVraag] && (
                      <div className="space-y-4">
                        <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                          <h4 className="font-semibold text-blue-900 mb-2">
                            Vraag {activeVraag + 1}
                          </h4>
                          <p className="text-blue-800 mb-3">
                            {rondeDetails[activeVraag].vraag}
                          </p>
                          <div className="bg-white p-3 rounded border">
                            <span className="text-sm font-medium text-gray-600">Correct antwoord: </span>
                            <span className="font-bold text-green-600">
                              {rondeDetails[activeVraag].correct_antwoord}
                            </span>
                          </div>
                        </div>

                        {/* Dichtsbij winnaars (Benaderingsvraag, ties toegestaan) */}
                        {(() => {
                          const antwoorden = rondeDetails[activeVraag].spelerAntwoorden || []
                          const winners = antwoorden.filter(a => a.isCorrect)
                          if (winners.length >= 1) {
                            const youWin = winners.some(w => w.naam === spelerNaam)
                            return (
                              <div className={`p-4 rounded-lg border ${youWin ? 'bg-green-50 border-green-300' : 'bg-purple-50 border-purple-300'}`}>
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-xl">🏆</span>
                                  <h5 className={`font-semibold ${youWin ? 'text-green-800' : 'text-purple-800'}`}>
                                    Dichtsbij winnaar{winners.length > 1 ? 's' : ''}
                                  </h5>
                                  {youWin && (
                                    <span className="text-green-700 font-medium">Je zat erbij!</span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-2 text-sm">
                                  {winners.map((w, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                      <span className="font-medium text-gray-800">{w.naam}</span>
                                      <span className="text-gray-600">met</span>
                                      <span className="px-2 py-0.5 rounded border bg-white text-gray-900">{w.gekozenAntwoord}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )
                          }
                          return null
                        })()}

                        {/* Jouw Antwoord */}
                        {rondeDetails[activeVraag].spelerAntwoorden.find(a => a.naam === spelerNaam) && (
                          <div className="p-4 bg-yellow-50 rounded-lg border-l-4 border-yellow-400">
                            <h5 className="font-medium text-yellow-800 mb-2">Jouw antwoord:</h5>
                            {(() => {
                              const mijnAntwoord = rondeDetails[activeVraag].spelerAntwoorden.find(a => a.naam === spelerNaam)
                              return (
                                <div className={`flex items-center space-x-2 ${
                                  mijnAntwoord?.isCorrect ? 'text-green-700' : 'text-red-700'
                                }`}>
                                  <span className="font-medium">{mijnAntwoord?.gekozenAntwoord}</span>
                                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                                    mijnAntwoord?.isCorrect
                                      ? 'bg-green-500 text-white'
                                      : 'bg-red-500 text-white'
                                  }`}>
                                    {mijnAntwoord?.isCorrect ? '✓' : '✗'}
                                  </span>
                                </div>
                              )
                            })()}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Ranglijst View
  if (quizStatus.fase === 'ranglijst') {
    return (
      <div className="min-h-screen p-4" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Ranglijst Ronde {quizStatus.ronde}</h1>
            <p className="text-gray-600 mb-6">Hallo {spelerNaam}! Hier is de volledige ranglijst.</p>
            
            {scoresLoading ? (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 mr-3" style={{ borderColor: 'var(--accent)' }}></div>
                <span>Laden...</span>
              </div>
            ) : (
              <div className="space-y-3">
                {scores.map((speler, index) => (
                  <div key={speler.speler_id} className={`flex justify-between items-center p-4 rounded-lg border-2 ${
                    speler.naam === spelerNaam 
                      ? 'border-blue-400 bg-blue-50' 
                      : index < 3 
                      ? 'border-yellow-300 bg-yellow-50' 
                      : 'border-gray-200 bg-gray-50'
                  }`}>
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${
                        index === 0 ? 'bg-yellow-400 text-white' :
                        index === 1 ? 'bg-gray-400 text-white' :
                        index === 2 ? 'bg-orange-400 text-white' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <div className="font-bold text-lg flex items-center space-x-2">
                          <span>{speler.naam}</span>
                          {speler.naam === spelerNaam && (
                            <span className="text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded">Jij</span>
                          )}
                        </div>
                        <div className="text-sm text-gray-600">
                          {speler.aantalGoed} goed, {speler.aantalFout} fout
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-blue-600">
                        {speler.scoreTotaal}
                      </div>
                      <div className="text-sm text-gray-500">
                        Ronde: {speler.scoreRonde}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Wachten op vraag
  if (!quizStatus.huidigVraag || quizStatus.fase === 'wachten') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <div className="max-w-lg w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">⏱</span>
          </div>
          
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Wachten op volgende vraag...</h1>
          <p className="text-gray-600 mb-4">Hallo {spelerNaam}!</p>

          <div className="mt-6 text-sm text-gray-500">
            Ronde {quizStatus.ronde} van {quizStatus.totaalRondes}
          </div>
        </div>
      </div>
    )
  }

  // Normale vraag weergave
  return (
    <div
      key={`${quizStatus.ronde}_${quizStatus.vraagIndex}`}
      className="min-h-screen p-4 category-theme"
      style={{
        background: 'var(--background)',
        color: 'var(--foreground)',
        // Per-categorie accent variabele
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore inline CSS var
        ['--category-color' as any]: getCategoryVar(quizStatus.huidigVraag?.categorie || '')
      }}
    >
      <div className="max-w-2xl mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold text-gray-900">Quiz Vraag</h1>
            <div className="text-right">
              <div className="text-sm text-gray-500">Hallo {spelerNaam}</div>
              <div className="font-medium text-gray-700">
                Ronde {quizStatus.ronde} - Vraag {quizStatus.vraagIndex + 1} van 10
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <span className="px-2 py-1 rounded badge-accent">
              {quizStatus.huidigVraag.categorie}
            </span>
            <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded">
              {quizStatus.huidigVraag.type}
            </span>
          </div>
        </div>

        {/* Vraag */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6 leading-relaxed">
            {quizStatus.huidigVraag.vraag}
          </h2>

          {renderVraagType()}
        </div>

        {/* Antwoord Button */}
        {!antwoordVerstuurd ? (
          <button
            onClick={verstuurAntwoord}
            disabled={!gekozenAntwoord || submitLoading}
            className="w-full btn-category py-4 px-6 rounded-lg font-semibold focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
          >
            {submitLoading ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 mr-2" style={{ borderColor: 'var(--foreground)' }}></div>
                Versturen...
              </div>
            ) : (
              'Antwoord Versturen'
            )}
          </button>
        ) : (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <div className="flex items-center justify-center mb-2">
              <span className="text-green-600 mr-2 text-xl">✓</span>
              <span className="font-medium text-green-800">Antwoord verstuurd!</span>
            </div>
            <p className="text-sm text-green-700 mb-1">
              <strong>Je antwoord:</strong> {gekozenAntwoord}
            </p>
            <p className="text-sm text-green-600 mt-1">
              Wacht op de volgende vraag...
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Wacht op host actie voor volgende vraag</p>
        </div>
      </div>
    </div>
  )
}