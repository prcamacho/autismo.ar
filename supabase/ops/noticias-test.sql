-- Aplicar una sola vez en autismo-ar-test (hmpqojhurrtujbcakzkv).
-- Fuera de las migraciones comunes para que no se instale en producción.
-- La autoría de ensayo se crea con Auth Admin y sin permisos de moderación.

create table public.news_test_publications (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  article_id uuid not null unique references public.articles(id) on delete cascade,
  version integer not null check (version = 1),
  province text not null,
  locality text not null,
  source_url text not null unique,
  published_at timestamptz not null default now(),
  foreign key (article_id, version) references public.article_revisions(article_id, version) on delete cascade
);
create index news_test_quota on public.news_test_publications (province,published_at);
alter table public.news_test_publications enable row level security;
revoke all on public.news_test_publications from public,anon,authenticated,service_role;
grant select on public.news_test_publications to service_role;

-- La única operación de escritura crea un documento propio o recupera el mismo resultado.
-- No acepta ID de autor, borrador ni artículo. No corrige ni vuelve a activar lo retirado.
create function public.news_test_publish(p_key text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  author constant uuid := '87c73650-85e1-4615-b9d0-5b278c977d04';
  signature constant text := 'autismo.ar · Edición automática de prueba';
  profile uuid;
  article uuid;
  existing public.news_test_publications;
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
  then raise exception 'NEWS_TEST_INVALID'; end if;

  -- Serializar el control de cupo y la primera publicación, incluso si se solapan dos tareas.
  perform pg_advisory_xact_lock(170012, 261217);
  if not exists (
    select 1 from auth.users where id=author
      and email='noticias-hmpqojhurrtujbcakzkv@example.invalid'
      and raw_app_meta_data->>'news_test_project'='hmpqojhurrtujbcakzkv'
      and banned_until > now()
  ) or exists (select 1 from public.community_members where user_id=author and role='moderator')
  then raise exception 'NEWS_TEST_IDENTITY'; end if;
  insert into public.article_profiles(user_id, display_name) values(author, signature)
    on conflict (user_id) do nothing;
  select id into profile from public.article_profiles
    where user_id=author and display_name=signature and cafecito_slug is null;
  if profile is null then raise exception 'NEWS_TEST_PROFILE'; end if;

  select * into existing from public.news_test_publications where key=p_key;
  if found then
    if not exists (
      select 1 from public.articles a where a.id=existing.article_id
        and a.author_id=author and a.profile_id=profile
        and a.visible and a.version=existing.version and a.data=p_data
    ) then raise exception 'NEWS_TEST_CONFLICT'; end if;
    return jsonb_build_object('id',existing.article_id,'version',existing.version,'created',false);
  end if;
  if exists (select 1 from public.news_test_publications where source_url=origin)
    then raise exception 'NEWS_TEST_DUPLICATE_SOURCE'; end if;
  if (
    select count(*) from public.news_test_publications where province=region
      and published_at >= (local_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
  ) >= (case when region='buenos-aires' then 4 else 2 end)
    then raise exception 'NEWS_TEST_DAILY_LIMIT'; end if;

  insert into public.article_drafts(author_id,data,status,decision_note)
    values(author,p_data,'approved','Publicación editorial automática en el entorno de prueba.')
    returning id into article;
  insert into public.articles(id,author_id,profile_id,data,version)
    values(article,author,profile,p_data,1);
  insert into public.article_revisions(article_id,version,data) values(article,1,p_data);
  insert into public.news_test_publications(key,article_id,version,province,locality,source_url)
    values(p_key,article,1,region,p_data->>'locality',origin);
  return jsonb_build_object('id',article,'version',1,'created',true);
end;
$$;
revoke all on function public.news_test_publish(text,jsonb) from public,anon,authenticated;
grant execute on function public.news_test_publish(text,jsonb) to service_role;
