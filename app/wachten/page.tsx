'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface QuizStatus {
  actief: boolean
  ronde: number
  vraagIndex: number
  fase: string
  huidigVraag?: any
}

export default function WachtenPage() {
  const [spelerNaam, setSpelerNaam] = useState<string>('')
  const [quizStatus, setQuizStatus] = useState<QuizStatus>({
    actief: false,
    ronde: 0,
    vraagIndex: 0,
    fase: 'setup'
  })
  const [aantalSpelers, setAantalSpelers] = useState(0)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    // Haal speler naam op uit localStorage
    const naam = localStorage.getItem('spelerNaam')
    if (!naam) {
      // Geen registratie gevonden, terug naar registratie
      router.push('/registreer')
      return
    }
    setSpelerNaam(naam)

    // Poll quiz status elke 2 seconden
    const interval = setInterval(async () => {
      await checkQuizStatus()
      await checkAantalSpelers()
    }, 2000)

    // Initial check
    checkQuizStatus()
    checkAantalSpelers()

    return () => clearInterval(interval)
  }, [router])

  const checkQuizStatus = async () => {
    try {
      const response = await fetch('/api/status')
      if (response.ok) {
        const status = await response.json()
        setQuizStatus(status)

        // Als quiz actief is en er een vraag is, ga naar quiz pagina
        if (status.actief && status.fase === 'vraag' && status.huidigVraag) {
          router.push('/quiz')
        }
      }
    } catch (error) {
      console.error('Fout bij ophalen quiz status:', error)
    } finally {
      setLoading(false)
    }
  }

  const checkAantalSpelers = async () => {
    try {
      const response = await fetch('/api/spelers')
      if (response.ok) {
        const data = await response.json()
        setAantalSpelers(data.aantal || 0)
      }
    } catch (error) {
      console.error('Fout bij ophalen spelers:', error)
    }
  }

  const verlatenQuiz = () => {
    localStorage.removeItem('spelerId')
    localStorage.removeItem('spelerNaam')
    router.push('/registreer')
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

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--background)', color: 'var(--foreground)', ['--category-color' as any]: 'var(--accent)' }}>
      <div className="max-w-lg w-full bg-white rounded-lg shadow-lg p-8">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'color-mix(in srgb, var(--accent) 20%, white)' }}>
            <svg className="w-8 h-8" style={{ color: 'var(--accent)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Wachten op Quiz</h1>
          <p className="text-gray-600">
            Hallo <strong>{spelerNaam}</strong>! Je bent succesvol geregistreerd.
          </p>
        </div>

        {/* Status Info */}
        <div className="space-y-4 mb-8">
          <div className="flex justify-between items-center p-4 bg-gray-50 rounded-lg">
            <span className="font-medium text-gray-700">Quiz Status:</span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              quizStatus.actief 
                ? 'bg-green-100 text-green-800' 
                : 'bg-gray-100 text-gray-800'
            }`}>
              {quizStatus.actief ? 'Actief' : 'Wachten op start'}
            </span>
          </div>

          <div className="flex justify-between items-center p-4 bg-gray-50 rounded-lg">
            <span className="font-medium text-gray-700">Geregistreerde spelers:</span>
            <span className="text-lg font-bold text-blue-600">{aantalSpelers}</span>
          </div>

          {quizStatus.actief && (
            <div className="flex justify-between items-center p-4 panel-accent rounded-lg">
              <span className="font-medium text-gray-700">Huidige ronde:</span>
              <span className="text-lg font-bold" style={{ color: 'var(--accent)' }}>
                Ronde {quizStatus.ronde} - Vraag {quizStatus.vraagIndex + 1}
              </span>
            </div>
          )}
        </div>

        {/* Wacht status */}
        {!quizStatus.actief ? (
          <div className="text-center mb-8">
            <div className="mb-4">
              <div className="animate-pulse">
                <div className="flex justify-center space-x-1 mb-4">
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{animationDelay: '0ms', background: 'var(--accent)'}}></div>
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{animationDelay: '150ms', background: 'var(--accent)'}}></div>
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{animationDelay: '300ms', background: 'var(--accent)'}}></div>
                </div>
              </div>
              <p className="text-gray-600 mb-2">De host zal de quiz binnenkort starten...</p>
              <p className="text-sm text-gray-500">
                Deze pagina wordt automatisch bijgewerkt wanneer de quiz begint.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center mb-8">
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 font-medium mb-2">Quiz is gestart!</p>
              <p className="text-sm text-green-600">
                Je wordt automatisch doorgestuurd naar de eerste vraag...
              </p>
            </div>
          </div>
        )}

        {/* Acties */}
        <div className="space-y-3">
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-4">
              Problemen met de verbinding? Probeer de pagina te verversen.
            </p>
          </div>
          
          <button
            onClick={() => window.location.reload()}
            className="w-full py-2 px-4 rounded-lg font-medium transition duration-200"
            style={{ background: 'color-mix(in srgb, var(--accent) 18%, white)', color: 'var(--foreground)' }}
          >
            Pagina verversen
          </button>
          
          <button
            onClick={verlatenQuiz}
            className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg font-medium hover:bg-gray-200 transition duration-200"
          >
            Quiz verlaten
          </button>
        </div>

        {/* Footer info */}
        <div className="mt-8 pt-6 border-t border-gray-200">
          <div className="text-center text-xs text-gray-500">
            <p>Automatische updates elke 2 seconden</p>
            <p className="mt-1">Sluit deze pagina niet af tijdens de quiz</p>
          </div>
        </div>
      </div>
    </div>
  )
}