import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { pb, pbErrorMessage, type DocumentRecord } from '@/lib/pocketbase'
import { PageHeader, TextAction } from '@/components/editorial'
import { toast } from 'sonner'
import { Search, Plus } from 'lucide-react'
import { shapeFor } from '@/lib/random-shape'

type Doc = DocumentRecord

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`

// Files are protected: every link needs a short-lived token, fetched at click time.
async function fileURL(doc: Doc, download = false) {
  const token = await pb.files.getToken()
  return pb.files.getURL(doc, doc.file, { token, ...(download ? { download: true } : {}) })
}

async function openDoc(doc: Doc) {
  // Open the tab synchronously so the popup blocker sees the user's click.
  const tab = window.open('', '_blank')
  try {
    const url = await fileURL(doc)
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else {
      window.location.href = url
    }
  } catch (err) {
    tab?.close()
    toast.error(pbErrorMessage(err, 'Impossible d’ouvrir le document'))
  }
}

async function downloadDoc(doc: Doc) {
  try {
    const a = document.createElement('a')
    a.href = await fileURL(doc, true)
    a.download = doc.name
    a.click()
  } catch (err) {
    toast.error(pbErrorMessage(err, 'Impossible de télécharger le document'))
  }
}

export default function Documents() {
  const userId = pb.authStore.record?.id
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = async () => {
    try {
      setLoading(true)
      // The collection rules already limit results to my documents and the shared ones.
      setDocs(await pb.collection('documents').getFullList<Doc>({ sort: '-created' }))
    } catch (error) {
      toast.error(pbErrorMessage(error, 'Erreur lors du chargement des documents'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocs()
  }, [])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userId) return

    const toastId = toast.loading('Envoi du document…')
    try {
      const formData = new FormData()
      formData.append('owner', userId)
      formData.append('name', file.name)
      formData.append('type', 'personal')
      formData.append('size', String(file.size))
      formData.append('file', file)
      const created = await pb.collection('documents').create<Doc>(formData)
      setDocs(prev => [created, ...prev])
      toast.success('Document ajouté', { id: toastId })
    } catch (error) {
      toast.error(pbErrorMessage(error, 'Erreur lors de l’envoi'), { id: toastId })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDelete = async (doc: Doc) => {
    if (!confirm(`Supprimer « ${doc.name} » ?`)) return

    try {
      // Deleting the record also deletes the stored file.
      await pb.collection('documents').delete(doc.id)
      setDocs(prev => prev.filter(d => d.id !== doc.id))
      toast.success('Document supprimé')
    } catch (error) {
      toast.error(pbErrorMessage(error, 'Erreur lors de la suppression'))
    }
  }

  const filteredDocs = docs.filter(d => d.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="space-y-10">
      <PageHeader title="Documents" description="Gérez vos fichiers personnels et accédez aux ressources de l'association.">
        {/* Search and add are two bands of the same height; the search band turns violet while typing. */}
        <div className="group shape-hover relative w-full [--band-inset:0px] [--rest:hsl(var(--panel))] sm:w-[260px]" style={shapeFor('docs-search')}>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground group-hover:text-foreground group-focus-within:text-foreground" />
          <Input
            placeholder="Rechercher…"
            aria-label="Rechercher un document"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-10 bg-transparent pl-10 pr-4 shadow-none placeholder:transition-colors focus-visible:ring-0 group-hover:placeholder:text-foreground focus:placeholder:text-foreground"
          />
        </div>
        {/* Like every "Ajouter…" button: light, a "+" before the words. It opens the file picker. */}
        <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="h-10 w-full gap-2 px-5 font-normal sm:w-auto">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Ajouter un document
        </Button>
        <input type="file" ref={fileInputRef} className="hidden" onChange={handleUpload} />
      </PageHeader>

      <Tabs defaultValue="personal" className="w-full">
        <TabsList className="mb-6 h-auto gap-1 bg-transparent p-0 text-foreground">
          <TabsTrigger value="personal" className="shape-hover relative px-5 py-2 font-normal data-[state=active]:bg-transparent data-[state=active]:shadow-none" style={shapeFor('docs-personal')}>Mes documents</TabsTrigger>
          <TabsTrigger value="shared" className="shape-hover relative px-5 py-2 font-normal data-[state=active]:bg-transparent data-[state=active]:shadow-none" style={shapeFor('docs-shared')}>Documents communs</TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <DocList
            docs={filteredDocs.filter(d => d.type === 'personal')}
            onDelete={handleDelete}
            loading={loading}
          />
        </TabsContent>

        <TabsContent value="shared">
          <DocList
            docs={filteredDocs.filter(d => d.type === 'shared')}
            isShared
            loading={loading}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function DocList({ docs, onDelete, isShared, loading }: { docs: Doc[], onDelete?: (doc: Doc) => void, isShared?: boolean, loading: boolean }) {
  if (loading) {
    return <p className="py-6 text-sm text-muted-foreground">Chargement des documents…</p>
  }

  if (docs.length === 0) {
    return (
      <div className="py-10">
        <p className="text-2xl font-medium tracking-tight">Aucun document</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {isShared ? "Il n'y a pas encore de document partagé." : 'Commencez par ajouter votre premier document.'}
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="hidden grid-cols-[1fr_6rem_7rem_auto] gap-6 py-2 text-sm text-muted-foreground md:grid">
        <span>Nom</span>
        <span>Taille</span>
        <span>Ajouté le</span>
        <span className="sr-only">Actions</span>
      </div>
      <ul>
        {docs.map((doc) => (
          <li key={doc.id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[1fr_6rem_7rem_auto] md:items-baseline">
            <span className="truncate font-medium" title={doc.name}>
              {doc.name}
            </span>
            <span className="text-sm text-muted-foreground">{doc.size ? formatSize(doc.size) : '—'}</span>
            <span className="text-sm text-muted-foreground">{new Date(doc.created).toLocaleDateString('fr-FR')}</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 pt-1 md:justify-end md:pt-0">
              <TextAction onClick={() => openDoc(doc)}>Ouvrir</TextAction>
              <TextAction onClick={() => downloadDoc(doc)}>Télécharger</TextAction>
              {!isShared && onDelete && (
                <TextAction tone="danger" onClick={() => onDelete(doc)}>Supprimer</TextAction>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
