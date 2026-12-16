-- Notes on listings are optional. Both the catalog adapter and the historical
-- format share this validator. Preserve the contact checks and all other limits.
create or replace function public.exchange_valid_listing_legacy(d jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare k text;
begin
  if jsonb_typeof(d) is distinct from 'object' then return false; end if;
  if (select count(*) from jsonb_object_keys(d)) <> 13 then return false; end if;
  foreach k in array array['title','service','role','description','modality','startDate','availability','engagement'] loop
    if jsonb_typeof(d->k) is distinct from 'string' then return false; end if;
    if k in ('title','role','description','engagement') and not public.exchange_public_text(d->>k) then return false; end if;
  end loop;
  if length(trim(d->>'title')) not between 5 and 120 or length(trim(d->>'role')) not between 2 and 120
    or length(trim(d->>'description')) > 1500 or length(d->>'engagement') > 200 then return false; end if;
  if d->>'service' not in ('inclusion-escolar','acompanamiento-terapeutico','psicologia','psicopedagogia',
    'fonoaudiologia','terapia-ocupacional','kinesiologia','medicina','otros-apoyos') then return false; end if;
  if d->>'modality' not in ('presencial','virtual','mixta')
    or d->>'availability' not in ('available','limited','unavailable') then return false; end if;
  if d->>'startDate' <> '' then
    if d->>'startDate' !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
    begin perform (d->>'startDate')::date; exception when others then return false; end;
  end if;
  if not public.exchange_string_array(d->'days',7,array['lunes','martes','miercoles','jueves','viernes','sabado','domingo'])
    or not public.exchange_string_array(d->'shifts',3,array['manana','tarde','noche'])
    or not public.exchange_string_array(d->'ageGroups',4,array['Infancia','Adolescencia','Adultez','Personas mayores'])
    or not public.exchange_string_array(d->'locationIds',30) then return false; end if;
  if jsonb_array_length(d->'locationIds') < 1 or jsonb_typeof(d->'receiveRequests') is distinct from 'boolean' then return false; end if;
  if jsonb_array_length(d->'days') < 1 or jsonb_array_length(d->'shifts') < 1 then return false; end if;
  return true;
end;
$$;

-- No placeholder is needed for an empty description. Keep the exact value
-- entered by the author when validating listings with catalog coverage.
create or replace function public.exchange_valid_listing(d jsonb) returns boolean language plpgsql stable security invoker set search_path='' as $$
declare checked jsonb;
begin
  if public.exchange_valid_listing_legacy(d) then return true; end if;
  if not exists(select 1 from public.service_catalog where id=d->>'service' and selectable) then return false; end if;
  checked:=jsonb_set(d-'coverage','{service}','"fonoaudiologia"');
  if d ? 'coverage' and (jsonb_typeof(d->'coverage')<>'string' or d->>'coverage' not in ('','Particular','Obra social','Prepaga','Sistema público','A consultar')) then return false; end if;
  return public.exchange_valid_listing_legacy(checked);
end;
$$;
