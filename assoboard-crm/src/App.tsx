import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, type AuthUser } from './hooks/useAuth'
import { useModules } from './hooks/useModules'
import { useAssociation, forLine } from './hooks/useAssociation'
import { TOOLS, type ToolKey, type WidgetKey } from './lib/modules'
import { pbErrorMessage } from './lib/pocketbase'
import { Button } from './components/ui/button'
import { toast } from 'sonner'
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarProvider, SidebarTrigger, SidebarInset } from './components/ui/sidebar'
import { BandInput } from './components/band-input'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from './components/ui/dropdown-menu'
import { Avatar, AvatarImage, AvatarFallback } from './components/ui/avatar'
import { ChevronDown } from 'lucide-react'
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
import Members from './features/members/Members'
import { PageErrorBoundary } from './components/page-error'
import Inventory from './features/inventory/Inventory'
import Modules from './features/modules/Modules'
import Profile from './features/profile/Profile'

function LoginPage({ onLogin, onRegister }: {
  onLogin: (email: string, password: string) => Promise<void>
  onRegister: (email: string, password: string, firstName: string, lastName?: string) => Promise<void>
}) {
  const association = useAssociation()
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
      forLine={forLine(association.name)}
      aside={
        <p className="mt-4 max-w-sm text-lg leading-snug text-muted-foreground">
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

      <form onSubmit={handleSubmit} className="mt-4 space-y-5">
        {isRegister && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">Prénom<Req /></Label>
              <BandInput
                id="firstName"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Nom</Label>
              <BandInput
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
          <BandInput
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

/** Account button in the top bar: the signed-in member, opening the account menu. Small, so no band: its name tilts and turns violet. */
const ACCOUNT_TRIGGER = 'group relative flex min-w-0 cursor-pointer items-center gap-2 px-3 py-1.5 text-left focus-visible:outline-none'
/** Up to two initials for the profile circle when there is no photo: "Marie Dupont" gives "MD". */
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')

/** Account menu entries, styled like the sidebar entries: same text size, a band in their own shape and a tilt when
    pointed at (mouse or keyboard). The menu lines them up at their own width, so only the words and the band around
    them react to the pointer, not a full-width row. Same weight for all (no alarm colour on log out). */
const ACCOUNT_ITEM = 'relative cursor-pointer rounded-none px-4 py-3 text-base shape-hover focus:bg-transparent focus:text-foreground'

/** Sidebar entries (navigation and Modules): a band on hover, a plain tilted band when selected. */
const NAV_BUTTON = 'relative h-auto overflow-visible rounded-none px-4 py-3 text-base shape-hover hover:bg-transparent hover:text-foreground focus-visible:ring-0 active:bg-transparent data-[active=true]:bg-transparent data-[active=true]:font-normal data-[active=true]:text-foreground'

type TabId = 'dashboard' | 'members' | ToolKey | 'modules' | 'profile' | 'settings'

/**
 * Each tool page has its own colour, test for now: its sidebar entry always shows it, and while the
 * page is open everything that is violet elsewhere (bands, highlights, violet text, notifications,
 * menus) takes it. Pages not listed stay lavender, the usual violet.
 */
const PAGE_COLORS: Partial<Record<TabId, string>> = {
  documents: 'azure',
  treasury: 'seafoam',
  dashboard: 'rose',
  plans: 'lavender',
  members: 'sage',
  inventory: 'aqua',
  modules: 'butter',
  profile: 'peach',
  settings: 'lime',
}
/** Sidebar entries whose shape is drawn from another key: "treasury" drew the same kind of shape as its neighbours. */
const SHAPE_KEYS: Partial<Record<TabId, string>> = { treasury: 'treasury-2' }

const colorVars = (tab: TabId): CSSProperties => {
  const color = PAGE_COLORS[tab] ?? 'lavender'
  return { '--violet': `var(--${color})`, '--violet-ink': `var(--${color}-ink)` } as CSSProperties
}

function AppContent({
  user,
  logout,
  setHiddenWidgets,
  updateProfile,
  changePassword,
  changeEmail,
}: {
  user: AuthUser
  logout: () => Promise<void>
  setHiddenWidgets: (hidden: string[]) => Promise<void>
  updateProfile: (profile: { firstName: string; lastName: string; avatar?: File | null }) => Promise<void>
  changePassword: (oldPassword: string, password: string) => Promise<void>
  changeEmail: (email: string, password: string) => Promise<void>
}) {
  const [chosenTab, setActiveTab] = useState<TabId>('dashboard')
  // Set when an account menu entry is chosen: the menu then closes without focusing the account button again,
  // so the button does not stay highlighted on the page just opened. Closed with Escape, focus goes back to it.
  const menuPicked = useRef(false)
  const modules = useModules()
  const association = useAssociation()
  // A tool switched off while its page is open (by this admin or another): show the dashboard.
  const toolClosed = modules.loaded && TOOLS.some((t) => t.key === chosenTab && !modules.isOn(t.key))
  const activeTab: TabId = toolClosed ? 'dashboard' : chosenTab

  // The page colour goes on the document root, not on the page: notifications and menus are drawn
  // outside the page, at the root, and take it from there. Back to lavender on sign-out.
  useEffect(() => {
    const root = document.documentElement.style
    const color = PAGE_COLORS[activeTab] ?? 'lavender'
    root.setProperty('--violet', `var(--${color})`)
    root.setProperty('--violet-ink', `var(--${color}-ink)`)
    return () => {
      root.removeProperty('--violet')
      root.removeProperty('--violet-ink')
    }
  }, [activeTab])

  const nav = [
    { id: 'dashboard' as TabId, label: 'Tableau de bord' },
    // Always there: every association has members, it is not a tool to switch on.
    { id: 'members' as TabId, label: 'Membres' },
    ...TOOLS.filter((t) => modules.isOn(t.key)).map((t) => ({ id: t.key as TabId, label: t.label })),
  ]

  const toggleTool = async (key: ToolKey, on: boolean) => {
    try {
      await modules.setOn(key, on)
      const label = TOOLS.find((t) => t.key === key)?.label
      toast.success(on ? `${label} ajouté au menu` : `${label} retiré du menu`)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer cet outil'))
    }
  }

  const toggleWidget = async (key: WidgetKey, shown: boolean) => {
    const hidden = shown ? user.hiddenWidgets.filter((k) => k !== key) : [...user.hiddenWidgets, key]
    try {
      await setHiddenWidgets(hidden)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’enregistrer votre accueil'))
    }
  }

  const dateLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const today = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar>
          <SidebarHeader className="gap-0 px-5 pb-4 pt-5">
            {/* Pulled up by the empty space a line leaves above the letters, so the top of the letters
                sits as far from the top as their left edge from the side (20px). */}
            <span className="-mt-[0.14em] text-3xl font-medium leading-none tracking-[-0.04em]">aBoard</span>
            {association.name && <span className="truncate text-sm text-muted-foreground">{forLine(association.name)}</span>}
          </SidebarHeader>
          <SidebarContent className="px-2">
            {/* Vertical room so tilted bands are not cut by the scrolling area. */}
            <SidebarMenu className="gap-1 py-2">
              {nav.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    onClick={() => setActiveTab(item.id)}
                    isActive={activeTab === item.id}
                    style={{ ...shapeFor(SHAPE_KEYS[item.id] ?? item.id), ...colorVars(item.id) }}
                    className={NAV_BUTTON}
                  >
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          {/* Same insets as the nav above, so the text lines up. */}
          <SidebarFooter className="px-2 py-4">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setActiveTab('modules')}
                  isActive={activeTab === 'modules'}
                  style={{ ...shapeFor('modules'), ...colorVars('modules') }}
                  className={NAV_BUTTON}
                >
                  <span>Modules</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <p className="px-4 pt-2 text-xs text-muted-foreground">aBoard v{__APP_VERSION__}</p>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="relative flex flex-col overflow-hidden bg-surface">
          <DotField />
          {/* pt-2 moves the centred row down 4px, so the middle of the date and of the account name
              lines up with the middle of the "aBoard" title of the sidebar. */}
          <header className="relative z-10 flex h-14 shrink-0 items-center justify-between px-6 pt-2">
            <div className="flex items-center gap-3">
              {/* Needed on mobile only, where the sidebar is hidden */}
              <SidebarTrigger className="-ml-2 md:hidden" />
              <span className="text-base">{today}</span>
            </div>
            {/* Account: who is signed in; a click opens its actions. */}
            <DropdownMenu>
              <DropdownMenuTrigger className={ACCOUNT_TRIGGER}>
                <Avatar className="h-9 w-9 shrink-0">
                  {user.avatar && <AvatarImage src={user.avatar} alt="" />}
                  <AvatarFallback className="bg-violet text-xs font-medium text-foreground">{initials(user.displayName)}</AvatarFallback>
                </Avatar>
                {/* Like the text in the bands: a slight tilt on hover, in violet, nothing more. */}
                <span
                  style={shapeFor('account', 1, 'up')}
                  className="tilt-hover max-w-[16rem] truncate text-base group-hover:text-violet group-focus-visible:text-violet group-data-[state=open]:text-violet"
                >
                  {user.displayName}
                </span>
                <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-[transform,color] duration-200 group-hover:text-violet group-focus-visible:text-violet group-data-[state=open]:rotate-180 group-data-[state=open]:text-violet" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                onCloseAutoFocus={(e) => {
                  if (menuPicked.current) e.preventDefault()
                  menuPicked.current = false
                }}
                className="flex min-w-[12rem] flex-col items-start gap-1 border-0 bg-sidebar px-2 py-3">
                <DropdownMenuItem onSelect={() => { menuPicked.current = true; setActiveTab('profile') }} style={{ ...shapeFor('profile', 1, 'down'), ...colorVars('profile') }} className={ACCOUNT_ITEM}>
                  <span>Profil</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { menuPicked.current = true; setActiveTab('settings') }} style={{ ...shapeFor('settings', 1, 'up'), ...colorVars('settings') }} className={ACCOUNT_ITEM}>
                  <span>Paramètres</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={logout} style={{ ...shapeFor('logout', 1, 'down'), '--violet': 'var(--red)', '--violet-ink': 'var(--red-ink)' } as CSSProperties} className={ACCOUNT_ITEM}>
                  <span>Déconnexion</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>

          {/* Room for the scrollbar is kept even when there is none, so the content does not shift
              sideways when it appears (opening a "Plus de détails" can make the page scroll). */}
          <main className="relative flex-1 overflow-y-auto [scrollbar-gutter:stable] px-6 py-8 md:px-10 md:py-10">
            {/* Every page sits in a box the colour of the sidebar, over the grey dotted background. */}
            <div key={activeTab} className="mx-auto max-w-6xl bg-sidebar p-6 animate-in fade-in duration-300 md:p-10">
              <PageErrorBoundary>
              {activeTab === 'dashboard' && (
                <Dashboard hidden={user.hiddenWidgets} isToolOn={modules.isOn} onOpenTool={setActiveTab} onOpenMembers={() => setActiveTab('members')} name={user.displayName} />
              )}
              {activeTab === 'members' && <Members user={user} />}
              {activeTab === 'documents' && <Documents />}
              {activeTab === 'treasury' && <Treasury />}
              {activeTab === 'plans' && <Plans />}
              {activeTab === 'inventory' && <Inventory />}
              {activeTab === 'modules' && (
                <Modules
                  isAdmin={user.isAdmin}
                  toolsLoaded={modules.loaded}
                  isToolOn={modules.isOn}
                  onToggleTool={toggleTool}
                  hiddenWidgets={user.hiddenWidgets}
                  onToggleWidget={toggleWidget}
                />
              )}
              {activeTab === 'profile' && <Profile user={user} onSave={updateProfile} onChangePassword={changePassword} onChangeEmail={changeEmail} />}
              {activeTab === 'settings' && <Settings key={association.name} user={user} associationName={association.name} onRenameAssociation={association.setName} />}
              </PageErrorBoundary>
            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}

function AppRouter() {
  const { user, loading, login, register, logout, setHiddenWidgets, updateProfile, changePassword, changeEmail } = useAuth()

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
        element={!user ? <Navigate to="/login" replace /> : (
          <AppContent
            user={user}
            logout={logout}
            setHiddenWidgets={setHiddenWidgets}
            updateProfile={updateProfile}
            changePassword={changePassword}
            changeEmail={changeEmail}
          />
        )}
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
