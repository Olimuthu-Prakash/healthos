import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, Bell, CalendarDays, Check, CheckCircle2,
  ChevronDown, CircleHelp, ClipboardList, Clock3, FileHeart, FileText, Heart,
  HeartPulse, Home, Languages, ListChecks, Mic, MicOff, MoreHorizontal, Plus,
  Search, Settings, ShieldCheck, Sparkles, Stethoscope, Trash2, Upload,
  Volume2, X, MessageCircle, UserRound, Users, RotateCcw, Pencil, Play,
  Download, UploadCloud, Droplet, Syringe, NotebookPen, LogOut, UserCircle2, VolumeX,
} from 'lucide-react'
import { answerFromMemory, interpretMessage } from './services/aiService'
import { addDays, dateOnly, daysUntil, formatDate, formatShortDate, getDateLocale, setDateLocale } from './services/dateService'
import { clearData, createInitialData, loadData, saveData, setStorageScope, restoreSampleHistory } from './services/storageService'
import { listen, speak, stopSpeaking, insertTranscriptAtSelection } from './services/voiceService'
import { localizeAssistantText, observeTranslations, supportedLanguages } from './services/i18n'
import { getSpecialistSuggestions } from './services/specialistService'
import { FOOD_ALLERGY_OPTIONS, VACCINE_PRESETS, createQuickSummary, detectConditionsFromText, normaliseVaccinations } from './services/profileService'
import { createBackupEnvelope, parseBackupText } from './services/backupService'
import { clearStoredAuthSession, getStoredAuthSession, isSupabaseConfigured, signInWithEmail, signOut, signUpWithEmail, startOAuth, consumeOAuthCallback, refreshAuthSession } from './services/authService'
import { loadCloudData, saveCloudData } from './services/cloudDataService'

const languages = supportedLanguages

const emptyData = { profiles: [], visits: [], reminders: [], reports: [], conversations: [], demoMode: false }

function IconButton({ children, onClick, label, className = '', disabled = false }) {
  return <button type="button" className={`icon-button ${className}`} onClick={onClick} aria-label={label} title={label} disabled={disabled}>{children}</button>
}

function VoiceTextField({
  value = '', onChange, language = 'en-IN', placeholder = '', multiline = false,
  rows = 3, className = '', inputClassName = '', id, ariaLabel, type = 'text',
  disabled = false, required = false, maxLength, autoFocus = false, autoComplete,
}) {
  const fieldRef = useRef(null)
  const recognitionRef = useRef(null)
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const valueRef = useRef(String(value ?? ''))
  const onChangeRef = useRef(onChange)

  useEffect(() => { valueRef.current = String(value ?? '') }, [value])
  useEffect(() => { onChangeRef.current = onChange }, [onChange])
  useEffect(() => () => recognitionRef.current?.stop?.(), [])

  function toggleVoice() {
    if (listening) {
      recognitionRef.current?.stop?.()
      setListening(false)
      return
    }
    setVoiceError('')
    const field = fieldRef.current
    const base = String(valueRef.current || '')
    const start = Number.isInteger(field?.selectionStart) ? field.selectionStart : base.length
    const end = Number.isInteger(field?.selectionEnd) ? field.selectionEnd : start
    const recognition = listen(
      language,
      transcript => {
        const spoken = String(transcript || '').trim()
        if (!spoken) return
        // Insert at the cursor (or append). Repeated interim speech events
        // rebuild from the original field snapshot, avoiding duplicate text.
        onChangeRef.current?.(insertTranscriptAtSelection(base, spoken, start, end))
      },
      message => setVoiceError(message),
      () => setListening(false),
    )
    recognitionRef.current = recognition
    setListening(Boolean(recognition))
    if (!recognition) setVoiceError(current => current || 'Voice input is unavailable. Please type instead.')
  }

  return <div className={`voice-field-control ${multiline ? 'voice-field-multiline' : ''} ${className}`}>
    {multiline ? (
      <textarea ref={fieldRef} id={id} rows={rows} value={value ?? ''} onChange={event => onChange?.(event.target.value)} placeholder={placeholder} aria-label={ariaLabel} disabled={disabled} required={required} maxLength={maxLength} autoFocus={autoFocus} autoComplete={autoComplete} className={inputClassName} />
    ) : (
      <input ref={fieldRef} id={id} type={type} value={value ?? ''} onChange={event => onChange?.(event.target.value)} placeholder={placeholder} aria-label={ariaLabel} disabled={disabled} required={required} maxLength={maxLength} autoFocus={autoFocus} autoComplete={autoComplete} className={inputClassName} />
    )}
    <button type="button" className={`voice-field-mic ${listening ? 'is-listening' : ''}`} onClick={toggleVoice} disabled={disabled} aria-label={listening ? 'Stop voice input' : 'Speak to fill this field'} aria-pressed={listening} title={listening ? 'Stop listening' : 'Speak to insert text at the cursor'}>
      {listening ? <MicOff size={16}/> : <Mic size={16}/>}
    </button>
    {(listening || voiceError) && <small className={`voice-field-status ${voiceError ? 'has-error' : ''}`} role="status">{voiceError || 'Listening… speak naturally. Tap the microphone to stop.'}</small>}
  </div>
}

function SectionHeading({ eyebrow, title, detail, action }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>
}

function Avatar({ profile, size = 'md' }) {
  const initials = profile.name === 'Amma' ? 'A' : profile.name === 'Appa' ? 'A' : profile.name.slice(0, 1).toUpperCase()
  return <div className={`avatar ${profile.color || 'green'} ${size}`}>{initials}</div>
}

function StatCard({ icon: Icon, label, value, note, tone = 'green' }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19} /></div><div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div></div>
}

function ReminderRow({ reminder, profile, onToggle, onDelete, onEdit }) {
  const due = daysUntil(reminder.date)
  const dueLabel = due < 0 ? `${Math.abs(due)} days overdue` : due === 0 ? 'Due today' : due === 1 ? 'Tomorrow' : `In ${due} days`
  return <div className={`reminder-row ${reminder.done ? 'is-done' : ''}`}>
    <button className={`check-circle ${reminder.done ? 'checked' : ''}`} onClick={() => onToggle(reminder.id)} aria-label={reminder.done ? 'Mark as pending' : 'Mark as completed'}>{reminder.done && <Check size={14} />}</button>
    <div className="reminder-copy"><strong>{reminder.title}</strong><span>{profile?.name || 'Family'} · {reminder.kind}</span></div>
    <div className="reminder-date"><strong>{formatShortDate(reminder.date)}</strong><span className={due <= 1 && !reminder.done ? 'due-soon' : ''}>{reminder.done ? 'Completed' : dueLabel}</span></div>
    <IconButton label="Edit reminder" onClick={() => onEdit?.(reminder)}><Pencil size={15} /></IconButton>
    <IconButton label="Delete reminder" onClick={() => onDelete(reminder.id)}><Trash2 size={15} /></IconButton>
  </div>
}

function VisitCard({ visit, profile, onEdit, onDelete, onOpen, onRead, isReading = false, compact = false }) {
  const open = () => onOpen?.(visit)
  return <article className={`visit-card ${compact ? 'compact' : ''} memory-card-clickable`} onClick={open} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open() } }} role="button" tabIndex={0} aria-label={`Open health memory for ${profile?.name || 'family'} on ${formatDate(visit.visitDate)}`}>
    <div className="visit-date"><span>{visit.visitDate ? new Date(`${visit.visitDate}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' }) : '—'}</span><strong>{visit.visitDate ? new Date(`${visit.visitDate}T12:00:00`).getDate() : '?'}</strong></div>
    <div className="visit-main"><div className="visit-topline"><div className="visit-doctor-line"><strong>{visit.doctor || 'Doctor visit'}</strong>{visit.specialization && <span className="visit-specialty">{visit.specialization}</span>}</div><span className="soft-tag">{profile?.name || 'Family'}</span>{visit.sampleData && <span className="soft-tag">Fictional sample</span>}</div>
      <p>{visit.test ? `${visit.test}${visit.testDate ? ` · ${formatDate(visit.testDate)}` : ''}` : (visit.notes || 'Visit details saved')}</p>
      {!compact && <div className="visit-meta"><span><CalendarDays size={13} /> Visit: {formatDate(visit.visitDate)}</span>{visit.followUpDate && <span><Bell size={13} /> Follow-up: {formatDate(visit.followUpDate)}</span>}</div>}
      {visit.transcript && !compact && <div className="visit-note"><strong>Original note</strong><br />{visit.transcript}</div>}
      {visit.notes && !compact && <div className="visit-note"><strong>Instructions</strong><br />{visit.notes}</div>}
    </div>
    <div className="visit-actions" onClick={event => event.stopPropagation()}><IconButton label={isReading ? 'Stop reading memory' : 'Read memory aloud'} onClick={() => onRead?.(visit)}>{isReading ? <VolumeX size={15}/> : <Volume2 size={15}/>}</IconButton><IconButton label="Edit all visit details" onClick={() => onEdit(visit)}><Pencil size={15} /></IconButton><IconButton label="Delete visit" onClick={() => onDelete(visit.id)}><Trash2 size={15} /></IconButton></div>
  </article>
}

function MessageBubble({ message, profileById, onOpenSource }) {
  return <div className={`message-row ${message.role}`}>
    {message.role === 'assistant' && <div className="assistant-avatar"><Sparkles size={15} /></div>}
    <div className="message-content">
      <div className="message-bubble">{message.text}
        {message.options && <div className="suggestion-buttons">{message.options.map(option => <button key={option} className="suggestion-chip" onClick={() => message.onChoose?.(option)}>{option}</button>)}</div>}
      </div>
      {message.source && <button className="source-link" onClick={() => onOpenSource(message.source.id)}><FileText size={13} /> Source: {profileById[message.source.profileId]?.name || 'Family'} · {formatDate(message.source.visitDate)} <ArrowRight size={12} /></button>}
      <span className="message-time">{message.role === 'assistant' ? 'HealthOS' : 'You'}</span>
    </div>
  </div>
}

const profileConditionLabels = {
  diabetes: 'Diabetes / sugar',
  high_blood_pressure: 'High BP',
  heart_condition: 'Heart condition',
  asthma: 'Asthma',
  thyroid_condition: 'Hypothyroidism / thyroid condition',
  kidney_condition: 'Kidney condition',
  migraine: 'Migraine',
  cataract: 'Cataract-related changes',
  anemia: 'Iron deficiency anaemia',
  arthritis: 'Arthritis',
  knee_pain: 'Knee pain (reported)',
  lower_back_pain: 'Lower back pain (reported)',
  hearing_difficulty: 'Hearing difficulty (reported)',
  other: 'Other condition',
  none: 'No known conditions',
}

function profileConditionSummary(profile) {
  const values = (profile.healthConditions || []).filter(value => value !== 'none').map(value => profileConditionLabels[value] || value)
  if ((profile.healthConditions || []).includes('none')) return 'No known conditions'
  if (profile.otherCondition) values.push(profile.otherCondition)
  const food = (profile.foodAllergies || []).filter(value => value !== 'none')
  if (food.length) values.push(`Food allergy: ${food.join(', ')}`)
  if (profile.bloodGroup) values.push(`Blood group ${profile.bloodGroup}`)
  return values.length ? values.join(' · ') : 'No conditions added'
}

function AuthGate({ onContinue, onDemo }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const configured = isSupabaseConfigured()
  async function submit(event) {
    event.preventDefault(); setError(''); setNotice('')
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setError('Enter a valid Gmail, Yahoo, Outlook or other email address.'); return }
    if (password.length < 8) { setError('Use a HealthOS password with at least 8 characters. Do not use your email-provider password.'); return }
    if (mode === 'signup' && !name.trim()) { setError('Enter your name to create your HealthOS account.'); return }
    if (!configured) { setError('Real account authentication is not configured. Use the local demo below, or configure Supabase using SUPABASE-SETUP.md.'); return }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const result = await signUpWithEmail({ name, email, password })
        if (result.needsEmailConfirmation) {
          setNotice('Account request received. Check your email inbox and confirm the address, then return here to log in.')
          setMode('login')
        } else if (result.session) onContinue(result.session)
      } else {
        const session = await signInWithEmail({ email, password })
        onContinue(session)
      }
    } catch (err) { setError(err.message || 'Authentication failed. Please try again.') }
    finally { setBusy(false) }
  }
  function oauth(provider) {
    setError(''); setNotice('')
    try { startOAuth(provider) } catch (err) { setError(err.message || 'External sign-in could not start.') }
  }
  return <main className="auth-screen"><div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/><section className="auth-card"><div className="auth-brand"><div className="brand-mark"><HeartPulse size={24}/></div><div><strong>health<span>OS</span></strong><small>YOUR FAMILY HEALTH MEMORY</small></div></div><div className="auth-eyebrow">A calmer way to care together</div><h1>{mode === 'login' ? 'Welcome back' : 'Create your HealthOS account'}</h1><p className="auth-subtitle">Keep your family's health information together, in one accessible place.</p><div className="auth-tabs"><button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); setNotice('') }}>Log in</button><button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); setNotice('') }}>Sign up</button></div><form className="auth-form" onSubmit={submit}>{mode === 'signup' && <label>Your name<VoiceTextField autoComplete="name" value={name} onChange={setName} language="en-IN" placeholder="Enter your name" /></label>}<label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@gmail.com / yahoo.com / outlook.com"/></label><label>HealthOS password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>{error && <div className="auth-error" role="alert">{error}</div>}{notice && <div className="auth-notice" role="status">{notice}</div>}<button className="button primary auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in to HealthOS' : 'Create account'} <ArrowRight size={16}/></button></form><p className="auth-provider-note">Use your existing Gmail, Yahoo or Outlook email address. Create a separate HealthOS password; never enter your email-provider password here. Yahoo addresses work with email/password verification.</p>{configured && <>
  <div className="auth-divider">
    <span>or continue with Google</span>
  </div>

  <div className="auth-oauth-row">
    <button
      className="google-demo-button"
      type="button"
      onClick={() => oauth('google')}
    >
      <span className="google-g">G</span> Google
    </button>
  </div>
</>}<div className="auth-disclaimer">{configured ? 'Secure email authentication is enabled. Family data is separated by authenticated account and synced to your configured private database.' : 'Local demo mode is available now. Configure Supabase to enable verified accounts and private cloud sync.'}</div><div className="auth-privacy"><ShieldCheck size={15}/> Family records are stored separately for each signed-in owner.</div><button
  className="demo-local-button"
  type="button"
  onClick={() => onDemo({
    name: name.trim() || email.trim().split('@')[0] || 'Demo owner',
    email: email.trim() || 'demo@healthos.local',
    provider: 'Local demo',
    demo: true
  })}
>
  Continue with Demo
</button></section><footer className="auth-footer">HealthOS · Your Health. Your Memory. Your Voice.</footer></main>
}
function App() {
  const [authSession, setAuthSession] = useState(() => getStoredAuthSession() || (() => { try { return JSON.parse(localStorage.getItem('healthos-demo-session') || 'null') } catch { return null } })())
  const [data, setData] = useState(() => {
    const session = getStoredAuthSession()
    let demo = null
    try { demo = JSON.parse(localStorage.getItem('healthos-demo-session') || 'null') } catch { demo = null }
    setStorageScope(session?.user?.id || (demo?.email ? `demo-${demo.email.toLowerCase()}` : 'demo'))
    return loadData(!session && demo?.demo ? createInitialData() : emptyData)
  })
  const [cloudReady, setCloudReady] = useState(() => !getStoredAuthSession()?.access_token)
  const [syncStatus, setSyncStatus] = useState('')
  const [visitEditor, setVisitEditor] = useState(null)
  const [reminderEditor, setReminderEditor] = useState(null)
  const [reportEditor, setReportEditor] = useState(null)
  const [openVisitMemory, setOpenVisitMemory] = useState(null)
  const [problemInput, setProblemInput] = useState('')
  const [specialistSuggestions, setSpecialistSuggestions] = useState([])
  const [activePage, setActivePage] = useState('home')
  const [selectedProfileId, setSelectedProfileId] = useState('amma')
  const [language, setLanguage] = useState(() => localStorage.getItem('healthos-language') || 'en-IN')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([{ id: 'welcome', role: 'assistant', text: 'Namaste! Tell me about a doctor visit, or ask me about your family’s saved health information.' }])
  const [pendingVisit, setPendingVisit] = useState(null)
  const [pendingReminder, setPendingReminder] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [toast, setToast] = useState('')
  const [recognizing, setRecognizing] = useState(false)
  const [reportFile, setReportFile] = useState(null)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [newReminder, setNewReminder] = useState({ profileId: 'amma', title: '', date: addDays(new Date(), 1), kind: 'Test' })
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [editingProfileId, setEditingProfileId] = useState(null)
  const [profileForm, setProfileForm] = useState({ name: '', relation: 'Family member', age: '', gender: '', weightKg: '', weightCheckedAt: dateOnly(), bloodGroup: '', foodAllergies: [], otherFoodAllergy: '', vaccinations: [], healthConditions: [], otherCondition: '' })
  const [doctorNoteDraft, setDoctorNoteDraft] = useState('')
  const [doctorNoteProfileId, setDoctorNoteProfileId] = useState('amma')
  const [editingDoctorNoteId, setEditingDoctorNoteId] = useState(null)
  const [summaryProfileId, setSummaryProfileId] = useState('amma')
  const [summaryText, setSummaryText] = useState('')
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [readingMemoryId, setReadingMemoryId] = useState(null)
  const [vaccinePreset, setVaccinePreset] = useState(VACCINE_PRESETS[0])
  const recognitionRef = useRef(null)
  const fileInputRef = useRef(null)
  const backupInputRef = useRef(null)

  useEffect(() => { if (cloudReady) saveData(data) }, [data, cloudReady])
  useEffect(() => {
    if (!authSession || authSession.demo || !authSession.access_token || !isSupabaseConfigured()) { setCloudReady(true); return undefined }
    let cancelled = false
    setCloudReady(false)
    setStorageScope(authSession.user.id)
    loadCloudData(authSession).then(remote => {
      if (cancelled) return
      if (remote) {
        const hydrated = {
          ...remote,
          doctorNotes: Array.isArray(remote.doctorNotes) ? remote.doctorNotes : []
  }
        saveData(hydrated)
      } else {
        const local = loadData(emptyData)
        setData(local)
        return saveCloudData(authSession, local)
      }
    }).catch(error => {
      if (!cancelled) setSyncStatus(`Cloud sync unavailable: ${error.message}`)
    }).finally(() => { if (!cancelled) setCloudReady(true) })
    return () => { cancelled = true }
  }, [authSession?.user?.id, authSession?.demo, authSession?.access_token])
  useEffect(() => {
    if (!cloudReady || !authSession?.access_token || authSession.demo || !isSupabaseConfigured()) return undefined
    const timer = window.setTimeout(async () => {
      try { await saveCloudData(authSession, data); setSyncStatus('Saved to your secure account') }
      catch (error) { setSyncStatus(`Cloud sync issue: ${error.message}`) }
    }, 900)
    return () => window.clearTimeout(timer)
  }, [data, authSession, cloudReady])
  useEffect(() => {
    localStorage.setItem('healthos-language', language)
    document.documentElement.lang = language
    setDateLocale(language)
    const root = document.querySelector('.app-shell')
    return observeTranslations(root, language)
  }, [language])
  useEffect(() => {
    let active = true
    consumeOAuthCallback().then(session => {
  if (active && session) completeAuth(session)
}).catch(error => {
  if (active) setToast(error.message || 'Could not complete external sign-in')
})
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!authSession || authSession.demo || !authSession.access_token || !authSession.refresh_token || !isSupabaseConfigured()) return undefined
    let cancelled = false
    const expiresAt = Number(authSession.expires_at || Date.now() + 3600_000)
    const delay = Math.max(0, expiresAt - Date.now() - 60_000)
    const timer = window.setTimeout(async () => {
      try {
        const refreshed = await refreshAuthSession(authSession)
        if (!cancelled) setAuthSession(refreshed)
      } catch (error) {
        if (!cancelled) {
          clearStoredAuthSession()
          setAuthSession(null)
          setData(emptyData)
          setToast('Your account session expired. Please log in again.')
        }
      }
    }, delay)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [authSession?.access_token, authSession?.refresh_token, authSession?.expires_at, authSession?.demo])
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])
  useEffect(() => () => recognitionRef.current?.stop?.(), [])
  useEffect(() => () => stopSpeaking(), [])

  const activeProfile = data.profiles.find(profile => profile.id === selectedProfileId) || data.profiles[0]
  const profileById = useMemo(() => Object.fromEntries(data.profiles.map(profile => [profile.id, profile])), [data.profiles])
  const upcomingReminders = useMemo(() => data.reminders.filter(item => !item.done).sort((a, b) => a.date.localeCompare(b.date)), [data.reminders])
  const nextReminder = upcomingReminders[0]
  const filteredVisits = useMemo(() => data.visits.filter(visit => {
    const haystack = `${visit.doctor} ${visit.test} ${visit.notes} ${profileById[visit.profileId]?.name || ''}`.toLowerCase()
    return haystack.includes(searchQuery.toLowerCase())
  }).sort((a, b) => b.visitDate.localeCompare(a.visitDate)), [data.visits, searchQuery, profileById])

  function notify(text) { setToast(text) }
  function changeLanguage(nextLanguage) {
    setLanguage(nextLanguage)
    localStorage.setItem('healthos-language', nextLanguage)
  }
  function updateData(updater) { setData(current => typeof updater === 'function' ? updater(current) : updater) }
  function toggleFoodAllergy(allergy) {
    setProfileForm(current => {
      const selected = current.foodAllergies || []
      if (allergy === 'none') return { ...current, foodAllergies: selected.includes('none') ? [] : ['none'], otherFoodAllergy: '' }
      const next = selected.filter(value => value !== 'none')
      return { ...current, foodAllergies: next.includes(allergy) ? next.filter(value => value !== allergy) : [...next, allergy] }
    })
  }
  function updateVaccination(id, field, value) {
    setProfileForm(current => ({ ...current, vaccinations: (current.vaccinations || []).map(item => item.id === id ? { ...item, [field]: value } : item) }))
  }
  function addVaccination() {
    setProfileForm(current => ({ ...current, vaccinations: [...(current.vaccinations || []), { id: `vac-${Date.now()}`, name: '', lastDoseDate: '', nextBoosterDate: '', notes: '' }] }))
  }
  function removeVaccination(id) {
    setProfileForm(current => ({ ...current, vaccinations: (current.vaccinations || []).filter(item => item.id !== id) }))
  }
  function addMessage(role, text, extra = {}) {
    const displayText = role === 'assistant' ? localizeAssistantText(text, language) : text
    setMessages(current => [...current, { id: `${Date.now()}-${Math.random()}`, role, text: displayText, ...extra }])
  }
  function processMessage(rawText) {
    const text = rawText.trim()
    if (!text) return
    addMessage('user', text)
    setInput('')
    const result = interpretMessage(text, data.profiles, selectedProfileId)
    const profile = data.profiles.find(item => item.id === result.profileId) || activeProfile
    if (result.profileWasMentioned && profile?.id) setSelectedProfileId(profile.id)
    if (result.intent === 'LOG_VISIT') {
      setPendingReminder(null)
      setPendingVisit({ ...result, profileId: profile?.id, transcript: text, doctor: result.doctor || '', visitDate: result.visitDate || '', test: result.test || '', testDate: result.testDate || '', followUpDate: result.followUpDate || '', medicines: result.medicines || '', instructions: result.instructions || '' })
      addMessage('assistant', localizeAssistantText(`I’ve prepared a visit record for ${profile?.name || 'your family'}. Please review every detail before saving.`, language))
      return
    }
    if (result.intent === 'SET_REMINDER') {
      setPendingVisit(null)
      setPendingReminder({ ...result, profileId: profile?.id, date: result.date || '', event: result.event || 'Health reminder' })
      addMessage('assistant', result.date
        ? `I can set a reminder for ${profile?.name}: ${result.event} on ${formatDate(result.date)}. Please confirm the details below.`
        : `What date should I use for ${result.event.toLowerCase()}? Choose a date below before saving.`)
      setActivePage('reminders')
      return
    }
    if (result.intent === 'ASK_QUESTION') {
      const answer = answerFromMemory(text, profile, data.visits)
      addMessage('assistant', localizeAssistantText(answer?.text || `I couldn't find that in ${profile?.name || 'the selected profile'}'s saved records. Would you like to add it?`, language), answer ? { source: answer.record } : {})
      return
    }
    if (result.intent === 'EXPLAIN_REPORT') {
      setActivePage('reports')
      addMessage('assistant', localizeAssistantText('I’ve opened the sample report explanation. This is fictional demonstration data, not a real patient result.', language))
      return
    }
    addMessage('assistant', 'I didn’t get that. You can log a visit, ask about a saved record, or explain a report.', {
      options: ['I visited Dr. Rao today. Blood sugar test next Monday.', 'When is Amma’s next follow-up?', 'Explain my blood report.'],
      onChoose: option => processMessage(option),
    })
  }

  function handleSend(event) { event?.preventDefault(); processMessage(input) }
  function startListening() {
    if (recognizing) {
      recognitionRef.current?.stop?.()
      setRecognizing(false)
      return
    }
    setInput('')
    setRecognizing(true)
    const recognition = listen(
      language,
      transcript => {
        // The voice service returns the complete accumulated phrase, not only
        // the latest speech segment, so an opening name such as “Amma” remains.
        setInput(transcript)
      },
      message => { setRecognizing(false); notify(message) },
      () => setRecognizing(false),
    )
    recognitionRef.current = recognition
  }

  function confirmVisit() {
    if (!pendingVisit) return
    if (!pendingVisit.profileId) { notify('Choose a family profile before saving.'); return }
    if (!pendingVisit.visitDate) { notify('No visit date was detected. Enter the actual visit date before saving.'); return }
    if (pendingVisit.followUpDate && pendingVisit.followUpDate < pendingVisit.visitDate) { notify('The follow-up date cannot be earlier than the visit date. Please correct it.'); return }
    const visit = { ...pendingVisit, testDate: pendingVisit.test && !pendingVisit.testDate ? pendingVisit.visitDate : pendingVisit.testDate, notes: pendingVisit.instructions || pendingVisit.notes || '', id: `v-${Date.now()}`, createdAt: dateOnly(), status: 'saved' }
    const reminders = []
    const today = dateOnly()
    if (visit.test && visit.testDate) {
      const testReminderDate = addDays(visit.testDate, -1)
      if (testReminderDate >= today) reminders.push({ id: `r-${Date.now()}-t`, profileId: visit.profileId, title: visit.test, date: testReminderDate, kind: 'Test reminder', done: false, sourceVisitId: visit.id })
    }
    if (visit.followUpDate) {
      const followUpReminderDate = addDays(visit.followUpDate, -1)
      if (followUpReminderDate >= today) reminders.push({ id: `r-${Date.now()}-f`, profileId: visit.profileId, title: `Follow-up with ${visit.doctor || 'doctor'}`, date: followUpReminderDate, kind: 'Follow-up reminder', done: false, sourceVisitId: visit.id })
    }
    const newlyMentionedConditions = detectConditionsFromText(`${visit.transcript || ''} ${visit.notes || ''} ${visit.instructions || ''}`)
    updateData(current => ({
      ...current,
      profiles: current.profiles.map(profile => profile.id === visit.profileId ? {
        ...profile,
        healthConditions: [...new Set([...(profile.healthConditions || []).filter(value => value !== 'none'), ...newlyMentionedConditions])],
      } : profile),
      visits: [visit, ...current.visits], reminders: [...reminders, ...current.reminders],
    }))
    setPendingVisit(null)
    setSelectedProfileId(visit.profileId)
    addMessage('assistant', localizeAssistantText(`Saved successfully for ${profileById[visit.profileId]?.name || 'your family'}. I’ve added the relevant reminders to the dashboard.`, language))
    speak('Saved successfully. Your health memory has been updated.', language)
    notify('Visit saved to the family timeline')
  }

  function confirmReminder() {
    if (!pendingReminder?.date || !pendingReminder?.event || !pendingReminder?.profileId) {
      notify('Please complete the reminder details before saving.'); return
    }
    const reminder = { id: `r-${Date.now()}`, profileId: pendingReminder.profileId, title: pendingReminder.event, date: pendingReminder.date, kind: 'Personal reminder', done: false }
    updateData(current => ({ ...current, reminders: [reminder, ...current.reminders] }))
    setPendingReminder(null)
    addMessage('assistant', `Reminder saved for ${profileById[reminder.profileId]?.name || 'your family'} on ${formatDate(reminder.date)}.`)
    speak(`Reminder saved for ${formatDate(reminder.date)}.`, language)
    notify('Reminder saved')
  }

  function toggleReminder(id) {
    updateData(current => ({ ...current, reminders: current.reminders.map(item => item.id === id ? { ...item, done: !item.done } : item) }))
  }
  function deleteReminder(id) {
    if (!window.confirm('Delete this reminder?')) return
    updateData(current => ({ ...current, reminders: current.reminders.filter(item => item.id !== id) }))
    notify('Reminder deleted')
  }
  function editReminder(reminder) { setReminderEditor({ ...reminder }) }
  function saveReminderEdit(event) { event.preventDefault(); if (!reminderEditor?.title?.trim() || !reminderEditor.date || !reminderEditor.profileId) { notify('Complete the reminder details.'); return } updateData(current => ({ ...current, reminders: current.reminders.map(item => item.id === reminderEditor.id ? { ...reminderEditor, title: reminderEditor.title.trim() } : item) })); setReminderEditor(null); notify('Reminder updated') }
  function editReport(report) { setReportEditor({ ...report }) }
  function saveReportEdit(event) { event.preventDefault(); if (!reportEditor?.fileName?.trim() || !reportEditor.date || !reportEditor.profileId) { notify('Complete the report details.'); return } updateData(current => ({ ...current, reports: current.reports.map(item => item.id === reportEditor.id ? { ...reportEditor, fileName: reportEditor.fileName.trim() } : item) })); setReportEditor(null); notify('Report details updated') }
  function deleteVisit(id) {
    if (!window.confirm('Delete this visit and its linked reminders?')) return
    updateData(current => ({ ...current, visits: current.visits.filter(item => item.id !== id), reminders: current.reminders.filter(item => item.sourceVisitId !== id) }))
    notify('Visit and linked reminders deleted')
  }
  function editVisit(visit) { setVisitEditor({ ...visit, medicines: visit.medicines || '', specialization: visit.specialization || '', notes: visit.notes || '' }) }
  function saveVisitEdit(event) {
    event.preventDefault()
    if (!visitEditor?.profileId || !visitEditor.visitDate) { notify('Choose a family member and visit date.'); return }
    if (visitEditor.followUpDate && visitEditor.followUpDate < visitEditor.visitDate) { notify('Follow-up date cannot be earlier than the visit date.'); return }
    const edited = { ...visitEditor, testDate: visitEditor.test && !visitEditor.testDate ? visitEditor.visitDate : visitEditor.testDate }
    updateData(current => {
      const retained = current.reminders.filter(item => item.sourceVisitId !== edited.id)
      const generated = []
      if (edited.test && edited.testDate) {
        const date = addDays(edited.testDate, -1)
        if (date >= dateOnly()) generated.push({ id: `r-${edited.id}-test-${Date.now()}`, profileId: edited.profileId, title: edited.test, date, kind: 'Test reminder', done: false, sourceVisitId: edited.id })
      }
      if (edited.followUpDate) {
        const date = addDays(edited.followUpDate, -1)
        if (date >= dateOnly()) generated.push({ id: `r-${edited.id}-follow-${Date.now()}`, profileId: edited.profileId, title: `Follow-up with ${edited.doctor || 'doctor'}`, date, kind: 'Follow-up reminder', done: false, sourceVisitId: edited.id })
      }
      const newlyMentionedConditions = detectConditionsFromText(`${edited.transcript || ''} ${edited.notes || ''}`)
      return {
        ...current,
        profiles: current.profiles.map(profile => profile.id === edited.profileId ? { ...profile, healthConditions: [...new Set([...(profile.healthConditions || []).filter(value => value !== 'none'), ...newlyMentionedConditions])] } : profile),
        visits: current.visits.map(item => item.id === edited.id ? edited : item), reminders: [...generated, ...retained],
      }
    })
    setVisitEditor(null); notify('All visit details and linked reminders updated')
  }
  function readVisitMemory(visit) {
    const profile = profileById[visit.profileId]
    if (readingMemoryId === visit.id) {
      stopSpeaking()
      setReadingMemoryId(null)
      return
    }
    const parts = [
      `Health memory for ${profile?.name || 'family member'}.`,
      profile?.age ? `Age: ${profile.age} years.` : '',
      profile?.gender ? `Gender: ${profile.gender}.` : '',
      profile?.bloodGroup ? `Blood group: ${profile.bloodGroup}.` : '',
      profile?.weightKg ? `Weight: ${profile.weightKg} kilograms.` : '',
      profile?.foodAllergies?.length ? `Food allergies: ${profile.foodAllergies.join(', ')}.` : '',
      profile?.healthConditions?.length ? `Known conditions recorded: ${profile.healthConditions.join(', ')}.` : '',
      profile?.vaccinations?.length ? `Vaccination records: ${profile.vaccinations.map(v => `${v.name || 'Vaccine'}, last dose ${v.lastDoseDate || 'not recorded'}, next booster ${v.nextBoosterDate || 'not recorded'}`).join('; ')}.` : '',
      `Doctor: ${visit.doctor || 'not recorded'}.`, visit.specialization ? `Specialisation: ${visit.specialization}.` : '',
      `Visit date: ${visit.visitDate ? formatDate(visit.visitDate) : 'not recorded'}.`,
      visit.test ? `Test or topic: ${visit.test}.` : '', visit.testDate ? `Test date: ${formatDate(visit.testDate)}.` : '',
      visit.followUpDate ? `Next follow-up: ${formatDate(visit.followUpDate)}.` : '',
      visit.medicines ? `Medicines recorded: ${visit.medicines}.` : '', visit.notes ? `Instructions: ${visit.notes}.` : '',
      visit.transcript ? `Original note: ${visit.transcript}` : '',
      (data.doctorNotes || []).filter(note => note.profileId === visit.profileId).map(note => `Note to discuss with doctor: ${note.text}.`).join(' '),
    ].filter(Boolean)
    const text = parts.join(' ')
    stopSpeaking()
    const success = speak(text, language, { onEnd: () => setReadingMemoryId(null) })
    if (!success) notify('Speech output is not supported in this browser. The memory remains visible on screen.')
    else setReadingMemoryId(visit.id)
  }
  function openSource(visitId) {
    const record = data.visits.find(item => item.id === visitId)
    setActivePage('memory'); setSearchQuery('')
    if (record) setOpenVisitMemory(record)
    window.setTimeout(() => document.getElementById(`visit-${visitId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
  }
  function addProfile() {
    setEditingProfileId(null)
    setProfileForm({ name: '', relation: 'Family member', age: '', gender: '', weightKg: '', weightCheckedAt: dateOnly(), bloodGroup: '', foodAllergies: [], otherFoodAllergy: '', vaccinations: [], healthConditions: [], otherCondition: '' })
    setProfileModalOpen(true)
  }
  function editProfile(profile) {
    setEditingProfileId(profile.id)
    setProfileForm({
      name: profile.name || '', relation: profile.relation || 'Family member',
      age: profile.age ?? '', gender: profile.gender || '',
      weightKg: profile.weightKg ?? '', weightCheckedAt: profile.weightCheckedAt || dateOnly(),
      healthConditions: Array.isArray(profile.healthConditions) ? profile.healthConditions : [],
      otherCondition: profile.otherCondition || '',
      bloodGroup: profile.bloodGroup || '',
      foodAllergies: Array.isArray(profile.foodAllergies) ? profile.foodAllergies : [],
      otherFoodAllergy: profile.otherFoodAllergy || '',
      vaccinations: normaliseVaccinations(profile.vaccinations),
    })
    setProfileModalOpen(true)
  }
  function toggleProfileCondition(condition) {
    setProfileForm(current => {
      const selected = current.healthConditions || []
      if (condition === 'none') return { ...current, healthConditions: selected.includes('none') ? [] : ['none'], otherCondition: '' }
      const withoutNone = selected.filter(value => value !== 'none')
      return { ...current, healthConditions: withoutNone.includes(condition) ? withoutNone.filter(value => value !== condition) : [...withoutNone, condition] }
    })
  }
  function saveProfileForm(event) {
    event.preventDefault()
    const name = profileForm.name.trim()
    if (!name) { notify('Enter the family member name.'); return }
    const age = profileForm.age === '' ? '' : Number(profileForm.age)
    const weightKg = profileForm.weightKg === '' ? '' : Number(profileForm.weightKg)
    if (age !== '' && (!Number.isFinite(age) || age < 0 || age > 120)) { notify('Enter a valid age between 0 and 120.'); return }
    if (weightKg !== '' && (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 500)) { notify('Enter a valid weight in kilograms.'); return }
    if (weightKg !== '' && !profileForm.weightCheckedAt) { notify('Choose when the weight was last checked.'); return }
    const details = {
      name, relation: profileForm.relation, age, gender: profileForm.gender,
      weightKg, weightCheckedAt: weightKg === '' ? '' : profileForm.weightCheckedAt,
      healthConditions: [...(profileForm.healthConditions || [])],
      otherCondition: (profileForm.healthConditions || []).includes('other') ? profileForm.otherCondition.trim() : '',
      bloodGroup: profileForm.bloodGroup || '',
      foodAllergies: [...(profileForm.foodAllergies || [])],
      otherFoodAllergy: (profileForm.foodAllergies || []).includes('other') ? profileForm.otherFoodAllergy.trim() : '',
      vaccinations: normaliseVaccinations(profileForm.vaccinations),
    }
    if (editingProfileId) {
      const aliases = profileForm.relation === 'Mother' ? ['amma', 'mother', 'mom', 'mum']
        : profileForm.relation === 'Father' ? ['appa', 'father', 'dad', 'papa'] : []
      updateData(current => {
        const retained = current.reminders.filter(item => !(item.profileId === editingProfileId && item.sourceVaccinationId))
        const boosterReminders = details.vaccinations.filter(v => v.name.trim() && v.nextBoosterDate).map(v => ({
          id: `r-vaccine-${v.id}`, profileId: editingProfileId, title: `${v.name} booster`, date: v.nextBoosterDate,
          kind: 'Vaccination booster', done: false, sourceVaccinationId: v.id,
        }))
        return { ...current, profiles: current.profiles.map(profile => profile.id === editingProfileId ? { ...profile, ...details, aliases } : profile), reminders: [...boosterReminders, ...retained] }
      })
      notify(`${name}'s profile updated`)
    } else {
      const id = `profile-${Date.now()}`
      const aliases = profileForm.relation === 'Mother' ? ['amma', 'mother', 'mom', 'mum']
        : profileForm.relation === 'Father' ? ['appa', 'father', 'dad', 'papa'] : []
      const newProfile = { id, ...details, aliases, color: 'green' }
      const boosterReminders = details.vaccinations.filter(v => v.name.trim() && v.nextBoosterDate).map(v => ({
        id: `r-vaccine-${v.id}`, profileId: id, title: `${v.name} booster`, date: v.nextBoosterDate,
        kind: 'Vaccination booster', done: false, sourceVaccinationId: v.id,
      }))
      updateData(current => ({ ...current, profiles: [...current.profiles, newProfile], reminders: [...boosterReminders, ...current.reminders] }))
      setSelectedProfileId(id)
      notify(`${name} added to your family`)
    }
    setProfileModalOpen(false)
    setEditingProfileId(null)
  }
  function deleteProfile(profile) {
    if (!window.confirm(`Delete ${profile.name} and all associated visits, reports, reminders and doctor notes?`)) return
    updateData(current => ({ ...current, profiles: current.profiles.filter(item => item.id !== profile.id), visits: current.visits.filter(item => item.profileId !== profile.id), reminders: current.reminders.filter(item => item.profileId !== profile.id), reports: current.reports.filter(item => item.profileId !== profile.id), doctorNotes: (current.doctorNotes || []).filter(item => item.profileId !== profile.id) }))
    if (selectedProfileId === profile.id) setSelectedProfileId(data.profiles.find(item => item.id !== profile.id)?.id || '')
    notify(`${profile.name} and associated records deleted`)
  }
  function openQuickSummary(profile) {
    if (!profile) return
    setSummaryProfileId(profile.id)
    setSummaryText(createQuickSummary(profile, data.visits, data.reminders, data.doctorNotes || []))
    setActivePage('family')
  }
  function saveDoctorNote(event) {
    event.preventDefault()
    const text = doctorNoteDraft.trim()
    if (!doctorNoteProfileId || !text) { notify('Choose a family member and enter a note for the doctor.'); return }
    const note = { id: editingDoctorNoteId || `note-${Date.now()}`, profileId: doctorNoteProfileId, text, createdAt: editingDoctorNoteId ? (data.doctorNotes || []).find(item => item.id === editingDoctorNoteId)?.createdAt || dateOnly() : new Date().toISOString() }
    updateData(current => ({ ...current, doctorNotes: editingDoctorNoteId
      ? (current.doctorNotes || []).map(item => item.id === editingDoctorNoteId ? note : item)
      : [note, ...(current.doctorNotes || [])] }))
    setDoctorNoteDraft(''); setEditingDoctorNoteId(null)
    notify('Note saved for the next doctor visit')
  }

  function editDoctorNote(note) {
    setDoctorNoteProfileId(note.profileId); setDoctorNoteDraft(note.text); setEditingDoctorNoteId(note.id)
  }
  function deleteDoctorNote(id) {
    if (!window.confirm('Delete this note to discuss with the doctor?')) return
    updateData(current => ({ ...current, doctorNotes: (current.doctorNotes || []).filter(item => item.id !== id) }))
    if (editingDoctorNoteId === id) { setEditingDoctorNoteId(null); setDoctorNoteDraft('') }
    notify('Doctor note deleted')
  }
  function exportBackup() {
    const envelope = createBackupEnvelope(data, authSession?.email || '')
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `healthos-backup-${dateOnly()}.json`; anchor.click()
    URL.revokeObjectURL(url)
    notify('HealthOS backup downloaded')
  }
  function importBackup(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const restored = parseBackupText(String(reader.result || ''))
        if (!window.confirm(`Restore ${restored.profiles.length} profiles and ${restored.visits.length} visits? This replaces the current account data.`)) return
        setData(restored)
        setSelectedProfileId(restored.profiles[0]?.id || '')
        notify('Backup restored successfully')
      } catch (error) { notify(error.message || 'Could not restore this backup') }
      finally { event.target.value = '' }
    }
    reader.onerror = () => notify('Could not read the selected backup file')
    reader.readAsText(file)
  }

  function addManualReminder(event) {
    event.preventDefault()
    if (!newReminder.title.trim() || !newReminder.date) { notify('Add a reminder name and date.'); return }
    updateData(current => ({ ...current, reminders: [{ ...newReminder, id: `r-${Date.now()}`, done: false }, ...current.reminders] }))
    setShowReminderForm(false)
    setNewReminder({ profileId: selectedProfileId || data.profiles[0]?.id || '', title: '', date: addDays(new Date(), 1), kind: 'Test' })
    notify('Reminder created')
  }
  function enableNotifications() {
    if (!("Notification" in window)) { notify('Browser notifications are not supported here. In-app reminders will still work.'); return }
    if (Notification.permission === 'granted') { notify('Browser notifications are already enabled.'); return }
    Notification.requestPermission().then(permission => notify(permission === 'granted' ? 'Browser notifications enabled.' : 'Permission was not granted. In-app reminders will still work.'))
  }
  function simulateTomorrow() {
    const due = upcomingReminders.filter(item => daysUntil(item.date) <= 1)
    if (!due.length) { notify('No reminders are due tomorrow. Demo simulation complete.'); return }
    const summary = due.map(item => item.title).join(', ')
    if ('Notification' in window && Notification.permission === 'granted') new Notification('HealthOS reminder', { body: `Coming up: ${summary}` })
    notify(`Demo notification: ${due.length} reminder${due.length > 1 ? 's' : ''} coming up — ${summary}`)
  }
  function handleReportUpload(file) {
    if (!file) return
    setReportFile(file)
    notify(`Selected ${file.name}. Mock explanation is ready below.`)
  }
  function saveSampleReport() {
    const report = { id: `rep-${Date.now()}`, profileId: selectedProfileId || data.profiles[0]?.id || '', fileName: reportFile?.name || 'sample-blood-report.pdf', date: dateOnly(), category: 'Blood test', summary: 'Fasting glucose: 126 mg/dL (sample reference range: 70–99 mg/dL).', mock: true }
    updateData(current => ({ ...current, reports: [report, ...current.reports] }))
    notify('Sample report saved to Health Memory')
  }
  function restoreFictionalSampleHistory() {
    const restored = restoreSampleHistory(data, createInitialData())
    const addedVisits = restored.visits.length - data.visits.length
    const addedProfiles = restored.profiles.length - data.profiles.length
    setData(restored)
    setSelectedProfileId(restored.profiles.find(profile => profile.relation === 'Mother')?.id || restored.profiles[0]?.id || '')
    notify(`${Math.max(0, addedVisits)} sample visits restored${addedProfiles ? ` and ${addedProfiles} sample profiles added` : ''}. Your existing records were kept.`)
  }

  function resetDemo() {
    if (!window.confirm('Reset demo data to the original fictional Amma and Appa records? Your current local changes will be replaced.')) return
    const fresh = createInitialData()
    setData(fresh)
    setSelectedProfileId('amma')
    setMessages([{ id: 'welcome-reset', role: 'assistant', text: 'Demo data has been reset. Try recording a visit or asking about Amma’s next follow-up.' }])
    clearData()
    saveData(fresh)
    notify('Demo data reset')
  }
  async function deleteAllData() {
    if (!window.confirm('Delete all HealthOS family data for this account? This cannot be undone.')) return
    const cleared = { profiles: [], visits: [], reminders: [], reports: [], conversations: [], doctorNotes: [], demoMode: Boolean(authSession?.demo) }
    clearData()
    setData(cleared)
    setSelectedProfileId('')
    setMessages([{ id: 'empty', role: 'assistant', text: 'Your HealthOS family data has been cleared. Add a family profile to begin again.' }])
    setPendingVisit(null); setPendingReminder(null)
    if (authSession?.access_token && !authSession.demo) {
      try { await saveCloudData(authSession, cleared); setSyncStatus('Account data deleted from cloud storage') }
      catch (error) { notify(`Local data deleted. Cloud deletion could not be confirmed: ${error.message}`); return }
    }
    notify('All HealthOS family data deleted. Your owner account remains signed in.')
  }

  const navItems = [
    { id: 'home', label: 'Overview', icon: Home },
    { id: 'family', label: 'Profiles & summary', icon: Users },
    { id: 'memory', label: 'Health memory', icon: FileHeart },
    { id: 'doctor-notes', label: 'Notes for doctor', icon: NotebookPen },
    { id: 'timeline', label: 'Timeline', icon: Activity },
    { id: 'reminders', label: 'Reminders', icon: Bell, count: upcomingReminders.length },
    { id: 'reports', label: 'Reports', icon: ClipboardList },
    { id: 'specialists', label: 'Find a specialist', icon: Stethoscope },
  ]

  function renderHome() {
    return <>
      <div className="welcome-row"><div><div className="eyebrow">SATURDAY, {new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).toUpperCase()}</div><h1>Your family’s health, <em>in one place.</em></h1><p>A calmer way to remember visits, reports and the next steps.</p></div><div className="privacy-pill"><ShieldCheck size={15} /> Stored on this device</div></div>
      <div className="stats-grid">
        <StatCard icon={Users} label="Family profiles" value={data.profiles.length} note="People in your health circle" />
        <StatCard icon={Stethoscope} label="Saved visits" value={data.visits.length} note="Across your family" tone="blue" />
        <StatCard icon={Bell} label="Upcoming reminders" value={upcomingReminders.length} note="Tests and follow-ups" tone="amber" />
        <StatCard icon={FileText} label="Reports stored" value={data.reports.length} note="Documents and summaries" tone="lavender" />
      </div>
      <div className="home-grid">
        <section className="panel voice-panel">
          <div className="panel-top"><div><div className="eyebrow">YOUR HEALTH COMPANION</div><h2>Talk to HealthOS</h2><p>Tell us what happened at the doctor, or ask about a saved visit.</p></div><div className="ai-badge"><Sparkles size={13} /> Demo AI</div></div>
          <div className="voice-profile-context">
            <label htmlFor="voice-profile-context">Ask about family member</label>
            <select id="voice-profile-context" value={selectedProfileId || activeProfile?.id || ''} onChange={event => setSelectedProfileId(event.target.value)}>
              {data.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name} · {profile.relation || 'Family member'}</option>)}
            </select>
            <span>If speech recognition misses a family name, HealthOS uses this selected profile.</span>
          </div>
          <div className={`voice-orb-wrap ${recognizing ? 'listening' : ''}`}><button className="voice-orb" onClick={startListening} aria-label={recognizing ? 'Stop listening' : 'Start voice input'}>{recognizing ? <MicOff size={29} /> : <Mic size={29} />}</button><span className="voice-hint">{recognizing ? 'Listening… speak naturally' : 'Tap to speak'}</span></div>
          <form className="message-form" onSubmit={handleSend}><VoiceTextField value={input} onChange={setInput} language={language} placeholder="Try: I saw Dr. Rao today…" ariaLabel="Type a message" /><button type="submit" disabled={!input.trim()}><ArrowRight size={18} /></button></form>
          <div className="try-row"><span>TRY SAYING</span><button onClick={() => processMessage('I visited Dr. Rao today. Blood sugar test next Monday, and come back in two weeks.')}>Log a visit</button><button onClick={() => processMessage('When is Amma next follow-up?')}>Ask memory</button><button onClick={() => processMessage('Explain my blood report')}>Explain report</button></div>
          {pendingVisit && <div className="confirmation-card"><div className="confirm-heading"><div><div className="eyebrow">REVIEW BEFORE SAVING</div><h3>Confirm visit details</h3></div><span className="draft-tag">Draft</span></div><div className="transcript-quote">“{pendingVisit.transcript}”</div>
            <div className="form-grid">
              <label>Family member<select value={pendingVisit.profileId} onChange={e => setPendingVisit({ ...pendingVisit, profileId: e.target.value })}>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label>Doctor<VoiceTextField value={pendingVisit.doctor} onChange={doctor => setPendingVisit(current => ({ ...current, doctor }))} language={language} placeholder="Doctor name" /></label>
              <label>Specialisation<VoiceTextField value={pendingVisit.specialization || ''} onChange={specialization => setPendingVisit(current => ({ ...current, specialization }))} language={language} placeholder="e.g. Cardiology, Ophthalmology" /></label>
              <label>Visit date<input type="date" required value={pendingVisit.visitDate} onChange={e => setPendingVisit(current => ({ ...current, visitDate: e.target.value, testDate: current.testDateSource === 'same-as-visit' ? e.target.value : current.testDate }))} /><small className="date-hint">{pendingVisit.visitDateSource === 'explicit' ? 'Detected from the visit sentence.' : pendingVisit.visitDateSource === 'relative' ? 'Calculated from the relative date spoken.' : 'No visit date detected. Enter the actual date; today will not be assumed.'}</small></label>
              <label>Test<VoiceTextField value={pendingVisit.test} onChange={test => setPendingVisit(current => ({ ...current, test }))} language={language} placeholder="Test name (optional)" /></label>
              <label>Test date<input type="date" value={pendingVisit.testDate} onChange={e => setPendingVisit({ ...pendingVisit, testDate: e.target.value, testDateSource: 'manual' })} /><small className="date-hint">{pendingVisit.testDateSource === 'explicit' ? 'Date found next to the test.' : pendingVisit.testDateSource === 'calculated-from-visit' ? 'Calculated relative to the visit date.' : pendingVisit.testDateSource === 'same-as-visit' ? 'No separate test date was stated; using the visit date.' : pendingVisit.testDateSource === 'unresolved' ? 'A test date was mentioned but could not be understood. Please enter it manually.' : 'No separate test date detected.'}</small></label>
              <label>Follow-up date<input type="date" value={pendingVisit.followUpDate} onChange={e => setPendingVisit({ ...pendingVisit, followUpDate: e.target.value })} /><small className="date-hint">{pendingVisit.followUpDateSource === 'explicit' ? 'Date found in the next-visit instruction.' : pendingVisit.followUpDateSource === 'calculated-from-visit' ? 'Calculated from the visit date and stated interval.' : pendingVisit.followUpDateSource === 'unresolved' ? 'A follow-up was mentioned but its date could not be understood. Please enter it manually.' : 'No follow-up date detected.'}</small></label>
              <label className="wide-field">Instructions / notes<VoiceTextField value={pendingVisit.instructions} onChange={instructions => setPendingVisit(current => ({ ...current, instructions }))} language={language} placeholder="Only what the doctor said" /></label>
            </div>
            <div className="confirm-actions"><button className="button secondary" onClick={() => { setPendingVisit(null); notify('Visit draft cancelled') }}>Cancel</button><button className="button primary" onClick={confirmVisit}><Check size={16} /> Confirm and save</button></div>
          </div>}
          <div className="conversation-box"><div className="conversation-head"><span><MessageCircle size={14} /> Conversation</span><button onClick={() => setMessages([{ id: `clear-${Date.now()}`, role: 'assistant', text: 'Conversation cleared. Your saved health records are unchanged.' }])}>Clear chat</button></div><div className="conversation-messages">{messages.slice(-5).map(message => <MessageBubble key={message.id} message={message} profileById={profileById} onOpenSource={openSource} />)}</div></div>
          <div className="mock-note"><Sparkles size={13} /> Prototype mode: responses use local demo rules. No external AI service is connected.</div>
        </section>
        <div className="right-stack">
          <section className="panel family-panel"><div className="panel-title-row"><div><div className="eyebrow">YOUR PEOPLE</div><h2>Family profiles</h2></div><div className="panel-title-actions"><button className="text-action" onClick={() => setActivePage('family')}>Profiles & summaries</button><button className="round-add" onClick={addProfile} aria-label="Add family profile"><Plus size={17} /></button></div></div>
            {data.profiles.length ? <div className="profile-list">{data.profiles.map(profile => <div className="profile-entry" key={profile.id}><button className={`profile-row ${selectedProfileId === profile.id ? 'selected' : ''}`} onClick={() => setSelectedProfileId(profile.id)}><Avatar profile={profile} /><span className="profile-info"><strong>{profile.name}</strong><small>{profile.relation || 'Family member'}{profile.age ? ` · ${profile.age} yrs` : ''}{profile.gender ? ` · ${profile.gender}` : ''}</small><small>{profile.weightKg ? `${profile.weightKg} kg${profile.weightCheckedAt ? ` · checked ${formatDate(profile.weightCheckedAt)}` : ''}` : 'Weight not added'}</small><small className="profile-condition-summary">{profileConditionSummary(profile)}</small></span><span className="profile-records">{data.visits.filter(v => v.profileId === profile.id).length} visits</span></button><IconButton label={`Edit ${profile.name}'s profile`} onClick={() => editProfile(profile)}><Pencil size={14} /></IconButton></div>)}</div> : <div className="empty-small">Add a profile to begin.</div>}
          </section>
          <section className="panel specialist-shortcut"><div className="settings-icon"><Stethoscope size={19}/></div><div><h3>Not sure which doctor to see?</h3><p>Describe a concern to see a general specialist suggestion.</p><button className="text-action" onClick={() => setActivePage('specialists')}>Find a specialist <ArrowRight size={14}/></button><button className="text-action" onClick={() => setActivePage('doctor-notes')}>Prepare notes for the doctor <ArrowRight size={14}/></button></div></section>
          <section className="panel next-panel"><div className="eyebrow">COMING UP NEXT</div><h2>Stay one step ahead</h2>{nextReminder ? <div className="next-reminder"><div className="next-date"><strong>{new Date(`${nextReminder.date}T12:00:00`).getDate()}</strong><span>{new Date(`${nextReminder.date}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</span></div><div><strong>{nextReminder.title}</strong><span>{profileById[nextReminder.profileId]?.name || 'Family'} · {nextReminder.kind}</span><small>{daysUntil(nextReminder.date) === 0 ? 'Due today' : daysUntil(nextReminder.date) === 1 ? 'Tomorrow' : `In ${daysUntil(nextReminder.date)} days`}</small></div></div> : <div className="empty-small">No upcoming reminders.</div>}<button className="text-action" onClick={() => setActivePage('reminders')}>View all reminders <ArrowRight size={14} /></button></section>
          <section className="tip-card"><div className="tip-icon"><HeartPulse size={18} /></div><div><strong>A little less to remember.</strong><p>Keep the details together, so the next appointment feels easier.</p></div></section>
        </div>
      </div>
      <section className="panel recent-panel"><SectionHeading eyebrow="FAMILY HEALTH MEMORY" title="Recently saved visits" detail="The latest information added to your family timeline." action={<button className="text-action" onClick={() => setActivePage('timeline')}>Full timeline <ArrowRight size={14} /></button>} />
        {data.visits.length ? <div className="visit-list">{filteredVisits.slice(0, 3).map(visit => <VisitCard key={visit.id} visit={visit} profile={profileById[visit.profileId]} compact onEdit={editVisit} onDelete={deleteVisit} onOpen={setOpenVisitMemory} onRead={readVisitMemory} isReading={readingMemoryId === visit.id} />)}</div> : <div className="empty-state"><FileHeart size={24} /><strong>Your health memory starts here</strong><p>Record the first doctor visit using the voice assistant above.</p></div>}
      </section>
    </>
  }

  function renderMemory() {
    return <><SectionHeading eyebrow="SEARCHABLE FAMILY RECORDS" title="Health memory" detail="Find past instructions, tests and visits without searching through chats." action={<div className="privacy-pill"><ShieldCheck size={14} /> On-device records</div>} />
      <div className="memory-toolbar"><div className="search-box"><Search size={17} /><VoiceTextField value={searchQuery} onChange={setSearchQuery} language={language} placeholder="Search doctor, test, instruction or family member" ariaLabel="Search health memory" /></div><select value={selectedProfileId} onChange={e => setSelectedProfileId(e.target.value)}><option value="">All family members</option>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div className="memory-summary"><div><span className="eyebrow">SAVED RECORDS</span><strong>{filteredVisits.length}</strong><small>matching visits</small></div><div><span className="eyebrow">FAMILY MEMBERS</span><strong>{data.profiles.length}</strong><small>profiles</small></div><div><span className="eyebrow">REPORTS</span><strong>{data.reports.length}</strong><small>stored locally</small></div></div>
      <div className="visit-list">{filteredVisits.filter(v => !selectedProfileId || v.profileId === selectedProfileId).map(visit => <div id={`visit-${visit.id}`} key={visit.id}><VisitCard visit={visit} profile={profileById[visit.profileId]} onEdit={editVisit} onDelete={deleteVisit} onOpen={setOpenVisitMemory} onRead={readVisitMemory} isReading={readingMemoryId === visit.id} /></div>)}</div>
      {!filteredVisits.length && <div className="empty-state"><Search size={24} /><strong>No matching records</strong><p>Try another search or clear the search field.</p></div>}
      {!!data.reports.length && <section className="panel report-list-panel"><h3>Saved reports</h3>{data.reports.map(report => <div className="saved-report" key={report.id}><FileText size={18} /><div><strong>{report.fileName}</strong><span>{profileById[report.profileId]?.name || 'Family'} · {formatDate(report.date)} · {report.category}</span></div><span className="mock-tag">MOCK EXPLANATION</span><IconButton label="Edit report" onClick={() => editReport(report)}><Pencil size={15}/></IconButton><IconButton label="Delete report" onClick={() => { if (window.confirm('Delete this saved report?')) updateData(current => ({ ...current, reports: current.reports.filter(item => item.id !== report.id) })) }}><Trash2 size={15}/></IconButton></div>)}</section>}
    </>
  }

  function renderTimeline() {
    return <><SectionHeading eyebrow="EVERY VISIT, IN ORDER" title="Family timeline" detail="A simple chronological view of your family's saved healthcare information." action={<button className="button primary" onClick={() => setActivePage('home')}><Mic size={15} /> Record a visit</button>} />
      <div className="timeline-filter"><span>Showing records for</span><select value={selectedProfileId} onChange={e => setSelectedProfileId(e.target.value)}><option value="">Everyone</option>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div className="timeline-list">{filteredVisits.filter(v => !selectedProfileId || v.profileId === selectedProfileId).map(visit => <div className="timeline-item" key={visit.id}><div className="timeline-dot" /><div className="timeline-date-label">{formatDate(visit.visitDate)}</div><VisitCard visit={visit} profile={profileById[visit.profileId]} onEdit={editVisit} onDelete={deleteVisit} onOpen={setOpenVisitMemory} onRead={readVisitMemory} isReading={readingMemoryId === visit.id} /></div>)}</div>
      {!data.visits.length && <div className="empty-state"><Activity size={24} /><strong>No visits yet</strong><p>Save a doctor visit to start your family's timeline.</p></div>}
    </>
  }

  function renderFamilyProfiles() {
    const profile = profileById[summaryProfileId] || data.profiles[0]
    const summary = summaryText || (profile ? createQuickSummary(profile, data.visits, data.reminders, data.doctorNotes || []) : '')
    return <><SectionHeading eyebrow="YOUR FAMILY" title="Profiles & quick summaries" detail="Review each person's key details and create a concise handover summary for an appointment." action={<button className="button primary" onClick={addProfile}><Plus size={15}/> Add family member</button>} />
      <div className="family-summary-layout"><section className="panel family-summary-people"><h3>Family members</h3>{data.profiles.map(item => <div className={`family-summary-person ${summaryProfileId === item.id ? 'active' : ''}`} key={item.id}><Avatar profile={item}/><div className="family-summary-person-copy"><strong>{item.name}</strong><span>{item.relation} · {item.age ? `${item.age} years` : 'Age not recorded'}</span><small>{profileConditionSummary(item)}</small></div><button className="button secondary small" onClick={() => { setSummaryProfileId(item.id); setSummaryText(createQuickSummary(item, data.visits, data.reminders, data.doctorNotes || [])) }}>Quick summary</button><IconButton label={`Edit ${item.name}`} onClick={() => editProfile(item)}><Pencil size={15}/></IconButton></div>)}</section>
        <section className="panel quick-summary-panel"><div className="panel-title-row"><div><div className="eyebrow">APPOINTMENT HANDOVER</div><h3>{profile ? `${profile.name}'s quick summary` : 'Quick summary'}</h3></div><select value={summaryProfileId} onChange={event => { setSummaryProfileId(event.target.value); const picked = profileById[event.target.value]; setSummaryText(createQuickSummary(picked, data.visits, data.reminders, data.doctorNotes || [])) }}>{data.profiles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
          {profile ? <><pre className="quick-summary-text">{summary}</pre><div className="quick-summary-actions"><button className="button primary" onClick={() => { setSummaryText(createQuickSummary(profile, data.visits, data.reminders, data.doctorNotes || [])); speak(createQuickSummary(profile, data.visits, data.reminders, data.doctorNotes || []), language) }}><Volume2 size={15}/> Read summary aloud</button><button className="button secondary" onClick={() => navigator.clipboard?.writeText(createQuickSummary(profile, data.visits, data.reminders, data.doctorNotes || [])).then(() => notify('Summary copied')).catch(() => notify('Clipboard access unavailable'))}><ClipboardList size={15}/> Copy summary</button><button className="button secondary" onClick={() => editProfile(profile)}><Pencil size={15}/> Edit profile</button></div></> : <div className="empty-state">Add a family profile to create a summary.</div>}
          <p className="profile-health-note">Summary is compiled from information saved in HealthOS. It does not verify diagnoses or replace a clinician's review.</p>
        </section></div>
    </>
  }

  function renderDoctorNotes() {
    const notes = (data.doctorNotes || []).filter(item => !doctorNoteProfileId || item.profileId === doctorNoteProfileId).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    return <><SectionHeading eyebrow="BEFORE THE NEXT APPOINTMENT" title="Notes for the doctor" detail="Save questions, symptoms or topics you want to remember to discuss. Type or speak; these notes are not sent to a doctor." action={<select value={doctorNoteProfileId} onChange={event => setDoctorNoteProfileId(event.target.value)}>{data.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select>} />
      <form className="panel doctor-notes-composer" onSubmit={saveDoctorNote}><div className="panel-title-row"><div><h3>{editingDoctorNoteId ? 'Edit doctor note' : 'What would you like to tell the doctor?'}</h3><p>For example: ask about recurring neck and shoulder pain, or clarify a report result.</p></div><span className="soft-tag">Private note</span></div><VoiceTextField multiline rows={5} value={doctorNoteDraft} onChange={setDoctorNoteDraft} language={language} placeholder="Type or speak a question, symptom or concern to discuss at the next appointment…" ariaLabel="Note to discuss with the doctor" className="doctor-note-voice-field"/><div className="doctor-note-actions"><span className="doctor-note-voice-hint">Use the microphone inside the note field to dictate; existing text is preserved.</span><div className="spacer"/><button type="button" className="button secondary" onClick={() => { setDoctorNoteDraft(''); setEditingDoctorNoteId(null) }}>Clear</button><button className="button primary" type="submit"><Check size={15}/>{editingDoctorNoteId ? 'Save changes' : 'Save note'}</button></div></form>
      <section className="panel doctor-notes-list"><div className="panel-title-row"><div><h3>Saved notes</h3><p>Keep these topics ready for the next appointment.</p></div><span className="count-pill">{notes.length} notes</span></div>{notes.length ? notes.map(note => <article className="doctor-note-card" key={note.id}><div className="doctor-note-date">{note.createdAt ? formatDate(note.createdAt.slice(0,10)) : 'Date not recorded'}</div><p>{note.text}</p><div className="doctor-note-actions"><button className="button secondary small" onClick={() => { setDoctorNoteDraft(note.text); setDoctorNoteProfileId(note.profileId); setEditingDoctorNoteId(note.id) }}><Pencil size={13}/> Edit</button><button className="button danger-outline small" onClick={() => deleteDoctorNote(note.id)}><Trash2 size={13}/> Delete</button></div></article>) : <div className="empty-state"><NotebookPen size={24}/><strong>No notes saved yet</strong><p>Add a question or concern you want to remember at the next doctor visit.</p></div>}</section>
    </>
  }

  function renderReminders() {
    return <><SectionHeading eyebrow="GENTLE NUDGES" title="Reminders" detail="Keep tests and follow-ups visible, without relying on memory alone." action={<button className="button primary" onClick={() => setShowReminderForm(v => !v)}><Plus size={15} /> Add reminder</button>} />
      <div className="reminder-hero"><div className="reminder-hero-icon"><Bell size={22} /></div><div><strong>{upcomingReminders.length} upcoming reminders</strong><p>In-app reminders are stored on this device. Browser notifications are optional and may not fire when the browser is closed.</p></div><div className="reminder-hero-actions"><button className="button light" onClick={enableNotifications}><Bell size={14} /> Enable notifications</button><button className="button light" onClick={simulateTomorrow}><Play size={14} /> Simulate tomorrow</button></div></div>
      {pendingReminder && <div className="panel pending-reminder"><div className="eyebrow">REVIEW REMINDER</div><h3>Confirm reminder details</h3><div className="form-grid"><label>Family member<select value={pendingReminder.profileId || ''} onChange={e => setPendingReminder({ ...pendingReminder, profileId: e.target.value })}>{data.profiles.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><label>Reminder<VoiceTextField value={pendingReminder.event} onChange={event => setPendingReminder(current => ({ ...current, event }))} language={language} placeholder="Reminder description" /></label><label>Date<input type="date" value={pendingReminder.date} onChange={e => setPendingReminder({ ...pendingReminder, date: e.target.value })} /></label></div><div className="confirm-actions"><button className="button secondary" onClick={() => setPendingReminder(null)}>Cancel</button><button className="button primary" onClick={confirmReminder}><Check size={15} /> Save reminder</button></div></div>}
      {showReminderForm && <form className="panel reminder-form" onSubmit={addManualReminder}><div className="panel-title-row"><h3>Create a reminder</h3><IconButton label="Close form" onClick={() => setShowReminderForm(false)}><X size={16} /></IconButton></div><div className="form-grid"><label>Family member<select value={newReminder.profileId} onChange={e => setNewReminder({ ...newReminder, profileId: e.target.value })}>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Reminder name<VoiceTextField value={newReminder.title} onChange={title => setNewReminder(current => ({ ...current, title }))} language={language} placeholder="e.g. Blood test" /></label><label>Date<input type="date" value={newReminder.date} onChange={e => setNewReminder({ ...newReminder, date: e.target.value })} /></label><label>Type<select value={newReminder.kind} onChange={e => setNewReminder({ ...newReminder, kind: e.target.value })}><option>Test</option><option>Follow-up</option><option>Appointment</option><option>Personal reminder</option></select></label></div><div className="confirm-actions"><button type="button" className="button secondary" onClick={() => setShowReminderForm(false)}>Cancel</button><button className="button primary" type="submit"><Check size={15} /> Save reminder</button></div></form>}
      <section className="panel reminders-panel"><div className="panel-title-row"><div><h3>Upcoming</h3><p>Mark an item complete when it has been done.</p></div><span className="count-pill">{upcomingReminders.length} pending</span></div>
        {upcomingReminders.length ? upcomingReminders.map(reminder => <ReminderRow key={reminder.id} reminder={reminder} profile={profileById[reminder.profileId]} onToggle={toggleReminder} onDelete={deleteReminder} onEdit={editReminder} />) : <div className="empty-state"><CheckCircle2 size={25} /><strong>All caught up</strong><p>No upcoming reminders. Add one whenever you need it.</p></div>}
      </section>
      {!!data.reminders.filter(item => item.done).length && <section className="panel reminders-panel"><h3>Completed</h3>{data.reminders.filter(item => item.done).map(reminder => <ReminderRow key={reminder.id} reminder={reminder} profile={profileById[reminder.profileId]} onToggle={toggleReminder} onDelete={deleteReminder} onEdit={editReminder} />)}</section>}
    </>
  }

  function renderReports() {
    const sampleFileName = reportFile?.name || 'Sample report'
    return <><SectionHeading eyebrow="UNDERSTAND THE PAPERWORK" title="Reports & documents" detail="A simple explanation of what a report says, without making a diagnosis." action={<button className="button primary" onClick={() => fileInputRef.current?.click()}><Upload size={15} /> Upload report</button>} />
      <input ref={fileInputRef} type="file" accept="image/*,.pdf,application/pdf" hidden onChange={event => handleReportUpload(event.target.files?.[0])} />
      <div className="upload-drop" onClick={() => fileInputRef.current?.click()} role="button" tabIndex="0" onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}><div className="upload-icon"><Upload size={22} /></div><strong>{reportFile ? reportFile.name : 'Choose a report to explore'}</strong><span>PDF or image · prototype uses a clearly labelled sample explanation</span><button className="button secondary" type="button">Browse files</button></div>
      <div className="report-explainer panel"><div className="report-top"><div><div className="eyebrow">DEMO REPORT · FICTIONAL SAMPLE</div><h3>Blood glucose report</h3><p>{sampleFileName} · Example result</p></div><span className="mock-tag">MOCK OCR</span></div>
        <div className="result-number"><div><span>Fasting glucose</span><strong>126 <small>mg/dL</small></strong><small className="reference">Sample reference range: 70–99 mg/dL</small></div><span className="range-flag">Outside sample range</span></div>
        <div className="plain-explanation"><div className="explanation-icon"><Sparkles size={16} /></div><div><strong>What this term means</strong><p>Fasting glucose is the amount of glucose (sugar) measured in blood after a period without eating. The sample value shown here is above the reference range printed in this fictional example. A single result cannot explain someone's overall health.</p></div></div>
        <div className="doctor-questions"><strong>Questions you could ask your doctor</strong><ul><li>What does this result mean in my overall health context?</li><li>Do I need to repeat this test or discuss any other results?</li><li>When should I bring my next report for review?</li></ul></div>
        <div className="medical-disclaimer"><ShieldCheck size={16} /><span>This helps you understand a report; it is not a diagnosis. Please discuss your results with your doctor.</span></div>
        <div className="confirm-actions"><button className="button secondary" onClick={() => { setReportFile(null); notify('Report selection cleared') }}>Clear selection</button><button className="button primary" onClick={saveSampleReport}><Check size={15} /> Save sample explanation</button></div>
      </div>
      {!!data.reports.length && <section className="panel report-list-panel"><h3>Saved reports</h3>{data.reports.map(report => <div className="saved-report" key={report.id}><FileText size={18} /><div><strong>{report.fileName}</strong><span>{profileById[report.profileId]?.name || 'Family'} · {formatDate(report.date)} · {report.category}</span></div><IconButton label="Edit report" onClick={() => editReport(report)}><Pencil size={15}/></IconButton><IconButton label="Delete report" onClick={() => { if (window.confirm('Delete this saved report?')) updateData(current => ({ ...current, reports: current.reports.filter(item => item.id !== report.id) })) }}><Trash2 size={15} /></IconButton></div>)}</section>}
    </>
  }

  function renderSettings() {
    return <><SectionHeading eyebrow="YOUR PREFERENCES" title="Settings & privacy" detail="Manage family profiles, language, backups and account privacy." />
      <section className="panel settings-panel"><div className="settings-section"><div className="settings-icon"><Languages size={19} /></div><div className="settings-copy"><h3>Response language</h3><p>Choose the language used for spoken replies where browser voices are available.</p></div><select value={language} onChange={e => changeLanguage(e.target.value)}>{languages.map(lang => <option value={lang.code} key={lang.code}>{lang.label}</option>)}</select></div>
        <div className="settings-divider" />
        <div className="settings-section"><div className="settings-icon"><Users size={19} /></div><div className="settings-copy"><h3>Family profiles</h3><p>Delete a profile and its associated visits, reports and reminders.</p>{data.profiles.map(profile => <div className="managed-profile" key={profile.id}><div className="managed-profile-left"><Avatar profile={profile} size="sm" /><span>{profile.name}</span></div><div className="managed-profile-actions"><button className="button secondary small" onClick={() => editProfile(profile)}><Pencil size={13} /> Edit</button><button className="button danger-outline small" onClick={() => deleteProfile(profile)}><Trash2 size={13} /> Delete</button></div></div>)}</div><button className="button secondary" onClick={addProfile}><Plus size={14} /> Add</button></div>
        <div className="settings-divider" />
        <div className="settings-section"><div className="settings-icon"><ShieldCheck size={19} /></div><div className="settings-copy"><h3>Account and data privacy</h3><p>{authSession?.demo ? 'You are using a local demo account. Data is separated by the email typed for this browser profile, but it is not a verified online account.' : 'Your account is authenticated. If Supabase cloud sync is configured, records are stored in a user-specific row protected by row-level security.'} Local browser storage is not encrypted medical storage.</p><span className="settings-status"><CheckCircle2 size={14} /> {syncStatus || (authSession?.demo ? 'Local demo storage' : 'Account session active')}</span></div></div>
      </section>
      <section className="panel backup-panel"><div className="settings-section"><div className="settings-icon"><Download size={19}/></div><div className="settings-copy"><h3>Backup and restore</h3><p>Download a JSON backup containing profiles, allergies, vaccinations, visits, reminders, reports and doctor notes. Keep it somewhere private. Importing replaces the current account's HealthOS data.</p></div></div><div className="backup-actions"><button className="button secondary" onClick={exportBackup}><Download size={15}/> Download backup</button><button className="button primary" onClick={() => backupInputRef.current?.click()}><UploadCloud size={15}/> Restore backup</button><input ref={backupInputRef} hidden type="file" accept=".json,application/json" onChange={importBackup}/></div></section>
      {authSession?.demo && (
  <section className="panel settings-actions">
    <div>
      <h3>Sample family history</h3>
      <p>
        Add the fictional Amma and Appa visit records,
        restore their condition checkboxes, and preserve
        existing demo records.
      </p>
    </div>

    <div className="backup-actions">
      <button
        className="button secondary"
        onClick={restoreFictionalSampleHistory}
      >
        <Download size={15} />
        Restore sample records
      </button>

      <button
        className="button secondary"
        onClick={resetDemo}
      >
        <RotateCcw size={15} />
        Reset demo
      </button>
    </div>
  </section>
)}
      <section className="danger-zone"><div><strong>Delete all my data</strong><p>Remove HealthOS profiles, visits, reminders, reports, vaccination records and doctor notes from this account.</p></div><button className="button danger" onClick={deleteAllData}><Trash2 size={15} /> Delete all data</button></section>
      <div className="version-note">HealthOS prototype · Family data is user-entered · Not for medical decision-making</div>
    </>
  }

 function completeAuth(session) {
  localStorage.removeItem('healthos-demo-session')

  // Switch to this authenticated user's own storage.
  setStorageScope(session.user.id)

  // Load only this user's local data, or an empty workspace.
  setData(loadData(emptyData))

  setCloudReady(false)
  setAuthSession(session)
}
  function completeDemoLogin(user) {
    const email = String(user.email || 'demo@healthos.local').trim().toLowerCase()
    const session = { ...user, email, demo: true, user: { id: `demo:${email}`, email }, name: user.name || email.split('@')[0] }
    setStorageScope(`demo-${email}`)
    setData(loadData(createInitialData()))
    localStorage.setItem('healthos-demo-session', JSON.stringify(session))
    setCloudReady(true)
    setAuthSession(session)
  }
  async function logoutDemo() {
    try { await signOut(authSession) } finally {
      setAuthSession(null); setData(emptyData); setCloudReady(false); setAccountMenuOpen(false); setSyncStatus('')
    }
  }

  function renderSpecialists() {
    return <><SectionHeading eyebrow="CARE NAVIGATION GUIDE" title="Find a specialist" detail="Describe a concern to see which type of doctor commonly handles that area. This is general navigation information, not a diagnosis." />
      <section className="panel specialist-panel"><label className="specialist-search-label" htmlFor="problem-search">What problem or concern would you like to discuss?</label><VoiceTextField id="problem-search" multiline rows={3} value={problemInput} onChange={setProblemInput} language={language} placeholder="For example: blurred vision, knee pain, frequent headaches, acidity…" ariaLabel="Describe a health concern" className="specialist-voice-field"/><div className="specialist-actions"><button className="button primary" onClick={() => setSpecialistSuggestions(getSpecialistSuggestions(problemInput))} disabled={!problemInput.trim()}><Search size={15}/> Suggest specialisation</button><button className="button secondary" onClick={() => { setProblemInput(''); setSpecialistSuggestions([]) }}>Clear</button></div>
      {specialistSuggestions.length > 0 && <div className="specialist-results"><h3>Possible specialist types to discuss</h3>{specialistSuggestions.map(item => <div className="specialist-result" key={item.title}><div className="specialist-result-icon"><Stethoscope size={20}/></div><div><strong>{item.title}</strong><span>{item.area}</span></div><button className="button secondary small" onClick={() => { navigator.clipboard?.writeText(item.title).then(() => notify(`${item.title} copied. You can add it beside the doctor name.`)).catch(() => notify(`Suggested specialisation: ${item.title}`)); }}>Copy specialisation</button></div>)}</div>}
      {problemInput.trim() && specialistSuggestions.length === 0 && <p className="specialist-no-match">No specific match in this prototype's guide. A general physician can help identify an appropriate next step.</p>}
      <div className="medical-disclaimer specialist-disclaimer"><ShieldCheck size={16}/><span>This guide does not identify a disease or replace professional assessment. For severe or sudden symptoms, seek urgent medical care.</span></div></section>
    </>
  }

  const pageTitle = ({ home: 'Overview', family: 'Profiles & summary', memory: 'Health memory', 'doctor-notes': 'Notes for doctor', timeline: 'Family timeline', reminders: 'Reminders', reports: 'Reports', specialists: 'Find a specialist', settings: 'Settings' })[activePage] || 'Overview'
  const renderPage = () => ({ home: renderHome, family: renderFamilyProfiles, memory: renderMemory, 'doctor-notes': renderDoctorNotes, timeline: renderTimeline, reminders: renderReminders, reports: renderReports, specialists: renderSpecialists, settings: renderSettings })[activePage]?.() || renderHome()

  if (!authSession) return <AuthGate onContinue={completeAuth} onDemo={completeDemoLogin} />

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><HeartPulse size={21} /></div><div><strong>health<span>OS</span></strong><small>FAMILY HEALTH MEMORY</small></div></div>
      <div className="sidebar-label">WORKSPACE</div><nav className="main-nav">{navItems.map(item => <button key={item.id} className={`nav-item ${activePage === item.id ? 'active' : ''}`} onClick={() => setActivePage(item.id)}><item.icon size={18} /><span>{item.label}</span>{item.count > 0 && <small>{item.count}</small>}</button>)}</nav>
      <div className="sidebar-spacer" /><div className="sidebar-family"><div className="sidebar-label">YOUR FAMILY</div>{data.profiles.slice(0, 4).map(profile => <button key={profile.id} className={`sidebar-person ${selectedProfileId === profile.id ? 'current' : ''}`} onClick={() => setSelectedProfileId(profile.id)}><Avatar profile={profile} size="sm" /><span>{profile.name}</span><span className="online-dot" /></button>)}<button className="sidebar-add" onClick={addProfile}><Plus size={14} /> Add family member</button></div>
      <button className={`nav-item settings-nav ${activePage === 'settings' ? 'active' : ''}`} onClick={() => setActivePage('settings')}><Settings size={18} /><span>Settings & privacy</span></button>
      <div className="sidebar-foot"><div className="sidebar-foot-icon"><ShieldCheck size={16} /></div><div><strong>Your data stays here</strong><span>{authSession?.demo ? 'Local demo account' : syncStatus || 'Account storage'}</span></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="mobile-brand"><div className="brand-mark"><HeartPulse size={18} /></div><strong>health<span>OS</span></strong></div><div className="breadcrumbs"><span>HealthOS</span><span>/</span><strong>{pageTitle}</strong></div><div className="top-actions"><div className="demo-indicator"><span /> {authSession?.demo ? 'DEMO MODE' : 'ACCOUNT SYNC'}</div><select className="language-select" value={language} onChange={e => changeLanguage(e.target.value)} aria-label="Response language">{languages.map(lang => <option key={lang.code} value={lang.code}>{lang.label}</option>)}</select><div className="account-menu-wrap"><button className="top-avatar" onClick={() => setAccountMenuOpen(value => !value)} aria-expanded={accountMenuOpen} aria-label="Open owner account menu" title={`Owner account: ${authSession?.email || ''}`}>{(authSession?.name || authSession?.email || 'P').slice(0,1).toUpperCase()}</button>{accountMenuOpen && <div className="account-dropdown"><div className="account-dropdown-title"><UserCircle2 size={18}/><div><strong>Owner account</strong><span>{authSession?.demo ? 'Local demo' : 'Signed in'}</span></div></div><div className="account-owner-name">{authSession?.name || 'HealthOS owner'}</div><div className="account-owner-email">{authSession?.email || 'No email available'}</div><div className="account-dropdown-rule"/><button type="button" className="account-logout" onClick={logoutDemo}><LogOut size={15}/> Log out</button></div>}</div></div></header>
      <div className="content-wrap">{renderPage()}<footer className="app-footer"><span>© HealthOS · Your Health. Your Memory. Your Voice.</span><span>Prototype · Fictional demo records · Not for medical decision-making</span></footer></div>
    </main>
    <nav className="mobile-nav">{[{ id: 'home', label: 'Home', icon: Home }, { id: 'family', label: 'Family', icon: Users }, { id: 'memory', label: 'Memory', icon: FileHeart }, { id: 'doctor-notes', label: 'Doctor notes', icon: NotebookPen }, { id: 'reminders', label: 'Reminders', icon: Bell }, { id: 'settings', label: 'Settings', icon: Settings }].map(item => <button key={item.id} className={activePage === item.id ? 'active' : ''} onClick={() => setActivePage(item.id)}><item.icon size={18} /><span>{item.label}</span></button>)}</nav>
    {openVisitMemory && <div className="modal-backdrop memory-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpenVisitMemory(null) }}><section className="memory-detail-modal" role="dialog" aria-modal="true" aria-labelledby="memory-detail-title"><div className="memory-detail-header"><div><div className="eyebrow">ACCESSIBLE HEALTH MEMORY</div><h2 id="memory-detail-title">{profileById[openVisitMemory.profileId]?.name || 'Family member'} · {formatDate(openVisitMemory.visitDate)}</h2></div><IconButton label="Close memory" onClick={() => setOpenVisitMemory(null)}><X size={22}/></IconButton></div><div className="memory-detail-doctor"><strong>{openVisitMemory.doctor || 'Doctor visit'}</strong>{openVisitMemory.specialization && <span>{openVisitMemory.specialization}</span>}</div><div className="memory-detail-grid"><div><small>TEST / TOPIC</small><strong>{openVisitMemory.test || 'Not recorded'}</strong></div><div><small>TEST DATE</small><strong>{openVisitMemory.testDate ? formatDate(openVisitMemory.testDate) : 'Not recorded'}</strong></div><div><small>NEXT FOLLOW-UP</small><strong>{openVisitMemory.followUpDate ? formatDate(openVisitMemory.followUpDate) : 'Not recorded'}</strong></div><div><small>MEDICINES RECORDED</small><strong>{openVisitMemory.medicines || 'Not recorded'}</strong></div></div>{openVisitMemory.notes && <div className="memory-detail-section"><h3>Doctor instructions / notes</h3><p>{openVisitMemory.notes}</p></div>}{openVisitMemory.transcript && <div className="memory-detail-section"><h3>Original transcript</h3><p>{openVisitMemory.transcript}</p></div>}<div className="memory-detail-actions"><button className="button primary" onClick={() => readVisitMemory(openVisitMemory)}>{readingMemoryId === openVisitMemory.id ? <VolumeX size={18}/> : <Volume2 size={18}/>} {readingMemoryId === openVisitMemory.id ? 'Stop reading' : 'Read entire memory aloud'}</button><button className="button secondary" onClick={() => { const item = openVisitMemory; setOpenVisitMemory(null); editVisit(item) }}><Pencil size={17}/> Edit all details</button></div><p className="memory-accessibility-note">Large text view · You can use the speaker button to hear this entire saved memory.</p></section></div>}
    {visitEditor && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setVisitEditor(null) }}><form className="profile-modal data-editor-modal" role="dialog" aria-modal="true" onSubmit={saveVisitEdit}><div className="profile-modal-head"><div><div className="eyebrow">EDIT SAVED HEALTH MEMORY</div><h2>Edit every visit detail</h2><p>All fields can be corrected. Linked reminders will be refreshed when dates change.</p></div><IconButton label="Close" onClick={() => setVisitEditor(null)}><X size={18}/></IconButton></div><div className="form-grid"><label>Family member<select value={visitEditor.profileId} onChange={e => setVisitEditor({...visitEditor, profileId:e.target.value})}>{data.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label><label>Doctor name<VoiceTextField value={visitEditor.doctor || ''} onChange={doctor => setVisitEditor(current => ({...current, doctor}))} language={language}/></label><label>Specialisation<VoiceTextField value={visitEditor.specialization || ''} onChange={specialization => setVisitEditor(current => ({...current, specialization}))} language={language}/></label><label>Visit date<input required type="date" value={visitEditor.visitDate || ''} onChange={e => setVisitEditor({...visitEditor, visitDate:e.target.value, testDate: visitEditor.testDateSource === 'same-as-visit' ? e.target.value : visitEditor.testDate})}/></label><label>Test / topic<VoiceTextField value={visitEditor.test || ''} onChange={test => setVisitEditor(current => ({...current, test}))} language={language}/></label><label>Test date<input type="date" value={visitEditor.testDate || ''} onChange={e => setVisitEditor({...visitEditor, testDate:e.target.value, testDateSource:'manual'})}/></label><label>Follow-up date<input type="date" value={visitEditor.followUpDate || ''} onChange={e => setVisitEditor({...visitEditor, followUpDate:e.target.value})}/></label><label>Medicines / dose / timing<VoiceTextField value={visitEditor.medicines || ''} onChange={medicines => setVisitEditor(current => ({...current, medicines}))} language={language}/></label><label className="wide-field">Instructions / notes<VoiceTextField multiline rows={3} value={visitEditor.notes || ''} onChange={notes => setVisitEditor(current => ({...current, notes}))} language={language}/></label><label className="wide-field">Original transcript<VoiceTextField multiline rows={3} value={visitEditor.transcript || ''} onChange={transcript => setVisitEditor(current => ({...current, transcript}))} language={language}/></label></div><div className="profile-modal-actions"><button type="button" className="button secondary" onClick={() => setVisitEditor(null)}>Cancel</button><button className="button primary" type="submit"><Check size={15}/> Save all changes</button></div></form></div>}
    {reminderEditor && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setReminderEditor(null) }}><form className="profile-modal data-editor-modal" role="dialog" aria-modal="true" onSubmit={saveReminderEdit}><div className="profile-modal-head"><div><div className="eyebrow">EDIT REMINDER</div><h2>Update reminder</h2></div><IconButton label="Close" onClick={() => setReminderEditor(null)}><X size={18}/></IconButton></div><div className="form-grid"><label>Family member<select value={reminderEditor.profileId} onChange={e => setReminderEditor({...reminderEditor, profileId:e.target.value})}>{data.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label><label>Reminder title<VoiceTextField value={reminderEditor.title} onChange={title => setReminderEditor(current => ({...current, title}))} language={language}/></label><label>Date<input type="date" value={reminderEditor.date} onChange={e => setReminderEditor({...reminderEditor, date:e.target.value})}/></label><label>Type<VoiceTextField value={reminderEditor.kind || ''} onChange={kind => setReminderEditor(current => ({...current, kind}))} language={language}/></label></div><div className="profile-modal-actions"><button type="button" className="button secondary" onClick={() => setReminderEditor(null)}>Cancel</button><button className="button primary" type="submit">Save reminder</button></div></form></div>}
    {reportEditor && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setReportEditor(null) }}><form className="profile-modal data-editor-modal" role="dialog" aria-modal="true" onSubmit={saveReportEdit}><div className="profile-modal-head"><div><div className="eyebrow">EDIT SAVED REPORT</div><h2>Update report details</h2></div><IconButton label="Close" onClick={() => setReportEditor(null)}><X size={18}/></IconButton></div><div className="form-grid"><label>Family member<select value={reportEditor.profileId} onChange={e => setReportEditor({...reportEditor, profileId:e.target.value})}>{data.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label><label>File / report name<VoiceTextField value={reportEditor.fileName || ''} onChange={fileName => setReportEditor(current => ({...current, fileName}))} language={language}/></label><label>Date<input type="date" value={reportEditor.date || ''} onChange={e => setReportEditor({...reportEditor, date:e.target.value})}/></label><label>Category<VoiceTextField value={reportEditor.category || ''} onChange={category => setReportEditor(current => ({...current, category}))} language={language}/></label><label className="wide-field">Summary / explanation<VoiceTextField multiline rows={4} value={reportEditor.summary || ''} onChange={summary => setReportEditor(current => ({...current, summary}))} language={language}/></label></div><div className="profile-modal-actions"><button type="button" className="button secondary" onClick={() => setReportEditor(null)}>Cancel</button><button className="button primary" type="submit">Save report</button></div></form></div>}
    {profileModalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setProfileModalOpen(false) }}>
      <form className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" onSubmit={saveProfileForm}>
        <div className="profile-modal-head"><div><div className="eyebrow">FAMILY HEALTH PROFILE</div><h2 id="profile-modal-title">{editingProfileId ? 'Edit family member' : 'Add family member'}</h2><p>Keep basic details together. You can leave optional fields blank.</p></div><IconButton label="Close" onClick={() => setProfileModalOpen(false)}><X size={18} /></IconButton></div>
        <div className="form-grid profile-fields">
          <label>Name *<VoiceTextField autoFocus required maxLength={60} value={profileForm.name} onChange={name => setProfileForm(current => ({...current, name}))} language={language} placeholder="e.g. Amma or Lakshmi" /></label>
          <label>Relationship<select value={profileForm.relation} onChange={event => setProfileForm({ ...profileForm, relation: event.target.value })}><option>Family member</option><option>Mother</option><option>Father</option><option>Spouse</option><option>Child</option><option>Sibling</option><option>Grandparent</option><option>Other</option></select></label>
          <label>Age (years)<input type="number" min="0" max="120" step="1" value={profileForm.age} onChange={event => setProfileForm({ ...profileForm, age: event.target.value })} placeholder="e.g. 64" /></label>
          <label>Gender<select value={profileForm.gender} onChange={event => setProfileForm({ ...profileForm, gender: event.target.value })}><option value="">Prefer not to say / not set</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select></label>
          <label>Weight (kg)<input type="number" min="0.1" max="500" step="0.1" value={profileForm.weightKg} onChange={event => setProfileForm({ ...profileForm, weightKg: event.target.value })} placeholder="e.g. 62.5" /></label>
          <label>Weight last checked<input type="date" value={profileForm.weightCheckedAt} onChange={event => setProfileForm({ ...profileForm, weightCheckedAt: event.target.value })} disabled={!profileForm.weightKg} /></label>
          <label>Blood group<select value={profileForm.bloodGroup} onChange={event => setProfileForm({ ...profileForm, bloodGroup: event.target.value })}><option value="">Not recorded</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown'].map(value => <option key={value}>{value}</option>)}</select></label>
        </div>
        <div className="condition-section"><div className="condition-heading"><strong>Food allergies</strong><span>Optional · Select all that apply</span></div><div className="condition-grid allergy-grid">{FOOD_ALLERGY_OPTIONS.map(([value, label]) => <label className="condition-option" key={value}><input type="checkbox" checked={(profileForm.foodAllergies || []).includes(value)} onChange={() => toggleFoodAllergy(value)} /><span>{label}</span></label>)}</div>{(profileForm.foodAllergies || []).includes('other') && <label className="other-condition-label">Other food allergy<VoiceTextField value={profileForm.otherFoodAllergy} onChange={otherFoodAllergy => setProfileForm(current => ({...current, otherFoodAllergy}))} language={language} placeholder="Describe the allergy as provided by the family" /></label>}</div>
        <div className="condition-section vaccination-section"><div className="condition-heading"><div><strong>Vaccination records</strong><span>Enter dates from the person's vaccination card or clinician's advice.</span></div><div className="vaccination-add"><select value={vaccinePreset} onChange={event => setVaccinePreset(event.target.value)}>{VACCINE_PRESETS.map(item => <option key={item}>{item}</option>)}</select><button type="button" className="button secondary small" onClick={() => { setProfileForm(current => ({ ...current, vaccinations: [...(current.vaccinations || []), { id: `vac-${Date.now()}`, name: vaccinePreset === 'Other vaccination' ? '' : vaccinePreset, lastDoseDate: '', nextBoosterDate: '', notes: '' }] })) }}><Plus size={13}/> Add vaccine</button></div></div>
          {(profileForm.vaccinations || []).length === 0 && <p className="vaccination-empty">No vaccination records added yet. Add any vaccinations relevant to this person.</p>}
          {(profileForm.vaccinations || []).map(vaccine => <div className="vaccination-row" key={vaccine.id}><label>Vaccine name<VoiceTextField value={vaccine.name} onChange={name => updateVaccination(vaccine.id, 'name', name)} language={language} placeholder="Enter vaccine name" /></label><label>Last dose date<input type="date" value={vaccine.lastDoseDate || ''} onChange={event => updateVaccination(vaccine.id, 'lastDoseDate', event.target.value)} /></label><label>Next booster date<input type="date" value={vaccine.nextBoosterDate || ''} onChange={event => updateVaccination(vaccine.id, 'nextBoosterDate', event.target.value)} /></label><label>Notes<VoiceTextField value={vaccine.notes || ''} onChange={notes => updateVaccination(vaccine.id, 'notes', notes)} language={language} placeholder="Optional" /></label><IconButton label="Remove vaccination" onClick={() => removeVaccination(vaccine.id)}><Trash2 size={14}/></IconButton></div>)}
          <p className="profile-health-note">This is a record-keeping tool, not a vaccination schedule. There is no single universal list or booster interval for every person. Confirm which vaccines and dates apply with a qualified clinician.</p>
        </div>
        <div className="condition-section"><div className="condition-heading"><strong>Health problems or known conditions</strong><span>Optional · Select all that apply</span></div>
          <div className="condition-grid">
            {[
              ['diabetes', 'Diabetes / sugar'],
              ['high_blood_pressure', 'High blood pressure / BP'],
              ['heart_condition', 'Heart-related condition'],
              ['asthma', 'Asthma'],
              ['thyroid_condition', 'Hypothyroidism / thyroid condition'],
              ['kidney_condition', 'Kidney condition'],
              ['migraine', 'Migraine'],
              ['cataract', 'Cataract-related changes'],
              ['anemia', 'Iron deficiency anaemia'],
              ['arthritis', 'Arthritis'],
              ['knee_pain', 'Knee pain (reported)'],
              ['lower_back_pain', 'Lower back pain (reported)'],
              ['hearing_difficulty', 'Hearing difficulty (reported)'],
              ['other', 'Other condition'],
              ['none', 'No known conditions'],
            ].map(([value, label]) => <label className="condition-option" key={value}><input type="checkbox" checked={(profileForm.healthConditions || []).includes(value)} onChange={() => toggleProfileCondition(value)} /><span>{label}</span></label>)}
          </div>
          {(profileForm.healthConditions || []).includes('other') && <label className="other-condition-label">Other condition (as described by the family)<VoiceTextField value={profileForm.otherCondition} onChange={otherCondition => setProfileForm(current => ({...current, otherCondition}))} language={language} placeholder="Enter condition name" /></label>}
          <p className="profile-health-note">These are family-entered notes only. They are not verified diagnoses and HealthOS does not provide medical advice.</p>
        </div>
        <div className="profile-modal-actions"><button type="button" className="button secondary" onClick={() => setProfileModalOpen(false)}>Cancel</button><button type="submit" className="button primary"><Check size={15} /> {editingProfileId ? 'Save changes' : 'Add family member'}</button></div>
      </form>
    </div>}
    {toast && <div className="toast"><CheckCircle2 size={17} />{toast}<button onClick={() => setToast('')}><X size={14} /></button></div>}
  </div>
}

export default App
