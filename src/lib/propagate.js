import * as satellite from 'satellite.js'

const STEP_SEC = 60
const DAYS = 30
const REENTRY_KM = 80

export function simulate(line1, line2, startDate = new Date()) {
  const satrec = satellite.twoline2satrec(line1, line2)
  const periodMin = (2 * Math.PI) / satrec.no
  const totalSteps = Math.floor(DAYS * 24 * 60 * 60 / STEP_SEC)
  const points = []
  let reentry = null

  for (let i = 0; i <= totalSteps; i++) {
    const t = new Date(startDate.getTime() + i * STEP_SEC * 1000)
    const pv = satellite.propagate(satrec, t)
    if (!pv || !pv.position || typeof pv.position === 'boolean') {
      if (!reentry) reentry = t
      break
    }

    const gmst = satellite.gstime(t)
    const geo = satellite.eciToGeodetic(pv.position, gmst)
    const alt = geo.height

    // Orbital velocity magnitude from ECI velocity vector (km/s)
    const v = pv.velocity
    const speedKms = Math.sqrt(v.x ** 2 + v.y ** 2 + v.z ** 2)

    points.push({
      lat: satellite.degreesLat(geo.latitude),
      lng: satellite.degreesLong(geo.longitude),
      alt,
      speedKms,
      t,
    })

    if (alt < REENTRY_KM && !reentry) {
      reentry = t
      break
    }
  }

  return { points, reentry, periodMin, bstar: satrec.bstar, initialAlt: points[0]?.alt ?? 0 }
}
