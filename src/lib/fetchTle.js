// Free CORS-enabled TLE API — no proxy needed
const TLE_BASE = 'https://tle.ivanstanojevic.me/api/tle'

export async function fetchTle(noradId) {
  const res = await fetch(`${TLE_BASE}/${noradId}`)
  if (!res.ok) throw new Error(`TLE fetch failed (HTTP ${res.status}) — check NORAD ID`)
  const { name, line1, line2 } = await res.json()
  if (!line1 || !line2) throw new Error('No TLE data returned for this NORAD ID')
  return { name, line1, line2 }
}
