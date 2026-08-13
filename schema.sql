-- ============================================================
-- Schema: Plano de Corrida em Família (Supabase / Postgres)
-- Rode isso no SQL editor do projeto Supabase depois de criado.
-- ============================================================

-- Perfis (1 por usuário, ligado ao auth.users do Supabase Auth)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  age int,
  weight_kg numeric,
  running_since_months int,        -- há quantos meses corre
  avg_pace_sec_per_km int,         -- pace médio autoinformado, em segundos/km
  level text check (level in ('iniciante','intermediario')),
  plan_type text,                  -- 'walk_run_8w' | 'block_6w'
  plan_json jsonb,                 -- plano gerado (semanas/sessões)
  created_at timestamptz default now()
);

-- Registros de treino (com foto)
create table if not exists workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  date date not null,
  type text not null,              -- 'Intervalado' | 'Tempo' | 'Rodagem' | 'Caminhada/Corrida' | 'Outro'
  distance_km numeric,
  duration_sec int,
  pace_sec_per_km int,
  avg_hr int,
  rpe int check (rpe between 1 and 10),
  notes text,
  photo_url text,                  -- URL pública no bucket 'workout-photos'
  created_at timestamptz default now()
);

-- ============================================================
-- Row Level Security
-- Modelo simples: todo mundo autenticado é "da família" e pode
-- ver o perfil e os treinos de todo mundo, mas só edita os seus.
-- (Se um dia quiser separar em famílias diferentes, adicione uma
-- coluna family_id em profiles/workouts e troque `true` pelas
-- comparações de family_id nas policies de select.)
-- ============================================================

alter table profiles enable row level security;
alter table workouts enable row level security;

create policy "Perfis visíveis para todos autenticados"
  on profiles for select
  to authenticated
  using (true);

create policy "Usuário edita só o próprio perfil"
  on profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Usuário atualiza só o próprio perfil"
  on profiles for update
  to authenticated
  using (auth.uid() = id);

create policy "Treinos visíveis para todos autenticados"
  on workouts for select
  to authenticated
  using (true);

create policy "Usuário cria só treino próprio"
  on workouts for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Usuário edita só treino próprio"
  on workouts for update
  to authenticated
  using (auth.uid() = user_id);

create policy "Usuário apaga só treino próprio"
  on workouts for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================
-- Storage: bucket de fotos dos treinos
-- Crie o bucket 'workout-photos' pelo painel do Supabase (Storage)
-- marcado como público para leitura, e aplique estas policies:
-- ============================================================

-- (executar depois de criar o bucket 'workout-photos')
-- create policy "Leitura pública das fotos"
--   on storage.objects for select
--   to public
--   using (bucket_id = 'workout-photos');

-- create policy "Upload só do próprio usuário"
--   on storage.objects for insert
--   to authenticated
--   with check (bucket_id = 'workout-photos' and (storage.foldername(name))[1] = auth.uid()::text);
