-- JAGUAR SPK 2026:
-- 1. Add 'promo_gy' (หมวดโปรเขียว-เหลือง: แคปซูล / ยาน้ำฟาเทค / set 150 / set 200) to menu_items_custom & menu_subcats.
-- 2. Add 'safe' to pocket_adjustments so Safe, Working Capital Reserve, and Cashier balances can all be initialized,
--    edited to an exact target balance, deposited, withdrawn, or transferred between pockets 100% self-service.
-- 3. Seed self-service financial configuration defaults in accounting_config.

alter table menu_items_custom drop constraint if exists menu_items_custom_cat_check;
alter table menu_items_custom add constraint menu_items_custom_cat_check
  check (cat in ('bottle', 'flower', 'smoke', 'addon', 'promo_gy'));

alter table menu_subcats drop constraint if exists menu_subcats_cat_check;
alter table menu_subcats add constraint menu_subcats_cat_check
  check (cat in ('bottle', 'flower', 'smoke', 'addon', 'promo_gy'));

alter table pocket_adjustments drop constraint if exists pocket_adjustments_pocket_check;
alter table pocket_adjustments add constraint pocket_adjustments_pocket_check
  check (pocket in ('counter_cash', 'working_capital', 'advance', 'safe'));

insert into accounting_config (key, value)
values
  ('default_opening_float', '200'),
  ('working_capital_target', '3000'),
  ('staff_can_manage_finance', 'true')
on conflict (key) do nothing;
