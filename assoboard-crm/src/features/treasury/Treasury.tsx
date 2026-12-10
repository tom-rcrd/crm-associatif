import { useState, useEffect } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { PageHeader, Section } from '@/components/editorial'
import { pb, pbErrorMessage, type TreasuryRecord } from '@/lib/pocketbase'
import { toast } from 'sonner'

type Transaction = TreasuryRecord

export default function Treasury() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  const fetchTreasury = async () => {
    try {
      setLoading(true)
      const data = await pb.collection('treasury').getFullList<Transaction>({ sort: '-date' })
      setTransactions(data)
    } catch (error) {
      toast.error(pbErrorMessage(error, 'Erreur lors du chargement de la trésorerie'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTreasury()
  }, [])

  const totalBalance = transactions.reduce((acc, t) => acc + Number(t.amount), 0)
  const totalIncome = transactions.filter(t => Number(t.amount) > 0).reduce((acc, t) => acc + Number(t.amount), 0)
  const totalExpense = Math.abs(transactions.filter(t => Number(t.amount) < 0).reduce((acc, t) => acc + Number(t.amount), 0))

  const eur = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

  const filteredTransactions = transactions.filter(t => 
    t.description.toLowerCase().includes(filter.toLowerCase()) || 
    t.category?.toLowerCase().includes(filter.toLowerCase())
  )

  return (
    <div className="space-y-12">
      <PageHeader title="Trésorerie" description="Suivi financier de l'association en temps réel, en lecture seule." />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="-rotate-[0.6deg] bg-violet p-5">
          <p className="text-sm">Solde total</p>
          <p className="mt-2 text-5xl font-medium tracking-tight">{eur(totalBalance)}</p>
          <p className="mt-2 text-sm">+8,2 % depuis le mois dernier</p>
        </div>
        <div className="rotate-[0.5deg] bg-panel p-5">
          <p className="text-sm text-muted-foreground">Total revenus</p>
          <p className="mt-2 text-5xl font-medium tracking-tight">+{eur(totalIncome)}</p>
          <p className="mt-2 text-sm text-muted-foreground">Saison 2024-2025</p>
        </div>
        <div className="-rotate-[0.3deg] bg-panel p-5">
          <p className="text-sm text-muted-foreground">Total dépenses</p>
          <p className="mt-2 text-5xl font-medium tracking-tight text-signal-ink">−{eur(totalExpense)}</p>
          <p className="mt-2 text-sm text-muted-foreground">Dépenses opérationnelles</p>
        </div>
      </div>

      <Section
        title="Historique des transactions"
        aside={
          <Input
            placeholder="Rechercher une transaction…"
            aria-label="Rechercher une transaction"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full bg-panel text-foreground sm:w-[280px]"
          />
        }
      >
        <Table>
          <TableHeader className="[&_tr]:border-0">
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-9 px-0 font-normal">Date</TableHead>
              <TableHead className="h-9 font-normal">Description</TableHead>
              <TableHead className="h-9 font-normal">Catégorie</TableHead>
              <TableHead className="h-9 px-0 text-right font-normal">Montant</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr]:border-0">
            {loading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="px-0 py-6 text-muted-foreground">Chargement des transactions…</TableCell>
              </TableRow>
            ) : filteredTransactions.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="px-0 py-6 text-muted-foreground">Aucune transaction trouvée</TableCell>
              </TableRow>
            ) : (
              filteredTransactions.map((t) => {
                const amount = Number(t.amount)
                return (
                  <TableRow key={t.id} className="hover:bg-panel/70">
                    <TableCell className="whitespace-nowrap px-0 py-3 text-muted-foreground">
                      {new Date(t.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </TableCell>
                    <TableCell className="py-3 font-medium">{t.description}</TableCell>
                    <TableCell className="py-3">
                      {t.category && (
                        <span className="inline-block rounded-full bg-panel px-2.5 py-0.5 text-xs">{t.category}</span>
                      )}
                    </TableCell>
                    <TableCell className={`whitespace-nowrap px-0 py-3 text-right font-medium ${amount < 0 ? 'text-signal-ink' : ''}`}>
                      {amount > 0 ? '+' : ''}{eur(amount)}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </Section>
    </div>
  )
}
