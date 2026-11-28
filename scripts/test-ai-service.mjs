import assert from 'node:assert/strict'
import { answerFromMemory, findMentionedProfile, interpretMessage } from '../src/services/aiService.js'

const profiles = [
  { id: 'amma', name: 'Amma' },
  { id: 'appa', name: 'Appa' },
]

const sample = 'i saw Dr sharmula today blood sugar test this Monday and come back in two weeks'
const result = interpretMessage(sample, profiles, 'amma')

assert.equal(result.intent, 'LOG_VISIT')
assert.equal(result.profileId, 'amma')
assert.equal(result.doctor, 'Dr. Sharmula')
assert.equal(result.test, 'Blood sugar')
assert.ok(result.testDate, 'Expected “this Monday” to produce a test date')
assert.ok(result.followUpDate, 'Expected “two weeks” to produce a follow-up date')
assert.match(result.instructions, /Blood sugar test this Monday/i)
assert.match(result.instructions, /come back in two weeks/i)

const lowerCaseDoctor = interpretMessage(
  'I saw dr rao today. Doctor asked me to avoid sweets and return next Monday.',
  profiles,
  'amma',
)
assert.equal(lowerCaseDoctor.doctor, 'Dr. Rao')
assert.match(lowerCaseDoctor.instructions, /avoid sweets/i)
assert.match(lowerCaseDoctor.instructions, /return next Monday/i)

console.log('HealthOS visit extraction tests passed.')
console.log(JSON.stringify({
  doctor: result.doctor,
  visitDate: result.visitDate,
  test: result.test,
  testDate: result.testDate,
  followUpDate: result.followUpDate,
  instructions: result.instructions,
}, null, 2))


// Family-name recognition must work even when a profile is renamed.
const renamedMother = { id: 'mother-1', name: 'Lakshmi', relation: 'Mother' }
assert.equal(findMentionedProfile("When is Amma's next follow-up?", [renamedMother])?.id, 'mother-1')
assert.equal(findMentionedProfile('When is ama next follow up?', [renamedMother])?.id, 'mother-1')

assert.equal(findMentionedProfile("When is I'm a next follow-up?", [renamedMother])?.id, 'mother-1')
const noConditionsAnswer = answerFromMemory('Does Amma have heart issues?', {
  ...profiles[0], healthConditions: ['none']
}, [])
assert.match(noConditionsAnswer.text, /No known conditions/)
assert.equal(findMentionedProfile('When is Appa next follow-up?', profiles)?.id, 'appa')

const ammaQuestion = interpretMessage("When is Amma's next follow-up?", profiles, 'appa')
assert.equal(ammaQuestion.intent, 'ASK_QUESTION')
assert.equal(ammaQuestion.profileId, 'amma')

const healthQuestion = interpretMessage('Does Amma have sugar or BP?', profiles, 'appa')
assert.equal(healthQuestion.intent, 'ASK_QUESTION')
assert.equal(healthQuestion.profileId, 'amma')
const healthAnswer = answerFromMemory('Does Amma have sugar or BP?', {
  ...profiles[0], healthConditions: ['diabetes', 'high_blood_pressure']
}, [])
assert.match(healthAnswer.text, /Diabetes \(sugar\)/)
assert.match(healthAnswer.text, /High blood pressure \(BP\)/)

console.log('Family alias, renamed-profile, and health-condition tests passed.')


// Speech recognition must preserve earlier segments when the browser emits
// multiple result events. This guards against dropping “Amma” from a question.
const { collectSpeechTranscript, normalizeRecognizedFamilyNames } = await import('../src/services/voiceService.js')
const partialOne = collectSpeechTranscript([
  { 0: { transcript: 'When is' }, isFinal: true, length: 1 },
], [])
const partialTwo = collectSpeechTranscript([
  { 0: { transcript: 'When is' }, isFinal: true, length: 1 },
  { 0: { transcript: "I'm a" }, isFinal: true, length: 1 },
  { 0: { transcript: 'next follow up' }, isFinal: false, length: 1 },
], partialOne.segments)
assert.equal(partialTwo.transcript, 'When is Amma next follow up')
assert.equal(normalizeRecognizedFamilyNames('When is I am a next follow up?'), 'When is Amma next follow up?')

// The page language selector exposes all six requested Indian language locales.
const { supportedLanguages } = await import('../src/services/i18n.js')
assert.deepEqual(supportedLanguages.map(item => item.code), ['en-IN', 'ta-IN', 'ml-IN', 'hi-IN', 'kn-IN', 'te-IN'])

// Mother aliases are accepted in all six languages, including regional scripts.
const localizedMotherProfile = { id: 'mother-1', name: 'Lakshmi', relation: 'Mother' }
const localizedQuestions = [
  'When is Amma next follow up?',
  'அம்மாவின் அடுத்த மறுசந்திப்பு எப்போது?',
  'അമ്മയുടെ അടുത്ത ഫോളോ അപ്പ് എപ്പോൾ?',
  'अम्मा का अगला फ़ॉलोअप कब है?',
  'ಅಮ್ಮನ ಮುಂದಿನ ಫಾಲೋ ಅಪ್ ಯಾವಾಗ?',
  'అమ్మకు తదుపరి ఫాలో అప్ ఎప్పుడు?',
]
for (const question of localizedQuestions) {
  assert.equal(interpretMessage(question, [localizedMotherProfile], 'appa').profileId, 'mother-1', `Wrong profile for: ${question}`)
  assert.equal(interpretMessage(question, [localizedMotherProfile], 'appa').intent, 'ASK_QUESTION', `Wrong intent for: ${question}`)
}
console.log('Voice transcript continuity and six-language profile recognition tests passed.')

// Localized follow-up questions must return the matching saved family record.
const localizedVisits = [{
  id: 'localized-followup', profileId: 'mother-1', visitDate: '2026-11-20',
  doctor: 'Dr. Rao', followUpDate: '2099-12-05', test: '', testDate: '',
}]
for (const question of localizedQuestions) {
  const localizedResult = answerFromMemory(question, localizedMotherProfile, localizedVisits)
  assert.equal(localizedResult?.record?.id, 'localized-followup', `Memory lookup failed for: ${question}`)
}

const { localizeAssistantText } = await import('../src/services/i18n.js')
const englishFollowup = "From Dr. Rao's visit on 20 November 2026, the next follow-up is 5 December 2026."
for (const locale of ['ta-IN', 'ml-IN', 'hi-IN', 'kn-IN', 'te-IN']) {
  const localized = localizeAssistantText(englishFollowup, locale)
  assert.notEqual(localized, englishFollowup, `Follow-up response was not translated for ${locale}`)
}
console.log('Localized health-memory answer tests passed.')
const { translateStaticText: translateUiText } = await import('../src/services/i18n.js')
for (const locale of ['ta-IN', 'ml-IN', 'hi-IN', 'kn-IN', 'te-IN']) {
  assert.notEqual(translateUiText('Overview', locale), 'Overview', `Overview UI label was not localized for ${locale}`)
  assert.notEqual(translateUiText('Add family member', locale), 'Add family member', `Profile action was not localized for ${locale}`)
}
console.log('Six-language interface label tests passed.')
assert.equal(interpretMessage('When is next follow up?', profiles, 'amma').profileId, 'amma')
assert.equal(interpretMessage('When is next follow up?', profiles, 'amma').intent, 'ASK_QUESTION')
console.log('Selected-profile fallback test passed when speech recognition omits the family name.')


// Robust family-name recovery for common English/Tanglish speech-to-text variants.
for (const spokenText of [
  "When is Amma's next follow-up?",
  "When is ama's next follow-up?",
  'When is aama next follow up?',
  "When is I'm a next follow up?",
  'When is I am a next follow up?',
  'When is am ma next follow up?',
  'When is my mother next follow up?',
]) {
  assert.equal(findMentionedProfile(spokenText, [renamedMother])?.id, 'mother-1', `Amma alias failed for: ${spokenText}`)
}
assert.equal(normalizeRecognizedFamilyNames("I'm a student"), "I'm a student", 'Do not rewrite ordinary speech')

// If speech-to-text drops the family name completely, the visible Ask About
// profile context remains the deterministic fallback instead of losing the query.
const fallbackQuestion = interpretMessage('When is next follow up?', [renamedMother, { id: 'father-1', name: 'Ravi', relation: 'Father' }], 'mother-1')
assert.equal(fallbackQuestion.intent, 'ASK_QUESTION')
assert.equal(fallbackQuestion.profileId, 'mother-1')
assert.equal(fallbackQuestion.profileWasMentioned, false)
console.log('Expanded Amma speech-variant and selected-profile context tests passed.')


// Full regression coverage for every historical visit example used in the demo.
// The visit date must come from the visit sentence; the follow-up date must
// come from its own appointment/return instruction.
const datedDemoProfiles = [
  { id: 'mother-1', name: 'Lakshmi', relation: 'Mother' },
  { id: 'father-1', name: 'Karthick', relation: 'Father' },
]
const datedVisitCases = [
  {
    label: 'Amma 5 October visit, two-week return',
    text: 'Amma visited Dr. Priya on 5 October 2026 for her routine diabetes and blood pressure check-up. The doctor reviewed her fasting blood sugar report, which showed 96 mg/dL, with a reference range of 70–99 mg/dL. Her blood pressure reading was 126/80 mmHg. The doctor documented no immediate concerns and asked her to return after two weeks for another review.',
    profile: 'mother-1', visit: '2026-10-05', followUp: '2026-10-19',
  },
  {
    label: 'Amma 19 October visit, explicit 2 November appointment',
    text: 'Amma met Dr. Priya on 19 October 2026. She took an HbA1c test, which showed 6.7%. The doctor reviewed the report along with her previous blood pressure records. She asked Amma to bring her next blood sugar report during the following appointment. The next visit was scheduled for 2 November 2026.',
    profile: 'mother-1', visit: '2026-10-19', followUp: '2026-11-02',
  },
  {
    label: 'Amma 2 November visit, two-week return',
    text: 'Amma visited Dr. Priya on 2 November 2026 for her follow-up. Her fasting blood sugar reading was 98 mg/dL and her blood pressure was 124/78 mmHg. The doctor reviewed both readings and documented that there were no immediate concerns during the visit. Amma was asked to return after two weeks for another check-up.',
    profile: 'mother-1', visit: '2026-11-02', followUp: '2026-11-16',
  },
  {
    label: 'Amma 27 November visit, explicit 11 December follow-up',
    text: 'Amma met Dr. Priya on 27 November 2026 for her diabetes and BP review. Her fasting blood sugar report showed 95 mg/dL, with a reference range of 70–99 mg/dL. Her blood pressure was recorded as 128/82 mmHg. The doctor reviewed the reports and advised her to bring the next blood sugar report. Her next follow-up was scheduled for 11 December 2026.',
    profile: 'mother-1', visit: '2026-11-27', followUp: '2026-12-11',
  },
  {
    label: 'Appa 7 October visit, explicit 21 October appointment',
    text: 'Appa visited Dr. Arun, a cardiologist, on 7 October 2026 for a routine heart check-up. The doctor reviewed his ECG report and previous medical records. No new concerns were documented during this visit. Appa was asked to bring his previous heart-related reports for the next appointment, scheduled for 21 October 2026.',
    profile: 'father-1', visit: '2026-10-07', followUp: '2026-10-21',
  },
  {
    label: 'Appa 21 October visit, next cardiology review 4 November',
    text: 'Appa met Dr. Arun on 21 October 2026. The doctor reviewed his previous ECG and echocardiogram reports and recorded the observations in his medical history. No new concerns were reported during the consultation. The next cardiology review was scheduled for 4 November 2026.',
    profile: 'father-1', visit: '2026-10-21', followUp: '2026-11-04',
  },
  {
    label: 'Appa 4 November visit, three-week return',
    text: 'Appa visited Dr. Arun on 4 November 2026 for his scheduled follow-up. His ECG report was reviewed, and his blood pressure was recorded as 122/80 mmHg. The doctor documented no new concerns during the consultation. Appa was asked to return after three weeks with his previous medical reports.',
    profile: 'father-1', visit: '2026-11-04', followUp: '2026-11-25',
  },
  {
    label: 'Appa 26 November visit, explicit 26 December appointment',
    text: 'Appa met Dr. Arun on 26 November 2026 for another heart check-up. The doctor reviewed his latest ECG report and previous consultation notes. No new concerns were documented during this visit. He was asked to keep his medical reports organised and return for another follow-up on 26 December 2026.',
    profile: 'father-1', visit: '2026-11-26', followUp: '2026-12-26',
  },
]
for (const item of datedVisitCases) {
  const parsed = interpretMessage(item.text, datedDemoProfiles, item.profile)
  assert.equal(parsed.intent, 'LOG_VISIT', `${item.label}: wrong intent`)
  assert.equal(parsed.profileId, item.profile, `${item.label}: wrong profile`)
  assert.equal(parsed.visitDate, item.visit, `${item.label}: wrong visit date; got ${parsed.visitDate}`)
  assert.equal(parsed.followUpDate, item.followUp, `${item.label}: wrong follow-up date; got ${parsed.followUpDate}`)
}
console.log(`All ${datedVisitCases.length} historical visit/follow-up date cases passed.`)

// A scheduled test date and next appointment date must stay separate.
const separateTestAndFollowUp = interpretMessage(
  'I saw Dr. Sharmula today. Blood sugar test on 30 November 2026 and come back on 12 December 2026.',
  datedDemoProfiles,
  'mother-1',
)
assert.equal(separateTestAndFollowUp.visitDate, new Date().toISOString().slice(0, 10))
assert.equal(separateTestAndFollowUp.testDate, '2026-11-30')
assert.equal(separateTestAndFollowUp.followUpDate, '2026-12-12')

// If the visit date is not stated or understood, leave it blank instead of
// silently assigning the current date.
const missingVisitDate = interpretMessage(
  'I visited Dr. Rao and discussed my blood sugar report. The next appointment is on 12 December 2026.',
  datedDemoProfiles,
  'mother-1',
)
assert.equal(missingVisitDate.visitDate, '')
assert.equal(missingVisitDate.followUpDate, '2026-12-12')
console.log('Test-date/follow-up separation and missing-visit-date safeguards passed.')


// New feature regressions: test-date default, explicit follow-up cues,
// doctor specialisation extraction, and no false BP-to-blood-test detection.
const dateDefaultVisit = interpretMessage(
  'Appa visited Dr. Suresh, an ophthalmologist, on 6 October 2026 because of blurred vision. The doctor conducted an eye examination and asked him to bring his previous eye records for the next consultation on 20 October 2026.',
  datedDemoProfiles,
  'father-1',
)
assert.equal(dateDefaultVisit.visitDate, '2026-10-06')
assert.equal(dateDefaultVisit.followUpDate, '2026-10-20')
assert.equal(dateDefaultVisit.doctor, 'Dr. Suresh')
assert.equal(dateDefaultVisit.specialization, 'Ophthalmology')
assert.equal(dateDefaultVisit.test, 'Eye examination')
assert.equal(dateDefaultVisit.testDate, '2026-10-06', 'Unspecified test date defaults to the visit date when a test is detected')

const cardiologyReviewVisit = interpretMessage(
  'Appa met Dr. Arun, a cardiologist, on 7 October 2026. The doctor reviewed his ECG report and scheduled the next appointment for 21 October 2026.',
  datedDemoProfiles,
  'father-1',
)
assert.equal(cardiologyReviewVisit.visitDate, '2026-10-07')
assert.equal(cardiologyReviewVisit.followUpDate, '2026-10-21')
assert.equal(cardiologyReviewVisit.specialization, 'Cardiology')
assert.equal(cardiologyReviewVisit.testDate, '2026-10-07')

const noTestForBpVisit = interpretMessage(
  'Amma visited Dr. Priya, a general physician, on 5 October 2026 for a blood pressure check-up. Her reading was recorded and the next visit is on 19 October 2026.',
  datedDemoProfiles,
  'mother-1',
)
assert.equal(noTestForBpVisit.test, '', 'A blood-pressure mention alone must not create a blood test')
assert.equal(noTestForBpVisit.followUpDate, '2026-10-19')

console.log('Test-date default, explicit follow-up, specialisation and BP classification tests passed.')

// Specialist-navigation suggestions are broad care-routing hints, not diagnosis.
const { getSpecialistSuggestions } = await import('../src/services/specialistService.js')
assert.equal(getSpecialistSuggestions('blurred vision').some(item => item.title === 'Ophthalmologist'), true)
assert.equal(getSpecialistSuggestions('persistent chest discomfort').some(item => item.title === 'Cardiologist'), true)
assert.equal(getSpecialistSuggestions('knee pain').some(item => item.title === 'Orthopaedic specialist'), true)
assert.deepEqual(getSpecialistSuggestions(''), [])
console.log('Specialist suggestion guide tests passed.')


// Extended profile, backup and specialist tests.
const { getSpecialistSuggestions: suggestSpecialist } = await import('../src/services/specialistService.js')
assert.equal(suggestSpecialist('neck shoulder and another pain').some(item => item.title === 'Orthopaedic specialist'), true)
assert.equal(suggestSpecialist('pain in neck and shoulder area').some(item => item.title === 'Orthopaedic specialist'), true)
assert.equal(suggestSpecialist('tingling and numbness in my arm').some(item => item.title === 'Neurologist'), true)
const { detectConditionsFromText, createQuickSummary, validateBackupData } = await import('../src/services/profileService.js')
assert.deepEqual(detectConditionsFromText('The doctor noted diabetes, high BP and a cataract history.'), ['diabetes', 'high_blood_pressure', 'cataract'])
assert.deepEqual(detectConditionsFromText('The doctor noted diabetes, but the patient has no heart disease and does not have asthma.'), ['diabetes'])
assert.deepEqual(detectConditionsFromText('No diabetes, no high BP, and no history of cataract.'), [])
const summary = createQuickSummary({ id: 'm1', name: 'Lakshmi', relation: 'Mother', age: 60, bloodGroup: 'O+', foodAllergies: ['peanuts'], healthConditions: ['diabetes'], vaccinations: [{ name: 'Influenza', lastDoseDate: '2026-01-01', nextBoosterDate: '2027-01-01' }] }, [], [], [{ profileId: 'm1', text: 'Ask about shoulder pain.' }])
assert.match(summary, /Blood group: O\+/)
assert.match(summary, /Food allergies: Peanuts/)
assert.match(summary, /Influenza/)
assert.match(summary, /shoulder pain/i)
assert.equal(validateBackupData({ data: { profiles: [], visits: [], reminders: [], reports: [] } }), true)
assert.equal(validateBackupData({ data: { profiles: {}, visits: [], reminders: [], reports: [] } }), false)
console.log('Family profile, allergy, vaccination, quick summary, backup and multi-area pain specialist tests passed.')
