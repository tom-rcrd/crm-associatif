import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { PageHeader, TextAction } from '@/components/editorial'
import { toast } from 'sonner'

interface Doc {
  id: string
  name: string
  url: string
  type: string
  size: string
  user_id?: string
  created_at: string
}

export default function Documents() {
  const { user } = useAuth()
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      
      // Récupérer les docs personnels
      const { data: personal, error: personalError } = await supabase
        .from('documents')
        .select('*')
        .eq('user_id', user.id)
      
      // Récupérer les docs partagés
      const { data: shared, error: sharedError } = await supabase
        .from('documents')
        .select('*')
        .eq('type', 'shared')
      
      if (personalError) console.error(personalError)
      if (sharedError) console.error(sharedError)
      
      setDocs([...(personal || []), ...(shared || [])])
    } catch (error) {
      console.error(error)
      toast.error('Erreur lors du chargement des documents')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) fetchDocs()
  }, [user])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    const toastId = toast.loading('Téléchargement du document...')
    try {
      const fileName = `${user.id}/${Date.now()}-${file.name}`
      
      // Upload vers Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('documents')
        .upload(fileName, file)
      
      if (uploadError) throw uploadError
      
      // Récupérer l'URL publique
      const { data: { publicUrl } } = supabase.storage
        .from('documents')
        .getPublicUrl(fileName)
      
      // Créer l'entrée en base
      const { error: dbError } = await supabase
        .from('documents')
        .insert({
          user_id: user.id,
          name: file.name,
          url: publicUrl,
          type: 'personal',
          size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        })
      
      if (dbError) throw dbError
      
      toast.success('Document ajouté avec succès', { id: toastId })
      fetchDocs()
    } catch (error) {
      console.error(error)
      toast.error('Erreur lors du téléchargement', { id: toastId })
    }
    
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDelete = async (id: string, url: string) => {
    if (!confirm('Voulez-vous vraiment supprimer ce document ?')) return
    
    try {
      // Supprimer de la base
      const { error } = await supabase
        .from('documents')
        .delete()
        .eq('id', id)
      
      if (error) throw error
      
      setDocs(prev => prev.filter(d => d.id !== id))
      toast.success('Document supprimé')
    } catch (error) {
      toast.error('Erreur lors de la suppression')
    }
  }

  const filteredDocs = docs.filter(d => d.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="space-y-10">
      <PageHeader title="Documents" description="Gérez vos fichiers personnels et accédez aux ressources de l'association.">
        <Input
          placeholder="Rechercher…"
          aria-label="Rechercher un document"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="w-full sm:w-[240px]"
        />
        <Button onClick={() => fileInputRef.current?.click()} className="font-normal">
          Ajouter un document
        </Button>
        <input type="file" ref={fileInputRef} className="hidden" onChange={handleUpload} />
      </PageHeader>

      <Tabs defaultValue="personal" className="w-full">
        <TabsList className="mb-6 h-auto gap-1 bg-transparent p-0 text-foreground">
          <TabsTrigger value="personal" className="px-5 py-2 font-normal hover:bg-foreground/5 data-[state=active]:bg-mint data-[state=active]:hover:bg-mint">Mes documents</TabsTrigger>
          <TabsTrigger value="shared" className="px-5 py-2 font-normal hover:bg-foreground/5 data-[state=active]:bg-mint data-[state=active]:hover:bg-mint">Documents communs</TabsTrigger>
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

function DocList({ docs, onDelete, isShared, loading }: { docs: Doc[], onDelete?: (id: string, url: string) => void, isShared?: boolean, loading: boolean }) {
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
        {docs.map((doc, i) => (
          <li key={doc.id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[1fr_6rem_7rem_auto] md:items-baseline">
            <span className="truncate font-medium" title={doc.name}>
              {doc.name}
            </span>
            <span className="text-sm tabular-nums text-muted-foreground">{doc.size}</span>
            <span className="text-sm tabular-nums text-muted-foreground">{new Date(doc.created_at).toLocaleDateString('fr-FR')}</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 pt-1 md:justify-end md:pt-0">
              <TextAction href={doc.url} external>Ouvrir</TextAction>
              <TextAction href={doc.url} download={doc.name}>Télécharger</TextAction>
              {!isShared && onDelete && (
                <TextAction tone="danger" onClick={() => onDelete(doc.id, doc.url)}>Supprimer</TextAction>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
