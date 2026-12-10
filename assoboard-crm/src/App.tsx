import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, type AuthUser } from './hooks/useAuth'
import { pbErrorMessage } from './lib/pocketbase'
import { Button } from './components/ui/button'
import { toast } from 'sonner'
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarProvider, SidebarTrigger, SidebarInset } from './components/ui/sidebar'
import { Input } from './components/ui/input'
import { Label } from './components/ui/label'
import { Req, TextAction, Band } from './components/editorial'
import { PasswordField } from './components/password-field'
import { AuthLayout } from './components/auth-layout'
import { DotField } from './components/dot-field'
import { shapeFor } from './lib/random-shape'
import { isPasswordValid } from './lib/password'

// Pages
import Dashboard from './features/dashboard/Dashboard'
import Documents from './features/documents/Documents'
import Treasury from './features/treasury/Treasury'
import Plans from './features/plans/Plans'
import Settings from './features/settings/Settings'

function LoginPage({ onLogin, onRegister }: {
  onLogin: (email: string, password: string) => Promise<void>
  onRegister: (email: string, password: string, firstName: string, lastName?: string) => Promise<void>
}) {
  const [isRegister, setIsRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (isRegister && !isPasswordValid(password)) {
      setError('Le mot de passe ne respecte pas tous les critères de sécurité.')
      return
    }

    setLoading(true)
    try {
      if (isRegister) {
        await onRegister(email, password, firstName.trim(), lastName.trim() || undefined)
        toast.success('Compte créé. Bienvenue !')
      } else {
        await onLogin(email, password)
      }
    } catch (err) {
      const status = (err as { status?: number })?.status
      setError(!isRegister && status === 400 ? 'Email ou mot de passe incorrect.' : pbErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setIsRegister(!isRegister)
    setError('')
  }

  return (
    <AuthLayout
      aside={
        <p className="mt-8 max-w-sm text-lg leading-snug text-muted-foreground">
          La plateforme de gestion collaborative pour votre association.
        </p>
      }
    >
      <div>
        <h1 className="text-3xl font-medium tracking-tight">
          {isRegister ? 'Créer un compte' : 'Se connecter'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isRegister ? 'Les champs marqués d’un astérisque sont obligatoires.' : 'Entrez vos identifiants.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        {isRegister && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">Prénom<Req /></Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Nom</Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email{isRegister && <Req />}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="email@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <PasswordField value={password} onChange={setPassword} mode={isRegister ? 'create' : 'login'} />

        {error && <Band tone="signal">{error}</Band>}

        <Button type="submit" className="h-11 w-full text-base font-normal" disabled={loading}>
          {loading ? 'Chargement…' : (isRegister ? 'Créer le compte' : 'Se connecter')}
        </Button>
      </form>

      <div className="mt-6 flex items-baseline justify-between pt-3 text-sm">
        <span className="text-muted-foreground">{isRegister ? 'Déjà un compte ?' : 'Pas encore de compte ?'}</span>
        <TextAction onClick={switchMode}>{isRegister ? 'Se connecter' : 'S’inscrire'}</TextAction>
      </div>
    </AuthLayout>
  )
}

/** Sidebar footer actions: flat neutral bands, same weight for both (no alarm colour on log out). */
const FOOTER_BUTTON = 'relative px-3 py-2 text-left text-sm shape-hover [--rest:hsl(var(--foreground)/0.06)] focus-visible:outline-none'

const NAV = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'documents', label: 'Documents' },
  { id: 'treasury', label: 'Trésorerie' },
  { id: 'plans', label: 'Plans & infos' },
] as const

type TabId = typeof NAV[number]['id'] | 'settings'

/** Pages shown on the full violet background. */
const VIOLET_TABS: TabId[] = ['settings']

function AppContent({
  user,
  logout,
  updatePrefs,
}: {
  user: AuthUser
  logout: () => Promise<void>
  updatePrefs: (prefs: { hide_weather?: boolean; hide_speed?: boolean }) => Promise<void>
}) {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')
  const settings = { show_weather: !user.hideWeather, show_speed: !user.hideSpeed }

  const toggleSetting = async (key: 'show_weather' | 'show_speed') => {
    try {
      await updatePrefs(key === 'show_weather' ? { hide_weather: settings.show_weather } : { hide_speed: settings.show_speed })
      toast.success('Paramètres mis à jour')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’enregistrer les paramètres'))
    }
  }

  const activeLabel = activeTab === 'settings' ? 'Paramètres' : NAV.find((n) => n.id === activeTab)?.label
  const violet = VIOLET_TABS.includes(activeTab)
  const dateLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const today = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar>
          <SidebarHeader className="px-5 pb-4 pt-5">
            <span className="text-3xl font-medium tracking-[-0.04em]">aBoard</span>
          </SidebarHeader>
          <SidebarContent className="px-2">
            {/* Vertical room so tilted bands are not cut by the scrolling area. */}
            <SidebarMenu className="gap-1 py-2">
              {NAV.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    onClick={() => setActiveTab(item.id)}
                    isActive={activeTab === item.id}
                    style={shapeFor(item.id)}
                    className="relative h-auto overflow-visible rounded-none px-4 py-3 text-base shape-hover hover:bg-transparent hover:text-foreground focus-visible:ring-0 active:bg-transparent data-[active=true]:bg-transparent data-[active=true]:font-normal data-[active=true]:text-foreground"
                  >
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="gap-4 px-5 py-4">
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-sm font-medium">{user?.displayName || 'Membre'}</span>
              <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setActiveTab('settings')} data-active={activeTab === 'settings'} style={shapeFor('settings')} className={FOOTER_BUTTON}>Paramètres</button>
              <button type="button" onClick={logout} style={shapeFor('logout')} className={FOOTER_BUTTON}>Déconnexion</button>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* On violet pages, muted text is darkened so it stays readable on the colour. */}
        <SidebarInset className={`relative flex flex-col overflow-hidden transition-colors duration-300 ${violet ? 'bg-violet [--muted-foreground:0_0%_22%]' : 'bg-surface'}`}>
          <DotField />
          <header className="relative z-10 flex h-14 shrink-0 items-center justify-between px-6">
            <div className="flex items-center gap-3">
              {/* Needed on mobile only, where the sidebar is hidden */}
              <SidebarTrigger className="-ml-2 md:hidden" />
              <span className="text-sm">{activeLabel}</span>
            </div>
            <span className="hidden text-sm text-muted-foreground sm:block">
              {today}
            </span>
          </header>

          <main className="relative flex-1 overflow-y-auto px-6 py-8 md:px-10 md:py-10">
            <div className="mx-auto max-w-6xl animate-in fade-in duration-300">
              {activeTab === 'dashboard' && <Dashboard settings={settings} name={user?.displayName} />}
              {activeTab === 'documents' && <Documents />}
              {activeTab === 'treasury' && <Treasury />}
              {activeTab === 'plans' && <Plans />}
              {activeTab === 'settings' && <Settings user={user} settings={settings} onToggle={toggleSetting} />}
            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}

function AppRouter() {
  const { user, loading, login, register, logout, updatePrefs } = useAuth()

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Chargement…
      </div>
    )
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={login} onRegister={register} />}
      />
      <Route
        path="/*"
        element={!user ? <Navigate to="/login" replace /> : <AppContent user={user} logout={logout} updatePrefs={updatePrefs} />}
      />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  )
}
