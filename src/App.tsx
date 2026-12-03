import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type ReactNode } from 'react'
import { toPng } from 'html-to-image'
import {
  ArrowLeft, Check, ChevronLeft, ChevronRight, CircleHelp, Clapperboard,
  Database, Download, FileArchive, FileJson, Github, ImageDown, Info, Keyboard, Layers3,
  LockKeyhole, Menu, MessageSquare, Music2, Pause, Play, Plus, RotateCcw, Search, ShieldCheck,
  SlidersHorizontal, Sparkles, Trash2, Upload, X, Youtube,
} from 'lucide-react'
import { computeMetrics, filterPeriod, formatDuration } from './core/analytics'
import { buildDemoEvents } from './core/demo'
import { buildStory } from './core/story'
import { clearSession, loadSession, saveSession } from './core/storage'
import { useHomeMotion } from './motion/useHomeMotion'
import type { ImportReport, ImportResult, NormalizedEvent, SourceId, StoryCardData, ThemeId } from './types'

type Route = 'home' | 'platforms' | 'import' | 'dashboard' | 'studio' | 'privacy'

interface Platform {
  id: SourceId
  name: string
  category: string
  status: 'Available' | 'Needs setup'
  formats: string
  description: string
  accent: string
  icon: ReactNode
}

const platforms: Platform[] = [
  { id: 'chatgpt', name: 'ChatGPT', category: 'AI', status: 'Available', formats: 'ZIP or conversations.json', description: 'Messages, active days, streaks, local word counts and conversation titles.', accent: '#c9ff52', icon: <MessageSquare /> },
  { id: 'youtube', name: 'YouTube', category: 'Video', status: 'Available', formats: 'Takeout JSON or HTML', description: 'Watch events, recurring videos and active dates when present.', accent: '#ff897a', icon: <Youtube /> },
  { id: 'netflix', name: 'Netflix', category: 'Video', status: 'Available', formats: 'ViewingActivity.csv', description: 'Viewing records, distinct titles and active days. No invented watch duration.', accent: '#f6abff', icon: <Clapperboard /> },
  { id: 'spotify', name: 'Spotify', category: 'Music', status: 'Available', formats: 'Extended history JSON', description: 'Tracks, artists, streams and actual milliseconds played when supplied.', accent: '#9be7ff', icon: <Music2 /> },
  { id: 'github', name: 'GitHub', category: 'Coding', status: 'Needs setup', formats: 'Contribution CSV fallback', description: 'Visible contributions from a user-prepared CSV. Account connection is not yet enabled.', accent: '#d5c6ff', icon: <Github /> },
  { id: 'generic', name: 'Any CSV or JSON', category: 'Other', status: 'Available', formats: 'CSV or JSON', description: 'Automatic field matching for dates, labels and durations in your own activity export.', accent: '#ffd3a9', icon: <Database /> },
]

const themes: { id: ThemeId; name: string; colors: string[]; description: string }[] = [
  { id: 'forest', name: 'Forest signal', colors: ['#101a16', '#c9ff52', '#d9c8ff'], description: 'The Yearmix original. Dark, crisp and electric.' },
  { id: 'neon', name: 'Night shift', colors: ['#0c0d18', '#78f5ff', '#ff82d8'], description: 'Cool blue light with a restless pink pulse.' },
  { id: 'editorial', name: 'Sunday print', colors: ['#f3efe4', '#1d211f', '#ff735d'], description: 'Warm paper, sharp type and one loud annotation.' },
  { id: 'retro', name: 'Tape deck', colors: ['#291d38', '#f9c856', '#ff8069'], description: 'A worn-in palette with late-night energy.' },
  { id: 'midnight', name: 'Deep space', colors: ['#05080f', '#b9c9ff', '#7f6cff'], description: 'Quiet, atmospheric and built for big numbers.' },
]

const sourceName = (source: SourceId) => platforms.find((platform) => platform.id === source)?.name ?? source

const navigate = (route: Route) => {
  window.location.hash = route === 'home' ? '' : route
}

const getRoute = (): Route => {
  const value = window.location.hash.replace('#', '')
  return ['platforms', 'import', 'dashboard', 'studio', 'privacy'].includes(value) ? value as Route : 'home'
}

function App() {
  const [route, setRoute] = useState<Route>(getRoute)
  const [events, setEvents] = useState<NormalizedEvent[]>([])
  const [reports, setReports] = useState<ImportReport[]>([])
  const [selectedSource, setSelectedSource] = useState<SourceId>('chatgpt')
  const [theme, setTheme] = useState<ThemeId>('forest')
  const [storyOpen, setStoryOpen] = useState(false)
  const [storyIndex, setStoryIndex] = useState(0)
  const [persist, setPersist] = useState(false)
  const [isDemo, setIsDemo] = useState(false)
  const [period, setPeriod] = useState({ start: '', end: '' })
  const [toast, setToast] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => {
    const onHash = () => { setRoute(getRoute()); setMobileMenu(false); window.scrollTo({ top: 0, behavior: 'instant' }) }
    window.addEventListener('hashchange', onHash)
    const saved = loadSession()
    if (saved) {
      setEvents(saved.events)
      setReports(saved.reports)
      setPersist(true)
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (persist && !isDemo && events.length > 0) saveSession({ events, reports, savedAt: new Date().toISOString() })
    else if (!persist) clearSession()
  }, [events, reports, persist, isDemo])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const filteredEvents = useMemo(() => filterPeriod(events, period.start || undefined, period.end || undefined), [events, period])
  const metrics = useMemo(() => computeMetrics(filteredEvents, 'combined', Intl.DateTimeFormat().resolvedOptions().timeZone), [filteredEvents])
  const sourceCount = new Set(filteredEvents.map((event) => event.source)).size
  const story = useMemo(() => buildStory(metrics, sourceCount), [metrics, sourceCount])

  const startDemo = () => {
    setEvents(buildDemoEvents())
    setReports([])
    setIsDemo(true)
    setPersist(false)
    setTheme('forest')
    setStoryIndex(0)
    setStoryOpen(true)
  }

  const addImport = (result: ImportResult) => {
    setEvents((current) => [...current.filter((event) => event.provenance.importId !== result.report.id), ...result.events])
    setReports((current) => [...current, result.report])
    setIsDemo(false)
    setToast(`${result.report.valid.toLocaleString()} records added from ${sourceName(result.report.source)}.`)
    navigate('dashboard')
  }

  const clearAll = () => {
    setEvents([])
    setReports([])
    setIsDemo(false)
    setPersist(false)
    clearSession()
    setToast('Local Yearmix data cleared.')
    navigate('home')
  }

  const removeSource = (source: SourceId) => {
    setEvents((current) => current.filter((event) => event.source !== source))
    setReports((current) => current.filter((report) => report.source !== source))
    setToast(`${sourceName(source)} removed from this device.`)
  }

  return (
    <div className="app-shell">
      <Header route={route} hasData={events.length > 0} mobileMenu={mobileMenu} setMobileMenu={setMobileMenu} />
      <main id="main-content" tabIndex={-1}>
        {route === 'home' && <Home onDemo={startDemo} onImport={(source) => { setSelectedSource(source); navigate('import') }} />}
        {route === 'platforms' && <Platforms onChoose={(source) => { setSelectedSource(source); navigate('import') }} />}
        {route === 'import' && <ImportPage selectedSource={selectedSource} setSelectedSource={setSelectedSource} onImported={addImport} />}
        {route === 'dashboard' && <Dashboard events={events} reports={reports} isDemo={isDemo} period={period} setPeriod={setPeriod} persist={persist} setPersist={setPersist} onRemove={removeSource} onClear={clearAll} onDemo={startDemo} onStory={() => { setStoryIndex(0); setStoryOpen(true) }} />}
        {route === 'studio' && <Studio events={filteredEvents} theme={theme} setTheme={setTheme} period={period} setPeriod={setPeriod} onStory={() => { setStoryIndex(0); setStoryOpen(true) }} />}
        {route === 'privacy' && <Privacy onClear={clearAll} hasData={events.length > 0} />}
      </main>
      {route !== 'home' && <Footer />}
      {storyOpen && <StoryPlayer cards={story} index={storyIndex} setIndex={setStoryIndex} theme={theme} isDemo={isDemo} metrics={metrics} onClose={() => setStoryOpen(false)} />}
      {toast && <div className="toast" role="status"><Check aria-hidden="true" />{toast}</div>}
    </div>
  )
}

function Header({ route, hasData, mobileMenu, setMobileMenu }: { route: Route; hasData: boolean; mobileMenu: boolean; setMobileMenu: (open: boolean) => void }) {
  return <header className="site-header">
    <div className="nav-wrap">
      <button className="wordmark" onClick={() => navigate('home')} aria-label="Yearmix home"><span>yearmix</span><i>.</i></button>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'} aria-label="Primary navigation">
        <button className={route === 'platforms' ? 'active' : ''} onClick={() => navigate('platforms')}>Platforms</button>
        <button className={route === 'privacy' ? 'active' : ''} onClick={() => navigate('privacy')}>Privacy</button>
        {hasData && <button className={route === 'dashboard' ? 'active' : ''} onClick={() => navigate('dashboard')}>My recap</button>}
      </nav>
      <div className="nav-actions">
        <button className="button button-small button-ghost desktop-only" onClick={() => navigate('import')}><Plus aria-hidden="true" />Add data</button>
        <button className="button button-small desktop-only" onClick={() => navigate(hasData ? 'studio' : 'import')}>{hasData ? 'Open studio' : 'Start free'}</button>
        <button className="icon-button mobile-only" aria-label={mobileMenu ? 'Close menu' : 'Open menu'} aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X /> : <Menu />}</button>
      </div>
    </div>
  </header>
}

function Home({ onDemo, onImport }: { onDemo: () => void; onImport: (source: SourceId) => void }) {
  const homeRef = useRef<HTMLDivElement>(null)
  useHomeMotion(homeRef)
  return <div ref={homeRef} className="home2">
    <section className="hero2">
      <div className="hero2-grid" aria-hidden="true" />
      <div className="hero2-glow" aria-hidden="true" />
      <div className="container hero2-layout">
        <div className="hero2-copy">
          <div className="hero2-kicker"><span>2026 REPLAY ENGINE</span><i />No account. No upload.</div>
          <h1 aria-label="Your year left a signal">
            <span className="hero2-line"><span>YOUR YEAR</span></span>
            <span className="hero2-line serif-line"><span>left a</span></span>
            <span className="hero2-line accent-line"><span>SIGNAL.</span></span>
          </h1>
          <p className="hero2-body">You lived it. Your apps kept the receipts. Yearmix turns official exports into one factual, full-screen story—and the raw files never leave your browser.</p>
          <div className="hero2-actions">
            <button className="button button-lime" onClick={() => onImport('chatgpt')}><Upload aria-hidden="true" />Build my Yearmix</button>
            <button className="button button-invert" onClick={onDemo}><Play aria-hidden="true" />Watch the sample</button>
          </div>
          <div className="hero2-sources" aria-label="Available sources">
            <span>Works with</span>
            {platforms.slice(0, 5).map((platform) => <button key={platform.id} onClick={() => onImport(platform.id)} aria-label={`Import ${platform.name}`}>{platform.icon}<span>{platform.name}</span></button>)}
          </div>
        </div>
        <HeroDeck onDemo={onDemo} />
      </div>
      <div className="hero2-scroll" aria-hidden="true"><span>SCROLL TO REMIX</span><i /></div>
      <div className="kinetic-strip" aria-hidden="true"><div>LISTEN <i /> LEARN <i /> CREATE <i /> PLAY <i /> REMEMBER <i /> LISTEN <i /> LEARN <i /> CREATE <i /> PLAY <i /> REMEMBER <i /></div></div>
    </section>

    <section className="signal-story" aria-label="How Yearmix works">
      <div className="signal-stage">
        <div className="signal-index" aria-hidden="true"><span>01</span><i /><span>03</span></div>
        <div className="signal-visual" aria-hidden="true">
          <div className="signal-orbit signal-orbit-primary" />
          <div className="signal-orbit signal-orbit-secondary" />
          <div className="signal-center"><span>Y</span></div>
          <div className="signal-record signal-record-one"><small>OCTOBER</small><strong>62</strong><span>prompts</span></div>
          <div className="signal-record signal-record-two"><small>LONGEST RUN</small><strong>17</strong><span>days</span></div>
        </div>
        <div className="signal-copy">
          <article className="signal-copy-step"><span>THE INPUT</span><h2>Bring the<br /><em>receipts.</em></h2><p>Drop in the official ZIP, JSON or CSV. A dedicated browser worker reads only the supported records.</p></article>
          <article className="signal-copy-step"><span>THE PROOF</span><h2>Numbers that<br /><em>hold up.</em></h2><p>Every count has coverage, provenance and a definition. Missing duration stays missing. Partial data says so.</p></article>
          <article className="signal-copy-step"><span>THE PAYOFF</span><h2>Then make it<br /><em>feel alive.</em></h2><p>Turn measured patterns into a cinematic recap, customize the world, and export only the fields you approve.</p></article>
        </div>
        <div className="signal-rail" aria-hidden="true"><span>IMPORT</span><span>PROVE</span><span>PLAY</span></div>
      </div>
    </section>

    <section className="receipt-section">
      <div className="receipt-intro container" data-reveal>
        <span className="section-tag">THE SOURCE MIX</span>
        <h2>Every app leaves a<br /><em>different kind of receipt.</em></h2>
        <p>Yearmix does not flatten unlike things into a fake total. Each adapter understands its own evidence, then the story combines only what can honestly be compared.</p>
      </div>
      <div className="receipt-viewport">
        <div className="receipt-track" data-stagger>
          {platforms.map((platform, index) => <button key={platform.id} className={`receipt-card receipt-card-${index + 1}`} onClick={() => onImport(platform.id)} style={{ '--platform': platform.accent } as React.CSSProperties}>
            <span className="receipt-number">0{index + 1}</span>
            <span className="receipt-icon">{platform.icon}</span>
            <span className="receipt-name">{platform.name}</span>
            <span className="receipt-format">{platform.formats}</span>
            <span className="receipt-status"><i />{platform.status}</span>
          </button>)}
        </div>
      </div>
      <div className="container receipt-action" data-reveal><button className="text-link" onClick={() => navigate('platforms')}>Explore every supported format</button></div>
    </section>

    <section className="proof2-section">
      <div className="container">
        <div className="proof2-heading" data-reveal><span className="section-tag light-tag">A SAMPLE, CLEARLY LABELED</span><h2>The year, seen<br />from four angles.</h2><button className="button button-invert" onClick={onDemo}><Play aria-hidden="true" />Play this story</button></div>
        <div className="proof2-grid" data-stagger>
          <article className="proof2-card proof2-lime"><span>RECORDED MOMENTS</span><strong>550</strong><p>Across four fictional source exports.</p><div className="proof2-bars" aria-hidden="true">{[35, 72, 48, 92, 58, 80, 64, 100, 75, 88].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div></article>
          <article className="proof2-card proof2-type"><span>YOUR PATTERN</span><h3>The<br /><em>Ritualist.</em></h3><p>Small repetitions made the shape of the year.</p></article>
          <article className="proof2-card proof2-streak"><span>LONGEST STREAK</span><strong>220<small>days</small></strong><div aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <i key={index} />)}</div></article>
          <article className="proof2-card proof2-privacy"><LockKeyhole aria-hidden="true" /><h3>Raw data<br />stays home.</h3><p>The sample is fictional. Your real files stay in your browser.</p></article>
        </div>
      </div>
    </section>

    <section className="manifesto-section">
      <div className="manifesto-word" aria-hidden="true">LOCAL</div>
      <div className="container manifesto-layout">
        <div className="manifesto-stamp" data-reveal><LockKeyhole aria-hidden="true" /><span>NOTHING<br />TO HIDE<br />BECAUSE<br />NOTHING<br />LEAVES.</span></div>
        <div className="manifesto-copy" data-reveal><span className="section-tag">PRIVACY WITHOUT THE PERFORMANCE</span><h2>Your history is<br /><em>not our inventory.</em></h2><p>Parsing happens in a separate browser worker. There are no analytics trackers on the import or story screens. Saving is opt-in. Deletion is one click.</p><ul><li><Check />No signup before the first recap</li><li><Check />No raw text in share cards</li><li><Check />No invented metrics</li></ul><button className="button button-dark" onClick={() => navigate('privacy')}>See exactly how it works</button></div>
      </div>
    </section>

    <section className="finale2-section">
      <div className="finale2-orbit" aria-hidden="true"><i /><i /><i /></div>
      <div className="container" data-reveal><span className="section-tag light-tag">YOUR YEAR IS ALREADY THERE</span><h2>Press<br /><em>play.</em></h2><p>Start with one official export. Add the rest when the story asks for more.</p><div><button className="button button-lime" onClick={() => onImport('chatgpt')}><Upload aria-hidden="true" />Start with ChatGPT</button><button className="button button-invert" onClick={onDemo}><Play aria-hidden="true" />Watch sample</button></div></div>
    </section>
    <Footer />
  </div>
}

function HeroDeck({ onDemo }: { onDemo: () => void }) {
  return <div className="hero2-visual">
    <div className="mix-deck" onClick={onDemo} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onDemo() }} aria-label="Play the fictional sample Yearmix story">
      <div className="mix-card mix-card-a"><span>PEAK MONTH</span><strong>OCT</strong><small>138 recorded moments</small></div>
      <div className="mix-card mix-card-b"><div className="mix-card-head"><span>YEAR / MIX</span><span>SAMPLE</span></div><div className="mix-disc"><i /><i /><strong>26</strong></div><h2>You were<br /><em>everywhere.</em></h2><span className="mix-card-play" aria-hidden="true"><Play fill="currentColor" /></span></div>
      <div className="mix-card mix-card-c"><span>YOUR PATTERN</span><strong>THE<br /><em>RITUALIST</em></strong><small>Consistency became the story.</small></div>
      <div className="mix-card mix-card-d"><span>ACTIVE DAYS</span><strong>220</strong><div aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} />)}</div></div>
    </div>
    <div className="hero2-sample-label">Fictional sample · tap to play</div>
  </div>
}

function Platforms({ onChoose }: { onChoose: (source: SourceId) => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const categories = ['All', ...new Set(platforms.map((platform) => platform.category))]
  const visible = platforms.filter((platform) => (category === 'All' || platform.category === category) && `${platform.name} ${platform.description} ${platform.formats}`.toLowerCase().includes(query.toLowerCase()))
  return <section className="page-section section-light min-page">
    <div className="container">
      <div className="page-hero"><div className="eyebrow">Source catalog</div><h1>What do you want<br />to remember?</h1><p>Available means there is a working local importer. Needs setup means Yearmix gives you an honest fallback instead of pretending a connection exists.</p></div>
      <div className="catalog-tools">
        <label className="search-box"><Search aria-hidden="true" /><span className="sr-only">Search platforms</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search platforms or formats" /></label>
        <div className="filter-chips" aria-label="Filter by category">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
      </div>
      <div className="catalog-grid">{visible.map((platform) => <article className="catalog-card" key={platform.id} style={{ '--platform': platform.accent } as React.CSSProperties}><div className="catalog-icon">{platform.icon}</div><div className={`status ${platform.status === 'Available' ? 'available' : 'setup'}`}><span />{platform.status}</div><h2>{platform.name}</h2><p>{platform.description}</p><div className="format"><FileJson aria-hidden="true" /><span><small>Accepted format</small>{platform.formats}</span></div><button className="button button-dark" onClick={() => onChoose(platform.id)}>{platform.status === 'Available' ? 'Import this source' : 'Use CSV fallback'}</button></article>)}</div>
      {visible.length === 0 && <div className="empty-state"><Search /><h2>No matching source</h2><p>Try a broader search, or use the generic CSV and JSON importer.</p></div>}
    </div>
  </section>
}

function ImportPage({ selectedSource, setSelectedSource, onImported }: { selectedSource: SourceId; setSelectedSource: (source: SourceId) => void; onImported: (result: ImportResult) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<'idle' | 'reading' | 'parsing' | 'done'>('idle')
  const [error, setError] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const workerRef = useRef<Worker | null>(null)
  const platform = platforms.find((item) => item.id === selectedSource)!

  useEffect(() => () => workerRef.current?.terminate(), [])

  const chooseFile = (next: File | null) => { setFile(next); setError(''); setProgress('idle') }

  const importFile = async () => {
    if (!file) return
    setError('')
    setProgress('reading')
    try {
      const buffer = await file.arrayBuffer()
      setProgress('parsing')
      const worker = new Worker(new URL('./workers/import.worker.ts', import.meta.url), { type: 'module' })
      workerRef.current = worker
      const id = crypto.randomUUID()
      worker.onmessage = (event: MessageEvent<{ id: string; ok: boolean; result?: ImportResult; error?: string }>) => {
        if (event.data.id !== id) return
        worker.terminate()
        workerRef.current = null
        if (event.data.ok && event.data.result) { setProgress('done'); onImported(event.data.result) }
        else { setProgress('idle'); setError(event.data.error ?? 'The file could not be parsed.') }
      }
      worker.onerror = () => { setProgress('idle'); setError('The local parser stopped unexpectedly. Try the original export file again.'); worker.terminate() }
      worker.postMessage({ id, buffer, filename: file.name, source: selectedSource }, [buffer])
    } catch (caught) {
      setProgress('idle')
      setError(caught instanceof Error ? caught.message : 'The file could not be read.')
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0] ?? null) }
  return <section className="page-section section-light min-page import-page">
    <div className="container narrow-container">
      <button className="back-link" onClick={() => navigate('platforms')}><ArrowLeft />All platforms</button>
      <div className="import-head"><div className="platform-mark" style={{ '--platform': platform.accent } as React.CSSProperties}>{platform.icon}</div><div><div className="eyebrow">Local import</div><h1>Add {platform.name}</h1><p>{platform.formats}</p></div></div>
      <div className="import-layout">
        <div className="import-main">
          <div className="source-switch"><label htmlFor="source-select">Importing from</label><div className="select-wrap"><select id="source-select" value={selectedSource} onChange={(event) => { setSelectedSource(event.target.value as SourceId); chooseFile(null) }}>{platforms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronRight /></div></div>
          <div className={`dropzone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            <input id="file-input" type="file" accept=".zip,.json,.csv,.html,.htm" onChange={(event: ChangeEvent<HTMLInputElement>) => chooseFile(event.target.files?.[0] ?? null)} />
            {file ? <><div className="file-icon"><FileArchive /></div><h2>{file.name}</h2><p>{(file.size / 1024 / 1024).toFixed(2)} MB · stays on this device</p><label className="text-link" htmlFor="file-input">Choose a different file</label></> : <><div className="upload-icon"><Upload /></div><h2>Drop the official export here</h2><p>ZIP, JSON, CSV or HTML up to 80 MB</p><label className="button button-dark" htmlFor="file-input">Choose file</label></>}
          </div>
          {error && <div className="inline-error" role="alert"><Info /> <span><strong>Import stopped</strong>{error}</span></div>}
          {progress !== 'idle' && <div className="import-progress" role="status"><div className="progress-track"><span style={{ width: progress === 'reading' ? '35%' : progress === 'parsing' ? '78%' : '100%' }} /></div><span>{progress === 'reading' ? 'Reading the file locally…' : progress === 'parsing' ? 'Validating and calculating…' : 'Import complete'}</span></div>}
          <button className="button button-lime button-full" disabled={!file || progress !== 'idle'} onClick={importFile}>{progress === 'idle' ? <><Sparkles />Analyze this export</> : <><span className="spinner" />Working locally</>}</button>
          <div className="manual-divider"><span>or</span></div>
          <button className="button button-ghost button-full" onClick={() => setManualOpen(true)}><SlidersHorizontal />Enter a verified total manually</button>
        </div>
        <aside className="import-guide">
          <div className="guide-top"><CircleHelp /><div><strong>Get the right file</strong><p>Use the platform’s official download or export page. Never upload a password, cookie or private login token.</p></div></div>
          <ol><li><span>1</span><div><strong>Request the export</strong><p>{selectedSource === 'chatgpt' ? 'In ChatGPT, open Settings → Data Controls → Export data.' : selectedSource === 'youtube' ? 'Use Google Takeout and select YouTube and YouTube Music history.' : selectedSource === 'netflix' ? 'Open Viewing activity for your Netflix profile and download all.' : selectedSource === 'spotify' ? 'Request Extended Streaming History from Spotify privacy settings.' : selectedSource === 'github' ? 'Prepare a CSV with date, repository and contribution type columns.' : 'Export your records as CSV or JSON with a date or timestamp column.'}</p></div></li><li><span>2</span><div><strong>Keep the file intact</strong><p>You can import the original ZIP when supported. Yearmix looks only at relevant files.</p></div></li><li><span>3</span><div><strong>Review coverage</strong><p>After import, check accepted records, rejected rows and the observed date range.</p></div></li></ol>
          <div className="local-note"><LockKeyhole /><p><strong>Local means local.</strong> The parser runs in a separate browser worker. Raw records are not uploaded.</p></div>
        </aside>
      </div>
    </div>
    {manualOpen && <ManualEntry source={selectedSource} onClose={() => setManualOpen(false)} onImported={onImported} />}
  </section>
}

function ManualEntry({ source, onClose, onImported }: { source: SourceId; onClose: () => void; onImported: (result: ImportResult) => void }) {
  const [count, setCount] = useState(1)
  const [label, setLabel] = useState('Verified activity')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const safeCount = Math.max(1, Math.min(5000, count))
    const importId = `manual-${Date.now().toString(36)}`
    const events: NormalizedEvent[] = Array.from({ length: safeCount }, (_, index) => ({ id: `${importId}-${index}`, source, eventType: 'manual_record', dateOnly: date, timestampPrecision: 'date', itemLabel: label, provenance: { importId, adapterVersion: 'manual-1', sourceFile: 'manual entry', recordIndex: index, certainty: 'user_confirmed', limitations: ['This total was entered and confirmed by the user.'] } }))
    const report: ImportReport = { id: importId, source, importedAt: new Date().toISOString(), valid: events.length, skipped: 0, duplicates: 0, dateMin: date, dateMax: date, warnings: ['This source uses a user-confirmed total rather than measured export records.'], availableMetrics: ['event count'], filename: 'Manual entry' }
    onImported({ events, report }); onClose()
  }
  return <div className="modal-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="manual-title"><button className="modal-close" onClick={onClose} aria-label="Close manual entry"><X /></button><div className="eyebrow">User-confirmed data</div><h2 id="manual-title">Add a verified total</h2><p>Use this only when you can verify the number yourself. Yearmix will label it as user-confirmed.</p><form onSubmit={submit}><label>What should this activity be called?<input value={label} onChange={(event) => setLabel(event.target.value)} required /></label><div className="form-row"><label>Total<input type="number" min="1" max="5000" value={count} onChange={(event) => setCount(Number(event.target.value))} required /></label><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label></div><button className="button button-lime button-full" type="submit">Add confirmed total</button></form></div></div>
}

function Dashboard({ events, reports, isDemo, period, setPeriod, persist, setPersist, onRemove, onClear, onDemo, onStory }: { events: NormalizedEvent[]; reports: ImportReport[]; isDemo: boolean; period: { start: string; end: string }; setPeriod: (value: { start: string; end: string }) => void; persist: boolean; setPersist: (value: boolean) => void; onRemove: (source: SourceId) => void; onClear: () => void; onDemo: () => void; onStory: () => void }) {
  if (events.length === 0) return <section className="page-section section-light min-page"><div className="container"><div className="empty-state large"><Layers3 /><h1>No sources in your mix yet.</h1><p>Import an official export, or explore the sample story first.</p><div><button className="button button-dark" onClick={() => navigate('import')}>Add a source</button><button className="button button-ghost" onClick={onDemo}>Try sample</button></div></div></div></section>
  const filtered = filterPeriod(events, period.start || undefined, period.end || undefined)
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const combined = computeMetrics(filtered, 'combined', timeZone)
  const sources = [...new Set(events.map((event) => event.source))]
  return <section className="page-section dashboard-page section-light min-page">
    <div className="container">
      <div className="dashboard-head"><div><div className="eyebrow">Your evidence room</div><h1>{isDemo ? 'A fictional year, ready to explore.' : 'Your year is taking shape.'}</h1><p>{isDemo ? 'Sample data is visibly marked and never mixed with an import.' : `${events.length.toLocaleString()} normalized records across ${sources.length} ${sources.length === 1 ? 'source' : 'sources'}.`}</p></div><div className="dashboard-actions"><button className="button button-ghost" onClick={() => navigate('import')}><Plus />Add source</button><button className="button button-dark" onClick={() => navigate('studio')}><SlidersHorizontal />Open studio</button></div></div>
      {isDemo && <div className="sample-banner"><Info /><span><strong>Sample mode.</strong> Every number on this page comes from fictional data generated inside Yearmix.</span></div>}
      <div className="overview-grid">
        <div className="metric-card metric-hero"><span>Recorded events</span><strong>{combined.eventCount.toLocaleString()}</strong><small>After source-specific deduplication</small><div className="metric-spark" aria-hidden="true">{[32, 58, 42, 78, 65, 94, 72, 110, 88, 126, 102, 138].map((height, index) => <i key={index} style={{ height }} />)}</div></div>
        <div className="metric-card"><span>Active days</span><strong>{combined.activeDays.toLocaleString()}</strong><small>In {timeZone}</small></div>
        <div className="metric-card"><span>Longest streak</span><strong>{combined.longestStreak}<em> days</em></strong><small>Consecutive observed dates</small></div>
        <div className="metric-card"><span>Verified duration</span><strong>{combined.durationMs > 0 ? formatDuration(combined.durationMs) : '—'}</strong><small>{combined.durationMs > 0 ? 'Only records with duration' : 'Not supplied by these sources'}</small></div>
      </div>
      <div className="dashboard-grid">
        <section className="panel source-panel"><div className="panel-head"><div><span className="panel-kicker">Sources</span><h2>Your mix</h2></div><span>{sources.length} connected</span></div><div className="source-list">{sources.map((source) => {
          const platform = platforms.find((item) => item.id === source)!
          const sourceEvents = events.filter((event) => event.source === source)
          const report = reports.filter((item) => item.source === source).at(-1)
          const sourceMetrics = computeMetrics(sourceEvents, source, timeZone)
          return <div className="source-row" key={source}><div className="source-row-icon" style={{ '--platform': platform.accent } as React.CSSProperties}>{platform.icon}</div><div className="source-row-main"><div><strong>{platform.name}</strong><span>{sourceEvents.length.toLocaleString()} records</span></div><div className="coverage-bar"><i style={{ width: `${Math.max(18, Math.min(100, (sourceMetrics.activeDays / Math.max(1, combined.activeDays)) * 100))}%` }} /></div><small>{sourceMetrics.dateMin ? new Date(sourceMetrics.dateMin).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Unknown start'} – {sourceMetrics.dateMax ? new Date(sourceMetrics.dateMax).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Unknown end'}{report?.warnings.length ? ` · ${report.warnings.length} warning` : ''}</small></div><button className="icon-button subtle" onClick={() => onRemove(source)} aria-label={`Remove ${platform.name}`}><Trash2 /></button></div>
        })}</div></section>
        <section className="panel"><div className="panel-head"><div><span className="panel-kicker">Observed rhythm</span><h2>Busiest month</h2></div></div>{combined.peakMonth ? <div className="peak-month"><strong>{combined.peakMonth.label}</strong><span>{combined.peakMonth.count.toLocaleString()} events</span><div className="month-orbit" aria-hidden="true"><i /><i /><i /></div></div> : <div className="small-empty">No dated records in this period.</div>}</section>
        <section className="panel top-panel"><div className="panel-head"><div><span className="panel-kicker">Repeated favorites</span><h2>Top items</h2></div><Info /></div>{combined.topItems.length ? <ol className="top-list">{combined.topItems.slice(0, 5).map((item, index) => <li key={item.label}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong><b>{item.value.toLocaleString()}</b></li>)}</ol> : <div className="small-empty">This source did not include item labels.</div>}</section>
        <section className="panel control-panel"><div className="panel-head"><div><span className="panel-kicker">Control the evidence</span><h2>Period & storage</h2></div></div><div className="form-row"><label>From<input type="date" value={period.start} onChange={(event) => setPeriod({ ...period, start: event.target.value })} /></label><label>Through<input type="date" value={period.end} onChange={(event) => setPeriod({ ...period, end: event.target.value })} /></label></div><label className="toggle-row"><span><strong>Remember derived data</strong><small>Opt in to saving normalized records in this browser.</small></span><input type="checkbox" checked={persist} disabled={isDemo} onChange={(event) => setPersist(event.target.checked)} /><i /></label><button className="danger-link" onClick={onClear}><Trash2 />Clear all local data</button></section>
      </div>
      <section className="story-callout"><div><span className="panel-kicker">Ready to watch</span><h2>Your story has {buildStory(combined, sources.length).length} chapters.</h2><p>Preview it now or open the studio to change the period and visual direction.</p></div><div><button className="button button-invert" onClick={() => navigate('studio')}>Customize</button><button className="button button-lime" onClick={onStory}><Play />Play my Yearmix</button></div></section>
    </div>
  </section>
}

function Studio({ events, theme, setTheme, period, setPeriod, onStory }: { events: NormalizedEvent[]; theme: ThemeId; setTheme: (theme: ThemeId) => void; period: { start: string; end: string }; setPeriod: (value: { start: string; end: string }) => void; onStory: () => void }) {
  const metrics = computeMetrics(events, 'combined', Intl.DateTimeFormat().resolvedOptions().timeZone)
  const story = buildStory(metrics, new Set(events.map((event) => event.source)).size)
  return <section className="page-section studio-page section-dark min-page">
    <div className="container">
      <button className="back-link light" onClick={() => navigate('dashboard')}><ArrowLeft />Back to dashboard</button>
      <div className="studio-head"><div><div className="eyebrow light">Story studio</div><h1>Set the tone.<br />Keep the facts.</h1><p>Visual choices can move. Your measured numbers cannot.</p></div><button className="button button-lime" disabled={!events.length} onClick={onStory}><Play />Play story</button></div>
      <div className="studio-layout">
        <div className="studio-controls">
          <section><div className="control-title"><span>01</span><div><h2>Choose the period</h2><p>Only records inside this range appear in the story.</p></div></div><div className="form-row dark-fields"><label>From<input type="date" value={period.start} onChange={(event) => setPeriod({ ...period, start: event.target.value })} /></label><label>Through<input type="date" value={period.end} onChange={(event) => setPeriod({ ...period, end: event.target.value })} /></label></div></section>
          <section><div className="control-title"><span>02</span><div><h2>Pick a visual world</h2><p>Every theme meets the same contrast and motion rules.</p></div></div><div className="theme-grid">{themes.map((item) => <button key={item.id} className={`theme-choice ${theme === item.id ? 'selected' : ''}`} onClick={() => setTheme(item.id)}><div className="theme-swatches">{item.colors.map((color) => <i key={color} style={{ background: color }} />)}</div><span><strong>{item.name}</strong><small>{item.description}</small></span>{theme === item.id && <Check />}</button>)}</div></section>
          <section><div className="control-title"><span>03</span><div><h2>Review the chapters</h2><p>Cards with missing evidence are removed automatically.</p></div></div><ol className="chapter-list">{story.map((card, index) => <li key={card.id}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{card.eyebrow}</strong><small>{card.headline}</small></div><Check /></li>)}</ol></section>
        </div>
        <div className="studio-preview-sticky"><div className={`studio-phone theme-${theme}`}><div className="phone-progress">{story.map((card, index) => <i key={card.id} className={index === 0 ? 'active' : ''} />)}</div><div className="phone-card"><span>{story[0]?.eyebrow}</span><h2>{story[0]?.headline}</h2><p>{story[0]?.body}</p><div className="phone-mark">yearmix.</div></div></div><div className="preview-caption"><Keyboard /><span>Preview scales to mobile and desktop. Keyboard navigation is built in.</span></div></div>
      </div>
    </div>
  </section>
}

function Privacy({ onClear, hasData }: { onClear: () => void; hasData: boolean }) {
  return <section className="page-section privacy-page section-light min-page">
    <div className="container">
      <div className="page-hero privacy-hero"><div className="privacy-seal"><ShieldCheck /></div><div><div className="eyebrow">Plain-language privacy</div><h1>Your data should not have to leave home to tell a good story.</h1><p>Yearmix’s free recap runs inside your browser. Here is exactly what that means.</p></div></div>
      <div className="privacy-grid">
        <article><span>01</span><LockKeyhole /><h2>Raw files stay local</h2><p>Supported ZIP, JSON, CSV and HTML files are read by a browser worker. Yearmix does not upload their contents or log private filenames.</p></article>
        <article><span>02</span><Database /><h2>Saving is opt-in</h2><p>The default session disappears when you clear it. If you choose local persistence, normalized derived records are stored in this browser.</p></article>
        <article><span>03</span><ImageDown /><h2>Sharing is selective</h2><p>Generated cards use aggregate numbers and top-item labels you can preview. Raw chat text, precise timestamps and identifiers stay out by default.</p></article>
        <article><span>04</span><Trash2 /><h2>Deletion is one action</h2><p>Clear the session from the dashboard or below. No request form, waiting period or account recovery flow is involved.</p></article>
      </div>
      <div className="privacy-detail"><div><div className="eyebrow">Network behavior</div><h2>The recap engine needs no account.</h2></div><div className="network-flow"><span>Your export</span><ChevronRight /><span>Browser worker</span><ChevronRight /><span>Derived metrics</span><ChevronRight /><span>Story + PNG</span></div><p>Yearmix uses the network to load the application itself. Once loaded, the enabled importers and statistics engine run locally. No external AI model receives your source data.</p></div>
      <div className="delete-zone"><div><h2>Clear Yearmix on this device</h2><p>{hasData ? 'Imported and derived session data is currently present.' : 'There is no imported session data to clear.'}</p></div><button className="button button-danger" onClick={onClear} disabled={!hasData}><Trash2 />Clear local data</button></div>
    </div>
  </section>
}

function StoryPlayer({ cards, index, setIndex, theme, isDemo, metrics, onClose }: { cards: StoryCardData[]; index: number; setIndex: (index: number) => void; theme: ThemeId; isDemo: boolean; metrics: ReturnType<typeof computeMetrics>; onClose: () => void }) {
  const [paused, setPaused] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const card = cards[index]
  const next = () => setIndex(Math.min(cards.length - 1, index + 1))
  const previous = () => setIndex(Math.max(0, index - 1))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === ' ') next()
      if (event.key === 'ArrowLeft') previous()
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (paused || reducedMotion || index >= cards.length - 1 || shareOpen) return
    const timer = window.setTimeout(next, 7000)
    return () => window.clearTimeout(timer)
  })

  return <div className={`story-player theme-${theme}`} role="dialog" aria-modal="true" aria-label="Yearmix story player">
    <div className="story-progress" aria-label={`Chapter ${index + 1} of ${cards.length}`}>{cards.map((item, itemIndex) => <button key={item.id} aria-label={`Go to chapter ${itemIndex + 1}`} onClick={() => setIndex(itemIndex)}><i className={itemIndex < index ? 'complete' : itemIndex === index ? 'current' : ''} /></button>)}</div>
    <div className="story-toolbar"><span className="story-logo">yearmix.</span>{isDemo && <span className="story-sample">SAMPLE DATA</span>}<div><button onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume story' : 'Pause story'}>{paused ? <Play /> : <Pause />}</button><button onClick={onClose} aria-label="Close story"><X /></button></div></div>
    <button className="story-hit previous" onClick={previous} disabled={index === 0} aria-label="Previous chapter" />
    <article className={`story-content story-${card.kind}`} key={card.id}>
      <div className="story-geometry" aria-hidden="true"><i /><i /><i /></div>
      <div className="story-copy"><span className="story-eyebrow">{card.eyebrow}</span>{card.stat && <div className="story-stat"><strong>{card.stat}</strong>{card.detail && <small>{card.detail}</small>}</div>}<h1>{card.headline}</h1><p>{card.body}</p>{card.kind === 'finale' && <div className="finale-actions"><button className="button button-story" onClick={() => setShareOpen(true)}><ImageDown />Export share card</button><button className="button button-story-ghost" onClick={() => setIndex(0)}><RotateCcw />Replay</button></div>}</div>
      {card.kind === 'opening' && <div className="opening-disc" aria-hidden="true"><span>{new Date().getFullYear()}</span></div>}
      {card.kind === 'top' && <div className="rank-visual" aria-hidden="true">01</div>}
      {card.kind === 'streak' && <div className="streak-dots" aria-hidden="true">{Array.from({ length: Math.min(30, Math.max(7, metrics.longestStreak)) }, (_, dot) => <i key={dot} />)}</div>}
    </article>
    <button className="story-hit next" onClick={next} disabled={index === cards.length - 1} aria-label="Next chapter" />
    <div className="story-bottom"><button onClick={previous} disabled={index === 0}><ChevronLeft />Back</button><span>{index + 1} / {cards.length}</span><button onClick={next} disabled={index === cards.length - 1}>Next<ChevronRight /></button></div>
    {shareOpen && <ShareModal metrics={metrics} theme={theme} isDemo={isDemo} onClose={() => setShareOpen(false)} />}
  </div>
}

function ShareModal({ metrics, theme, isDemo, onClose }: { metrics: ReturnType<typeof computeMetrics>; theme: ThemeId; isDemo: boolean; onClose: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [format, setFormat] = useState<'story' | 'square'>('story')
  const [exporting, setExporting] = useState(false)
  const [includeTop, setIncludeTop] = useState(true)
  const exportCard = async () => {
    if (!cardRef.current) return
    setExporting(true)
    try {
      const width = 1080
      const height = format === 'story' ? 1920 : 1080
      const data = await toPng(cardRef.current, { width, height, pixelRatio: 1, cacheBust: true, backgroundColor: '#101a16', style: { width: `${width}px`, height: `${height}px`, transform: 'none' } })
      const link = document.createElement('a')
      link.download = `yearmix-${format}-${new Date().toISOString().slice(0, 10)}.png`
      link.href = data
      link.click()
    } finally { setExporting(false) }
  }
  return <div className="share-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><div className="share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-title"><div className="share-head"><div><span>Safe share preview</span><h2 id="share-title">Export your finale</h2></div><button onClick={onClose} aria-label="Close share preview"><X /></button></div><div className="share-layout"><div className="share-card-frame"><div ref={cardRef} className={`share-card theme-${theme} ${format}`}><div className="share-card-top"><strong>yearmix.</strong>{isDemo && <span>SAMPLE</span>}</div><div className="share-card-main"><small>MY YEAR IN RECORDS</small><h3>{metrics.eventCount.toLocaleString()}</h3><p>recorded moments across<br />{metrics.activeDays.toLocaleString()} active days.</p>{includeTop && metrics.topItems[0] && <div className="share-favorite"><span>KEPT COMING BACK TO</span><strong>{metrics.topItems[0].label}</strong></div>}</div><div className="share-card-footer"><span>{metrics.longestStreak} day longest streak</span><span>Generated locally</span></div></div></div><div className="share-options"><div><label>Format</label><div className="segmented"><button className={format === 'story' ? 'active' : ''} onClick={() => setFormat('story')}>Story · 9:16</button><button className={format === 'square' ? 'active' : ''} onClick={() => setFormat('square')}>Square · 1:1</button></div></div><label className="toggle-row compact"><span><strong>Include top item</strong><small>Shows the label visible in the preview.</small></span><input type="checkbox" checked={includeTop} onChange={(event) => setIncludeTop(event.target.checked)} /><i /></label><div className="safe-fields"><strong>Included fields</strong><span><Check />Event count</span><span><Check />Active days</span><span><Check />Longest streak</span>{includeTop && <span><Check />Top item label</span>}<small>No raw messages, exact timestamps, filenames or account identifiers.</small></div><button className="button button-lime button-full" onClick={exportCard} disabled={exporting}>{exporting ? <><span className="spinner" />Rendering PNG</> : <><Download />Download PNG</>}</button></div></div></div></div>
}

function Footer() { return <footer className="site-footer"><div className="container"><div><span className="footer-logo">yearmix.</span><p>Your records. Your year. Your call.</p></div><nav aria-label="Footer navigation"><button onClick={() => navigate('platforms')}>Platforms</button><button onClick={() => navigate('privacy')}>Privacy</button><button onClick={() => navigate('import')}>Import</button></nav><small>Independent product. No source platform endorsement is implied.</small></div></footer> }

export default App
