export type LocationPermissionStatus = 'granted' | 'denied' | 'prompt' | 'unsupported'

export type Coordinates = {
  lat: number
  lng: number
}

export async function getLocationPermissionStatus(): Promise<LocationPermissionStatus> {
  if (!('geolocation' in navigator)) return 'unsupported'
  if (!('permissions' in navigator) || typeof navigator.permissions.query !== 'function') return 'prompt'

  try {
    const result = await navigator.permissions.query({ name: 'geolocation' })
    if (result.state === 'granted') return 'granted'
    if (result.state === 'denied') return 'denied'
    return 'prompt'
  } catch {
    return 'prompt'
  }
}

export function requestCurrentLocation(timeoutMs = 12000): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported on this device.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new Error('Location permission is needed to find nearby doctors.'))
          return
        }
        reject(new Error('Location is unavailable right now. Please try again.'))
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60_000,
      },
    )
  })
}

export function formatDistance(meters?: number) {
  if (!Number.isFinite(meters ?? NaN) || (meters ?? 0) < 0) return 'Distance unavailable'
  if ((meters ?? 0) < 1000) return `${Math.round(meters ?? 0)} m`
  return `${((meters ?? 0) / 1000).toFixed(1)} km`
}
