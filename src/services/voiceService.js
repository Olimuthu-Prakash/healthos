let activeUtterance = null
let activeFinish = null

export function stopSpeaking() {
  if (!('speechSynthesis' in window)) return false
  window.speechSynthesis.cancel()
  activeUtterance = null
  const finish = activeFinish
  activeFinish = null
  finish?.()
  return true
}

export function speak(text, language = 'en-IN', options = {}) {
  if (!('speechSynthesis' in window)) return false
  stopSpeaking()
  const utterance = new SpeechSynthesisUtterance(String(text || ''))
  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    if (activeUtterance === utterance) activeUtterance = null
    if (activeFinish === finish) activeFinish = null
    options.onEnd?.()
  }
  utterance.lang = language
  utterance.rate = 0.92
  utterance.onend = finish
  utterance.onerror = finish
  activeUtterance = utterance
  activeFinish = finish
  window.speechSynthesis.speak(utterance)
  return true
}

// Insert a recognised phrase at the saved cursor/selection. This keeps the
// user's existing text and supports multiple interim transcript updates.
export function insertTranscriptAtSelection(existingValue, transcript, startIndex, endIndex = startIndex) {
  const base = String(existingValue || '')
  const spoken = String(transcript || '').trim()
  if (!spoken) return base
  const start = Math.max(0, Math.min(Number.isFinite(startIndex) ? startIndex : base.length, base.length))
  const end = Math.max(start, Math.min(Number.isFinite(endIndex) ? endIndex : start, base.length))
  const before = base.slice(0, start)
  const after = base.slice(end)
  const leftSpace = before && !/\s$/.test(before) ? ' ' : ''
  const rightSpace = after && !/^\s/.test(after) ? ' ' : ''
  return `${before}${leftSpace}${spoken}${rightSpace}${after}`
}

// Build one stable transcript from every result segment. Some browser engines
// emit several result events; replacing the input with only the latest segment
// can drop the family name at the beginning of a question.
export function normalizeRecognizedFamilyNames(value) {
  const text = String(value || '')
  // Browser speech recognition may render the spoken Tamil family name
  // "Amma" as "ama", "aama", "am ma", or the English phrase "I'm a".
  // Correct these only next to a family-health question cue, so ordinary
  // sentences such as "I'm a student" are left untouched.
  const questionCue = '(?:next|last|follow(?:[ -]?up)?|visit|doctor|test|health|sugar|bp|heart|appointment|report|medicine|reminder|due|scheduled|coming)'
  const ammaPattern = new RegExp(`\\b(?:i\\s*['’]?\\s*m\\s+a|i\\s+am\\s+a|im\\s+a|a\\s+ma|am\\s+ma|aama|ama|ammah)(?:['’]s)?\\s+(?=${questionCue}\\b)`, 'giu')
  const appaPattern = new RegExp(`\\b(?:i\\s*['’]?\\s*m\\s+pa|i\\s+am\\s+pa|im\\s+pa|a\\s+pa|apa|appah|appaah)(?:['’]s)?\\s+(?=${questionCue}\\b)`, 'giu')
  return text
    .replace(ammaPattern, 'Amma ')
    .replace(appaPattern, 'Appa ')
}

export function collectSpeechTranscript(results, previousSegments = []) {
  const segments = [...previousSegments]
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index]
    const alternatives = Array.from(result || []).map(item => item?.transcript?.trim()).filter(Boolean)
    const preferred = alternatives.find(text => /\b(?:amma|ama|aama|ammah|am\s*ma|mother|mum|mom|appa|apa|appah|appaah|father|papa|dad)\b|அம்மா|அப்பா|അമ്മ|അച്ഛൻ|अम्मा|माँ|ಅಮ್ಮ|ಅಪ್ಪ|అమ్మ|నాన్న/u.test(normalizeRecognizedFamilyNames(text)))
    const transcript = preferred || alternatives[0] || ''
    if (transcript) segments[index] = transcript
  }
  return {
    segments,
    transcript: normalizeRecognizedFamilyNames(segments.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()),
  }
}

export function listen(language, onResult, onError, onEnd) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SpeechRecognition) {
    onError?.('Speech recognition is not available in this browser. Please type instead.')
    onEnd?.()
    return null
  }
  const recognition = new SpeechRecognition()
  recognition.lang = language
  recognition.interimResults = true
  recognition.continuous = true
  recognition.maxAlternatives = 5
  let segments = []
  recognition.onresult = event => {
    const collected = collectSpeechTranscript(event.results, segments)
    segments = collected.segments
    const isFinal = Array.from(event.results).length > 0 && Array.from(event.results).every(result => result.isFinal)
    if (collected.transcript) onResult(collected.transcript, isFinal)
  }
  recognition.onerror = event => {
    if (event.error !== 'no-speech' && event.error !== 'aborted') {
      onError?.(event.error === 'not-allowed'
        ? 'Microphone permission was denied. You can type instead.'
        : 'Sorry, I could not hear that clearly. Please try again.')
    }
  }
  recognition.onend = () => onEnd?.()
  try { recognition.start() } catch { onError?.('Microphone is busy. Please try again or type instead.'); onEnd?.() }
  return recognition
}
