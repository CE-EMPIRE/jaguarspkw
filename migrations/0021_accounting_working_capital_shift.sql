-- Accounting working-capital transfer start cutoff, shift safe-transfer & next opening float,
-- advance payer index, and optional profit sweep working-capital deduction.
-- Fully additive & idempotent for both Neon Postgres and local PGLite.

create table if not exists accounting_config (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

-- Start counting customer transfers into Working Capital ("เงินพักทุน") from activation time forward.
insert into accounting_config (key, value)
values ('working_capital_transfer_since', now()::text)
on conflict (key) do nothing;

-- Shift closing: safe transfer to owner + explicit next-shift counter float + profit_sweeps linkage
alter table shift_closes add column if not exists safe_transfer_amount numeric(12,2) not null default 0;
alter table shift_closes add column if not exists next_opening_float numeric(12,2) not null default 0;
alter table shift_closes add column if not exists float_configured boolean not null default false;
alter table shift_closes add column if not exists profit_sweep_id bigint;

-- Advance payment payer tracking (นอต / หนอน / other) + fast lookup index
alter table ledger_entries add column if not exists advanced_by text;
create index if not exists ledger_advance_payer_idx
  on ledger_entries (pocket, advance_cleared, advanced_by)
  where kind = 'expense';

-- Optional working-capital deduction flag on profit sweeps (bank/promptpay)
alter table profit_sweeps add column if not exists deduct_working_capital boolean not null default false;
