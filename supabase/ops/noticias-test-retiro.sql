-- Aplicar una vez después de noticias-test.sql, sólo en hmpqojhurrtujbcakzkv.
alter table public.news_test_publications
  add column withdrawn_at timestamptz,
  add column withdrawal_reason text check (withdrawal_reason in ('cancelacion','reprogramacion')),
  add constraint news_test_withdrawal_complete check (
    (withdrawn_at is null) = (withdrawal_reason is null)
  );

-- El contenido de las jornadas se guarda como article. Se reconoce la plantilla
-- vigente en la versión original, sin aceptar un tipo enviado por el cliente.
create function public.news_test_withdraw(
  p_article uuid, p_key text, p_version integer, p_source text, p_reason text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  author constant uuid := '87c73650-85e1-4615-b9d0-5b278c977d04';
  prior public.news_test_publications;
  active boolean;
  withdrawn timestamptz;
begin
  if p_reason is null or p_reason not in ('cancelacion','reprogramacion')
    then raise exception 'NEWS_TEST_REASON'; end if;

  perform pg_advisory_xact_lock(170012,261217);
  select * into prior from public.news_test_publications where key=p_key
    and article_id=p_article and version=p_version and source_url=p_source for update;
  if not found then raise exception 'NEWS_TEST_TARGET'; end if;

  select a.visible into active from public.articles a
    join public.article_revisions r on r.article_id=a.id and r.version=a.version
    join public.article_drafts d on d.id=a.id and d.author_id=author
    join public.article_profiles p on p.id=a.profile_id and p.user_id=author
    join auth.users u on u.id=author
    where a.id=p_article and a.author_id=author and a.version=p_version
      and a.data=r.data and r.data #>> '{sources,0,url}'=p_source
      and r.data->>'kind'='article' and r.data->>'locality'=prior.locality
      and r.data->>'province'=prior.province and r.data->>'expiresOn'<>''
      and starts_with(lower(r.data->>'title'),lower(prior.locality || ' invita a la jornada'))
      and strpos(r.data->>'summary',', la cita es en ')>0
      and p.display_name='autismo.ar · Edición automática de prueba' and p.cafecito_slug is null
      and u.email='noticias-hmpqojhurrtujbcakzkv@example.invalid'
      and u.raw_app_meta_data->>'news_test_project'='hmpqojhurrtujbcakzkv'
      and u.banned_until>now()
      and not exists (select 1 from public.community_members where user_id=author and role='moderator')
    for update of d,a;
  if not found then raise exception 'NEWS_TEST_TARGET'; end if;
  if prior.withdrawn_at is not null and not active then
    return jsonb_build_object('id',p_article,'withdrawn',false,'withdrawnAt',prior.withdrawn_at);
  end if;
  if prior.withdrawn_at is not null or not active then raise exception 'NEWS_TEST_CONFLICT'; end if;

  update public.article_drafts set status='draft',revision=revision+1,
    decision_note='Retiro automático de una jornada por cambio confirmado en la fuente.',updated_at=now()
    where id=p_article and author_id=author and status='approved';
  if not found then raise exception 'NEWS_TEST_CONFLICT'; end if;
  update public.articles set visible=false where id=p_article and author_id=author and version=p_version;
  update public.news_test_publications set withdrawn_at=now(),withdrawal_reason=p_reason
    where key=p_key returning withdrawn_at into withdrawn;
  return jsonb_build_object('id',p_article,'withdrawn',true,'withdrawnAt',withdrawn);
end;
$$;
revoke all on function public.news_test_withdraw(uuid,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.news_test_withdraw(uuid,text,integer,text,text) to service_role;
