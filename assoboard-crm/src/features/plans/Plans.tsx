import { useState, useEffect } from 'react'
import { PageHeader, TextAction } from '@/components/editorial'
import { cn } from '@/lib/utils'
import { pb, pbErrorMessage, type PlanRecord } from '@/lib/pocketbase'
import { toast } from 'sonner'

type Plan = PlanRecord

// Band colours cycle through the palette, as in a printed index.
const BANDS = [
  'bg-azure text-foreground',
  'bg-olive text-foreground',
  'bg-mustard text-foreground',
  'bg-navy text-background [&_.pill]:bg-white/15',
]


export default function Plans() {
  const [items, setItems] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)

  const fetchPlans = async () => {
    try {
      setLoading(true)
      const data = await pb.collection('plans').getFullList<Plan>({ sort: 'created' })
      setItems(data)
    } catch (error) {
      toast.error(pbErrorMessage(error, 'Erreur lors du chargement des informations'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPlans()
  }, [])

  return (
    <div className="space-y-12">
      <PageHeader title="Plans & infos" description="Tout ce qu'il faut savoir sur les locaux et le fonctionnement de l'association." />

      {loading ? (
        <p className="text-sm text-muted-foreground">Chargement des informations…</p>
      ) : items.length === 0 ? (
        <div className="py-10">
          <p className="text-2xl font-medium tracking-tight">Aucune information</p>
          <p className="mt-1 text-sm text-muted-foreground">Il n'y a pas encore d'information ou de plan disponible.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, i) => (
            <article key={item.id}>
              <div className={cn('flex items-baseline justify-between gap-4 rounded-xl px-4 py-3', BANDS[i % BANDS.length])}>
                <h2 className="text-2xl font-normal tracking-tight md:text-3xl">
                  {item.title}
                </h2>
                <span className="pill shrink-0 rounded-full bg-black/10 px-2.5 py-0.5 text-xs">
                  {item.type === 'plan' ? 'Plan' : 'Information'}
                </span>
              </div>
              <div className="grid gap-6 px-4 py-6 md:grid-cols-[1fr_minmax(0,22rem)]">
                <div className="space-y-4">
                  <p className="max-w-prose">{item.content}</p>
                  <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
                    <span className="text-muted-foreground">Dernière mise à jour : {new Date(item.updated).toLocaleDateString('fr-FR')}</span>
                    <TextAction>Voir les détails</TextAction>
                  </div>
                </div>
                {item.image && (
                  <img src={pb.files.getURL(item, item.image, { thumb: '800x0' })} alt={item.title} className="w-full rounded-xl object-cover" />
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
