import { useState } from 'react'

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition

/** Turns speech like "milk and eggs" into "milk, eggs" and passes it on. */
export function useVoice(onText, notify) {
  const [listening, setListening] = useState(false)

  const start = () => {
    if (listening) return
    const recognition = new Recognition()
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => notify('Could not hear that. Check the microphone and try again.')
    recognition.onresult = (event) =>
      onText(event.results[0][0].transcript.toLowerCase().replace(/\s*\b(?:and|comma)\b\s*/g, ', '))
    recognition.start()
  }

  return { supported: Boolean(Recognition), listening, start }
}
