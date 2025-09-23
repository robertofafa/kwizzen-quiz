import KwizzenLogo from './components/KwizzenLogo'

export default function Home() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
      <header className="bg-white shadow">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <KwizzenLogo size="md" />
          <nav className="hidden sm:flex items-center gap-4">
            <a href="/host" className="text-sm font-medium hover:opacity-80" style={{ color: 'var(--accent)' }}>Host</a>
            <a href="/registreer" className="text-sm font-medium hover:opacity-80" style={{ color: 'var(--accent)' }}>Speler registreren</a>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center mb-10">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight mb-4" style={{ color: '#d7d7d7' }}>Speel een interactieve quiz met je groep</h1>
            <p className="leading-relaxed mb-6" style={{ color: '#d7d7d7' }}>
              Start als Host, kies categorieën en het aantal rondes. Spelers registreren met hun naam en spelen live mee op hun eigen apparaat.
              Scores worden automatisch bijgehouden met slimme regels voor benaderingsvragen en afwisselende vraagtypes per ronde.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <a href="/host" className="inline-flex items-center justify-center px-5 py-3 rounded-lg font-semibold hover:opacity-90 btn-category">
                Start als Host
              </a>
              <a href="/registreer" className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-white border-2 font-semibold hover:opacity-90" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}>
                Ik wil meespelen
              </a>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow p-6 border" style={{ borderColor: 'var(--accent)' }}>
            <h2 className="text-lg font-semibold mb-4" style={{ color: '#4A3D35' }}>Wat kun je verwachten?</h2>
            <ul className="space-y-3" style={{ color: '#4A3D35' }}>
              <li className="flex items-start gap-3"><span style={{ color: 'var(--accent)' }}>✓</span> Dynamische rondes met 10 vragen per ronde</li>
              <li className="flex items-start gap-3"><span style={{ color: 'var(--accent)' }}>✓</span> Verdeling vraagtypes: 50% Meerkeuze, 10% Waar/Niet waar, 20% Benaderingsvraag, 10% Zet-op-volgorde, 10% Combinatie</li>
              <li className="flex items-start gap-3"><span style={{ color: 'var(--accent)' }}>✓</span> Benaderingsvraag: alle spelers die het dichtsbij zitten winnen een punt</li>
              <li className="flex items-start gap-3"><span style={{ color: 'var(--accent)' }}>✓</span> Heldere tussenstand per ronde en totaalscore</li>
            </ul>
          </div>
        </section>

        {/* Snel naar */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          <a href="/host" className="block bg-white rounded-xl border shadow-sm p-6 transition hover:opacity-90" style={{ borderColor: 'var(--accent)' }}>
            <div className="text-2xl mb-2">🎛️</div>
            <h3 className="font-semibold mb-1" style={{ color: '#4A3D35' }}>Host Panel</h3>
            <p className="text-sm" style={{ color: '#4A3D35' }}>Maak een quiz aan, kies categorieën en beheer de rondes.</p>
          </a>
          <a href="/registreer" className="block bg-white rounded-xl border shadow-sm p-6 transition hover:opacity-90" style={{ borderColor: 'var(--accent)' }}>
            <div className="text-2xl mb-2">🧑‍🤝‍🧑</div>
            <h3 className="font-semibold mb-1" style={{ color: '#4A3D35' }}>Speler Registratie</h3>
            <p className="text-sm" style={{ color: '#4A3D35' }}>Meld je aan met je naam en doe meteen mee.</p>
          </a>
          <a href="/quiz" className="block bg-white rounded-xl border shadow-sm p-6 transition hover:opacity-90" style={{ borderColor: 'var(--accent)' }}>
            <div className="text-2xl mb-2">❓</div>
            <h3 className="font-semibold mb-1" style={{ color: '#4A3D35' }}>Naar de Quiz</h3>
            <p className="text-sm" style={{ color: '#4A3D35' }}>Ga naar de live quiz als je al geregistreerd bent.</p>
          </a>
        </section>

        {/* Hoe werkt het */}
        <section className="bg-white rounded-xl shadow p-6 border" style={{ borderColor: 'var(--accent)' }}>
          <h2 className="text-lg font-semibold mb-4" style={{ color: '#4A3D35' }}>Hoe werkt het?</h2>
          <ol className="list-decimal list-inside space-y-2" style={{ color: '#4A3D35' }}>
            <li>Host opent het Host Panel en selecteert categorieën en aantal rondes.</li>
            <li>Spelers registreren hun naam op de registratiepagina.</li>
            <li>Elke ronde bevat 10 vragen met afwisselende vraagtypes.</li>
            <li>Na elke ronde verschijnt een samenvatting en ranglijst.</li>
            <li>Na de laatste ronde zie je de totaalscore en de winnaar(s).</li>
          </ol>
        </section>
      
        <section
  className="seo-content mt-12 text-sm leading-relaxed"
  style={{ color: '#d7d7d7' }}
>
  <h2 className="text-lg font-semibold mb-3">Waarom kiezen voor Kwizzen?</h2>
  <p className="mb-3">
    Kwizzen.nl is dé plek om samen een <strong>online quiz</strong> of 
    <strong>pubquiz</strong> te spelen. Of je nu met vrienden, familie 
    of collega’s bent – je start eenvoudig een quiz als host en iedereen 
    kan direct meedoen via de telefoon of laptop. 
  </p>
  <p className="mb-3">
    Je kiest uit verschillende <strong>categorieën</strong> zoals 
    sport, geschiedenis, kunst & literatuur, muziek en meer. 
    Elke ronde bestaat uit afwisselende vraagtypes: meerkeuze, 
    waar/niet waar, benadering en combinaties. Scores worden automatisch 
    bijgehouden en er verschijnt een live ranglijst.
  </p>
  <p>
    Een quiz organiseren was nog nooit zo makkelijk: gratis, interactief 
    en altijd leuk om te spelen. Probeer het vandaag nog en ontdek 
    waarom Kwizzen.nl de ideale oplossing is voor 
    <strong> teambuilding, spelavonden of online events</strong>.
  </p>
</section>
</main>

      <footer className="mt-10 py-6 text-center text-sm" style={{ color: '#4A3D35' }}>
        © {new Date().getFullYear()} Kwizzen — Veel quizplezier!
      </footer>
    </div>
  )
}
