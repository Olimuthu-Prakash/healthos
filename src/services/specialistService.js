// General care-navigation suggestions only. This is not diagnosis or treatment.
const SPECIALIST_GUIDE = [
  { terms: ['blurred vision', 'eye pain', 'cataract', 'vision', 'eyes', 'sight'], title: 'Ophthalmologist', area: 'Eye and vision care', reason: 'Eye or vision concerns are commonly assessed by an eye specialist.' },
  { terms: ['chest pain', 'chest discomfort', 'heart', 'palpitation', 'cardiac'], title: 'Cardiologist', area: 'Heart and circulation', reason: 'Heart and circulation concerns are commonly assessed by a cardiologist.' },
  { terms: ['neck pain', 'neck ache', 'stiff neck', 'shoulder pain', 'shoulder ache', 'neck shoulder', 'neck and shoulder', 'shoulder and neck', 'upper back pain', 'back pain', 'joint pain', 'bone pain', 'muscle pain', 'knee pain', 'hip pain', 'elbow pain', 'wrist pain', 'ankle pain', 'heel pain', 'leg pain', 'arm pain', 'multiple joint', 'joint aches', 'orthopaedic'], title: 'Orthopaedic specialist', area: 'Bones, joints, muscles and spine', reason: 'Pain involving the neck, shoulder, back, bones or joints may be assessed by an orthopaedic specialist.' },
  { terms: ['tingling', 'pins and needles', 'nerve pain', 'numbness', 'radiating pain', 'shooting pain'], title: 'Neurologist', area: 'Brain, nerves and sensation', reason: 'Nerve-related symptoms may need assessment by a neurologist.' },
  { terms: ['hearing', 'ear pain', 'throat', 'sinus', 'nose'], title: 'ENT specialist', area: 'Ear, nose and throat', reason: 'Ear, nose and throat concerns are commonly assessed by an ENT specialist.' },
  { terms: ['headache', 'migraine', 'seizure'], title: 'Neurologist', area: 'Brain and nervous system', reason: 'Headache and nervous-system concerns may be assessed by a neurologist.' },
  { terms: ['rash', 'skin', 'itching', 'acne'], title: 'Dermatologist', area: 'Skin, hair and nails', reason: 'Skin concerns are commonly assessed by a dermatologist.' },
  { terms: ['acidity', 'gastric', 'stomach pain', 'digestion', 'abdomen', 'reflux'], title: 'Gastroenterologist', area: 'Digestive system', reason: 'Digestive concerns are commonly assessed by a gastroenterologist.' },
  { terms: ['diabetes', 'sugar', 'thyroid'], title: 'Endocrinologist', area: 'Hormones and metabolism', reason: 'Hormone or blood-sugar management may involve an endocrinologist.' },
  { terms: ['kidney', 'urine'], title: 'Nephrologist', area: 'Kidney health', reason: 'Kidney-related concerns are commonly assessed by a nephrologist.' },
  { terms: ['asthma', 'breathing', 'cough', 'lungs'], title: 'Pulmonologist', area: 'Lungs and breathing', reason: 'Lung and breathing concerns may be assessed by a pulmonologist.' },
]

function normalise(value) {
  return String(value || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim()
}

export function getSpecialistSuggestions(problem) {
  const query = normalise(problem)
  if (!query) return []
  const words = new Set(query.split(' '))
  const matches = SPECIALIST_GUIDE.filter(item => item.terms.some(term => {
    const normalizedTerm = normalise(term)
    if (query.includes(normalizedTerm)) return true
    // Flexible matching handles inputs such as "neck shoulder and another pain".
    const termWords = normalizedTerm.split(' ')
    return termWords.length > 1 && termWords.every(word => words.has(word))
  }))
  if (matches.length) return matches
  if (/\bpain\b|\bache\b|\bsore\b/.test(query)) return [{
    title: 'General physician', area: 'First point of medical care',
    reason: 'The location or cause of the pain is not clear from this description. A general physician can assess it and guide the next step.',
  }]
  if (/\bneck\b|\bshoulder\b/.test(query)) return [{
    title: 'Orthopaedic specialist', area: 'Bones, joints, muscles and spine',
    reason: 'Neck or shoulder concerns may be assessed by an orthopaedic specialist.',
  }]
  return []
}
