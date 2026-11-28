import { addDays, dateOnly, formatDate, parseRelativeDate } from './dateService.js'
import { normalizeRecognizedFamilyNames } from './voiceService.js'

// Deterministic demo interpreter. This is simulated AI, not a medical AI model.
const DOCTOR_NAME_STOP_WORDS = new Set([
  'today', 'yesterday', 'tomorrow', 'on', 'at', 'this', 'next', 'last',
  'visited', 'visit', 'said', 'asked', 'told', 'advised', 'recommended', 'doctor',
  'blood', 'sugar', 'test', 'check', 'come', 'return', 'follow', 'and', 'a', 'an',
  'ophthalmologist', 'optometrist', 'cardiologist', 'orthopaedic', 'orthopedic',
  'specialist', 'speciality', 'specialty', 'neurologist', 'dermatologist', 'ent',
  'gastroenterologist', 'endocrinologist', 'physician', 'surgeon', 'on', 'for', 'because',
])

function extractDoctor(text) {
  // Speech recognition often lowercases names (for example, "dr sharmula").
  // Match case-insensitively, then stop before common date/action words.
  const match = text.match(/\b(dr\.?|doctor)\s+([a-z][a-z.'-]*(?:\s+[a-z][a-z.'-]*){0,2})/i)
  if (!match) return { doctor: '', phrase: '' }
  const nameTokens = []
  for (const rawToken of match[2].split(/\s+/)) {
    const token = rawToken.replace(/^[,;:.!?]+|[,;:.!?]+$/g, '')
    if (!token || DOCTOR_NAME_STOP_WORDS.has(token.toLowerCase())) break
    nameTokens.push(token)
  }
  if (!nameTokens.length) return { doctor: '', phrase: '' }
  const titleCase = value => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
  const name = nameTokens.map(titleCase).join(' ')
  const phrase = `${match[1]} ${nameTokens.join(' ')}`
  return { doctor: `Dr. ${name}`, phrase }
}

const SPECIALISATION_RULES = [
  [/\b(?:ophthalmologist|eye specialist|eye doctor)\b/i, 'Ophthalmology'],
  [/\b(?:cardiologist|heart specialist)\b/i, 'Cardiology'],
  [/\b(?:orthop(?:a)?edic(?:s)? specialist|orthop(?:a)?edic doctor)\b/i, 'Orthopaedics'],
  [/\b(?:ent specialist|ear\s*[-,/]?\s*nose\s*[-,/]?\s*throat|otolaryngologist)\b/i, 'ENT'],
  [/\b(?:neurologist|neurology specialist)\b/i, 'Neurology'],
  [/\b(?:dermatologist|skin specialist)\b/i, 'Dermatology'],
  [/\b(?:gastroenterologist|digestive system specialist)\b/i, 'Gastroenterology'],
  [/\b(?:endocrinologist|diabetes specialist)\b/i, 'Endocrinology'],
  [/\b(?:nephrologist|kidney specialist)\b/i, 'Nephrology'],
  [/\b(?:pulmonologist|chest specialist)\b/i, 'Pulmonology'],
  [/\b(?:psychiatrist|mental health specialist)\b/i, 'Psychiatry'],
  [/\b(?:general physician|family physician|physician)\b/i, 'General Medicine'],
]

function extractSpecialisation(text) {
  for (const [pattern, label] of SPECIALISATION_RULES) if (pattern.test(text)) return label
  return ''
}

function extractVisitInstructions(text, doctorPhrase) {
  let remainder = text
  if (doctorPhrase) {
    const escaped = doctorPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    remainder = remainder.replace(new RegExp(`\\b${escaped}\\b`, 'i'), '')
  }
  // Remove the visit-introduction words, but preserve the user's actual
  // directions verbatim (including test and return instructions).
  remainder = remainder
    .replace(/^\s*(?:i\s+)?(?:saw|visited|met)\s+/i, '')
    .replace(/^\s*(?:the\s+)?(?:doctor|dr\.?)\s+/i, '')
    .replace(/^\s*(?:today|yesterday|tomorrow|on\s+\w+|this\s+\w+|last\s+\w+)\b\s*/i, '')
    .replace(/^\s*[,;:.\-]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!remainder) return ''
  // Do not invent or paraphrase instructions: this is a cleaned copy of what
  // the user actually said after the visit introduction.
  remainder = remainder.replace(/^[,;:.\-]+\s*/, '').replace(/[\s,;:.]+$/, '').trim()
  return remainder ? remainder.charAt(0).toUpperCase() + remainder.slice(1) : ''
}



const MONTH_INDEX = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2,
  april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6,
  august: 7, aug: 7, september: 8, sep: 8, sept: 8, october: 9, oct: 9,
  november: 10, nov: 10, december: 11, dec: 11,
}

function validIsoDate(year, monthIndex, day) {
  const candidate = new Date(year, monthIndex, day, 12)
  if (candidate.getFullYear() !== year || candidate.getMonth() !== monthIndex || candidate.getDate() !== day) return ''
  return dateOnly(candidate)
}

// Finds an explicitly written calendar date without confusing durations such
// as “after two weeks” with the date of the visit itself. Numeric dates use
// Indian day/month/year order.

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const NUMBER_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
}

function parseInterval(text, anchorDate) {
  const value = String(text || '')
  const match = value.match(/\b(?:after|in|within)\s+(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(days?|weeks?|months?)\b/i)
  if (!match) return ''
  const amount = NUMBER_WORDS[match[1].toLowerCase()] ?? Number(match[1])
  if (!Number.isFinite(amount) || amount <= 0 || amount > 365) return ''
  return addIntervalToDate(anchorDate, amount, match[2].toLowerCase())
}

function isSentencePeriod(text, index) {
  const before = text.slice(Math.max(0, index - 5), index).trimEnd().toLowerCase()
  return !/(?:^|\s)(?:dr|mr|mrs|ms|prof|sr|jr)$/.test(before)
}

function sentenceAround(text, index) {
  let left = 0
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const char = text[cursor]
    if (char === '!' || char === '?' || char === '\n' || (char === '.' && isSentencePeriod(text, cursor))) {
      left = cursor + 1
      break
    }
  }
  let right = text.length
  for (let cursor = index; cursor < text.length; cursor += 1) {
    const char = text[cursor]
    if (char === '!' || char === '?' || char === '\n' || (char === '.' && isSentencePeriod(text, cursor))) {
      right = cursor
      break
    }
  }
  return text.slice(left, right).trim()
}

function parseRelativeVisitCue(text, referenceDate) {
  const value = String(text || '').toLowerCase()
  if (/\bday before yesterday\b/.test(value)) return addDays(referenceDate, -2)
  if (/\byesterday\b/.test(value)) return addDays(referenceDate, -1)
  if (/\btoday\b/.test(value)) return dateOnly(referenceDate)
  const lastWeekday = value.match(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
  if (lastWeekday) {
    const target = WEEKDAYS.indexOf(lastWeekday[1])
    const from = new Date(referenceDate)
    const delta = (from.getDay() - target + 7) % 7 || 7
    from.setDate(from.getDate() - delta)
    return dateOnly(from)
  }
  return ''
}

// Parses calendar dates in English month-name forms, ISO form, and Indian
// day/month/year numeric form. Invalid dates are rejected rather than rolled
// into another month.
export function parseExplicitCalendarDate(text, referenceDate = new Date()) {
  const value = String(text || '')
  const matches = []
  const monthNames = Object.keys(MONTH_INDEX).sort((a, b) => b.length - a.length).join('|')
  const patterns = [
    { regex: /\b(19\d{2}|20\d{2})-(\d{1,2})-(\d{1,2})\b/g, kind: 'iso' },
    { regex: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthNames})\\.?[,]?\\s*(\\d{4})?\\b`, 'ig'), kind: 'day-month' },
    { regex: new RegExp(`\\b(${monthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s*(\\d{4})?\\b`, 'ig'), kind: 'month-day' },
    { regex: /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/g, kind: 'numeric' },
  ]

  for (const { regex, kind } of patterns) {
    let match
    while ((match = regex.exec(value)) !== null) {
      let day, monthIndex, year
      if (kind === 'iso') {
        year = Number(match[1]); monthIndex = Number(match[2]) - 1; day = Number(match[3])
      } else if (kind === 'day-month') {
        day = Number(match[1]); monthIndex = MONTH_INDEX[match[2].toLowerCase()]
        year = match[3] ? Number(match[3]) : referenceDate.getFullYear()
      } else if (kind === 'month-day') {
        monthIndex = MONTH_INDEX[match[1].toLowerCase()]; day = Number(match[2])
        year = match[3] ? Number(match[3]) : referenceDate.getFullYear()
      } else {
        day = Number(match[1]); monthIndex = Number(match[2]) - 1
        year = Number(match[3].length === 2 ? `20${match[3]}` : match[3])
      }
      const iso = validIsoDate(year, monthIndex, day)
      if (iso) matches.push({ index: match.index, date: iso })
    }
  }
  matches.sort((a, b) => a.index - b.index)
  return matches[0]?.date || ''
}

function addIntervalToDate(anchorDate, amount, unit) {
  if (!anchorDate) return ''
  const date = new Date(`${anchorDate}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  if (unit.startsWith('day')) date.setDate(date.getDate() + amount)
  else if (unit.startsWith('week')) date.setDate(date.getDate() + amount * 7)
  else if (unit.startsWith('month')) {
    const originalDay = date.getDate()
    date.setDate(1)
    date.setMonth(date.getMonth() + amount)
    const lastDayOfTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
    date.setDate(Math.min(originalDay, lastDayOfTargetMonth))
  } else return ''
  return dateOnly(date)
}

function parseVisitDateDetails(text, referenceDate = new Date()) {
  const value = String(text || '')
  // Prefer a date in the sentence that actually describes the visit. This
  // prevents a later appointment date from being mistaken for the visit date.
  const visitCue = /\b(?:visited|met|saw|attended|consulted)\b/i
  const cueMatch = visitCue.exec(value)
  let context = cueMatch ? sentenceAround(value, cueMatch.index) : ''
  if (!context) {
    const datedVisitCue = /\b(?:visit|appointment|consultation|check[- ]?up)\s+(?:was\s+)?(?:on|dated)\b/i
    const datedMatch = datedVisitCue.exec(value)
    if (datedMatch) context = sentenceAround(value, datedMatch.index)
  }
  if (context) {
    const explicit = parseExplicitCalendarDate(context, referenceDate)
    if (explicit) return { date: explicit, source: 'explicit' }
    const relative = parseRelativeVisitCue(context, referenceDate)
    if (relative) return { date: relative, source: 'relative' }
  }
  // A clearly-labelled visit date is also acceptable when the user speaks a
  // form-like phrase rather than a full sentence.
  const labelled = value.match(/\b(?:visit date|date of visit)\s*[:is]?\s*(.+?)(?:[.!?]|$)/i)
  if (labelled) {
    const explicit = parseExplicitCalendarDate(labelled[1], referenceDate)
    if (explicit) return { date: explicit, source: 'explicit' }
    const relative = parseRelativeVisitCue(labelled[1], referenceDate)
    if (relative) return { date: relative, source: 'relative' }
  }
  return { date: '', source: 'missing' }
}

export function parseVisitDate(text, referenceDate = new Date()) {
  return parseVisitDateDetails(text, referenceDate).date
}

const FOLLOW_UP_CUE = /\b(?:return|come\s+back|follow[- ]?up|next(?:\s+[\w-]+){0,4}\s+(?:visit|appointment|consultation|review|check[- ]?up)|following\s+(?:visit|appointment|consultation|review)|review\s+again|visit\s+again|see\s+again)\b/i

function parseFollowUpDateDetails(text, visitDate) {
  const value = String(text || '')
  const cueMatch = FOLLOW_UP_CUE.exec(value)
  if (!cueMatch) return { date: '', source: 'not-mentioned', mentioned: false }
  const tail = value.slice(cueMatch.index)
  const anchor = visitDate || ''
  const explicit = parseExplicitCalendarDate(tail, new Date(`${anchor || dateOnly()}T12:00:00`))
  if (explicit) return { date: explicit, source: 'explicit', mentioned: true }
  const interval = anchor ? parseInterval(tail, anchor) : ''
  if (interval) return { date: interval, source: 'calculated-from-visit', mentioned: true }
  const relativePhrase = tail.match(/\b(?:next|this(?:\s+coming)?|coming|on)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|\btomorrow\b/i)?.[0]
  if (relativePhrase && anchor) {
    const relative = parseRelativeDate(relativePhrase, new Date(`${anchor}T12:00:00`))
    if (relative) return { date: relative, source: 'calculated-from-visit', mentioned: true }
  }
  return { date: '', source: 'unresolved', mentioned: true }
}

export function parseFollowUpDate(text, visitDate) {
  return parseFollowUpDateDetails(text, visitDate).date
}

const TEST_CUE = /\b(?:fasting\s+blood\s+sugar|blood\s+sugar|blood\s+glucose|fasting\s+glucose|hba1c|lipid\s+profile|kidney\s+function|thyroid(?:\s+function)?|urine|ecg|blood\s+test|eye\s+examination|x[- ]?ray|echocardiogram|hearing\s+test|complete\s+blood\s+count|ultrasound|mri|ct\s+scan)\b(?:\s+(?:test|check|profile|report|level|reading))?/i

function parseTestDateDetails(text, visitDate) {
  const value = String(text || '')
  const testMatch = TEST_CUE.exec(value)
  if (!testMatch) return { date: '', source: 'not-mentioned', mentioned: false }
  let tail = value.slice(testMatch.index + testMatch[0].length)
  const followCue = FOLLOW_UP_CUE.exec(tail)
  if (followCue) tail = tail.slice(0, followCue.index)
  const sentenceEnd = tail.search(/[.!?]/)
  if (sentenceEnd >= 0) tail = tail.slice(0, sentenceEnd)
  const anchor = visitDate || dateOnly()
  const explicit = parseExplicitCalendarDate(tail, new Date(`${anchor}T12:00:00`))
  if (explicit) return { date: explicit, source: 'explicit', mentioned: true }
  const phrase = tail.match(/\b(?:next|this(?:\s+coming)?|coming|on)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|\btomorrow\b|\b(?:in\s+)?(?:one|a|two|2|three|3|four|4|\d+)\s+days?\b|\b(?:in\s+)?(?:one|a|two|2|three|3|\d+)\s+weeks?\b/i)?.[0]
  if (!phrase) return visitDate
    ? { date: visitDate, source: 'same-as-visit', mentioned: true }
    : { date: '', source: 'unresolved', mentioned: true }
  const relative = parseRelativeDate(phrase, new Date(`${anchor}T12:00:00`)) || parseInterval(phrase, anchor)
  return relative
    ? { date: relative, source: 'calculated-from-visit', mentioned: true }
    : visitDate ? { date: visitDate, source: 'same-as-visit', mentioned: true } : { date: '', source: 'unresolved', mentioned: true }
}

export function parseTestDate(text, visitDate) {
  return parseTestDateDetails(text, visitDate).date
}

function normalizeMentionText(value) {
  return normalizeRecognizedFamilyNames(value)
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .replace(/[’']/g, '')
    // Common speech-to-text spellings for Amma/Appa, including code-mixed speech.
    .replace(/\b(am-ma|a mma|am ma|ammah|aama|ama)\b/g, 'amma')
    .replace(/\b(appaah|appah|a pa|apa)\b/g, 'appa')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function profileAliases(profile) {
  const relation = String(profile?.relation || '').toLowerCase()
  const relationAliases = relation === 'mother'
    ? [
      'amma', 'ama', 'aama', 'ammah', 'mother', 'mom', 'mum', 'ma',
      'அம்மா', 'அம்மாவின்', 'அம்மாவுக்கு', 'அம்மாவை',
      'അമ്മ', 'അമ്മയുടെ', 'അമ്മയ്ക്ക്',
      'अम्मा', 'माँ', 'माता', 'अम्मा का',
      'ಅಮ್ಮ', 'ಅಮ್ಮನ', 'ಅಮ್ಮನಿಗೆ',
      'అమ్మ', 'అమ్మకు', 'అమ్మ యొక్క',
    ]
    : relation === 'father'
      ? [
        'appa', 'apa', 'appah', 'appaah', 'father', 'dad', 'daddy', 'papa',
        'அப்பா', 'அப்பாவின்', 'அப்பாவுக்கு',
        'അച്ഛൻ', 'അച്ഛന്റെ', 'അപ്പൻ',
        'पापा', 'पिता', 'पिताजी',
        'ಅಪ್ಪ', 'ಅಪ್ಪನ', 'ಅಪ್ಪನಿಗೆ',
        'నాన్న', 'నాన్నకు', 'నాన్న యొక్క', 'అప్ప',
      ]
      : []
  return [...new Set([
    profile?.name,
    ...(profile?.aliases || []),
    ...relationAliases,
  ].map(normalizeMentionText).filter(Boolean))]
}

export function findMentionedProfile(message, profiles = []) {
  let normalizedMessage = normalizeMentionText(message)
  // Some English speech recognizers transcribe the spoken name “Amma” as
  // “I'm a”. Only correct this phrase when it is followed by a family-memory cue.
  normalizedMessage = normalizedMessage.replace(/\b(?:i m a|im a|i am a)\s+(?=(?:next|last|follow|visit|doctor|test|health|sugar|bp|heart)\b)/g, 'amma ')
  const normalized = ` ${normalizedMessage} `
  const matches = profiles
    .map(profile => ({ profile, aliases: profileAliases(profile) }))
    .flatMap(item => item.aliases.map(alias => ({ ...item, alias })))
    .filter(item => normalized.includes(` ${item.alias} `))
    .sort((a, b) => b.alias.length - a.alias.length)
  return matches[0]?.profile || null
}

export function interpretMessage(message, profiles, selectedProfileId) {
  const text = String(message || '').trim()
  const lower = text.toLowerCase()
  const mentionedProfile = findMentionedProfile(text, profiles)
  const profile = mentionedProfile
    || profiles.find(item => item.id === selectedProfileId)
    || profiles[0]

  if (!text) return { intent: 'UNKNOWN', profileId: profile?.id }

  // A doctor's visit narrative can naturally mention a report (for example,
  // “Dr. Priya reviewed the blood sugar report”). Visit logging must take
  // precedence so that such narratives are saved as visits, not report uploads.
  const hasVisit = /visited|saw\s+(?:dr\.?|doctor)|saw doctor|doctor visit|appointment|consultation|met\s+(?:dr\.?|doctor)/i.test(text)
  if (!hasVisit && /explain|report|blood report|lab report|test result/.test(lower)) {
    return { intent: 'EXPLAIN_REPORT', profileId: profile?.id, profileWasMentioned: Boolean(mentionedProfile) }
  }

  const asksAboutHealthDetails = /health problem|health condition|medical condition|sugar|diabetes|blood pressure|\bbp\b|heart|asthma|thyroid|kidney/.test(lower)
  const localizedQuestionCue = /எப்போது|எப்பொழுது|என்ன|எந்த|அடுத்த|கடைசி|பின்தொடர்|மறுசந்திப்பு|ஃபாலோ.?அப்|എപ്പോൾ|എന്ത്|ഏത്|അടുത്ത|തുടർസന്ദർശനം|ഫോളോ.?അപ്പ്|कब|क्या|कौन|अगली|अगला|फ़?ॉलो.?अप|ಮುಂದೆ|ಯಾವಾಗ|ಏನು|ಮುಂದಿನ|ಫಾಲೋ.?ಅಪ್|ఫాలో.?అప్|ఎప్పుడు|ఏమి|తదుపరి/u.test(text)
  const asksMemory = (/when|what|which|show|find|last|next|tell|does|has|how/.test(lower)
    && (/visit|doctor|test|follow|record|medicine|appointment|reminder|weight|age|gender/.test(lower)
      || Boolean(mentionedProfile) || asksAboutHealthDetails)) || localizedQuestionCue
  if (!hasVisit && (asksMemory || /health memory|saved record/.test(lower))) {
    return { intent: 'ASK_QUESTION', profileId: profile?.id, profileWasMentioned: Boolean(mentionedProfile), query: text }
  }

  const hasReminder = /remind|reminder|need a .*test|blood test next|take .* for a check/.test(lower)
  if (hasVisit) {
    const doctorInfo = extractDoctor(text)
    // Parse dates by their role. The visit date comes from the visit sentence;
    // test dates come from the test phrase; follow-up dates come from the next
    // appointment/return phrase. Never let one date overwrite another.
    const visitDateInfo = parseVisitDateDetails(text)
    const visitDate = visitDateInfo.date
    const testMatch = lower.match(/((?:fasting )?blood sugar|blood glucose|fasting glucose|hba1c|lipid profile|kidney function|thyroid(?: function)?|urine|ecg|blood test|eye examination|x[- ]?ray|echocardiogram|hearing test|complete blood count|ultrasound|mri|ct scan)(?:\s+(?:test|check|profile|report|level|reading))?/i)
    const rawTest = testMatch ? testMatch[0].replace(/\s+/g, ' ').replace(/\b(?:test|check|profile|report|level|reading)\b/ig, '').trim() : ''
    const test = rawTest.toLowerCase() === 'blood' ? 'Blood test' : rawTest
    const testDateInfo = test ? parseTestDateDetails(text, visitDate) : { date: '', source: 'not-mentioned', mentioned: false }
    const followUpDateInfo = parseFollowUpDateDetails(text, visitDate)
    const instructions = extractVisitInstructions(text, doctorInfo.phrase)
    return {
      intent: 'LOG_VISIT', profileId: profile?.id, profileWasMentioned: Boolean(mentionedProfile),
      doctor: doctorInfo.doctor, specialization: extractSpecialisation(text), visitDate, visitDateSource: visitDateInfo.source,
      test: test ? test.charAt(0).toUpperCase() + test.slice(1) : '',
      testDate: testDateInfo.date, testDateSource: testDateInfo.source,
      followUpDate: followUpDateInfo.date, followUpDateSource: followUpDateInfo.source,
      followUpMentioned: followUpDateInfo.mentioned,
      medicines: '', instructions, transcript: text,
    }
  }

  if (hasReminder) {
    const date = parseRelativeDate(lower)
    const event = lower.includes('blood') ? 'Blood test'
      : lower.includes('check') ? 'Check-up' : lower.includes('follow') ? 'Follow-up' : 'Health reminder'
    return { intent: 'SET_REMINDER', profileId: profile?.id, profileWasMentioned: Boolean(mentionedProfile), event, date, transcript: text }
  }

  return { intent: 'UNKNOWN', profileId: profile?.id }
}

export function answerFromMemory(query, profile, visits) {
  const lower = String(query || '').toLowerCase()
  const conditionTerms = /health problem|health condition|medical condition|sugar|diabetes|blood pressure|\bbp\b|heart|asthma|thyroid|kidney|cataract|anaemia|anemia|iron deficiency|knee pain|lower back pain|hearing difficulty|hearing loss/.test(lower)
  const asksWeight = /weight|weighs|how heavy/.test(lower)
  const asksAge = /\bage\b|how old/.test(lower)
  const asksGender = /gender|sex/.test(lower)
  if ((conditionTerms || asksWeight || asksAge || asksGender) && profile) {
    if (asksWeight) {
      return { text: profile.weightKg
        ? `${profile.name}'s saved weight is ${profile.weightKg} kg${profile.weightCheckedAt ? `, last checked on ${formatDate(profile.weightCheckedAt)}` : ''}. This is a user-entered record.`
        : `No weight is saved for ${profile.name} yet.`, profile }
    }
    if (asksAge) return { text: profile.age !== '' && profile.age != null ? `${profile.name}'s saved age is ${profile.age} years.` : `No age is saved for ${profile.name} yet.`, profile }
    if (asksGender) return { text: profile.gender ? `${profile.name}'s saved gender is ${profile.gender}.` : `No gender is saved for ${profile.name}.`, profile }
    const labels = {
      diabetes: 'Diabetes (sugar)',
      high_blood_pressure: 'High blood pressure (BP)',
      heart_condition: 'Heart condition',
      asthma: 'Asthma',
      thyroid_condition: 'Hypothyroidism / thyroid condition',
      kidney_condition: 'Kidney condition',
      cataract: 'Cataract-related changes',
      anemia: 'Iron deficiency anaemia',
      knee_pain: 'Knee pain (reported)',
      lower_back_pain: 'Lower back pain (reported)',
      hearing_difficulty: 'Hearing difficulty (reported)',
    }
    const conditions = (profile.healthConditions || []).filter(value => value !== 'none').map(value => labels[value] || (value === 'other' ? 'Other condition' : value))
    if (profile.otherCondition) conditions.push(profile.otherCondition)
    const answer = (profile.healthConditions || []).includes('none')
      ? `${profile.name}'s profile is marked “No known conditions” by the family. This is not a medical assessment.`
      : conditions.length
        ? `${profile.name}'s saved profile lists: ${conditions.join(', ')}. These are user-entered profile details, not a medical assessment.`
        : `No health conditions are listed in ${profile.name}'s saved profile. This does not confirm that they have no medical conditions.`
    return { text: answer, profile }
  }
  const records = visits.filter(item => item.profileId === profile?.id)
    .sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))
  if (!records.length) return null
  if (/follow|appointment|return|next visit|மறுசந்திப்பு|பின்தொடர்|அடுத்த சந்திப்பு|ஃபாலோ.?அப்|തുടർസന്ദർശനം|അടുത്ത സന്ദർശനം|ഫോളോ.?അപ്പ്|फॉलो.?अप|फ़ॉलो.?अप|अगली मुलाकात|ಮುಂದಿನ ಭೇಟಿ|ಫಾಲೋ.?ಅಪ್|ತದನಂತರದ ಭೇಟಿ|తదుపరి సందర్శన|ఫాలో.?అప్/u.test(lower)) {
    const match = records.find(item => item.followUpDate && item.followUpDate >= dateOnly())
    return match ? { text: `From ${match.doctor || 'the doctor'}'s visit on ${formatDate(match.visitDate)}, the next follow-up is ${formatDate(match.followUpDate)}.`, record: match } : null
  }
  if (/test|blood|scan|ecg|hba1c/.test(lower)) {
    const match = records.find(item => item.test && item.testDate && item.testDate >= dateOnly()) || records.find(item => item.test)
    return match ? { text: `${profile.name}'s recorded test is ${match.test}${match.testDate ? `, scheduled for ${formatDate(match.testDate)}` : ''}. This comes from the visit on ${formatDate(match.visitDate)}.`, record: match } : null
  }
  if (/doctor|last visit|visited/.test(lower)) {
    const match = records[0]
    return { text: `${profile.name}'s latest saved visit was with ${match.doctor || 'a doctor'} on ${formatDate(match.visitDate)}.`, record: match }
  }
  const match = records[0]
  return { text: `The latest saved record for ${profile.name} is from ${formatDate(match.visitDate)}${match.doctor ? ` with ${match.doctor}` : ''}.`, record: match }
}
