-- ============================================================================
-- Casino Royale — Schema Inicial Multijugador (Supabase Postgres)
-- Diseñado para Blackjack 21 y futuros minijuegos (Ruleta, Poker, Crash)
-- ============================================================================

-- 1. Salas de juego públicas (estado sanitizado visible para todos los jugadores)
create table if not exists public.casino_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  game_type text not null default 'blackjack',
  name text not null,
  host_id text not null,
  status text not null default 'open',
  public_state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint casino_rooms_code_check check (char_length(code) between 4 and 12),
  constraint casino_rooms_game_type_check check (game_type in ('blackjack', 'roulette', 'poker', 'crash')),
  constraint casino_rooms_status_check check (status in ('open', 'playing', 'closed'))
);

create index if not exists idx_casino_rooms_game_type_updated
  on public.casino_rooms (game_type, updated_at desc);

-- 2. Secretos autoritativos de la mesa (mazo restante y carta oculta del crupier)
-- NUNCA accesible para anon o authenticated; solo service_role desde Next.js API Routes.
create table if not exists public.casino_room_secrets (
  room_id uuid primary key references public.casino_rooms(id) on delete cascade,
  secrets jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_casino_rooms_updated_at on public.casino_rooms;
create trigger trg_casino_rooms_updated_at
  before update on public.casino_rooms
  for each row execute function public.set_updated_at();

drop trigger if exists trg_casino_room_secrets_updated_at on public.casino_room_secrets;
create trigger trg_casino_room_secrets_updated_at
  before update on public.casino_room_secrets
  for each row execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
alter table public.casino_rooms enable row level security;
alter table public.casino_room_secrets enable row level security;

-- Lectura pública de salas (estado sanitizado, sin cartas ocultas ni mazo)
drop policy if exists "Anyone can read public casino rooms" on public.casino_rooms;
create policy "Anyone can read public casino rooms"
  on public.casino_rooms
  for select
  to anon, authenticated
  using (true);

-- Denegar cualquier acceso directo de clientes a casino_room_secrets
revoke all on table public.casino_room_secrets from anon, authenticated;

-- 5. Habilitar Supabase Realtime para sincronización instantánea en las mesas
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'casino_rooms'
  ) then
    alter publication supabase_realtime add table public.casino_rooms;
  end if;
end $$;
