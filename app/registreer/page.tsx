'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function RegistreerPage() {
  const [naam, setNaam] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!naam.trim()) {
      setError('Vul je naam in')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/spelers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ naam: naam.trim() }),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(true)
        // Sla speler ID op in localStorage voor later gebruik
        localStorage.setItem('spelerId', data.speler.id)
        localStorage.setItem('spelerNaam', data.speler.naam)
        
        // Redirect naar wachtpagina na 2 seconden
        setTimeout(() => {
          router.push('/wachten')
        }, 2000)
      } else {
        setError(data.error || 'Registratie mislukt')
      }
    } catch (err) {
      setError('Netwerkfout. Probeer opnieuw.')
    }

    setLoading(false)
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Registratie Voltooid!</h1>
            <p className="text-gray-600">
              Welkom <strong>{naam}</strong>! Je bent succesvol geregistreerd voor de quiz.
            </p>
          </div>
          <div className="text-sm text-gray-500">
            Je wordt automatisch doorgestuurd naar de wachtpagina...
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--background)', color: 'var(--foreground)', ['--category-color' as any]: 'var(--accent)' }}>
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Quiz Registratie</h1>
          <p className="text-gray-600">
            Meld je aan om deel te nemen aan de quiz
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="naam" className="block text-sm font-medium text-gray-700 mb-2">
              Je naam
            </label>
            <input
              type="text"
              id="naam"
              value={naam}
              onChange={(e) => setNaam(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Vul je naam in..."
              maxLength={50}
              disabled={loading}
            />
            <p className="mt-2 text-xs text-gray-500">
              Deze naam wordt gebruikt tijdens de quiz en op het scorebord
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || !naam.trim()}
            className="w-full btn-category py-3 px-6 rounded-lg font-semibold focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 mr-2" style={{ borderColor: 'var(--foreground)' }}></div>
                Bezig met registreren...
              </div>
            ) : (
              'Registreer voor Quiz'
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-200">
          <div className="text-center">
            <p className="text-sm text-gray-500 mb-2">Ben je de quiz host?</p>
            <button
              onClick={() => router.push('/host')}
              className="font-medium text-sm" style={{ color: 'var(--accent)' }}
            >
              Ga naar Host Panel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}