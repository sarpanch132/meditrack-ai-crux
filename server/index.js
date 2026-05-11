import cors from 'cors'
import express from 'express'

const app = express()
const PORT = Number(process.env.PORT ?? 8787)
const GOOGLE_PLACES_BASE = 'https://maps.googleapis.com/maps/api/place'
const OPENAI_BASE = 'https://api.openai.com/v1'
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini'

app.use(cors())
app.use(express.json())
app.use((_, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
})
app.use((error, _req, res, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Invalid request payload.' })
    return
  }
  next(error)
})

const openAiRateBuckets = new Map()

function openAiRateLimit(req, res, next) {
  const key = req.ip || req.connection.remoteAddress || 'unknown'
  const now = Date.now()
  const existing = openAiRateBuckets.get(key) ?? []
  const windowed = existing.filter((stamp) => now - stamp < 60_000)
  if (windowed.length >= 12) {
    res.status(429).json({ error: 'Too many AI requests. Please wait a minute and try again.' })
    return
  }
  windowed.push(now)
  openAiRateBuckets.set(key, windowed)
  next()
}

const DOCTOR_SPECIALTY_MAP = {
  general_physician: 'general physician',
  gynecologist: 'gynecologist',
  dermatologist: 'dermatologist',
  cardiologist: 'cardiologist',
  pediatrician: 'pediatrician',
  dentist: 'dentist',
  orthopedic: 'orthopedic',
  ent: 'ent specialist',
  neurologist: 'neurologist',
  hospital_clinic: 'hospital clinic',
}

function friendlyGoogleError(status) {
  if (status === 'REQUEST_DENIED') return 'Google Places is not configured yet.'
  if (status === 'OVER_QUERY_LIMIT') return 'Google Places quota is exceeded. Please try again later.'
  if (status === 'INVALID_REQUEST') return 'Could not load nearby places. Please try again.'
  if (status === 'ZERO_RESULTS') return 'No nearby results found. Try a different specialist.'
  if (status === 'UNKNOWN_ERROR') return 'Could not load nearby places. Please try again.'
  return 'Could not load nearby places. Please try again.'
}

function toSafeErrorMessage(error) {
  const message = typeof error?.message === 'string' ? error.message : ''
  const whitelist = new Set([
    'Google Maps API key is not configured.',
    'Google Places is not configured yet.',
    'Google Places quota is exceeded. Please try again later.',
    'Could not load nearby places. Please try again.',
    'No nearby results found. Try a different specialist.',
  ])
  if (whitelist.has(message)) return message
  return 'Could not load nearby places. Please try again.'
}

function toSafeOpenAiError(error) {
  const message = typeof error?.message === 'string' ? error.message : ''
  const whitelist = new Set([
    'OpenAI API key is not configured.',
    'Please add report text before analysis.',
    'The report text is too long. Please upload a clearer single report page.',
    'AI analysis failed. Please try again.',
    'AI request timed out. Please try again.',
    'Could not check medicine interaction right now. Please try again.',
    'Too many AI requests. Please wait a minute and try again.',
  ])
  if (whitelist.has(message)) return message
  return 'AI analysis failed. Please try again.'
}

function requireOpenAiKey(res) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    res.status(503).json({ error: 'OpenAI API key is not configured.' })
    return null
  }
  return apiKey
}

function parseJsonObject(text) {
  try {
    return JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function toStringArray(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 12)
}

function normalizeReportSummary(payload, fallback) {
  const risk = ['normal', 'needs_attention', 'urgent'].includes(payload?.riskLevel) ? payload.riskLevel : 'needs_attention'
  const abnormalValues = Array.isArray(payload?.abnormalValues)
    ? payload.abnormalValues.slice(0, 12).map((item) => ({
        name: String(item?.name ?? '').slice(0, 80),
        value: String(item?.value ?? '').slice(0, 80),
        status: ['low', 'normal', 'high', 'unknown'].includes(item?.status) ? item.status : 'unknown',
        explanation: String(item?.explanation ?? '').slice(0, 260),
      }))
    : []

  return {
    id: fallback.id,
    profileId: fallback.profileId,
    fileName: fallback.fileName,
    reportType: fallback.reportType,
    extractedText: fallback.extractedText,
    simpleSummary: String(payload?.simpleSummary ?? 'Report explanation is limited. Please consult your doctor.').slice(0, 1400),
    importantFindings: toStringArray(payload?.importantFindings),
    abnormalValues,
    riskLevel: risk,
    lifestyleTips: toStringArray(payload?.lifestyleTips),
    questionsForDoctor: toStringArray(payload?.questionsForDoctor),
    suggestedSpecialist: payload?.suggestedSpecialist ? String(payload.suggestedSpecialist).slice(0, 120) : undefined,
    disclaimer:
      String(payload?.disclaimer ?? 'This is an AI explanation, not a medical diagnosis. Please consult a qualified doctor before making treatment decisions.').slice(0, 260),
    createdAt: fallback.createdAt,
  }
}

function normalizeInteractionResult(payload, fallback) {
  const risk = ['none_known', 'low', 'medium', 'high', 'unknown'].includes(payload?.riskLevel) ? payload.riskLevel : 'unknown'
  return {
    id: fallback.id,
    profileId: fallback.profileId,
    medicineId: fallback.medicineId,
    riskLevel: risk,
    summary: String(payload?.summary ?? 'AI could not determine interaction confidence.').slice(0, 900),
    possibleConcerns: toStringArray(payload?.possibleConcerns),
    duplicateWarnings: toStringArray(payload?.duplicateWarnings),
    foodAlcoholCautions: toStringArray(payload?.foodAlcoholCautions),
    allergyCautions: toStringArray(payload?.allergyCautions),
    doctorQuestions: toStringArray(payload?.doctorQuestions),
    disclaimer:
      String(payload?.disclaimer ?? 'This may need doctor or pharmacist review. Do not stop or change any medicine without medical advice.').slice(0, 260),
    createdAt: fallback.createdAt,
  }
}

async function callOpenAiJson({ apiKey, systemPrompt, userPrompt, timeoutMs = 28_000 }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${OPENAI_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })

    if (!response.ok) {
      throw new Error('AI analysis failed. Please try again.')
    }
    const payload = await response.json()
    const content = payload?.choices?.[0]?.message?.content
    if (typeof content !== 'string') {
      throw new Error('AI analysis failed. Please try again.')
    }
    const parsed = parseJsonObject(content)
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('AI analysis failed. Please try again.')
    }
    return parsed
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('AI request timed out. Please try again.')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function parseLatLng(req, res) {
  const lat = Number(req.query.lat)
  const lng = Number(req.query.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Invalid location coordinates.' })
    return null
  }
  return { lat, lng }
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180
  const earthRadius = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(earthRadius * c)
}

function cleanPlaceType(types, fallback) {
  if (!Array.isArray(types)) return fallback
  if (types.includes('pharmacy')) return 'pharmacy'
  if (types.includes('hospital')) return 'hospital'
  if (types.includes('doctor')) return 'doctor'
  if (types.includes('health')) return 'clinic'
  return fallback
}

function getMapsUri(placeId, lat, lng) {
  if (placeId) return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`
  if (Number.isFinite(lat) && Number.isFinite(lng)) return `https://www.google.com/maps?q=${lat},${lng}`
  return undefined
}

function normalizePlace(raw, originLat, originLng, fallbackType, details) {
  const latitude = raw?.geometry?.location?.lat
  const longitude = raw?.geometry?.location?.lng
  const distanceMeters =
    Number.isFinite(latitude) && Number.isFinite(longitude)
      ? haversineMeters(originLat, originLng, latitude, longitude)
      : undefined

  return {
    id: raw.place_id ?? raw.name ?? `${raw.lat ?? ''}_${raw.lng ?? ''}`,
    name: raw.name ?? 'Unknown place',
    rating: raw.rating,
    userRatingCount: raw.user_ratings_total,
    address: raw.vicinity ?? raw.formatted_address,
    distanceMeters,
    openNow: raw.opening_hours?.open_now,
    phone: details?.formatted_phone_number,
    googleMapsUri: details?.url ?? getMapsUri(raw.place_id, latitude, longitude),
    latitude,
    longitude,
    placeType: cleanPlaceType(raw.types, fallbackType),
  }
}

async function googleFetchJson(path, params) {
  const url = new URL(`${GOOGLE_PLACES_BASE}/${path}`)
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('network')
  }
  return response.json()
}

async function maybeFetchPhone(placeId, apiKey) {
  if (!placeId) return undefined
  // Keep details request minimal to control cost and latency.
  const payload = await googleFetchJson('details/json', {
    key: apiKey,
    place_id: placeId,
    fields: 'formatted_phone_number,url',
  })
  if (payload?.status !== 'OK') return undefined
  return payload?.result
}

async function fetchNearbyPlaces({
  lat,
  lng,
  apiKey,
  placeType,
  keyword,
  maxResults = 12,
  includePhones = true,
}) {
  const payload = await googleFetchJson('nearbysearch/json', {
    key: apiKey,
    location: `${lat},${lng}`,
    rankby: 'distance',
    type: placeType,
    keyword,
  })

  if (payload?.status === 'ZERO_RESULTS') return []
  if (payload?.status !== 'OK') {
    const friendly = friendlyGoogleError(payload?.status)
    const error = new Error(friendly)
    error.statusCode = 502
    throw error
  }

  const candidates = Array.isArray(payload.results) ? payload.results.slice(0, maxResults) : []
  const results = []

  for (let index = 0; index < candidates.length; index += 1) {
    const raw = candidates[index]
    let details
    if (includePhones && index < 5) {
      details = await maybeFetchPhone(raw.place_id, apiKey)
    }
    results.push(normalizePlace(raw, lat, lng, cleanPlaceType([placeType], 'clinic'), details))
  }

  return results
}

function requireApiKey(res) {
  // Security: keep the Google key server-side only; never pass it to frontend.
  const apiKey = process.env.GOOGLE_MAPS_API_KEY
  if (!apiKey) {
    res.status(503).json({ error: 'Google Maps API key is not configured.' })
    return null
  }
  return apiKey
}

app.get('/api/places/status', (_req, res) => {
  res.json({ configured: Boolean(process.env.GOOGLE_MAPS_API_KEY) })
})

app.get('/api/places/doctors', async (req, res) => {
  const coords = parseLatLng(req, res)
  if (!coords) return
  const apiKey = requireApiKey(res)
  if (!apiKey) return

  const specialtyParam = String(req.query.specialty ?? '').trim().toLowerCase()
  if (specialtyParam && !Object.hasOwn(DOCTOR_SPECIALTY_MAP, specialtyParam)) {
    res.status(400).json({ error: 'Invalid specialty filter.' })
    return
  }

  const specialtyKeyword = specialtyParam ? DOCTOR_SPECIALTY_MAP[specialtyParam] : 'general physician'
  try {
    const places = await fetchNearbyPlaces({
      lat: coords.lat,
      lng: coords.lng,
      apiKey,
      placeType: specialtyParam === 'hospital_clinic' ? 'hospital' : 'doctor',
      keyword: specialtyKeyword,
      includePhones: true,
    })
    res.json({ places })
  } catch (error) {
    res.status(error.statusCode ?? 500).json({ error: toSafeErrorMessage(error) })
  }
})

app.get('/api/places/pharmacies', async (req, res) => {
  const coords = parseLatLng(req, res)
  if (!coords) return
  const apiKey = requireApiKey(res)
  if (!apiKey) return

  try {
    const places = await fetchNearbyPlaces({
      lat: coords.lat,
      lng: coords.lng,
      apiKey,
      placeType: 'pharmacy',
      keyword: 'medical store pharmacy',
      includePhones: true,
    })
    res.json({ places })
  } catch (error) {
    res.status(error.statusCode ?? 500).json({ error: toSafeErrorMessage(error) })
  }
})

app.get('/api/places/hospitals', async (req, res) => {
  const coords = parseLatLng(req, res)
  if (!coords) return
  const apiKey = requireApiKey(res)
  if (!apiKey) return

  try {
    const places = await fetchNearbyPlaces({
      lat: coords.lat,
      lng: coords.lng,
      apiKey,
      placeType: 'hospital',
      keyword: 'hospital clinic',
      includePhones: true,
    })
    res.json({ places })
  } catch (error) {
    res.status(error.statusCode ?? 500).json({ error: toSafeErrorMessage(error) })
  }
})

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/openai', openAiRateLimit)

app.get('/api/openai/status', (_req, res) => {
  res.json({ configured: Boolean(process.env.OPENAI_API_KEY) })
})

app.post('/api/openai/report-summary', async (req, res) => {
  const apiKey = requireOpenAiKey(res)
  if (!apiKey) return

  const reportType = String(req.body?.reportType ?? '').trim()
  const extractedText = String(req.body?.extractedText ?? '').trim()
  const profile = req.body?.profile ?? {}
  const currentMedicines = Array.isArray(req.body?.currentMedicines) ? req.body.currentMedicines.slice(0, 16) : []

  if (!extractedText) {
    res.status(400).json({ error: 'Please add report text before analysis.' })
    return
  }
  if (extractedText.length > 16_000) {
    res.status(400).json({ error: 'The report text is too long. Please upload a clearer single report page.' })
    return
  }

  const fallback = {
    id: String(req.body?.id ?? `report_${Date.now()}`),
    profileId: String(req.body?.profileId ?? ''),
    fileName: req.body?.fileName ? String(req.body.fileName) : undefined,
    reportType: reportType || undefined,
    extractedText,
    createdAt: String(req.body?.createdAt ?? new Date().toISOString()),
  }

  try {
    const parsed = await callOpenAiJson({
      apiKey,
      systemPrompt:
        'You are a medical report explanation assistant. Explain the uploaded medical report in simple language for a patient. Do not diagnose. Do not prescribe. Do not tell the user to stop or change medication. Identify values that appear high, low, normal, or unclear based only on provided report text. If reference ranges are missing, mention limitation. Return strict JSON only.',
      userPrompt: JSON.stringify({
        task: 'Summarize report safely',
        reportType,
        extractedText,
        patientProfile: {
          age: profile?.age ?? '',
          gender: profile?.gender ?? '',
          mainCondition: profile?.mainCondition ?? '',
        },
        currentMedicines,
        requiredJsonShape: {
          simpleSummary: 'string',
          importantFindings: ['string'],
          abnormalValues: [{ name: 'string', value: 'string', status: 'low|normal|high|unknown', explanation: 'string' }],
          riskLevel: 'normal|needs_attention|urgent',
          lifestyleTips: ['string'],
          questionsForDoctor: ['string'],
          suggestedSpecialist: 'string optional',
          disclaimer:
            'This is an AI explanation, not a medical diagnosis. Please consult a qualified doctor before making treatment decisions.',
        },
      }),
    })
    const normalized = normalizeReportSummary(parsed, fallback)
    res.json({ summary: normalized })
  } catch (error) {
    res.status(500).json({ error: toSafeOpenAiError(error) })
  }
})

app.post('/api/openai/medicine-interaction', async (req, res) => {
  const apiKey = requireOpenAiKey(res)
  if (!apiKey) return

  const profileId = String(req.body?.profileId ?? '')
  const medicineId = req.body?.medicineId ? String(req.body.medicineId) : undefined
  const newMedicine = req.body?.newMedicine ?? {}
  const activeMedicines = Array.isArray(req.body?.activeMedicines) ? req.body.activeMedicines.slice(0, 24) : []
  const allergies = String(req.body?.allergies ?? '').slice(0, 300)
  const existingConditions = String(req.body?.existingConditions ?? '').slice(0, 300)

  const newName = String(newMedicine?.name ?? '').trim()
  if (!newName) {
    res.status(400).json({ error: 'Medicine name is required for interaction check.' })
    return
  }

  const fallback = {
    id: String(req.body?.id ?? `interaction_${Date.now()}`),
    profileId,
    medicineId,
    createdAt: String(req.body?.createdAt ?? new Date().toISOString()),
  }

  try {
    const parsed = await callOpenAiJson({
      apiKey,
      systemPrompt:
        'You are a medication safety assistant. You provide informational interaction checks only. Never give final safety clearance. Never instruct user to stop or change medicines. Suggest doctor/pharmacist review where needed. Return strict JSON only.',
      userPrompt: JSON.stringify({
        task: 'Check interaction risks',
        profileId,
        newMedicine,
        activeMedicines,
        allergies,
        existingConditions,
        requiredJsonShape: {
          riskLevel: 'none_known|low|medium|high|unknown',
          summary: 'string',
          possibleConcerns: ['string'],
          duplicateWarnings: ['string'],
          foodAlcoholCautions: ['string'],
          allergyCautions: ['string'],
          doctorQuestions: ['string'],
          disclaimer:
            'This may need doctor or pharmacist review. Do not stop or change any medicine without medical advice.',
        },
      }),
    })
    const normalized = normalizeInteractionResult(parsed, fallback)
    res.json({ result: normalized })
  } catch (error) {
    res.status(500).json({ error: toSafeOpenAiError(error) || 'Could not check medicine interaction right now. Please try again.' })
  }
})

app.listen(PORT, () => {
  console.log(`MediTrack API listening on ${PORT}`)
})
