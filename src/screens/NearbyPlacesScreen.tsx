import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ExternalLink,
  HeartPulse,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Store,
  Stethoscope,
} from 'lucide-react'
import { GradientButton } from '../components/GradientButton'
import { getLocationPermissionStatus, requestCurrentLocation, formatDistance, type LocationPermissionStatus } from '../services/locationService'
import { getNearbyDoctors, getNearbyHospitals, getNearbyPharmacies } from '../services/placesService'
import type { DoctorSpecialty, PlaceResult } from '../types'

type NearbyMode = 'doctors' | 'pharmacies' | 'hospitals'

const specialties: Array<{ id: DoctorSpecialty; label: string }> = [
  { id: 'general_physician', label: 'General Physician' },
  { id: 'gynecologist', label: 'Gynecologist' },
  { id: 'dermatologist', label: 'Dermatologist' },
  { id: 'cardiologist', label: 'Cardiologist' },
  { id: 'pediatrician', label: 'Pediatrician' },
  { id: 'dentist', label: 'Dentist' },
  { id: 'orthopedic', label: 'Orthopedic' },
  { id: 'ent', label: 'ENT' },
  { id: 'neurologist', label: 'Neurologist' },
  { id: 'hospital_clinic', label: 'Hospital / Clinic' },
]

const modeConfig: Record<NearbyMode, { title: string; icon: ReactNode; empty: string }> = {
  doctors: {
    title: 'Find Doctors Near You',
    icon: <Stethoscope className="text-cyan-200" size={22} />,
    empty: 'No nearby results found. Try a different specialist.',
  },
  pharmacies: {
    title: 'Nearby Medical Stores',
    icon: <Store className="text-cyan-200" size={22} />,
    empty: 'No nearby medical stores found right now.',
  },
  hospitals: {
    title: 'Hospitals / Clinics Near You',
    icon: <HeartPulse className="text-cyan-200" size={22} />,
    empty: 'No nearby hospitals or clinics found.',
  },
}

export function NearbyPlacesScreen({
  mode,
  lowStockCount = 0,
  isOnline = true,
}: {
  mode: NearbyMode
  lowStockCount?: number
  isOnline?: boolean
}) {
  const config = modeConfig[mode]
  const [specialty, setSpecialty] = useState<DoctorSpecialty>('general_physician')
  const [permission, setPermission] = useState<LocationPermissionStatus>('prompt')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [places, setPlaces] = useState<PlaceResult[]>([])

  const canSearch = permission !== 'unsupported'

  useEffect(() => {
    void (async () => {
      const status = await getLocationPermissionStatus()
      setPermission(status)
      if (status === 'granted') {
        await resolveLocationAndSearch()
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  async function resolveLocationAndSearch() {
    if (!isOnline) {
      setError('Internet is required for AI reports and nearby doctors/pharmacies.')
      return
    }
    setError('')
    try {
      const nextCoords = await requestCurrentLocation()
      setCoords(nextCoords)
      await loadPlaces(nextCoords.lat, nextCoords.lng, specialty)
      setPermission('granted')
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : 'Location permission is needed to find nearby doctors.'
      if (message.toLowerCase().includes('permission')) setPermission('denied')
      setError(message)
    }
  }

  async function loadPlaces(lat: number, lng: number, specialtyValue: DoctorSpecialty) {
    if (!isOnline) {
      setError('Internet is required for AI reports and nearby doctors/pharmacies.')
      setPlaces([])
      return
    }
    setLoading(true)
    setError('')
    try {
      const nextPlaces =
        mode === 'doctors'
          ? await getNearbyDoctors(lat, lng, specialtyValue)
          : mode === 'pharmacies'
            ? await getNearbyPharmacies(lat, lng)
            : await getNearbyHospitals(lat, lng)
      setPlaces(nextPlaces)
      if (nextPlaces.length === 0) {
        setError(config.empty)
      }
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : 'Could not load nearby places. Please try again.'
      setError(message)
      setPlaces([])
    } finally {
      setLoading(false)
    }
  }

  async function refresh() {
    if (!isOnline) {
      setError('Internet is required for AI reports and nearby doctors/pharmacies.')
      return
    }
    if (!coords) {
      await resolveLocationAndSearch()
      return
    }
    await loadPlaces(coords.lat, coords.lng, specialty)
  }

  useEffect(() => {
    if (mode !== 'doctors' || !coords) return
    void loadPlaces(coords.lat, coords.lng, specialty)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialty])

  const permissionCopy = useMemo(() => {
    if (!isOnline) return 'Internet is required for AI reports and nearby doctors/pharmacies.'
    if (permission === 'granted') return 'Location access enabled. Pull fresh nearby results anytime.'
    if (permission === 'denied') return 'Location permission is needed to find nearby doctors.'
    if (permission === 'unsupported') return 'Location is unavailable on this device/browser.'
    return 'Allow location access to discover nearby care options.'
  }, [isOnline, permission])

  return (
    <div className="space-y-5">
      <section className="location-pulse rounded-[2rem] border border-cyan-300/30 bg-gradient-to-br from-[#1f1952] via-[#102347] to-[#052132] p-5 text-white shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">{config.icon}</div>
          <div>
            <h1 className="text-2xl font-black">{config.title}</h1>
            <p className="text-sm text-cyan-100">Open from Home Screen for smoother location reminders on iPhone.</p>
          </div>
        </div>
        {mode === 'pharmacies' && lowStockCount > 0 && (
          <p className="mt-3 rounded-2xl bg-orange-500/20 px-3 py-2 text-sm font-bold text-orange-100">
            You have {lowStockCount} low-stock medicines. Refill soon.
          </p>
        )}
      </section>

      <section className="rounded-[1.75rem] border border-white/10 bg-white/10 p-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-black">Location Permission</h2>
            <p className="text-sm text-slate-300">{permissionCopy}</p>
          </div>
          <button
            onClick={() => void resolveLocationAndSearch()}
            disabled={!canSearch || loading || !isOnline}
            className="pressable rounded-2xl bg-white px-4 py-2 text-sm font-black text-slate-900 disabled:opacity-50"
          >
            {permission === 'granted' ? 'Refresh Location' : 'Enable'}
          </button>
        </div>
      </section>

      {mode === 'doctors' && (
        <section className="rounded-[1.75rem] bg-white/95 p-4 text-slate-950 shadow-xl">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Specialist Filter</h2>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {specialties.map((item) => (
              <button
                key={item.id}
                onClick={() => setSpecialty(item.id)}
                className={`whitespace-nowrap rounded-full px-3 py-2 text-xs font-black ${
                  specialty === item.id ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/30' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <GradientButton onClick={() => void refresh()} className="w-full" disabled={loading || !isOnline}>
        {loading ? <LoaderCircle className="animate-spin" size={16} /> : <RefreshCw size={16} />}
        Refresh Nearby Results
      </GradientButton>

      {error && (
        <section className="rounded-[1.5rem] border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">
          {error}
        </section>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <section key={index} className="animate-pulse rounded-[1.75rem] bg-white/95 p-4 text-slate-950 shadow-xl">
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="mt-3 h-3 w-1/2 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-5/6 rounded bg-slate-200" />
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="h-9 rounded-xl bg-slate-200" />
                <div className="h-9 rounded-xl bg-slate-200" />
                <div className="h-9 rounded-xl bg-slate-200" />
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {places.map((place) => (
            <article key={place.id} className="rounded-[1.75rem] border border-white/10 bg-white/95 p-4 text-slate-950 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-black">{place.name}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold">
                    {typeof place.rating === 'number' && (
                      <span className="rounded-full bg-violet-100 px-3 py-1 text-violet-700">
                        {place.rating.toFixed(1)} ({place.userRatingCount ?? 0})
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{formatDistance(place.distanceMeters)}</span>
                    {typeof place.openNow === 'boolean' && (
                      <span className={`rounded-full px-3 py-1 ${place.openNow ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {place.openNow ? 'Open now' : 'Closed'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white">
                  <MapPin size={18} />
                </div>
              </div>
              {place.address && <p className="mt-3 text-sm text-slate-600">{place.address}</p>}
              <div className={`mt-4 grid gap-2 ${place.phone ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {place.phone ? (
                  <a href={`tel:${place.phone}`} className="pressable rounded-2xl bg-emerald-500 py-2 text-center text-xs font-black text-white">
                    <Phone className="mr-1 inline" size={14} />
                    Call
                  </a>
                ) : null}
                <button
                  onClick={() => {
                    const mapsUrl = place.googleMapsUri || (place.latitude && place.longitude ? `https://www.google.com/maps?q=${place.latitude},${place.longitude}` : '')
                    if (mapsUrl) window.open(mapsUrl, '_blank', 'noopener,noreferrer')
                  }}
                  className="pressable rounded-2xl bg-blue-100 py-2 text-xs font-black text-blue-700"
                >
                  <Navigation className="mr-1 inline" size={14} />
                  Directions
                </button>
                <button
                  onClick={() => {
                    const mapsUrl = place.googleMapsUri || (place.latitude && place.longitude ? `https://www.google.com/maps?q=${place.latitude},${place.longitude}` : '')
                    if (mapsUrl) window.open(mapsUrl, '_blank', 'noopener,noreferrer')
                  }}
                  className="pressable rounded-2xl bg-violet-100 py-2 text-xs font-black text-violet-700"
                >
                  <ExternalLink className="mr-1 inline" size={14} />
                  View
                </button>
              </div>
              {!place.phone && <p className="mt-2 text-xs font-bold text-slate-500">Phone unavailable.</p>}
            </article>
          ))}
          {!places.length && !error && (
            <section className="rounded-[1.5rem] border border-white/10 bg-white/10 p-4 text-sm font-semibold text-slate-300">
              {config.empty}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
