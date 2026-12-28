-- JAGUAR SPK per-person staff accounts: name + PIN login, owner-managed.
-- PINs are stored as salted SHA-256 hashes only (see src/lib/staff.server.ts).

create table if not exists staff_accounts (
  id         serial primary key,
  name       text not null unique,
  pin_hash   text not null,
  role       text not null default 'staff' check (role in ('owner', 'staff')),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_accounts_active_idx on staff_accounts (active, role);
