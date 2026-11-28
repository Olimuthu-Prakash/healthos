export const FOOD_ALLERGY_OPTIONS = [
  ['peanuts', 'Peanuts'], ['tree_nuts', 'Tree nuts'], ['milk', 'Milk / dairy'],
  ['eggs', 'Eggs'], ['fish', 'Fish'], ['shellfish', 'Shellfish'],
  ['wheat', 'Wheat / gluten'], ['soy', 'Soy'], ['sesame', 'Sesame'],
  ['other', 'Other'], ['none', 'No known food allergies'],
]

// These are record categories only. Whether a vaccine is due or appropriate
// must be confirmed against the person's age, history and clinician's advice.
export const VACCINE_PRESETS = [
  'Influenza (flu)', 'COVID-19', 'Td / Tdap', 'Hepatitis B',
  'Pneumococcal', 'Shingles', 'Other vaccination',
]

export function normaliseVaccinations(value) {
  return Array.isArray(value) ? value.map(item => ({
    id: item.id || `vac-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: String(item.name || ''),
    lastDoseDate: item.lastDoseDate || '',
    nextBoosterDate: item.nextBoosterDate || '',
    notes: item.notes || '',
  })) : []
}

export function detectConditionsFromText(value) {
  const text = String(value || '').toLowerCase()
  const patterns = [
    ['diabetes', /\b(diabetes|diabetic|blood sugar patient|sugar patient)\b/],
    ['high_blood_pressure', /\b(high blood pressure|hypertension|high bp|bp patient)\b/],
    ['heart_condition', /\b(heart condition|heart disease|heart patient|cardiac condition|cardiac patient|heart-related condition)\b/],
    ['asthma', /\basthma\b/],
    ['thyroid_condition', /\b(thyroid|hypothyroid|hyperthyroid)\b/],
    ['kidney_condition', /\b(kidney disease|kidney condition|chronic kidney)\b/],
    ['migraine', /\bmigraine\b/],
    ['cataract', /\bcataract\b/],
    ['anemia', /\b(anemia|anaemia|iron deficiency)\b/],
    ['arthritis', /\barthritis\b/],
    ['knee_pain', /\b(knee pain|pain in (?:the )?knee)\b/],
    ['lower_back_pain', /\b(lower back pain|lumbar pain|pain in (?:the )?lower back)\b/],
    ['hearing_difficulty', /\b(difficulty hearing|hearing difficulty|hearing loss|hard of hearing)\b/],
  ]
  const isNegated = index => {
    const prefix = text.slice(Math.max(0, index - 70), index)
    return /\b(no|not|without|denies|denied|negative for|does not have|doesn't have|has no|ruled out|not diagnosed with)\b(?:[\s\w'-]*)$/i.test(prefix)
  }
  return patterns.filter(([, pattern]) => {
    const matches = [...text.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))]
    return matches.some(match => !isNegated(match.index || 0))
  }).map(([key]) => key)
}

export function createQuickSummary(profile, visits = [], reminders = [], doctorNotes = []) {
  if (!profile) return ''
  const conditions = (profile.healthConditions || []).filter(value => value !== 'none').map(value => ({
    diabetes: 'Diabetes', high_blood_pressure: 'High blood pressure', heart_condition: 'Heart condition',
    asthma: 'Asthma', thyroid_condition: 'Hypothyroidism / thyroid condition', kidney_condition: 'Kidney condition',
    migraine: 'Migraine', cataract: 'Cataract-related changes', anemia: 'Iron deficiency anaemia', arthritis: 'Arthritis',
    knee_pain: 'Knee pain (reported)', lower_back_pain: 'Lower back pain (reported)', hearing_difficulty: 'Hearing difficulty (reported)', other: profile.otherCondition || 'Other condition',
  }[value] || value))
  const allergies = (profile.foodAllergies || []).filter(value => value !== 'none').map(value => ({
    peanuts: 'Peanuts', tree_nuts: 'Tree nuts', milk: 'Milk / dairy', eggs: 'Eggs', fish: 'Fish',
    shellfish: 'Shellfish', wheat: 'Wheat / gluten', soy: 'Soy', sesame: 'Sesame', other: profile.otherFoodAllergy || 'Other allergy',
  }[value] || value))
  const memberVisits = visits.filter(item => item.profileId === profile.id).sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))
  const memberReminders = reminders.filter(item => item.profileId === profile.id && !item.done).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  const memberNotes = doctorNotes.filter(item => item.profileId === profile.id).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  const lines = [
    `${profile.name} · ${profile.relation || 'Family member'}`,
    `Age: ${profile.age || 'Not recorded'} · Gender: ${profile.gender || 'Not recorded'} · Blood group: ${profile.bloodGroup || 'Not recorded'}`,
    `Weight: ${profile.weightKg ? `${profile.weightKg} kg` : 'Not recorded'}${profile.weightCheckedAt ? ` (checked ${profile.weightCheckedAt})` : ''}`,
    `Known health conditions: ${conditions.length ? conditions.join(', ') : 'None recorded'}`,
    `Food allergies: ${(profile.foodAllergies || []).includes('none') ? 'No known food allergies' : allergies.length ? allergies.join(', ') : 'Not recorded'}`,
    `Vaccination records: ${(profile.vaccinations || []).length ? profile.vaccinations.map(v => `${v.name || 'Vaccine'} (last dose: ${v.lastDoseDate || 'not recorded'}, next booster: ${v.nextBoosterDate || 'not recorded'})`).join('; ') : 'None recorded'}`,
    `Recent doctor visits: ${memberVisits.length ? memberVisits.slice(0, 3).map(v => `${v.visitDate || 'date not recorded'} — ${v.doctor || 'doctor not recorded'}${v.specialization ? ` (${v.specialization})` : ''}`).join('; ') : 'None recorded'}`,
    `Upcoming reminders: ${memberReminders.length ? memberReminders.slice(0, 4).map(r => `${r.title} on ${r.date}`).join('; ') : 'None pending'}`,
    `Notes to discuss with a doctor: ${memberNotes.length ? memberNotes.slice(0, 3).map(n => n.text).join('; ') : 'None saved'}`,
  ]
  return lines.join('\n')
}

export function validateBackupData(value) {
  if (!value || typeof value !== 'object' || !value.data || typeof value.data !== 'object') return false
  const { profiles, visits, reminders, reports } = value.data
  return Array.isArray(profiles) && Array.isArray(visits) && Array.isArray(reminders) && Array.isArray(reports)
    && profiles.every(item => item && typeof item.id === 'string' && typeof item.name === 'string')
}
