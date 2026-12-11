import { useEffect, useState } from 'react'
import type { RecordModel } from 'pocketbase'
import { pb } from '@/lib/pocketbase'
import { Disclosure, Section } from '@/components/editorial'

const RECORD_ID = 'weathercurrent1'

interface OpenMeteo {
  current: {
    time: string
    temperature_2m: number
    apparent_temperature: number
    relative_humidity_2m: number
    precipitation: number
    weather_code: number
    wind_speed_10m: number
    wind_direction_10m: number
    is_day: number
  }
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; precipitation_probability: number[] }
  daily: {
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_probability_max: number[]
    sunrise: string[]
    sunset: string[]
  }
}

interface WeatherRecord extends RecordModel {
  city: string
  data: OpenMeteo | null
  error: string
  updated: string
}

/** WMO weather codes (used by Open-Meteo) in French. */
function describe(code: number, isDay = true): string {
  if (code === 0) return isDay ? 'Ciel dégagé' : 'Nuit claire'
  if (code === 1) return 'Plutôt dégagé'
  if (code === 2) return 'Partiellement nuageux'
  if (code === 3) return 'Couvert'
  if (code === 45 || code === 48) return 'Brouillard'
  if (code >= 51 && code <= 55) return 'Pluie fine'
  if (code === 56 || code === 57) return 'Pluie fine verglaçante'
  if (code === 61) return 'Pluie faible'
  if (code === 63) return 'Pluie'
  if (code === 65) return 'Forte pluie'
  if (code === 66 || code === 67) return 'Pluie verglaçante'
  if (code === 71) return 'Neige faible'
  if (code === 73) return 'Neige'
  if (code === 75) return 'Forte neige'
  if (code === 77) return 'Grains de neige'
  if (code === 80) return 'Averses'
  if (code === 81) return 'Averses modérées'
  if (code === 82) return 'Averses violentes'
  if (code === 85 || code === 86) return 'Averses de neige'
  if (code === 95) return 'Orage'
  if (code === 96 || code === 99) return 'Orage avec grêle'
  return '—'
}

const WIND_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
const windFrom = (deg: number) => WIND_DIRS[Math.round(deg / 45) % 8]
const t = (n: number) => `${Math.round(n)}°`
const hour = (iso: string) => `${iso.slice(11, 13)} h`
const clock = (iso: string) => iso.slice(11, 16).replace(':', ' h ')

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}

export default function WeatherWidget() {
  const [weather, setWeather] = useState<WeatherRecord | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    pb.collection('weather').getOne<WeatherRecord>(RECORD_ID)
      .then(setWeather)
      .catch(() => null) // not fetched yet: the server does it within a minute
      .finally(() => setLoading(false))
    // Refreshed by the server every 15 minutes, pushed here live.
    const sub = pb.collection('weather').subscribe<WeatherRecord>(RECORD_ID, (e) => setWeather(e.record))
    return () => { sub.then((unsubscribe) => unsubscribe()).catch(() => {}) }
  }, [])

  const d = weather?.data
  const c = d?.current

  return (
    <Section title="Météo locale" aside={weather?.city}>
      {loading ? (
        <p className="text-sm text-muted-foreground">Chargement de la météo…</p>
      ) : !c ? (
        <p className="text-sm text-muted-foreground">
          {weather?.error ? `${weather.error}. Nouvel essai dans une minute.` : 'La météo arrive dans moins d’une minute.'}
        </p>
      ) : (
        <div className="space-y-4">
          {/* Essentials, always visible */}
          <div>
            <div className="flex items-baseline gap-4">
              <span className="inline-block min-w-[2.5ch] text-6xl font-medium leading-[0.8] tracking-tight">{t(c.temperature_2m)}</span>
              <span className="text-lg">{describe(c.weather_code, c.is_day === 1)}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Aujourd’hui {t(d.daily.temperature_2m_min[0])} à {t(d.daily.temperature_2m_max[0])}
              {' · '}risque de pluie {d.daily.precipitation_probability_max[0]} %
            </p>
          </div>

          <Disclosure storageKey="weather-details">
            <div className="space-y-5 pt-1">
              <div>
                <Row label="Ressenti" value={t(c.apparent_temperature)} />
                <Row label="Humidité" value={`${c.relative_humidity_2m} %`} />
                <Row label="Vent" value={`${Math.round(c.wind_speed_10m)} km/h, ${windFrom(c.wind_direction_10m)}`} />
                <Row label="Précipitations" value={`${c.precipitation.toLocaleString('fr-FR')} mm`} />
                <Row label="Lever · coucher du soleil" value={`${clock(d.daily.sunrise[0])} · ${clock(d.daily.sunset[0])}`} />
              </div>

              <div>
                <p className="mb-2 text-sm text-muted-foreground">Prochaines heures</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {d.hourly.time.map((time, i) => (
                    <div key={time} className="min-w-0 bg-background px-1 py-2 text-center">
                      <p className="text-xs text-muted-foreground">{hour(time)}</p>
                      <p className="mt-1 font-medium">{t(d.hourly.temperature_2m[i])}</p>
                      <p className="text-xs text-muted-foreground" title="Risque de pluie">{d.hourly.precipitation_probability[i]} %</p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Lieu déduit de la connexion internet de l’association · données Open-Meteo, mises à jour toutes les 15 min
              </p>
            </div>
          </Disclosure>
        </div>
      )}
    </Section>
  )
}
