import { buildRequest, geminiUrl, readAnswer } from './aiTasks'

const PROXY = import.meta.env.VITE_GEMINI_PROXY_URL
const KEY = import.meta.env.VITE_GEMINI_API_KEY

export const aiEnabled = Boolean(PROXY || KEY)

/** Run one of the tasks in aiTasks.js, through the proxy when there is one. */
export async function askAi(task, input) {
  const res = await fetch(PROXY || geminiUrl(import.meta.env.VITE_GEMINI_MODEL), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(PROXY ? {} : { 'x-goog-api-key': KEY }) },
    body: JSON.stringify(PROXY ? { task, input } : buildRequest(task, input)),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error?.message || 'The AI service did not answer')
  return PROXY ? data.answer : readAnswer(data)
}
