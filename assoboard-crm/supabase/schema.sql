-- aBoard : schéma Supabase
-- À exécuter une fois dans Supabase → SQL Editor.
-- Recrée les tables, les règles d'accès (RLS) et l'espace de stockage utilisés par l'app.
-- Le script peut être relancé sans erreur : il ne crée que ce qui manque.

-- ─────────────────────────────────────────────
-- Trésorerie (lecture seule dans l'app)
-- ─────────────────────────────────────────────
create table if not exists public.treasury (
  id          uuid primary key default gen_random_uuid(),
  amount      numeric(12, 2) not null,          -- positif = revenu, négatif = dépense
  description text not null,
  date        date not null default current_date,
  category    text,
  created_at  timestamptz not null default now()
);

alter table public.treasury enable row level security;

drop policy if exists "treasury: lecture membres" on public.treasury;
create policy "treasury: lecture membres" on public.treasury
  for select to authenticated using (true);

-- ─────────────────────────────────────────────
-- Documents (personnels ou partagés)
-- ─────────────────────────────────────────────
create table if not exists public.documents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade,
  name       text not null,
  url        text not null,
  type       text not null default 'personal' check (type in ('personal', 'shared')),
  size       text,
  created_at timestamptz not null default now()
);

create index if not exists documents_user_id_idx on public.documents (user_id);

alter table public.documents enable row level security;

drop policy if exists "documents: lecture des siens et des partagés" on public.documents;
create policy "documents: lecture des siens et des partagés" on public.documents
  for select to authenticated using (type = 'shared' or user_id = auth.uid());

drop policy if exists "documents: ajout des siens" on public.documents;
create policy "documents: ajout des siens" on public.documents
  for insert to authenticated with check (user_id = auth.uid() and type = 'personal');

drop policy if exists "documents: suppression des siens" on public.documents;
create policy "documents: suppression des siens" on public.documents
  for delete to authenticated using (user_id = auth.uid() and type = 'personal');

-- ─────────────────────────────────────────────
-- Plans & infos (lecture seule dans l'app)
-- ─────────────────────────────────────────────
create table if not exists public.plans (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  content    text not null default '',
  image_url  text,
  type       text not null default 'info' check (type in ('plan', 'info')),
  created_at timestamptz not null default now()
);

alter table public.plans enable row level security;

drop policy if exists "plans: lecture membres" on public.plans;
create policy "plans: lecture membres" on public.plans
  for select to authenticated using (true);

-- ─────────────────────────────────────────────
-- Préférences du tableau de bord (une ligne par membre)
-- ─────────────────────────────────────────────
create table if not exists public.user_settings (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  show_weather boolean not null default true,
  show_speed   boolean not null default true
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings: les siennes" on public.user_settings;
create policy "user_settings: les siennes" on public.user_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ─────────────────────────────────────────────
-- Stockage des fichiers
-- L'app utilise des URL publiques : le bucket est public en lecture.
-- Chaque membre n'écrit et ne supprime que dans son dossier <user_id>/.
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('documents', 'documents', true)
on conflict (id) do nothing;

drop policy if exists "documents bucket: ajout dans son dossier" on storage.objects;
create policy "documents bucket: ajout dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents bucket: suppression dans son dossier" on storage.objects;
create policy "documents bucket: suppression dans son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
