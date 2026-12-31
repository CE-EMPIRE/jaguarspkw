-- Scheduled jobs (daily summary, unclosed-shift alert) used to live in vercel.json, but the shop runs on
-- Render, so they never fired. This table records each job's last run so the scheduler can skip a job it
-- already ran for the same day and the back office can show whether the scheduler is alive.
-- New table only: old rows and old code are untouched.
-- Rollback: drop table job_runs; (the scheduler then does nothing and the old code does not read it).
create table if not exists job_runs (
  name             text primary key,
  run_key          text,
  last_status      text not null default 'idle',
  last_error       text,
  last_started_at  timestamptz,
  last_finished_at timestamptz,
  last_ok_at       timestamptz,
  runs             integer not null default 0
);
