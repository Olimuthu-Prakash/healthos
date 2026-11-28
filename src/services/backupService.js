import { validateBackupData } from './profileService'

export function createBackupEnvelope(data, ownerEmail = '') {
  return {
    app: 'HealthOS',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    ownerEmail,
    data,
  }
}

export function parseBackupText(text) {
  let value
  try { value = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (!validateBackupData(value)) throw new Error('This is not a valid HealthOS backup file.')
  const data = value.data
  return {
    profiles: data.profiles,
    visits: data.visits,
    reminders: data.reminders,
    reports: data.reports,
    conversations: Array.isArray(data.conversations) ? data.conversations : [],
    doctorNotes: Array.isArray(data.doctorNotes) ? data.doctorNotes : [],
    demoMode: Boolean(data.demoMode),
  }
}
