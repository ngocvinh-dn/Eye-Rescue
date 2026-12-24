import { useEffect, useState } from 'react'
import type { AppSettings, BreakSession, TimerSnapshot } from '@shared/types'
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
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const onHashChange = (): void => setRoute(getRouteFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent): void => setSystemPrefersDark(e.matches)
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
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

  const resolvedDark =
    route === 'overlay' ||
    route === 'toast' ||
    settings?.theme === 'dark' ||
    (settings?.theme === 'system' && systemPrefersDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark)
  }, [resolvedDark])

  if (route === 'toast') {
    return <PreBreakToastPage timer={timer} settings={settings} />
  }

  if (route === 'overlay') {
    return <BreakOverlayPage session={breakSession} />
  }

  return (
    <DashboardPage
      settings={settings}
      timer={timer}
      settingsRecovered={settingsRecovered}
      resolvedDark={resolvedDark}
      onDismissRecovered={() => setSettingsRecovered(false)}
      onSettingsChange={setSettings}
      onTimerChange={setTimer}
    />
  )
}
