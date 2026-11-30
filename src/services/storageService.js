let activeStorageScope = 'demo'
const STORAGE_PREFIX = 'healthos-prototype-v1'
export const SAMPLE_HISTORY_VERSION = 2

export function setStorageScope(scope = 'demo') {
  activeStorageScope = String(scope || 'demo').replace(/[^a-zA-Z0-9._@-]/g, '_')
}
export function getStorageKey() { return `${STORAGE_PREFIX}:${activeStorageScope}` }

const SAMPLE_PROFILES = [
  {
    id: 'amma', name: 'Amma', relation: 'Mother', aliases: ['amma', 'mother', 'mom', 'mum'], color: 'coral',
    age: 64, gender: 'Female', bloodGroup: 'O+', foodAllergies: [], otherFoodAllergy: '', vaccinations: [],
    healthConditions: ['diabetes', 'high_blood_pressure', 'thyroid_condition', 'knee_pain', 'anemia'],
    otherCondition: '', weightKg: '', weightCheckedAt: '',
  },
  {
    id: 'appa', name: 'Appa', relation: 'Father', aliases: ['appa', 'father', 'dad', 'papa'], color: 'blue',
    age: 68, gender: 'Male', bloodGroup: 'B+', foodAllergies: [], otherFoodAllergy: '', vaccinations: [],
    healthConditions: ['heart_condition', 'cataract', 'lower_back_pain', 'hearing_difficulty'],
    otherCondition: '', weightKg: '', weightCheckedAt: '',
  },
]

const SAMPLE_VISITS = [
  {
    id: 'sample-amma-2026-10-03', profileId: 'amma', doctor: 'Dr. Meera', specialization: '', visitDate: '2026-10-03',
    test: 'Thyroid function test (TSH)', testDate: '2026-10-03', result: 'TSH levels reviewed; numerical value not supplied.',
    followUpDate: '2026-10-17', notes: 'Bring the next thyroid test report. No immediate concerns were documented during this visit.',
    transcript: 'Amma visited Dr. Meera on 3 October 2026 for her thyroid check-up. She had a history of hypothyroidism. The doctor reviewed her thyroid function test report, including TSH levels, and recorded the findings in her medical history. There were no immediate concerns documented during the visit. The doctor asked Amma to bring her next thyroid test report and scheduled her next appointment for 17 October 2026.',
    createdAt: '2026-10-03', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-10-05', profileId: 'amma', doctor: 'Dr. Priya', specialization: '', visitDate: '2026-10-05',
    test: 'Fasting blood sugar', testDate: '2026-10-05', result: '96 mg/dL; report reference range 70–99 mg/dL.',
    bloodPressure: '126/80 mmHg', followUpDate: '2026-10-19', notes: 'Routine diabetes and blood pressure review. No immediate concerns documented.',
    transcript: 'Amma visited Dr. Priya on 5 October 2026 for her routine diabetes and blood pressure check-up. The doctor reviewed her fasting blood sugar report, which showed 96 mg/dL, with a reference range of 70–99 mg/dL. Her blood pressure reading was 126/80 mmHg. The doctor documented no immediate concerns and asked her to return after two weeks for another review.',
    createdAt: '2026-10-05', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-10-12', profileId: 'amma', doctor: 'Dr. Nandini', specialization: 'Orthopaedics', visitDate: '2026-10-12',
    test: 'Knee X-ray review', testDate: '2026-10-12', followUpDate: '2026-10-26',
    notes: 'Persistent knee pain was examined and X-ray report reviewed. Return for another review.',
    transcript: 'Amma met Dr. Nandini, an orthopaedic doctor, on 12 October 2026 because of persistent knee pain. The doctor examined her knee and reviewed her X-ray report. The findings and her symptoms were recorded. She was asked to return for another review on 26 October 2026.',
    createdAt: '2026-10-12', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-10-19', profileId: 'amma', doctor: 'Dr. Priya', specialization: '', visitDate: '2026-10-19',
    test: 'HbA1c', testDate: '2026-10-19', result: '6.7%; no additional interpretation supplied.', followUpDate: '2026-11-02',
    notes: 'Bring the next blood sugar report to the following appointment.',
    transcript: 'Amma met Dr. Priya on 19 October 2026. She took an HbA1c test, which showed 6.7%. The doctor reviewed the report along with her previous blood pressure records. She asked Amma to bring her next blood sugar report during the following appointment. The next visit was scheduled for 2 November 2026.',
    createdAt: '2026-10-19', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-11-02', profileId: 'amma', doctor: 'Dr. Priya', specialization: '', visitDate: '2026-11-02',
    test: 'Fasting blood sugar', testDate: '2026-11-02', result: '98 mg/dL.', bloodPressure: '124/78 mmHg', followUpDate: '2026-11-16',
    notes: 'Follow-up review. No immediate concerns documented.',
    transcript: 'Amma visited Dr. Priya on 2 November 2026 for her follow-up. Her fasting blood sugar reading was 98 mg/dL and her blood pressure was 124/78 mmHg. The doctor reviewed both readings and documented that there were no immediate concerns during the visit. Amma was asked to return after two weeks for another check-up.',
    createdAt: '2026-11-02', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-11-03', profileId: 'amma', doctor: 'Dr. Farah', specialization: '', visitDate: '2026-11-03',
    test: 'Complete blood count (CBC) review; additional blood test requested', testDate: '2026-11-03', followUpDate: '2026-11-17',
    notes: 'Follow-up regarding iron deficiency anaemia and fatigue. Another blood test was requested before the next appointment.',
    transcript: 'Amma visited Dr. Farah on 3 November 2026 for a follow-up regarding iron deficiency anaemia. The doctor reviewed her complete blood count report and discussed her recent fatigue. The findings were documented, and another blood test was requested before the next appointment. Her next visit was scheduled for 17 November 2026.',
    createdAt: '2026-11-03', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-amma-2026-11-27', profileId: 'amma', doctor: 'Dr. Priya', specialization: '', visitDate: '2026-11-27',
    test: 'Fasting blood sugar', testDate: '2026-11-27', result: '95 mg/dL; report reference range 70–99 mg/dL.',
    bloodPressure: '128/82 mmHg', followUpDate: '2026-12-11',
    notes: 'Bring the next blood sugar report to the follow-up.',
    transcript: 'Amma met Dr. Priya on 27 November 2026 for her diabetes and BP review. Her fasting blood sugar report showed 95 mg/dL, with a reference range of 70–99 mg/dL. Her blood pressure was recorded as 128/82 mmHg. The doctor reviewed the reports and advised her to bring the next blood sugar report. Her next follow-up was scheduled for 11 December 2026.',
    createdAt: '2026-11-27', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-10-06', profileId: 'appa', doctor: 'Dr. Suresh', specialization: 'Ophthalmology', visitDate: '2026-10-06',
    test: 'Eye examination / cataract-related changes review', testDate: '2026-10-06', followUpDate: '2026-10-20',
    notes: 'Bring previous eye records for the next consultation. Cataract-related changes to be monitored.',
    transcript: 'Appa visited Dr. Suresh, an ophthalmologist, on 6 October 2026 because of blurred vision. The doctor conducted an eye examination and identified cataract-related changes that required monitoring. The examination findings were recorded, and Appa was asked to bring his previous eye records for the next consultation on 20 October 2026.',
    createdAt: '2026-10-06', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-10-07', profileId: 'appa', doctor: 'Dr. Arun', specialization: 'Cardiology', visitDate: '2026-10-07',
    test: 'ECG review', testDate: '2026-10-07', followUpDate: '2026-10-21',
    notes: 'Bring previous heart-related medical reports to the next appointment. No new concerns documented.',
    transcript: 'Appa visited Dr. Arun, a cardiologist, on 7 October 2026 for a routine heart check-up. The doctor reviewed his ECG report and previous medical records. No new concerns were documented during this visit. Appa was asked to bring his previous heart-related reports for the next appointment, scheduled for 21 October 2026.',
    createdAt: '2026-10-07', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-10-15', profileId: 'appa', doctor: 'Dr. Anand', specialization: 'Orthopaedics', visitDate: '2026-10-15',
    test: 'Lumbar spine X-ray review', testDate: '2026-10-15', followUpDate: '2026-10-29',
    notes: 'Review for persistent lower back pain. Return for another review.',
    transcript: 'Appa met Dr. Anand, an orthopaedic specialist, on 15 October 2026 because of persistent lower back pain. The doctor examined him and reviewed his lumbar spine X-ray report. The findings were added to his medical history. His next appointment was scheduled for 29 October 2026 for another review.',
    createdAt: '2026-10-15', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-10-21', profileId: 'appa', doctor: 'Dr. Arun', specialization: 'Cardiology', visitDate: '2026-10-21',
    test: 'ECG and echocardiogram review', testDate: '2026-10-21', followUpDate: '2026-11-04',
    notes: 'Previous ECG and echocardiogram reports reviewed. No new concerns reported.',
    transcript: 'Appa met Dr. Arun on 21 October 2026. The doctor reviewed his previous ECG and echocardiogram reports and recorded the observations in his medical history. No new concerns were reported during the consultation. The next cardiology review was scheduled for 4 November 2026.',
    createdAt: '2026-10-21', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-11-04', profileId: 'appa', doctor: 'Dr. Arun', specialization: 'Cardiology', visitDate: '2026-11-04',
    test: 'ECG review', testDate: '2026-11-04', bloodPressure: '122/80 mmHg', followUpDate: '2026-11-25',
    notes: 'Bring previous medical reports to the next cardiology review. No new concerns documented.',
    transcript: 'Appa visited Dr. Arun on 4 November 2026 for his scheduled follow-up. His ECG report was reviewed, and his blood pressure was recorded as 122/80 mmHg. The doctor documented no new concerns during the consultation. Appa was asked to return after three weeks with his previous medical reports.',
    createdAt: '2026-11-04', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-11-08', profileId: 'appa', doctor: 'Dr. Joseph', specialization: 'ENT', visitDate: '2026-11-08',
    test: 'Hearing test review', testDate: '2026-11-08', followUpDate: '2026-11-22',
    notes: 'Return for another hearing assessment.',
    transcript: 'Appa visited Dr. Joseph, an ENT specialist, on 8 November 2026 because he was experiencing difficulty hearing conversations clearly. The doctor examined his ears and reviewed his hearing test results. The observations were recorded, and Appa was asked to return for another hearing assessment on 22 November 2026.',
    createdAt: '2026-11-08', status: 'saved', sampleData: true,
  },
  {
    id: 'sample-appa-2026-11-26', profileId: 'appa', doctor: 'Dr. Arun', specialization: 'Cardiology', visitDate: '2026-11-26',
    test: 'ECG review', testDate: '2026-11-26', followUpDate: '2026-12-26',
    notes: 'Keep previous medical reports organised and bring them to the next review.',
    transcript: 'Appa met Dr. Arun on 26 November 2026 for another heart check-up. The doctor reviewed his latest ECG report and previous consultation notes. No new concerns were documented during this visit. He was asked to keep his medical reports organised and return for another follow-up on 26 December 2026.',
    createdAt: '2026-11-26', status: 'saved', sampleData: true,
  },
]

const SAMPLE_REMINDERS = [
  { id: 'sample-reminder-amma-2026-12-10', profileId: 'amma', title: 'Follow-up with Dr. Priya', date: '2026-12-10', kind: 'Follow-up reminder', done: false, sourceVisitId: 'sample-amma-2026-11-27', sampleData: true },
  { id: 'sample-reminder-appa-2026-12-25', profileId: 'appa', title: 'Follow-up with Dr. Arun', date: '2026-12-25', kind: 'Follow-up reminder', done: false, sourceVisitId: 'sample-appa-2026-11-26', sampleData: true },
]

export function createInitialData() {
  return {
    profiles: SAMPLE_PROFILES.map(profile => ({ ...profile, healthConditions: [...profile.healthConditions], foodAllergies: [...profile.foodAllergies], vaccinations: [] })),
    visits: SAMPLE_VISITS.map(visit => ({ ...visit })),
    reminders: SAMPLE_REMINDERS.map(reminder => ({ ...reminder })),
    reports: [], conversations: [], doctorNotes: [], demoMode: true,
    sampleHistoryVersion: SAMPLE_HISTORY_VERSION,
  }
}

function profileMatchesSeed(profile, seedId) {
  if (profile.id === seedId) return true
  const relation = String(profile.relation || '').toLowerCase()
  return seedId === 'amma' ? ['mother', 'mom', 'mum'].includes(relation) : ['father', 'dad', 'papa'].includes(relation)
}

function sampleVisitAlreadyExists(visits, sample) {
  return visits.some(item => item.id === sample.id || (
    item.profileId === sample.profileId && item.visitDate === sample.visitDate &&
    String(item.doctor || '').trim().toLowerCase() === String(sample.doctor || '').trim().toLowerCase()
  ))
}

// Additive migration: restores the supplied fictional family history into older
// demo accounts without deleting or replacing records a user has already saved.
export function mergeSampleHistory(existing, fallback = createInitialData(), options = {}) {
  const data = normaliseDataShape(existing || {}, fallback)
  if (!options.force && Number(data.sampleHistoryVersion || 0) >= SAMPLE_HISTORY_VERSION) return data
  let profiles = [...data.profiles]
  if (options.addMissingProfiles) {
    for (const seed of SAMPLE_PROFILES) {
      if (!profiles.some(profile => profileMatchesSeed(profile, seed.id))) profiles.push({ ...seed, healthConditions: [...seed.healthConditions], aliases: [...seed.aliases], foodAllergies: [], vaccinations: [] })
    }
  }
  const profileIdMap = {}
  for (const seed of SAMPLE_PROFILES) {
    const matched = profiles.find(profile => profileMatchesSeed(profile, seed.id))
    if (matched) profileIdMap[seed.id] = matched.id
  }
  const next = {
    ...data,
    profiles: profiles.map(profile => {
      const seed = SAMPLE_PROFILES.find(item => profileMatchesSeed(profile, item.id))
      if (!seed) return profile
      const existingConditions = (profile.healthConditions || []).filter(value => value !== 'none')
      return {
        ...profile,
        aliases: [...new Set([...(profile.aliases || []), ...seed.aliases])],
        healthConditions: [...new Set([...existingConditions, ...seed.healthConditions])],
      }
    }),
  }
  const seededVisits = SAMPLE_VISITS
    .filter(item => profileIdMap[item.profileId])
    .map(item => ({ ...item, profileId: profileIdMap[item.profileId] }))
  const seededReminders = SAMPLE_REMINDERS
    .filter(item => profileIdMap[item.profileId])
    .map(item => ({ ...item, profileId: profileIdMap[item.profileId] }))
  next.visits = [...next.visits, ...seededVisits.filter(item => !sampleVisitAlreadyExists(next.visits, item))]
  next.reminders = [...next.reminders, ...seededReminders.filter(item => !next.reminders.some(saved => saved.id === item.id || (saved.profileId === item.profileId && saved.date === item.date && saved.title === item.title)))]
  next.sampleHistoryVersion = SAMPLE_HISTORY_VERSION
  return next
}

export function restoreSampleHistory(existing, fallback = createInitialData()) {
  return mergeSampleHistory({ ...existing, sampleHistoryVersion: 0 }, fallback, { force: true, addMissingProfiles: true })
}

function normalizeSavedProfile(profile) {
  const relation = profile.relation || 'Family member'
  const relationAliases = relation === 'Mother' ? ['amma', 'mother', 'mom', 'mum']
    : relation === 'Father' ? ['appa', 'father', 'dad', 'papa'] : []
  return {
    ...profile, relation,
    aliases: Array.isArray(profile.aliases) && profile.aliases.length ? profile.aliases : relationAliases,
    healthConditions: Array.isArray(profile.healthConditions) ? profile.healthConditions : [],
    foodAllergies: Array.isArray(profile.foodAllergies) ? profile.foodAllergies : [],
    otherFoodAllergy: profile.otherFoodAllergy || '',
    vaccinations: Array.isArray(profile.vaccinations) ? profile.vaccinations : [],
    bloodGroup: profile.bloodGroup || '',
    otherCondition: profile.otherCondition || '', gender: profile.gender || '',
    weightKg: profile.weightKg ?? '', weightCheckedAt: profile.weightCheckedAt || '',
  }
}

export function normaliseDataShape(parsed, fallback) {
  return {
    ...fallback, ...parsed,
    profiles: (parsed.profiles || fallback.profiles).map(normalizeSavedProfile),
    visits: Array.isArray(parsed.visits) ? parsed.visits : [],
    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    doctorNotes: Array.isArray(parsed.doctorNotes) ? parsed.doctorNotes : [],
    conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
    // Do not inherit the fallback's latest seed version for older saved data;
    // that would skip the additive migration and leave old accounts unseeded.
    sampleHistoryVersion: Number(parsed.sampleHistoryVersion || 0),
  }
}


export function loadData(fallback) {
  const isDemoScope =
    activeStorageScope === 'demo' ||
    activeStorageScope.startsWith('demo-')

  try {
    const saved = localStorage.getItem(getStorageKey())

    if (!saved) {
      const legacy = isDemoScope
        ? localStorage.getItem(STORAGE_PREFIX)
        : null

      if (legacy) {
        const migrated = mergeSampleHistory(
          JSON.parse(legacy),
          createInitialData(),
          { force: true, addMissingProfiles: true }
        )

        localStorage.setItem(
          getStorageKey(),
          JSON.stringify(migrated)
        )

        localStorage.removeItem(STORAGE_PREFIX)
        return migrated
      }

      if (isDemoScope) {
        const demoData = mergeSampleHistory(
          fallback,
          createInitialData(),
          { force: true, addMissingProfiles: true }
        )

        return demoData
      }

      return normaliseDataShape(fallback, fallback)
    }

    const parsed = JSON.parse(saved)

    // Normal email and Google accounts load only their own data.
    if (!isDemoScope) {
      return normaliseDataShape(parsed, fallback)
    }

    // Demo accounts receive the fictional sample history.
    const migrated = mergeSampleHistory(
      parsed,
      createInitialData(),
      { force: true, addMissingProfiles: true }
    )

    localStorage.setItem(
      getStorageKey(),
      JSON.stringify(migrated)
    )

    return migrated

  } catch (error) {
    console.error('Could not read local HealthOS data:', error)

    return isDemoScope
      ? createInitialData()
      : normaliseDataShape(fallback, fallback)
  }
}


export function saveData(data) {
  try { localStorage.setItem(getStorageKey(), JSON.stringify(data)); return true }
  catch (error) { console.error('Could not save local HealthOS data:', error); return false }
}

export function clearData() { localStorage.removeItem(getStorageKey()) }
