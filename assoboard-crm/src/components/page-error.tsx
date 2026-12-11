import { Component, type ReactNode } from 'react'

/**
 * Catches a crash inside one page so the rest of the app keeps working, and shows what went wrong
 * instead of an empty page. Remounted with each page (by key), so leaving the page clears it.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('Page crashed:', error)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-medium tracking-tight">Cette page n’a pas pu s’afficher</h1>
        <p className="text-base text-muted-foreground">Le reste de l’app fonctionne. Voici le message d’erreur :</p>
        <pre className="whitespace-pre-wrap break-words bg-panel px-5 py-4 text-sm">{error.message}</pre>
      </div>
    )
  }
}
