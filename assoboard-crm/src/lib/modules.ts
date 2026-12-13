/**
 * What the association can switch on or off (tools, for everyone, by admins) and what each member
 * can show or hide on their dashboard (widgets). The keys match the `modules` records and the
 * `hidden_widgets` field of a member.
 */

export const TOOLS = [
  { key: 'documents', label: 'Documents', hint: 'Fichiers personnels et ressources communes' },
  { key: 'treasury', label: 'Trésorerie', hint: 'Suivi des recettes et des dépenses' },
  { key: 'plans', label: 'Plans & infos', hint: 'Plans d’accès, contacts et informations pratiques' },
  { key: 'inventory', label: 'Inventaire', hint: 'Matériel de l’association et quantités' },
  { key: 'rooms', label: 'Pièces', hint: 'Les pièces du lieu et les membres qui les occupent' },
] as const

export type ToolKey = typeof TOOLS[number]['key']

export const WIDGETS = [
  { key: 'stats', label: 'Chiffres clés', hint: 'Trésorerie, membres actifs, événements à venir' },
  { key: 'weather', label: 'Météo locale', hint: 'Données locales en temps réel' },
  { key: 'connection', label: 'Connexion internet', hint: 'État, débits et latence mesurés au local' },
  { key: 'activity', label: 'Activité récente', hint: 'Derniers documents, cotisations et inscriptions' },
] as const

export type WidgetKey = typeof WIDGETS[number]['key']
