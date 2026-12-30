-- One bottle is one point with no ceiling at 10: a customer who buys 14 bottles keeps 14 points and
-- uses 10 per free bottle. Flower points keep the old ceiling. Existing rows are not changed.
-- Rollback: put `check (points >= 0 and points <= 10)` back, after lowering any balance above 10.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'stamp_balances'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%points%'
  loop
    execute format('alter table stamp_balances drop constraint %I', c.conname);
  end loop;
end $$;

alter table stamp_balances add constraint stamp_balances_points_check
  check (points >= 0 and points <= case kind when 'cannabis' then 10 else 9999 end);
