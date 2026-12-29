// Shared by the browser and the server proxy, so the proxy only ever sends
// these prompts and can't be used as a free general-purpose AI.
const TASKS = {
  ingredients: (input) =>
    `List the groceries needed to cook these meals. Merge duplicates and leave out water. Meals: ${input}`,
  tips: (input) =>
    `Give 3 specific ways to spend less on these exact groceries, each under 20 words. Do not state prices or percentages. Groceries: ${input}`,
  meals: (input) =>
    `Suggest 3 simple dinners that use mostly these groceries. For each, name the dish and any extra items to buy, under 20 words. Groceries: ${input}`,
}

export const MAX_INPUT = 2000

export const isTask = (task) => Object.hasOwn(TASKS, task)

// The "latest" alias keeps working when Google retires a numbered model.
export const geminiUrl = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-flash-latest'}:generateContent`

export const buildRequest = (task, input) => ({
  contents: [{ parts: [{ text: TASKS[task](input) }] }],
  generationConfig: {
    responseMimeType: 'application/json',
    responseSchema: { type: 'ARRAY', items: { type: 'STRING' } },
  },
})

export function readAnswer(data) {
  const parts = data?.candidates?.[0]?.content?.parts ?? []
  const answer = JSON.parse(parts.map((p) => p.text ?? '').join(''))
  if (!Array.isArray(answer)) throw new Error('Unexpected AI answer')
  return answer.filter((line) => typeof line === 'string' && line.trim()).slice(0, 60)
}
