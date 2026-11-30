-- Find by PIN lists a mechanic who is also a garage twice. Give it the fields it needs to show that partner once:
-- the technician's phone and garage link, the garage's mobile. Additive: nothing is removed from either result.
-- Rollback: re-run crm_tech_board from 20270102000000_desk_actions_technician_lead_restore.sql and crm_garage_picker from its earlier migration.
do $$ declare d text; d2 text;
begin
  d := pg_get_functiondef('public.crm_tech_board(date)'::regprocedure);
  if d not like '%converted_to_garage%' then
    d2 := replace(d, '''shift'', m.shift,', '''shift'', m.shift, ''phone'', m.phone, ''converted_to_garage'', m.converted_to_garage,');
    if d2 = d then raise exception 'crm_tech_board: pattern not found'; end if;
    execute d2;
  end if;
  d := pg_get_functiondef('public.crm_garage_picker()'::regprocedure);
  if d not like '%''mobile''%' then
    d2 := replace(d, '''pincode'', pincode,', '''pincode'', pincode, ''mobile'', mobile,');
    if d2 = d then raise exception 'crm_garage_picker: pattern not found'; end if;
    execute d2;
  end if;
end $$;
