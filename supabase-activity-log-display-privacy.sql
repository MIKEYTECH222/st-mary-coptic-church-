-- Scrub private profile links and free text from existing and future activity snapshots.
-- Applied as activity_log_scrub_display_data and activity_log_fix_free_text_redaction.
create or replace function public.sanitize_activity_jsonb(p_value jsonb)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  v_result jsonb;
  v_item record;
begin
  if p_value is null then
    return null;
  elsif jsonb_typeof(p_value) = 'object' then
    v_result := '{}'::jsonb;
    for v_item in select key, value from jsonb_each(p_value)
    loop
      if lower(v_item.key) ~ '(password|passwd|secret|token|otp|mfa|email|phone|address|birth|confessor|father|mother|school|full_name|avatar_url|photo|receipt|reference|answer|response|reflection|journal|notes?|body|description|content|text)' then
        continue;
      end if;
      v_result := v_result || jsonb_build_object(v_item.key, public.sanitize_activity_jsonb(v_item.value));
    end loop;
    return v_result;
  elsif jsonb_typeof(p_value) = 'array' then
    select coalesce(jsonb_agg(public.sanitize_activity_jsonb(value) order by ordinality), '[]'::jsonb)
      into v_result
      from jsonb_array_elements(p_value) with ordinality;
    return v_result;
  end if;
  return p_value;
end;
$$;
update public.activity_logs
set old_data=public.sanitize_activity_jsonb(old_data),
    new_data=public.sanitize_activity_jsonb(new_data)
where old_data is not null or new_data is not null;
