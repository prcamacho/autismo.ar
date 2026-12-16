-- Read the page (or a single conversation) under the participant's own RLS.
-- A hidden or deleted listing must not hide the conversation or leak a title.
create function public.exchange_inbox(p_page integer, p_conversation uuid default null)
returns table(
  id uuid, is_sender boolean, status text, blocked boolean,
  listing_id uuid, listing_title text,
  created_at timestamptz, updated_at timestamptz, deletion_warning_at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  with page as (
    select c.id, c.sender_id, c.recipient_id, c.status, c.listing_id,
           c.created_at, c.updated_at, c.deletion_warning_at
    from public.exchange_conversations c
    where (select auth.uid()) in (c.sender_id, c.recipient_id)
      and (p_conversation is null or c.id = p_conversation)
    order by c.updated_at desc, c.id
    limit 21 offset (least(greatest(coalesce(p_page,1),1),10000)-1)*20
  )
  select c.id, c.sender_id = (select auth.uid()), c.status,
         exists (
           select 1 from public.exchange_blocks b
           where (b.blocker_id = c.sender_id and b.blocked_id = c.recipient_id)
              or (b.blocker_id = c.recipient_id and b.blocked_id = c.sender_id)
         ),
         l.id, l.data->>'title', c.created_at, c.updated_at, c.deletion_warning_at
  from page c
  left join lateral public.exchange_listing(c.listing_id) l on c.listing_id is not null
  order by c.updated_at desc, c.id;
$$;

revoke all on function public.exchange_inbox(integer,uuid) from public, anon, authenticated;
grant execute on function public.exchange_inbox(integer,uuid) to authenticated;
