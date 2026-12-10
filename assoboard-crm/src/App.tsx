import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { supabase } from './lib/supabase'
import { Button } from './components/ui/button'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './components/ui/dialog'
import { Switch } from './components/ui/switch'
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarProvider, SidebarTrigger, SidebarInset } from './components/ui/sidebar'
import { Input } from './components/ui/input'
import { Label } from './components/ui/label'
import { Req, TextAction, Band } from './components/editorial'
import { PasswordField } from './components/password-field'
import { AuthLayout } from './components/auth-layout'
import ResetPassword from './pages/ResetPassword'
import { isPasswordValid } from './lib/password'

// Pages
import Dashboard from './features/dashboard/Dashboard'
import Documents from './features/documents/Documents'
import Treasury from './features/treasury/Treasury'
import Plans from './features/plans/Plans'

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
        toast.success('Compte créé. Vérifiez votre email si nécessaire.')
      } else {
        await onLogin(email, password)
      }
    } catch (err: any) {
      setError(err.message || 'Une erreur est survenue')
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

const NAV = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'documents', label: 'Documents' },
  { id: 'treasury', label: 'Trésorerie' },
  { id: 'plans', label: 'Plans & infos' },
] as const

type TabId = typeof NAV[number]['id']

function AppContent({
  user,
  logout
}: {
  user: any
  logout: () => Promise<void>
}) {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')
  const [settings, setSettings] = useState({ show_weather: true, show_speed: true })
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    if (user) {
      supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .single()
        .then(({ data, error }) => {
          if (data) {
            setSettings({
              show_weather: data.show_weather,
              show_speed: data.show_speed
            })
          } else if (error?.code === 'PGRST116') {
            supabase.from('user_settings').insert({
              user_id: user.id,
              show_weather: true,
              show_speed: true
            })
          }
        })
    }
  }, [user])

  const toggleSetting = async (key: 'show_weather' | 'show_speed') => {
    const newVal = !settings[key]
    setSettings(prev => ({ ...prev, [key]: newVal }))

    await supabase
      .from('user_settings')
      .update({ [key]: newVal })
      .eq('user_id', user!.id)

    toast.success('Paramètres mis à jour')
  }

  const activeLabel = NAV.find((n) => n.id === activeTab)?.label

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar>
          <SidebarHeader className="px-5 pb-6 pt-5">
            <span className="text-3xl font-medium tracking-[-0.04em]">aBoard</span>
          </SidebarHeader>
          <SidebarContent className="px-2">
            <SidebarMenu className="gap-1">
              {NAV.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    onClick={() => setActiveTab(item.id)}
                    isActive={activeTab === item.id}
                    className="h-auto rounded-lg px-3 py-2.5 text-base hover:bg-foreground/5 data-[active=true]:bg-mint data-[active=true]:font-normal data-[active=true]:text-foreground"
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
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <TextAction onClick={() => setSettingsOpen(true)}>Paramètres</TextAction>
              <TextAction tone="danger" onClick={logout}>Déconnexion</TextAction>
            </div>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="flex flex-col overflow-hidden bg-background">
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between bg-background px-6">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="-ml-2" />
              <span className="text-sm">{activeLabel}</span>
            </div>
            <span className="hidden text-sm text-muted-foreground sm:block">
              {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </header>

          <main className="flex-1 overflow-y-auto px-6 py-8 md:px-10 md:py-10">
            <div className="mx-auto max-w-6xl animate-in fade-in duration-300">
              {activeTab === 'dashboard' && <Dashboard settings={settings} />}
              {activeTab === 'documents' && <Documents />}
              {activeTab === 'treasury' && <Treasury />}
              {activeTab === 'plans' && <Plans />}
            </div>
          </main>
        </SidebarInset>
      </div>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-2xl font-medium tracking-tight">Paramètres du tableau de bord</DialogTitle>
            <DialogDescription>Choisissez les widgets affichés sur votre accueil.</DialogDescription>
          </DialogHeader>
          <div >
            <div className="flex items-center justify-between py-3">
              <Label htmlFor="weather" className="flex flex-col gap-1">
                <span>Afficher la météo</span>
                <span className="text-xs font-normal text-muted-foreground">Données locales en temps réel</span>
              </Label>
              <Switch id="weather" checked={settings.show_weather} onCheckedChange={() => toggleSetting('show_weather')} />
            </div>
            <div className="flex items-center justify-between py-3">
              <Label htmlFor="speed" className="flex flex-col gap-1">
                <span>Afficher le débit internet</span>
                <span className="text-xs font-normal text-muted-foreground">Box de l'association</span>
              </Label>
              <Switch id="speed" checked={settings.show_speed} onCheckedChange={() => toggleSetting('show_speed')} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}

// Composant qui gère la détection du token de recovery
function AppRouter() {
  const { user, loading, login, register, logout, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // Détecte le token de recovery dans le hash
    const hashParams = new URLSearchParams(window.location.hash.substring(1))
    const type = hashParams.get('type')

    if (type === 'recovery') {
      navigate('/reset-password', { replace: true })
    }
  }, [navigate])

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
        element={
          isAuthenticated ?
            <Navigate to="/" replace /> :
            <LoginPage onLogin={login} onRegister={register} />
        }
      />

      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      <Route
        path="/*"
        element={
          !isAuthenticated ?
            <Navigate to="/login" replace /> :
            <AppContent user={user} logout={logout} />
        }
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
