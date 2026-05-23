export const config = { runtime: 'edge' }

export default async function handler(req) {
  const id = new URL(req.url).searchParams.get('id')
  if (!id || !/^\d{1,9}$/.test(id)) {
    return new Response('Invalid NORAD ID', { status: 400 })
  }
  const upstream = await fetch(
    `https://celestrak.org/SPACETRACK/query/satellite/${id}/`,
    { headers: { 'User-Agent': 'orbital-decay-predictor/1.0' } }
  )
  if (!upstream.ok) {
    return new Response('CelesTrak error', { status: 502 })
  }
  const text = await upstream.text()
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
