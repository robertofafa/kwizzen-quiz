export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-white shadow">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">Q</div>
            <span className="text-xl font-semibold text-gray-900">Kwizzen</span>
          </div>
          <nav className="hidden sm:flex items-center gap-4">
            <a href="/host" className="text-sm font-medium text-gray-700 hover:text-blue-700">Host</a>
            <a href="/registreer" className="text-sm font-medium text-gray-700 hover:text-blue-700">Speler registreren</a>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center mb-10">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 mb-4">Speel een interactieve quiz met je groep</h1>
            <p className="text-gray-700 leading-relaxed mb-6">
              Start als Host, kies categorieën en het aantal rondes. Spelers registreren met hun naam en spelen live mee op hun eigen apparaat.
              Scores worden automatisch bijgehouden met slimme regels voor benaderingsvragen en afwisselende vraagtypes per ronde.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <a href="/host" className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700">
                Start als Host
              </a>
              <a href="/registreer" className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-white text-blue-700 border border-blue-200 font-semibold hover:bg-blue-50">
                Ik wil meespelen
              </a>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow p-6 border border-blue-100">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Wat kun je verwachten?</h2>
            <ul className="space-y-3 text-gray-700">
              <li className="flex items-start gap-3"><span className="text-blue-600">✓</span> Dynamische rondes met 10 vragen per ronde</li>
              <li className="flex items-start gap-3"><span className="text-blue-600">✓</span> Verdeling vraagtypes: 50% Meerkeuze, 10% Waar/Niet waar, 20% Benaderingsvraag, 10% Zet-op-volgorde, 10% Combinatie</li>
              <li className="flex items-start gap-3"><span className="text-blue-600">✓</span> Benaderingsvraag: alle spelers die het dichtsbij zitten winnen een punt</li>
              <li className="flex items-start gap-3"><span className="text-blue-600">✓</span> Heldere tussenstand per ronde en totaalscore</li>
            </ul>
          </div>
        </section>

        {/* Snel naar */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          <a href="/host" className="block bg-white rounded-xl border hover:border-blue-300 shadow-sm p-6 transition">
            <div className="text-2xl mb-2">🎛️</div>
            <h3 className="font-semibold text-gray-900 mb-1">Host Panel</h3>
            <p className="text-sm text-gray-600">Maak een quiz aan, kies categorieën en beheer de rondes.</p>
          </a>
          <a href="/registreer" className="block bg-white rounded-xl border hover:border-blue-300 shadow-sm p-6 transition">
            <div className="text-2xl mb-2">🧑‍🤝‍🧑</div>
            <h3 className="font-semibold text-gray-900 mb-1">Speler Registratie</h3>
            <p className="text-sm text-gray-600">Meld je aan met je naam en doe meteen mee.</p>
          </a>
          <a href="/quiz" className="block bg-white rounded-xl border hover:border-blue-300 shadow-sm p-6 transition">
            <div className="text-2xl mb-2">❓</div>
            <h3 className="font-semibold text-gray-900 mb-1">Naar de Quiz</h3>
            <p className="text-sm text-gray-600">Ga naar de live quiz als je al geregistreerd bent.</p>
          </a>
        </section>

        {/* Hoe werkt het */}
        <section className="bg-white rounded-xl shadow p-6 border">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Hoe werkt het?</h2>
          <ol className="list-decimal list-inside space-y-2 text-gray-700">
            <li>Host opent het Host Panel en selecteert categorieën en aantal rondes.</li>
            <li>Spelers registreren hun naam op de registratiepagina.</li>
            <li>Elke ronde bevat 10 vragen met afwisselende vraagtypes.</li>
            <li>Na elke ronde verschijnt een samenvatting en ranglijst.</li>
            <li>Na de laatste ronde zie je de totaalscore en de winnaar(s).</li>
          </ol>
        </section>
      </main>

      <footer className="mt-10 py-6 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} Kwizzen — Veel quizplezier!
      </footer>
    </div>
  )
}
