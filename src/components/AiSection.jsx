import { useState } from 'react'
import { askAi } from '../lib/ai'
import { MAX_INPUT } from '../lib/aiTasks'

/** Only rendered when an AI key or proxy is configured. */
export default function AiSection({ items, onAddNames }) {
  const [meals, setMeals] = useState('')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState(null)
  const [error, setError] = useState('')

  const run = async (task, input, onAnswer) => {
    setBusy(true)
    setError('')
    try {
      const lines = await askAi(task, input.slice(0, MAX_INPUT))
      if (lines.length) onAnswer(lines)
      else setError('No ideas came back. Try different wording.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const planMeals = (e) => {
    e.preventDefault()
    run('ingredients', meals, (names) => {
      onAddNames(names)
      setMeals('')
    })
  }

  const names = items.map((i) => i.name).join(', ')

  return (
    <section className="card" aria-labelledby="ai-heading">
      <h2 id="ai-heading">Ask AI</h2>
      <p className="hint">Sends the meals or item names you use here to Google’s Gemini.</p>
      <form className="input-group" onSubmit={planMeals}>
        <input
          type="text"
          aria-label="Meals to plan"
          placeholder="Chicken stir-fry for 4, Caesar salad"
          value={meals}
          onChange={(e) => setMeals(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={busy || !meals.trim()}>
          Add ingredients
        </button>
      </form>
      <div className="button-row">
        <button
          type="button"
          className="btn btn-secondary btn-tiny"
          disabled={busy || !names}
          onClick={() => run('tips', names, setAnswer)}
        >
          Ways to spend less
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-tiny"
          disabled={busy || !names}
          onClick={() => run('meals', names, setAnswer)}
        >
          Dinner ideas from this list
        </button>
      </div>
      <div role="status">
        {busy && <p className="hint">Thinking…</p>}
        {error && <p className="over-budget-warning">{error}</p>}
        {!busy && !error && answer && (
          <ul className="hacks-list">
            {answer.map((line) => (
              <li key={line} className="hack-item">
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
