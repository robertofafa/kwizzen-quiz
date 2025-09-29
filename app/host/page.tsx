'use client'

import { useState, useEffect } from 'react'
import KwizzenLogo from '../components/KwizzenLogo'
import { apiCallWithRetry, useConnectionStatus, saveCriticalData, getCriticalData } from '../../lib/api-utils'

interface Speler {
  id: string
  naam: string
  registratieTijd: string
}

interface QuizStatus {
  actief: boolean
  ronde: number
  vraagIndex: number
  totaalRondes: number
  huidigVraag?: any
  fase: string
  rondeVragen?: any[]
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

export default function HostPage() {
  const [spelers, setSpelers] = useState<Speler[]>([])
  const [quizStatus, setQuizStatus] = useState<QuizStatus>({
    actief: false,
    ronde: 0,
    vraagIndex: 0,
    totaalRondes: 1,
    fase: 'setup'
  })
  const [selectedCategorien, setSelectedCategorien] = useState<string[]>([])
  const [hostSpeeltMee, setHostSpeeltMee] = useState<boolean>(false)
  const [hostNaam, setHostNaam] = useState<string>('Host (Quizmaster)')
  const [hostMode, setHostMode] = useState<'host' | 'player'>('host') // 'host' = host panel, 'player' = quiz speler
  const [loading, setLoading] = useState(false)
  const [volgendeVraagLoading, setVolgendeVraagLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Scores data
  const [scores, setScores] = useState<SpelerScore[]>([])
  const [rondeDetails, setRondeDetails] = useState<RondeDetails[]>([])
  const [activeVraag, setActiveVraag] = useState<number>(0)
  const [scoresLoading, setScoresLoading] = useState(false)
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  
  // Connection status
  const { isOnline, connectionLost } = useConnectionStatus()

  // Poll data elke 8 seconden
  useEffect(() => {
    const interval = setInterval(async () => {
      await fetchSpelers()
      await fetchQuizStatus()
    }, 8000)

    // Initial load
    fetchSpelers()
    fetchQuizStatus()

    return () => clearInterval(interval)
  }, [])

  // Fetch scores when in ronde-samenvatting or ranglijst fase
  useEffect(() => {
    if (quizStatus.fase === 'ronde-samenvatting' || quizStatus.fase === 'ranglijst') {
      fetchScores()
    }
  }, [quizStatus.fase, quizStatus.ronde])

  const fetchSpelers = async () => {
    // Probeer eerst cached data te gebruiken als we offline zijn
    if (!isOnline) {
      const cachedSpelers = getCriticalData<Speler[]>('spelers')
      if (cachedSpelers) {
        setSpelers(cachedSpelers)
        setConnectionError('Offline - toont laatste bekende spelers')
        return
      }
    }

    const result = await apiCallWithRetry<{spelers: Speler[]}>('/api/spelers', {
      method: 'GET',
    }, {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 5000
    })

    if (result.success && result.data) {
      setSpelers(result.data.spelers || [])
      saveCriticalData('spelers', result.data.spelers || [])
      setConnectionError(null)
      setRetryCount(0)
    } else {
      setRetryCount(prev => prev + 1)
      setConnectionError(result.error || 'Verbindingsfout')
      
      // Probeer cached data te gebruiken als fallback
      const cachedSpelers = getCriticalData<Speler[]>('spelers')
      if (cachedSpelers) {
        setSpelers(cachedSpelers)
        setConnectionError('Verbindingsfout - toont laatste bekende spelers')
      }
    }
  }

  const fetchQuizStatus = async () => {
    // Probeer eerst cached data te gebruiken als we offline zijn
    if (!isOnline) {
      const cachedStatus = getCriticalData<QuizStatus>('quizStatus')
      if (cachedStatus) {
        setQuizStatus(cachedStatus)
        setConnectionError('Offline - toont laatste bekende status')
        return
      }
    }

    const result = await apiCallWithRetry<QuizStatus>('/api/status', {
      method: 'GET',
    }, {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 5000
    })

    if (result.success && result.data) {
      setQuizStatus(result.data)
      saveCriticalData('quizStatus', result.data)
      setConnectionError(null)
      setRetryCount(0)
    } else {
      setRetryCount(prev => prev + 1)
      setConnectionError(result.error || 'Verbindingsfout')
      
      // Probeer cached data te gebruiken als fallback
      const cachedStatus = getCriticalData<QuizStatus>('quizStatus')
      if (cachedStatus) {
        setQuizStatus(cachedStatus)
        setConnectionError('Verbindingsfout - toont laatste bekende status')
      }
    }
  }

  const fetchScores = async () => {
    setScoresLoading(true)
    
    // Probeer eerst cached data te gebruiken
    const cachedScores = getCriticalData<SpelerScore[]>('scores')
    const cachedDetails = getCriticalData<RondeDetails[]>('rondeDetails')
    
    if (!isOnline && cachedScores && cachedDetails) {
      setScores(cachedScores)
      setRondeDetails(cachedDetails)
      setScoresLoading(false)
      return
    }

    const result = await apiCallWithRetry<{scores: SpelerScore[], rondeDetails: RondeDetails[]}>(
      `/api/scores?ronde=${quizStatus.ronde}&details=true`,
      { method: 'GET' },
      { maxRetries: 3, baseDelay: 1000, maxDelay: 5000 }
    )

    if (result.success && result.data) {
      setScores(result.data.scores || [])
      setRondeDetails(result.data.rondeDetails || [])
      
      // Sla data op voor offline gebruik
      saveCriticalData('scores', result.data.scores || [])
      saveCriticalData('rondeDetails', result.data.rondeDetails || [])
    } else {
      // Gebruik cached data als fallback
      if (cachedScores && cachedDetails) {
        setScores(cachedScores)
        setRondeDetails(cachedDetails)
        setConnectionError('Verbindingsfout - toont laatste bekende scores')
      } else {
        console.error('Fout bij ophalen scores:', result.error)
      }
    }
    
    setScoresLoading(false)
  }

  const startQuiz = async () => {
    if (selectedCategorien.length === 0) {
      setError('Selecteer minimaal één categorie')
      return
    }
    if (spelers.length === 0) {
      setError('Er zijn geen spelers geregistreerd')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actie: 'start',
          categorien: selectedCategorien,
          rondes: quizStatus.totaalRondes,
          hostSpeeltMee: hostSpeeltMee,
          hostNaam: hostNaam
        })
      })

      if (response.ok) {
        const data = await response.json()
        setQuizStatus(data)
        
        // Als host kiest om mee te spelen, ga direct naar player mode
        if (hostSpeeltMee) {
          setHostMode('player')
          // Registreer host als speler en open quiz pagina
          localStorage.setItem('spelerNaam', hostNaam)
          localStorage.setItem('spelerId', `HOST_${Date.now()}`)
          localStorage.setItem('isHost', 'true')
          // Open quiz pagina in nieuw tabblad
          window.open('/quiz', '_blank')
        } else {
          // Host blijft in host mode
          setHostMode('host')
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Fout bij starten quiz')
      }
    } catch (err) {
      setError('Netwerkfout bij starten quiz')
    }

    setLoading(false)
  }

  const switchToPlayerMode = () => {
    // Registreer host als speler
    localStorage.setItem('spelerNaam', hostNaam)
    localStorage.setItem('spelerId', `HOST_${Date.now()}`)
    localStorage.setItem('isHost', 'true')
    setHostMode('player')
    
    // Open quiz pagina in nieuw tabblad
    window.open('/quiz', '_blank')
  }

  const switchToHostMode = () => {
    setHostMode('host')
    // Sluit het quiz tabblad als het bestaat
    // (Dit is moeilijk te implementeren vanwege browser security)
  }

  const volgendeVraag = async () => {
    setVolgendeVraagLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'volgende' })
      })

      if (response.ok) {
        const data = await response.json()
        setQuizStatus(data)
      } else {
        setError('Fout bij volgende vraag')
      }
    } catch (err) {
      setError('Fout bij volgende vraag')
    }
    
    setVolgendeVraagLoading(false)
  }

  const toonRanglijst = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'toon_ranglijst' })
      })

      if (response.ok) {
        const data = await response.json()
        setQuizStatus(data)
      }
    } catch (err) {
      setError('Fout bij tonen ranglijst')
    }
    setLoading(false)
  }

  const volgendeRonde = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'volgende_ronde' })
      })

      if (response.ok) {
        const data = await response.json()
        setQuizStatus(data)
      }
    } catch (err) {
      setError('Fout bij starten volgende ronde')
    }
    setLoading(false)
  }

  const beeindigQuiz = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'stop' })
      })

      if (response.ok) {
        const data = await response.json()
        setQuizStatus(data)
        // Clear player registrations when quiz ends
        await clearRegistrations()
      }
    } catch (err) {
      setError('Fout bij beëindigen quiz')
    }
    setLoading(false)
  }

  const clearRegistrations = async () => {
    try {
      await fetch('/api/spelers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'clear_all' })
      })
      // Refresh player list
      await fetchSpelers()
    } catch (err) {
      console.error('Fout bij legen registraties:', err)
    }
  }

  const markeerSlechteVraag = async () => {
    if (!quizStatus.huidigVraag) return

    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vraag_id: quizStatus.huidigVraag.id,
          ronde: quizStatus.ronde,
          reden: 'Gemarkeerd door host tijdens quiz'
        })
      })

      if (response.ok) {
        alert('Vraag gemarkeerd voor review')
      }
    } catch (err) {
      setError('Fout bij markeren vraag')
    }
  }

  return (
    <div
      className="min-h-screen p-6"
      style={{
        background: 'var(--background)',
        color: 'var(--foreground)',
        ['--category-color' as any]: 'var(--accent)'
      }}
    >
      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          {/* Connection Status Indicator */}
          {connectionError && (
            <div className={`mb-4 p-3 rounded-lg border-l-4 ${
              connectionError.includes('Offline') 
                ? 'bg-yellow-50 border-yellow-400 text-yellow-800'
                : 'bg-red-50 border-red-400 text-red-800'
            }`}>
              <div className="flex items-center gap-2">
                <span className="text-lg">
                  {connectionError.includes('Offline') ? '📡' : '⚠️'}
                </span>
                <span className="text-sm font-medium">{connectionError}</span>
                {retryCount > 0 && (
                  <span className="text-xs opacity-75">(Poging {retryCount})</span>
                )}
              </div>
            </div>
          )}
          
          <div className="flex items-center gap-4 mb-2">
            <KwizzenLogo size="md" showText={false} />
            <h1 className="text-3xl font-bold" style={{ color: '#4A3D35' }}>Quiz Host Panel</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              quizStatus.actief 
                ? 'bg-green-100 text-green-800' 
                : 'bg-gray-100'
            }`} style={!quizStatus.actief ? { color: '#4A3D35' } : {}}>
              {quizStatus.actief ? 'Quiz Actief' : 'Quiz Inactief'}
            </span>
            {hostSpeeltMee && (
              <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                🎮 Host speelt mee
              </span>
            )}
            {quizStatus.actief && (
              <span style={{ color: '#4A3D35' }}>
                Ronde {quizStatus.ronde} van {quizStatus.totaalRondes} | 
                Vraag {quizStatus.vraagIndex + 1} van 10 | 
                Fase: {quizStatus.fase}
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Spelers */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4" style={{ color: '#4A3D35' }}>
                Geregistreerde Spelers ({spelers.length})
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {spelers.length === 0 ? (
                  <p style={{ color: '#4A3D35' }}>Geen spelers geregistreerd</p>
                ) : (
                  spelers.map(speler => (
                    <div key={speler.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="font-medium" style={{ color: '#4A3D35' }}>{speler.naam}</span>
                      <span className="text-sm" style={{ color: '#4A3D35' }}>
                        {new Date(speler.registratieTijd).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Quiz Controls */}
          <div className="lg:col-span-2">
            
            {/* Setup fase */}
            {quizStatus.fase === 'setup' && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4" style={{ color: '#4A3D35' }}>Quiz Setup</h2>
                
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: '#4A3D35' }}>
                    Aantal Rondes
                  </label>
                  <select 
                    value={quizStatus.totaalRondes}
                    onChange={(e) => setQuizStatus(prev => ({ ...prev, totaalRondes: parseInt(e.target.value) }))}
                    className="border rounded px-3 py-2"
                  >
                    {[1,2,3,4,5].map(n => (
                      <option key={n} value={n}>{n} ronde{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium mb-2" style={{ color: '#4A3D35' }}>
                    Selecteer Categorieën
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Sport', 'Muziek', 'Film', 'Geschiedenis', 'Eten & drinken', 'Dieren', 'Economie', "Merken & Logo\'s", "Decennia 80\'s & 90\'s", 'Wetenschap & Technologie', 'Geografie', 'Kunst & Literatuur'].map(categorie => (
                      <label key={categorie} className="flex items-center p-2 hover:bg-gray-50 rounded border">
                        <input
                          type="checkbox"
                          checked={selectedCategorien.includes(categorie)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCategorien(prev => [...prev, categorie])
                            } else {
                              setSelectedCategorien(prev => prev.filter(c => c !== categorie))
                            }
                          }}
                          className="mr-3"
                        />
                        <span style={{ color: '#4A3D35' }}>{categorie}</span>
                      </label>
                    ))}
                  </div>
                  {selectedCategorien.length > 0 && (
                    <div className="mt-2 text-sm text-green-600">
                      Geselecteerd: {selectedCategorien.join(', ')}
                    </div>
                  )}
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium mb-2" style={{ color: '#4A3D35' }}>
                    Host Participatie
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center p-3 hover:bg-gray-50 rounded border cursor-pointer">
                      <input
                        type="radio"
                        name="hostParticipatie"
                        checked={!hostSpeeltMee}
                        onChange={() => setHostSpeeltMee(false)}
                        className="mr-3"
                      />
                      <div>
                        <div className="font-medium" style={{ color: '#4A3D35' }}>Host alleen (Pubquiz stijl)</div>
                        <div className="text-sm" style={{ color: '#4A3D35' }}>Je leest de vragen voor en beheert de quiz, maar speelt niet mee</div>
                      </div>
                    </label>
                    <label className="flex items-center p-3 hover:bg-gray-50 rounded border cursor-pointer">
                      <input
                        type="radio"
                        name="hostParticipatie"
                        checked={hostSpeeltMee}
                        onChange={() => setHostSpeeltMee(true)}
                        className="mr-3"
                      />
                      <div>
                        <div className="font-medium" style={{ color: '#4A3D35' }}>Host speelt ook mee</div>
                        <div className="text-sm" style={{ color: '#4A3D35' }}>Je kunt tijdens de quiz switchen tussen host mode en speler mode</div>
                      </div>
                    </label>
                    
                    {hostSpeeltMee && (
                      <div className="ml-6 mt-3">
                        <label className="block text-sm font-medium mb-2" style={{ color: '#4A3D35' }}>
                          Jouw naam als speler
                        </label>
                        <input
                          type="text"
                          value={hostNaam}
                          onChange={(e) => setHostNaam(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          style={{ color: '#4A3D35' }}
                          placeholder="Vul je naam in..."
                          maxLength={50}
                        />
                        <p className="text-xs mt-1" style={{ color: '#4A3D35' }}>
                          Deze naam wordt gebruikt in de ranglijst
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={startQuiz}
                    disabled={loading || spelers.length === 0 || selectedCategorien.length === 0}
                    className="w-full btn-category py-3 px-6 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Bezig...' : 'Start Quiz'}
                  </button>
                  
                  {spelers.length > 0 && (
                    <button
                      onClick={clearRegistrations}
                      disabled={loading}
                      className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg font-medium hover:bg-gray-200 disabled:opacity-50"
                    >
                      {loading ? 'Bezig...' : 'Wis Alle Registraties'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quiz actief - Vraag fase */}
            {quizStatus.actief && quizStatus.fase === 'vraag' && (
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold" style={{ color: '#4A3D35' }}>Quiz Besturing</h2>
                  
                  {/* Host Mode Toggle */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium" style={{ color: '#4A3D35' }}>Mode:</span>
                    <div className="flex bg-gray-100 rounded-lg p-1">
                      <button
                        onClick={() => setHostMode('host')}
                        className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                          hostMode === 'host'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        🎮 Host Panel
                      </button>
                      <button
                        onClick={switchToPlayerMode}
                        className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                          hostMode === 'player'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        🎯 Speel Mee
                      </button>
                    </div>
                  </div>
                </div>
                
                {/* Huidige Vraag - Alleen zichtbaar in host mode */}
                {quizStatus.huidigVraag && hostMode === 'host' && (
                  <div className="mb-6 p-6 bg-white border-2 border-blue-200 rounded-lg shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="font-bold text-xl" style={{ color: '#4A3D35' }}>Huidige Vraag</h3>
                      <div className="text-sm px-3 py-1 rounded-full badge-accent">
                        {quizStatus.huidigVraag.categorie} | {quizStatus.huidigVraag.type}
                      </div>
                    </div>
                    
                    <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                      <p className="text-lg font-medium leading-relaxed" style={{ color: '#4A3D35' }}>
                        {quizStatus.huidigVraag.vraag}
                      </p>
                    </div>
                    
                    {quizStatus.huidigVraag.opties && (
                      <div className="mb-4 p-3 panel-accent rounded-lg">
                        <p className="font-semibold mb-2" style={{ color: '#4A3D35' }}>Antwoordopties:</p>
                        <p style={{ color: '#4A3D35' }}>{quizStatus.huidigVraag.opties}</p>
                      </div>
                    )}
                    
                    <div className="p-3 bg-green-50 rounded-lg border-l-4 border-green-400">
                      <p className="font-semibold text-green-800 mb-1">Correct antwoord:</p>
                      <p className="font-mono text-lg font-bold text-green-900 bg-white px-3 py-2 rounded border">
                        {quizStatus.huidigVraag.correct_antwoord}
                      </p>
                    </div>
                  </div>
                )}

                {/* Player Mode Message */}
                {hostMode === 'player' && (
                  <div className="mb-6 p-6 bg-blue-50 border-2 border-blue-200 rounded-lg shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-2xl">🎯</span>
                      <h3 className="font-bold text-xl" style={{ color: '#4A3D35' }}>Je speelt nu mee als speler!</h3>
                    </div>
                    <p className="text-gray-700 mb-4">
                      Je ziet de vraag details niet meer om eerlijk te kunnen spelen. 
                      Ga naar het quiz tabblad om mee te spelen, of ga terug naar host mode om de quiz te beheren.
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={switchToHostMode}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        🎮 Terug naar Host Panel
                      </button>
                      <button
                        onClick={() => window.open('/quiz', '_blank')}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        🎯 Open Quiz Tabblad
                      </button>
                    </div>
                    <div className="mt-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                      <p className="text-sm text-yellow-800">
                        💡 <strong>Tip:</strong> Je kunt op elk moment switchen tussen host mode en speler mode tijdens de quiz.
                      </p>
                    </div>
                  </div>
                )}

                {/* Control Buttons - Alleen zichtbaar in host mode */}
                {hostMode === 'host' && (
                  <div className="flex flex-wrap gap-3">
                    {/* Host Participatie Knop */}
                    {hostSpeeltMee && (
                    <button
                      onClick={() => {
                        // Sla host gegevens op in localStorage zodat quiz pagina weet dat het de host is
                        localStorage.setItem('spelerNaam', hostNaam)
                        localStorage.setItem('spelerId', `HOST_${Date.now()}`)
                        localStorage.setItem('isHost', 'true')
                        window.open('/quiz', '_blank')
                      }}
                      className="bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition-colors"
                    >
                      🎮 Speel Mee als Speler
                    </button>
                  )}
                  
                  <button
                    onClick={volgendeVraag}
                    disabled={volgendeVraagLoading}
                    className="btn-category text-white py-2 px-4 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {volgendeVraagLoading ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 mr-2" style={{ borderColor: 'var(--foreground)' }}></div>
                        Laden...
                      </div>
                    ) : (
                      'Volgende Vraag'
                    )}
                  </button>
                  
                  <button
                    onClick={markeerSlechteVraag}
                    className="bg-red-600 text-white py-2 px-4 rounded hover:bg-red-700"
                  >
                    Markeer Slechte Vraag
                  </button>

                  <button
                    onClick={beeindigQuiz}
                    disabled={loading}
                    className="bg-red-600 text-white py-2 px-4 rounded hover:bg-red-700 disabled:opacity-50"
                  >
                    {loading ? 'Bezig...' : 'Stop Quiz'}
                  </button>
                  </div>
                )}
              </div>
            )}

            {/* Ronde Samenvatting fase */}
            {quizStatus.fase === 'ronde-samenvatting' && (
              <div className="space-y-6">
                <div className="bg-white rounded-lg shadow p-6">
                  <h2 className="text-xl font-semibold mb-4">Ronde {quizStatus.ronde} Samenvatting</h2>
                  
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
                              <div className="p-4 panel-accent rounded-lg">
                                <h4 className="font-semibold mb-2">
                                  Vraag {activeVraag + 1}
                                </h4>
                                <p className="mb-3">
                                  {rondeDetails[activeVraag].vraag}
                                </p>
                                <div className="bg-white p-3 rounded border">
                                  <span className="text-sm font-medium text-gray-600">Correct antwoord: </span>
                                  <span className="font-bold text-green-600">
                                    {rondeDetails[activeVraag].correct_antwoord}
                                  </span>
                                </div>
                              </div>

                              {/* Speler Antwoorden */}
                              <div className="space-y-2">
                                <h5 className="font-medium text-gray-700">Antwoorden van spelers:</h5>
                                <div className="grid gap-2">
                                  {rondeDetails[activeVraag].spelerAntwoorden.map((antwoord) => (
                                    <div
                                      key={antwoord.speler_id}
                                      className={`flex justify-between items-center p-3 rounded-lg border ${
                                        antwoord.isCorrect
                                          ? 'bg-green-50 border-green-200'
                                          : 'bg-red-50 border-red-200'
                                      }`}
                                    >
                                      <span className="font-medium">{antwoord.naam}</span>
                                      <div className="flex items-center space-x-2">
                                        <span className={`${
                                          antwoord.isCorrect ? 'text-green-700' : 'text-red-700'
                                        }`}>
                                          {antwoord.gekozenAntwoord}
                                        </span>
                                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                                          antwoord.isCorrect
                                            ? 'bg-green-500 text-white'
                                            : 'bg-red-500 text-white'
                                        }`}>
                                          {antwoord.isCorrect ? '✓' : '✗'}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <div className="space-y-3">
                    <button
                      onClick={toonRanglijst}
                      disabled={loading}
                      className="w-full bg-purple-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50"
                    >
                      {loading ? 'Laden...' : 'Ga naar Ranglijst'}
                    </button>
                    
                    <button
                      onClick={beeindigQuiz}
                      disabled={loading}
                      className="w-full bg-red-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {loading ? 'Bezig...' : 'Stop Quiz'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Ranglijst fase */}
            {quizStatus.fase === 'ranglijst' && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4" style={{ color: '#4A3D35' }}>Ranglijst Ronde {quizStatus.ronde}</h2>
                
                {scoresLoading ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mr-3"></div>
                    <span>Laden...</span>
                  </div>
                ) : (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-4" style={{ color: '#4A3D35' }}>Volledige Ranglijst</h3>
                    <div className="space-y-3">
                      {scores.map((speler, index) => (
                        <div key={speler.speler_id} className={`flex justify-between items-center p-4 rounded-lg border-2 shadow-sm ${
                          index < 3 ? 'border-yellow-300 bg-yellow-50' : 'border-gray-200 bg-white'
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
                              <div className="font-bold text-xl" style={{ color: '#4A3D35' }}>{speler.naam}</div>
                              <div className="text-base font-medium" style={{ color: '#4A3D35' }}>
                                {speler.aantalGoed} goed, {speler.aantalFout} fout
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>
                              {speler.scoreTotaal}
                            </div>
                            <div className="text-base font-medium" style={{ color: '#4A3D35' }}>
                              Ronde: {speler.scoreRonde}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  {quizStatus.ronde < quizStatus.totaalRondes ? (
                    <button
                      onClick={volgendeRonde}
                      disabled={loading}
                      className="btn-category text-white py-3 px-6 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50"
                    >
                      {loading ? 'Laden...' : 'Start Volgende Ronde'}
                    </button>
                  ) : (
                    <button
                      onClick={beeindigQuiz}
                      disabled={loading}
                      className="bg-red-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {loading ? 'Laden...' : 'Beëindig Quiz'}
                    </button>
                  )}
                  
                  <button
                    onClick={() => setQuizStatus(prev => ({ ...prev, fase: 'setup', actief: false, ronde: 0, vraagIndex: 0 }))}
                    className="bg-gray-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-gray-700"
                  >
                    Nieuwe Quiz Setup
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}