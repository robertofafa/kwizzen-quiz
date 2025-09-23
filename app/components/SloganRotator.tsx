'use client'

import { useState, useEffect } from 'react'

const slogans = [
  "De vragen zijn slim, de antwoorden niet altijd.",
  "Voor mensen die liever gokken dan zwijgen.",
  "Altijd een vraag te veel, nooit een antwoord genoeg.",
  "Slimmer worden is optioneel, lachen verplicht.",
  "Hier mag je fouten maken, behalve in spelling.",
  "Kennis smaakt beter met een drankje erbij.",
  "De enige sport waar bier drinken bij helpt.",
  "Van borrelpraat naar borrelfeit.",
  "Een pintje slimmer na elke ronde.",
  "Kennis is macht, gokken is leuker.",
  "Raad het of laat het.",
  "Meer vraagtekens dan uitroeptekens.",
  "Eén site, duizend weetjes.",
  "Altijd prijs: gelijk of ongelijk.",
  "Niet geschikt voor mensen zonder WiFi.",
  "100% kans op discussie na afloop.",
  "Let op: kennis kan sporen van bluf bevatten.",
  "Hier wordt bluffen een serieuze strategie.",
  "Alles wat je weet, of dacht te weten.",
  "Slimmer dan Google? Bewijs het maar.",
  "De quiz die altijd (meestal) gelijk heeft.",
  "Fout maar vol overtuiging is ook goed.",
  "Kennis delen is mooi, winnen is mooier.",
  "De enige competitie waar je wél iets leert.",
  "Soms weet je het, meestal niet.",
  "Als je niks weet, weet je dat nu.",
  "Quizzen: de leukste vorm van falen.",
  "Het slimste excuus om samen te drinken.",
  "Hier begint elk goed verhaal met een vraag."
]

interface SloganRotatorProps {
  interval?: number // in milliseconds
  className?: string
}

export default function SloganRotator({ interval = 3000, className = '' }: SloganRotatorProps) {
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % slogans.length)
    }, interval)

    return () => clearInterval(timer)
  }, [interval])

  return (
    <div className={`text-center transition-opacity duration-500 ${className}`}>
      <p className="text-sm italic" style={{ color: 'var(--accent)' }}>
        "{slogans[currentIndex]}"
      </p>
    </div>
  )
}
