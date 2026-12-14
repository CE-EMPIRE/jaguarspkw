-- Allow discontinuing / deleting both custom menu items and default catalog SKUs
-- without breaking historical orders, ledger entries, or stock movement logs.
alter table menu_items_custom
  add column if not exists is_deleted boolean not null default false;
