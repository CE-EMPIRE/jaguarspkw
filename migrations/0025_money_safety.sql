-- One stored answer per client request, so a retry returns the first result instead of saving again.
create table if not exists request_results (
  key        text primary key,
  kind       text not null,
  result     text,
  created_at timestamptz not null default now()
);
create index if not exists request_results_created_idx on request_results (created_at);

-- Shift close briefly blocks writes to these tables. clock_timestamp() is read after that wait
-- (now() is read before it), so a waiting row is dated after the close and joins the next shift.
-- Existing rows are not touched. Rollback: set the defaults back to now(), drop request_results.
alter table orders             alter column created_at set default clock_timestamp();
alter table ledger_entries     alter column created_at set default clock_timestamp();
alter table pocket_adjustments alter column created_at set default clock_timestamp();
alter table stamp_events       alter column created_at set default clock_timestamp();
