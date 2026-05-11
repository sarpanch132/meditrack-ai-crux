import type { DoctorSpecialty, PlaceResult } from '../types'
import { apiUrl } from './apiBase'

async function fetchPlaces(url: string) {
  const response = await fetch(url)
  const payload = (await response.json().catch(() => ({}))) as { places?: PlaceResult[]; error?: string }
  if (!response.ok) {
    throw new Error(payload.error || 'Could not load nearby places. Please try again.')
  }
  return payload.places ?? []
}

function encode(value: string) {
  return encodeURIComponent(value)
}

export function getNearbyDoctors(lat: number, lng: number, specialty: DoctorSpecialty) {
  return fetchPlaces(apiUrl(`/api/places/doctors?lat=${encode(String(lat))}&lng=${encode(String(lng))}&specialty=${encode(specialty)}`))
}

export function getNearbyPharmacies(lat: number, lng: number) {
  return fetchPlaces(apiUrl(`/api/places/pharmacies?lat=${encode(String(lat))}&lng=${encode(String(lng))}`))
}

export function getNearbyHospitals(lat: number, lng: number) {
  return fetchPlaces(apiUrl(`/api/places/hospitals?lat=${encode(String(lat))}&lng=${encode(String(lng))}`))
}

export async function getGooglePlacesStatus() {
  const response = await fetch(apiUrl('/api/places/status'))
  const payload = (await response.json().catch(() => ({}))) as { configured?: boolean; error?: string }
  if (!response.ok) {
    throw new Error(payload.error || 'Could not verify Google Places connection.')
  }
  return Boolean(payload.configured)
}
