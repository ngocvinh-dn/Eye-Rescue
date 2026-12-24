import { useEffect, useState } from 'react'
import type { AppSettings, BreakSession, ThemeId, TimerSnapshot } from '@shared/types'
import { BreakOverlayPage } from './pages/BreakOverlayPage'
import { DashboardPage } from './pages/DashboardPage'
import { PreBreakToastPage } from './pages/PreBreakToastPage'

type ViewRoute = 'dashboard' | 'toast' | 'overlay'

function getRouteFromHash(): ViewRoute {
  const hash = window.location.hash.replace(/^#/, '')
  if (hash === 'toast') return 'toast'
  if (hash === 'overlay') return 'overlay'
  return 'dashboard'
}

export function App() {
  const [route, setRoute] = useState<ViewRoute>(getRouteFromHash)
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [timer, setTimer] = useState<TimerSnapshot | null>(null)
  const [breakSession, setBreakSession] = useState<BreakSession | null>(null)
  const [settingsRecovered, setSettingsRecovered] = useState(false)

  useEffect(() => {
    const onHashChange = (): void => setRoute(getRouteFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    let active = true

    void window.eyeRescue.getState().then((res) => {
      if (!active || !res.ok) return
      setSettings(res.data.settings)
      setTimer(res.data.timer)
      setBreakSession(res.data.breakSession)
      setSettingsRecovered(res.data.settingsRecovered)
    })

    const offTick = window.eyeRescue.onTimerTick((snapshot) => setTimer(snapshot))
    const offSettings = window.eyeRescue.onSettingsChanged((next) => setSettings(next))
    const offBreak = window.eyeRescue.onBreakSessionChanged((session) => setBreakSession(session))

    return () => {
      active = false
      offTick()
      offSettings()
      offBreak()
    }
  }, [])

  const themeId: ThemeId = settings?.theme ?? 'sage'

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId)
  }, [themeId])

  if (route === 'toast') {
    return <PreBreakToastPage timer={timer} settings={settings} themeId={themeId} />
  }

  if (route === 'overlay') {
    return <BreakOverlayPage session={breakSession} themeId={themeId} />
  }

  return (
    <DashboardPage
      settings={settings}
      timer={timer}
      settingsRecovered={settingsRecovered}
      onDismissRecovered={() => setSettingsRecovered(false)}
      onSettingsChange={setSettings}
      onTimerChange={setTimer}
    />
  )
}
