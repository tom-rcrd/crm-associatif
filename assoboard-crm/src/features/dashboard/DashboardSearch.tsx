import { useEffect, useState } from 'react'
import { SearchBand } from '@/components/search-band'
import { pb } from '@/lib/pocketbase'
import { TOOLS, type ToolKey } from '@/lib/modules'
import { shapeFor } from '@/lib/random-shape'

/** What each tool searches in, and what a result shows. Only tools that are on are searched. */
const SOURCES: { tool: ToolKey; collection: string; filter: string; label: (r: Record<string, unknown>) => string }[] = [
  { tool: 'documents', collection: 'documents', filter: 'name ~ {:q}', label: (r) => String(r.name) },
  { tool: 'treasury', collection: 'treasury', filter: 'description ~ {:q} || category ~ {:q}', label: (r) => String(r.description) },
  { tool: 'plans', collection: 'plans', filter: 'title ~ {:q} || content ~ {:q}', label: (r) => String(r.title) },
  { tool: 'inventory', collection: 'inventory', filter: 'name ~ {:q}', label: (r) => `${r.name} (${r.quantity})` },
  { tool: 'rooms', collection: 'rooms', filter: 'name ~ {:q}', label: (r) => (/^d/.test(String(r.name)) ? `Pièce ${r.name}` : String(r.name)) },
]

interface Hit { tool: ToolKey; id: string; label: string }

// Chosen among four drawn shapes: top and bottom edges rising to the right, deepest corner top left.
const SEARCH_SHAPE =shapeFor('search-0', 0.25, undefined, 0.4)

/**
 * Search across the association's tools, from the dashboard. Each member only finds what the
 * server already lets them see (no one else's personal documents). A result opens its tool's page.
 */
export function DashboardSearch({ query, onQueryChange, isToolOn, onOpen }: {
  /** Held by the dashboard, which folds its cards away while there is text. */
  query: string
  onQueryChange: (query: string) => void
  isToolOn: (key: ToolKey) => boolean
  onOpen: (key: ToolKey) => void
}) {
  // Results are kept with the query they answer, so a slow answer to an old query is never shown.
  const [results, setResults] = useState<{ query: string; hits: Hit[] } | null>(null)
  const q = query.trim()
  // As text, so the search only runs again when a tool is switched, not on every render.
  const enabled = SOURCES.filter((s) => isToolOn(s.tool)).map((s) => s.tool).join(',')

  useEffect(() => {
    if (q.length < 2) return
    // Wait for a pause in typing before asking the server.
    const timer = setTimeout(async () => {
      const sources = SOURCES.filter((s) => enabled.split(',').includes(s.tool))
      const lists = await Promise.all(sources.map((s) =>
        pb.collection(s.collection)
          .getList(1, 5, { filter: pb.filter(s.filter, { q }) })
          .then((page) => page.items.map((r): Hit => ({ tool: s.tool, id: r.id, label: s.label(r) })))
          .catch(() => [] as Hit[])
      ))
      setResults({ query: q, hits: lists.flat() })
    }, 250)
    return () => clearTimeout(timer)
  }, [q, enabled])

  const hits = q.length >= 2 && results?.query === q ? results.hits : null

  return (
    <div className="space-y-3">
      {/* The main entry of the home page: large and centred. Its sides barely slant (across 0.4):
          on a band this wide, the usual 1.5% is a steep side. */}
      <SearchBand
        size="lg"
        label="Rechercher dans l’association"
        placeholder="Rechercher un document, une transaction, un objet…"
        value={query}
        onChange={onQueryChange}
        shape={SEARCH_SHAPE}
        wrapperClassName="mx-auto max-w-2xl"
      />

      {q.length > 0 && (
        <div role="status" aria-live="polite" className="mx-auto max-w-2xl animate-in fade-in duration-300">
          {q.length < 2 ? (
            <p className="px-1 text-sm text-muted-foreground">Encore une lettre pour lancer la recherche…</p>
          ) : hits === null ? (
            <p className="px-1 text-sm text-muted-foreground">Recherche…</p>
          ) : hits.length === 0 ? (
            <p className="px-1 text-sm text-muted-foreground">Aucun résultat pour « {q} ».</p>
          ) : (
            <ul className="space-y-1">
              {hits.map((hit) => (
                <li key={`${hit.tool}-${hit.id}`}>
                  <button
                    type="button"
                    onClick={() => onOpen(hit.tool)}
                    style={shapeFor(`search-${hit.tool}-${hit.id}`, 0.25)}
                    className="shape-hover relative flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left text-sm [--band-inset:0px] [--rest:hsl(var(--panel))] focus-visible:outline-none"
                  >
                    <span className="truncate">{hit.label}</span>
                    <span className="shrink-0 text-muted-foreground">{TOOLS.find((t) => t.key === hit.tool)?.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
