import assert from 'node:assert/strict'
import { createInitialData, mergeSampleHistory, restoreSampleHistory } from '../src/services/storageService.js'
import { detectConditionsFromText } from '../src/services/profileService.js'

const initial = createInitialData()
assert.equal(initial.profiles.length, 2, 'Expected Amma and Appa sample profiles')
assert.equal(initial.visits.length, 14, 'Expected all 14 user-provided sample visits')
assert.equal(initial.profiles.find(p => p.id === 'amma').healthConditions.length, 5)
assert.equal(initial.profiles.find(p => p.id === 'appa').healthConditions.length, 4)

const expected = [
  ['sample-amma-2026-10-03', 'amma', '2026-10-03', '2026-10-17'],
  ['sample-amma-2026-10-05', 'amma', '2026-10-05', '2026-10-19'],
  ['sample-amma-2026-10-12', 'amma', '2026-10-12', '2026-10-26'],
  ['sample-amma-2026-10-19', 'amma', '2026-10-19', '2026-11-02'],
  ['sample-amma-2026-11-02', 'amma', '2026-11-02', '2026-11-16'],
  ['sample-amma-2026-11-03', 'amma', '2026-11-03', '2026-11-17'],
  ['sample-amma-2026-11-27', 'amma', '2026-11-27', '2026-12-11'],
  ['sample-appa-2026-10-06', 'appa', '2026-10-06', '2026-10-20'],
  ['sample-appa-2026-10-07', 'appa', '2026-10-07', '2026-10-21'],
  ['sample-appa-2026-10-15', 'appa', '2026-10-15', '2026-10-29'],
  ['sample-appa-2026-10-21', 'appa', '2026-10-21', '2026-11-04'],
  ['sample-appa-2026-11-04', 'appa', '2026-11-04', '2026-11-25'],
  ['sample-appa-2026-11-08', 'appa', '2026-11-08', '2026-11-22'],
  ['sample-appa-2026-11-26', 'appa', '2026-11-26', '2026-12-26'],
]
for (const [id, profileId, visitDate, followUpDate] of expected) {
  const item = initial.visits.find(visit => visit.id === id)
  assert.ok(item, `Missing sample visit ${id}`)
  assert.equal(item.profileId, profileId)
  assert.equal(item.visitDate, visitDate)
  assert.equal(item.followUpDate, followUpDate)
  assert.equal(item.testDate, visitDate, `${id}: unspecified test date must default to visit date`)
  assert.equal(item.sampleData, true)
}
assert.equal(initial.visits.find(v => v.id === 'sample-appa-2026-10-06').specialization, 'Ophthalmology')
assert.equal(initial.visits.find(v => v.id === 'sample-appa-2026-10-07').specialization, 'Cardiology')
assert.equal(initial.visits.find(v => v.id === 'sample-appa-2026-10-15').specialization, 'Orthopaedics')
assert.equal(initial.visits.find(v => v.id === 'sample-appa-2026-11-08').specialization, 'ENT')
assert.equal(initial.visits.find(v => v.id === 'sample-amma-2026-10-12').specialization, 'Orthopaedics')

const legacy = {
  profiles: [
    { id: 'mother-old', name: 'Lakshmi', relation: 'Mother', healthConditions: ['diabetes'], aliases: ['amma'] },
    { id: 'father-old', name: 'Ramesh', relation: 'Father', healthConditions: ['heart_condition'], aliases: ['appa'] },
  ],
  visits: [{ id: 'my-existing-visit', profileId: 'mother-old', doctor: 'Dr. Existing', visitDate: '2026-09-01' }],
  reminders: [], reports: [], conversations: [], doctorNotes: [],
}
const migrated = mergeSampleHistory(legacy, initial)
assert.equal(migrated.visits.length, 15, 'Migration must preserve old records and add 14 sample visits')
assert.ok(migrated.visits.some(item => item.id === 'my-existing-visit'), 'Existing user visit must not be deleted')
assert.equal(migrated.visits.find(item => item.id === 'sample-amma-2026-10-03').profileId, 'mother-old')
assert.equal(migrated.visits.find(item => item.id === 'sample-appa-2026-10-06').profileId, 'father-old')
assert.ok(migrated.profiles.find(p => p.id === 'mother-old').healthConditions.includes('thyroid_condition'))
assert.ok(migrated.profiles.find(p => p.id === 'mother-old').healthConditions.includes('anemia'))
assert.ok(migrated.profiles.find(p => p.id === 'mother-old').healthConditions.includes('knee_pain'))
assert.ok(migrated.profiles.find(p => p.id === 'father-old').healthConditions.includes('cataract'))
assert.ok(migrated.profiles.find(p => p.id === 'father-old').healthConditions.includes('lower_back_pain'))
assert.ok(migrated.profiles.find(p => p.id === 'father-old').healthConditions.includes('hearing_difficulty'))
const migratedAgain = mergeSampleHistory(migrated, initial)
assert.equal(migratedAgain.visits.length, migrated.visits.length, 'Migration must be idempotent')

const restoredEmpty = restoreSampleHistory({ profiles: [], visits: [], reminders: [], reports: [] }, initial)
assert.equal(restoredEmpty.profiles.length, 2, 'Restore sample history should be able to recreate demo profiles')
assert.equal(restoredEmpty.visits.length, 14)

const detected = detectConditionsFromText('Persistent knee pain and lower back pain, with difficulty hearing conversations clearly.')
assert.deepEqual(detected.sort(), ['hearing_difficulty', 'knee_pain', 'lower_back_pain'].sort())

console.log('Seed-history tests passed: 14 exact visits, checkbox conditions, test-date defaults, additive migration, and restore flow.')
