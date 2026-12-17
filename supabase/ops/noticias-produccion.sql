-- Aplicar una vez sólo en el proyecto godvlfhhnyzgoklbnwqs.
-- Auth Admin crea una identidad de autoría bloqueada, sin permisos de moderación.

create table public.news_publications (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  article_id uuid not null unique references public.articles(id) on delete cascade,
  version integer not null check (version = 1),
  province text not null,
  locality text not null,
  source_url text not null unique,
  agenda_date date,
  withdrawn_at timestamptz,
  withdrawal_reason text check (withdrawal_reason in ('cancelacion','reprogramacion')),
  constraint news_withdrawal_complete check ((withdrawn_at is null) = (withdrawal_reason is null)),
  published_at timestamptz not null default now(),
  foreign key (article_id, version) references public.article_revisions(article_id, version) on delete cascade
);
create index news_quota on public.news_publications (province,published_at);
alter table public.news_publications enable row level security;
revoke all on public.news_publications from public,anon,authenticated,service_role;
grant select on public.news_publications to service_role;

-- La publicación crea un documento propio o recupera el mismo resultado.
-- No acepta ID de autor, borrador ni artículo. No corrige ni vuelve a activar lo retirado.
create function public.news_publish(p_key text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  author constant uuid := '26db4d11-ba78-452e-b624-7b4e86e0cf38';
  signature constant text := 'autismo.ar · Noticias';
  profile uuid;
  article uuid;
  existing public.news_publications;
  origin text := p_data #>> '{sources,0,url}';
  region text := p_data->>'province';
  local_day date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$'
    or public.article_valid_document(p_data, true) is not true
    or p_data->>'kind' <> 'article' or p_data->'showCafecito' <> 'false'::jsonb
    or public.article_trim(p_data->>'summary') = ''
    or jsonb_array_length(p_data->'agenda') <> 0
    or jsonb_array_length(p_data->'blocks') < 2
    or exists (select 1 from jsonb_array_elements(p_data->'blocks') b where b->>'type' <> 'paragraph')
    or jsonb_array_length(p_data->'sources') <> 1
    or origin !~ '^https://([a-z0-9][a-z0-9-]*\.)+(gob|gov)\.ar/[^[:space:]]+'
    or (p_data->>'expiresOn' <> '' and (p_data->>'expiresOn')::date < local_day)
    or not exists (
      select 1 from public.exchange_places where province = region
        and public.community_normalize(name) = public.community_normalize(p_data->>'locality')
    )
  then raise exception 'NEWS_INVALID'; end if;

  -- Serializar el control de cupo y la primera publicación, incluso si se solapan dos tareas.
  perform pg_advisory_xact_lock(170013, 261217);
  if not exists (
    select 1 from auth.users where id=author
      and email='noticias-godvlfhhnyzgoklbnwqs@example.invalid'
      and raw_app_meta_data->>'news_project'='godvlfhhnyzgoklbnwqs'
      and banned_until > now()
  ) or exists (select 1 from public.community_members where user_id=author and role='moderator')
  then raise exception 'NEWS_IDENTITY'; end if;
  insert into public.article_profiles(user_id, display_name) values(author, signature)
    on conflict (user_id) do nothing;
  select id into profile from public.article_profiles
    where user_id=author and display_name=signature and cafecito_slug is null;
  if profile is null then raise exception 'NEWS_PROFILE'; end if;

  select * into existing from public.news_publications where key=p_key;
  if found then
    if not exists (
      select 1 from public.articles a where a.id=existing.article_id
        and a.author_id=author and a.profile_id=profile
        and a.visible and a.version=existing.version and a.data=p_data
    ) then raise exception 'NEWS_CONFLICT'; end if;
    return jsonb_build_object('id',existing.article_id,'version',existing.version,'created',false);
  end if;
  if exists (select 1 from public.news_publications where source_url=origin)
    then raise exception 'NEWS_DUPLICATE_SOURCE'; end if;
  if (
    select count(*) from public.news_publications where province=region
      and published_at >= (local_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
  ) >= (case when region='buenos-aires' then 4 else 2 end)
    then raise exception 'NEWS_DAILY_LIMIT'; end if;

  insert into public.article_drafts(author_id,data,status,decision_note)
    values(author,p_data,'approved','Publicación editorial automática de autismo.ar.')
    returning id into article;
  insert into public.articles(id,author_id,profile_id,data,version)
    values(article,author,profile,p_data,1);
  insert into public.article_revisions(article_id,version,data) values(article,1,p_data);
  insert into public.news_publications(key,article_id,version,province,locality,source_url,agenda_date)
    values(p_key,article,1,region,p_data->>'locality',origin,
      case when p_data->>'expiresOn'<>''
        and starts_with(lower(p_data->>'title'),lower((p_data->>'locality') || ' invita a la jornada'))
        and strpos(p_data->>'summary',', la cita es en ')>0
        then (p_data->>'expiresOn')::date end);
  return jsonb_build_object('id',article,'version',1,'created',true);
end;
$$;
revoke all on function public.news_publish(text,jsonb) from public,anon,authenticated;
grant execute on function public.news_publish(text,jsonb) to service_role;

-- El contenido de las jornadas se guarda como article. Se reconoce la plantilla
-- vigente en la versión original, sin aceptar un tipo enviado por el cliente.
create function public.news_withdraw(
  p_article uuid, p_key text, p_version integer, p_source text, p_reason text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  author constant uuid := '26db4d11-ba78-452e-b624-7b4e86e0cf38';
  prior public.news_publications;
  active boolean;
  withdrawn timestamptz;
begin
  if p_reason is null or p_reason not in ('cancelacion','reprogramacion')
    then raise exception 'NEWS_REASON'; end if;

  perform pg_advisory_xact_lock(170013,261217);
  select * into prior from public.news_publications where key=p_key
    and article_id=p_article and version=p_version and source_url=p_source and agenda_date is not null for update;
  if not found then raise exception 'NEWS_TARGET'; end if;

  select a.visible into active from public.articles a
    join public.article_revisions r on r.article_id=a.id and r.version=a.version
    join public.article_drafts d on d.id=a.id and d.author_id=author
    join public.article_profiles p on p.id=a.profile_id and p.user_id=author
    join auth.users u on u.id=author
    where a.id=p_article and a.author_id=author and a.version=p_version
      and a.data=r.data and r.data #>> '{sources,0,url}'=p_source
      and r.data->>'kind'='article' and r.data->>'locality'=prior.locality
      and r.data->>'province'=prior.province and r.data->>'expiresOn'=to_char(prior.agenda_date,'YYYY-MM-DD')
      and starts_with(lower(r.data->>'title'),lower(prior.locality || ' invita a la jornada'))
      and strpos(r.data->>'summary',', la cita es en ')>0
      and p.display_name='autismo.ar · Noticias' and p.cafecito_slug is null
      and u.email='noticias-godvlfhhnyzgoklbnwqs@example.invalid'
      and u.raw_app_meta_data->>'news_project'='godvlfhhnyzgoklbnwqs'
      and u.banned_until>now()
      and not exists (select 1 from public.community_members where user_id=author and role='moderator')
    for update of d,a;
  if not found then raise exception 'NEWS_TARGET'; end if;
  if prior.withdrawn_at is not null and not active then
    return jsonb_build_object('id',p_article,'withdrawn',false,'withdrawnAt',prior.withdrawn_at);
  end if;
  if prior.withdrawn_at is not null or not active then raise exception 'NEWS_CONFLICT'; end if;

  update public.article_drafts set status='draft',revision=revision+1,
    decision_note='Retiro automático de una jornada por cambio confirmado en la fuente.',updated_at=now()
    where id=p_article and author_id=author and status='approved';
  if not found then raise exception 'NEWS_CONFLICT'; end if;
  update public.articles set visible=false where id=p_article and author_id=author and version=p_version;
  update public.news_publications set withdrawn_at=now(),withdrawal_reason=p_reason
    where key=p_key returning withdrawn_at into withdrawn;
  return jsonb_build_object('id',p_article,'withdrawn',true,'withdrawnAt',withdrawn);
end;
$$;
revoke all on function public.news_withdraw(uuid,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.news_withdraw(uuid,text,integer,text,text) to service_role;
