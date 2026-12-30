-- Keeps the old values whenever a money or stock record is edited or deleted, whichever screen or bot did it.
-- Adds one table, one function and triggers. Existing rows and columns are not touched.
-- Rollback: drop function audit_row() cascade; drop table audit_log;
create table if not exists audit_log (
  id         bigserial primary key,
  table_name text not null,
  row_id     text not null,
  action     text not null check (action in ('update','delete')),
  before     jsonb not null,
  after      jsonb,
  actor      text,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists audit_log_created_idx on audit_log (created_at desc);

-- The app names the person with set_config('jaguar.actor', ...) inside the same transaction.
create or replace function audit_row() returns trigger language plpgsql as $$
begin
  execute format(
    'insert into %I.audit_log (table_name, row_id, action, before, after, actor) values ($1, $2, $3, $4, $5, $6)',
    tg_table_schema)
  using tg_table_name::text, old.id::text, lower(tg_op), to_jsonb(old),
        case when tg_op = 'UPDATE' then to_jsonb(new) end,
        nullif(current_setting('jaguar.actor', true), '');
  return null;
end $$;

create or replace trigger orders_audit_delete after delete on orders for each row execute function audit_row();
create or replace trigger orders_audit_update after update on orders for each row
  when (old.total is distinct from new.total or old.items_json is distinct from new.items_json
        or (old.status = 'cancelled') is distinct from (new.status = 'cancelled'))
  execute function audit_row();

create or replace trigger ledger_audit_delete after delete on ledger_entries for each row execute function audit_row();
create or replace trigger ledger_audit_update after update on ledger_entries for each row
  when ((old.amount, old.kind, old.category, old.method, old.note, old.counts, old.pocket, old.pocket_amount, old.pocket2, old.pocket2_amount)
        is distinct from
        (new.amount, new.kind, new.category, new.method, new.note, new.counts, new.pocket, new.pocket_amount, new.pocket2, new.pocket2_amount))
  execute function audit_row();

create or replace trigger sweeps_audit after update or delete on profit_sweeps for each row execute function audit_row();
create or replace trigger withdrawals_audit after update or delete on staff_withdrawals for each row execute function audit_row();
create or replace trigger boils_audit after update or delete on boil_batches for each row execute function audit_row();
create or replace trigger perks_audit after update or delete on staff_perks for each row execute function audit_row();
create or replace trigger pocket_adjustments_audit after update or delete on pocket_adjustments for each row execute function audit_row();

create or replace trigger shifts_audit_delete after delete on shift_closes for each row execute function audit_row();
create or replace trigger shifts_audit_update after update on shift_closes for each row
  when ((old.cash_expected, old.cash_counted, old.cash_diff, old.grand_total, old.safe_transfer_amount, old.note)
        is distinct from
        (new.cash_expected, new.cash_counted, new.cash_diff, new.grand_total, new.safe_transfer_amount, new.note))
  execute function audit_row();
