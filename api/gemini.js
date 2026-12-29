/**
 * Vercel serverless proxy. Set GEMINI_API_KEY in the project (not VITE_*) and
 * build the site with VITE_GEMINI_PROXY_URL=/api/gemini.
 */
import { MAX_INPUT, buildRequest, geminiUrl, isTask, readAnswer } from '../src/lib/aiTasks.js'

const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS = 20
const recent = new Map()

// Kept in memory by each server instance: slows abuse, does not cap spending.
function overLimit(address, now = Date.now()) {
  for (const [key, times] of recent) {
    if (now - times.at(-1) > WINDOW_MS) recent.delete(key)
  }
  const times = (recent.get(address) ?? []).filter((t) => now - t < WINDOW_MS)
  times.push(now)
  recent.set(address, times)
  return times.length > MAX_REQUESTS
}

function sameSite(req) {
  try {
    return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host)
  } catch {
    return false
  }
}

export default async function handler(req, res) {
  const fail = (status, message) => res.status(status).json({ error: { message } })

  if (req.method !== 'POST') return fail(405, 'Method not allowed')
  if (!sameSite(req)) return fail(403, 'Requests must come from this site')

  const { task, input } = req.body ?? {}
  if (!isTask(task) || typeof input !== 'string' || !input.trim()) return fail(400, 'Unknown request')
  if (input.length > MAX_INPUT) return fail(413, 'That list is too long')

  const address = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || 'unknown'
  if (overLimit(address)) return fail(429, 'Too many requests. Try again in a few minutes.')

  const key = process.env.GEMINI_API_KEY
  if (!key) return fail(503, 'AI is not set up on this site')

  try {
    const upstream = await fetch(geminiUrl(process.env.GEMINI_MODEL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(buildRequest(task, input)),
    })
    if (!upstream.ok) {
      console.error('Gemini request failed', upstream.status)
      return fail(502, 'The AI service did not answer')
    }
    return res.status(200).json({ answer: readAnswer(await upstream.json()) })
  } catch (error) {
    console.error('Gemini request failed', error)
    return fail(502, 'The AI service did not answer')
  }
}
