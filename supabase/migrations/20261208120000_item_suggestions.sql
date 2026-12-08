-- Suggestions: items someone adds to another person's list (#191).
--
-- Anyone who can see a list can suggest an item for it. The suggester stays
-- anonymous: the item only says "suggested by someone else".
--
-- * The list's owner never sees a suggestion: not the item, its pictures, its
--   questions, its purchase, nor a line about it in any email.
-- * The managing parents of a child's list see suggestions like everyone else, and
--   can edit and remove them. So can the suggester.
-- * A suggestion shows in all groups the list is shown in. It has no "how much I
--   want it" and can't be a "please don't buy" entry: those are the owner's to say.
-- * It can be bought like any item. Removing a bought suggestion works like
--   removing a bought item (20261025120000_removed_bought_items.sql): it stays for
--   the others and its buyer gets an email.
-- * Questions about a suggestion go to the suggester, and the answer shows as from
--   "the suggester", never a name.
-- * New, removed and bought suggestions are in the followers' digests, marked.
-- * Suggestions bought for an occasion are removed for good the day after that
--   occasion (remove_past_suggestions(), from the daily digest run). The owner's
--   cleanup dialog (20261030120000_occasion_cleanup.sql) never lists them.
-- * When the suggester leaves the group, the suggestion stays.
--
-- Who made a suggestion is kept in item_suggestions, which has no grants: the app
-- only learns which suggestions are its own (my_suggestions()).
--
-- Backwards compatible: new columns with defaults, a new table, and policies that
-- treat items that aren't suggestions exactly as before. Functions whose result
-- gets a new column are dropped and created again with the same arguments; the
-- deployed functions read their columns by name.

-- ---------------------------------------------------------------------------
-- Columns and the table of suggesters
-- ---------------------------------------------------------------------------

alter table public.items
  add column suggested boolean not null default false,
  add constraint items_suggestion_shape check (
    not suggested or (visible_in_all_groups and wanted_level = 1 and not not_wanted)
  );

-- Inserts are granted on the whole table; updates per column, and `suggested` is not
-- one of them, so an item never turns into a suggestion or back.

create table public.item_suggestions (
  item_id uuid primary key references public.items (id) on delete cascade,
  -- Never shown to anyone. Only to let the suggester edit it and hear about questions.
  suggested_by uuid references public.profiles (id) on delete set null
);

create index item_suggestions_suggested_by_idx on public.item_suggestions (suggested_by);

-- No policies and no grants: only the functions below get in.
alter table public.item_suggestions enable row level security;

create function public.remember_suggester()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.item_suggestions (item_id, suggested_by)
  values (new.id, public.my_profile_id());
  return new;
end;
$$;

create trigger remember_suggester
  after insert on public.items
  for each row
  when (new.suggested)
  execute function public.remember_suggester();

-- ---------------------------------------------------------------------------
-- Permission helpers
-- ---------------------------------------------------------------------------

-- Is this my own list (not a child's I manage)? The one person who never sees suggestions.
create function public.is_list_owner(target_profile uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = target_profile and account_id = (select auth.uid())
  );
$$;

-- Can I see this list: my own or my child's, or shown in a group of mine (the
-- owner is no guardian there)? Everything on it that shows in all groups, I see.
create function public.can_view_list(target_profile uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.can_edit_profile(target_profile) or exists (
    select 1
    from public.group_members gm
    where gm.profile_id = target_profile
      and gm.role <> 'guardian'
      and gm.group_id in (select public.my_group_ids())
  );
$$;

create function public.is_my_suggestion(target_item uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.item_suggestions
    where item_id = target_item and suggested_by = public.my_profile_id()
  );
$$;

-- Who may change or remove a suggestion: the one who made it, and a child's parents.
-- Takes the list too, so policies can ask about a row that is still being inserted.
create function public.can_edit_suggestion(target_item uuid, target_profile uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not public.is_list_owner(target_profile)
    and (public.can_edit_profile(target_profile) or public.is_my_suggestion(target_item));
$$;

-- Can I change this item: my own list's or my child's, or a suggestion I may edit?
create function public.can_edit_item(target_item uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.id = target_item
      and case
        when i.suggested then public.can_edit_suggestion(i.id, i.profile_id)
        else public.can_edit_profile(i.profile_id)
      end
  );
$$;

-- Same as in 20261019120000_guardian_role.sql, except that a suggestion shows to
-- everyone who sees the list, but never to its owner.
create or replace function public.can_view_item(target_item uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.items i
    where i.id = target_item
      and case
        when i.suggested then
          not public.is_list_owner(i.profile_id) and public.can_view_list(i.profile_id)
        else
          public.can_edit_profile(i.profile_id)
          or exists (
            select 1
            from public.group_members gm
            where gm.profile_id = i.profile_id
              and gm.role <> 'guardian'
              and gm.group_id in (select public.my_group_ids())
              and (
                i.visible_in_all_groups
                or exists (
                  select 1 from public.item_groups ig
                  where ig.item_id = i.id and ig.group_id = gm.group_id
                )
              )
          )
      end
  );
$$;

-- The suggestions on this list that I made, so the app can offer Edit and Remove.
create function public.my_suggestions(target_profile uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select s.item_id
  from public.item_suggestions s
  join public.items i on i.id = s.item_id
  where i.profile_id = target_profile
    and s.suggested_by = public.my_profile_id()
    and i.removed_at is null;
$$;

-- ---------------------------------------------------------------------------
-- Items
-- ---------------------------------------------------------------------------

drop policy "Read items you can see" on public.items;
drop policy "Add items to your own or your child's list" on public.items;
drop policy "Edit items on your own or your child's list" on public.items;
drop policy "Delete items from your own or your child's list" on public.items;

-- A removed item stays hidden from those who could edit it (see
-- 20261025120000_removed_bought_items.sql); for a suggestion, those are its
-- suggester and a child's parents. Written on the row's own columns, so the app can
-- read back a suggestion it just inserted.
create policy "Read items you can see"
  on public.items for select to authenticated
  using (
    case
      when suggested then
        not public.is_list_owner(profile_id)
        and public.can_view_list(profile_id)
        and (removed_at is null or not public.can_edit_suggestion(id, profile_id))
      when public.can_edit_profile(profile_id) then removed_at is null
      else public.can_view_item(id)
    end
  );

create policy "Add items to your own or your child's list"
  on public.items for insert to authenticated
  with check (not suggested and public.can_edit_profile(profile_id) and removed_at is null);

create policy "Suggest items for lists you can see"
  on public.items for insert to authenticated
  with check (
    suggested
    and removed_at is null
    and removal_mailed_at is null
    and not public.is_list_owner(profile_id)
    and public.can_view_list(profile_id)
  );

create policy "Edit items on your own or your child's list"
  on public.items for update to authenticated
  using (not suggested and public.can_edit_profile(profile_id) and removed_at is null)
  with check (public.can_edit_profile(profile_id));

create policy "Edit suggestions you made, or on your child's list"
  on public.items for update to authenticated
  using (suggested and removed_at is null and public.can_edit_suggestion(id, profile_id))
  with check (public.can_edit_suggestion(id, profile_id));

create policy "Delete items from your own or your child's list"
  on public.items for delete to authenticated
  using (not suggested and public.can_edit_profile(profile_id) and removed_at is null);

create policy "Remove suggestions you made, or on your child's list"
  on public.items for delete to authenticated
  using (suggested and removed_at is null and public.can_edit_suggestion(id, profile_id));

-- Same as in 20261019120000_guardian_role.sql, minus suggestions: they always show
-- in all groups.
drop policy "List editors choose item groups" on public.item_groups;

create policy "List editors choose item groups"
  on public.item_groups for insert to authenticated
  with check (exists (
    select 1
    from public.items i
    join public.group_members gm on gm.profile_id = i.profile_id and gm.group_id = item_groups.group_id
    where i.id = item_id
      and not i.suggested
      and gm.role <> 'guardian'
      and public.can_edit_profile(i.profile_id)
  ));

-- ---------------------------------------------------------------------------
-- Pictures
-- ---------------------------------------------------------------------------

-- Same as in 20261026140000_item_pictures.sql, plus suggestions. A suggestion's
-- uploads go into the folder of whoever adds them, because only a list's editors
-- may write in the list's folder.
drop policy "Add pictures to items on your own or your child's list" on public.item_pictures;
drop policy "Remove pictures from items on your own or your child's list" on public.item_pictures;

create policy "Add pictures to items on your own or your child's list"
  on public.item_pictures for insert to authenticated
  with check (exists (
    select 1 from public.items i
    where i.id = item_id
      and case
        when i.suggested then
          public.can_edit_suggestion(i.id, i.profile_id)
          and (
            path is null
            or split_part(path, '/', 1) in (i.profile_id::text, public.my_profile_id()::text)
          )
        else
          public.can_edit_profile(i.profile_id)
          and (path is null or split_part(path, '/', 1) = i.profile_id::text)
      end
  ));

create policy "Remove pictures from items on your own or your child's list"
  on public.item_pictures for delete to authenticated
  using (public.can_edit_item(item_id));

-- ---------------------------------------------------------------------------
-- Questions: the suggester answers
-- ---------------------------------------------------------------------------

-- Same as in 20261026160000_item_questions.sql, except that an answer about a
-- suggestion comes without a name: the app says "the suggester".
create or replace function public.get_item_questions(item_ids uuid[])
returns table (
  id uuid,
  item_id uuid,
  question text,
  answer text,
  answerer_name text,
  answered_at timestamptz,
  created_at timestamptz,
  mine boolean
)
language sql stable security definer set search_path = ''
as $$
  select
    q.id,
    q.item_id,
    q.question,
    q.answer,
    case when i.suggested then null else ap.display_name end,
    q.answered_at,
    q.created_at,
    q.asked_by is not distinct from public.my_profile_id() and q.asked_by is not null
  from public.item_questions q
  join public.items i on i.id = q.item_id
  left join public.profiles ap on ap.id = q.answered_by
  where q.item_id = any (item_ids)
    and public.can_view_item(q.item_id)
  order by q.created_at, q.id;
$$;

-- Same as in 20261026160000_item_questions.sql, except that about a suggestion,
-- everyone who sees it may ask but its suggester (a child's parents too).
create or replace function public.ask_question(target_item uuid, question text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  list uuid;
  removed timestamptz;
  is_suggestion boolean;
  asker uuid := public.my_profile_id();
  text_ text := trim(question);
  new_id uuid;
begin
  select i.profile_id, i.removed_at, i.suggested into list, removed, is_suggestion
  from public.items i
  where i.id = target_item and public.can_view_item(i.id);
  if list is null or asker is null then
    raise exception 'Item not found' using errcode = 'no_data_found';
  end if;
  if (is_suggestion and public.is_my_suggestion(target_item))
    or (not is_suggestion and public.can_edit_profile(list)) then
    raise exception 'You can''t ask questions about your own list'
      using errcode = 'insufficient_privilege';
  end if;
  if removed is not null or exists (select 1 from public.purchases where item_id = target_item) then
    raise exception 'This item is already bought' using errcode = 'check_violation';
  end if;
  if text_ = '' then
    raise exception 'The question is empty' using errcode = 'check_violation';
  end if;

  insert into public.item_questions (item_id, asked_by, question)
  values (target_item, asker, text_)
  returning id into new_id;
  return new_id;
end;
$$;

-- Same as in 20261027120000_changed_answers.sql, except that only the suggester
-- answers questions about a suggestion.
create or replace function public.answer_question(target_question uuid, answer text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  list uuid;
  item uuid;
  is_suggestion boolean;
  text_ text := nullif(trim(answer), '');
begin
  select i.profile_id, i.id, i.suggested into list, item, is_suggestion
  from public.item_questions q
  join public.items i on i.id = q.item_id
  where q.id = target_question;
  if list is null
    or (is_suggestion and not public.is_my_suggestion(item))
    or (not is_suggestion and not public.can_edit_profile(list))
  then
    raise exception 'Question not found' using errcode = 'no_data_found';
  end if;

  -- Saving the same answer again changes nothing, and sends nothing.
  update public.item_questions q
  set answer = text_,
      answered_by = case when text_ is null then null else public.my_profile_id() end,
      answered_at = case when text_ is null then null else now() end,
      -- A new answer after an email went out: mail again, as a change.
      answer_changed = q.answer_changed or (text_ is not null and q.answer_mailed_at is not null),
      answer_mailed_at = case when text_ is not null then null else q.answer_mailed_at end
  where q.id = target_question
    and q.answer is distinct from text_;
end;
$$;

-- Same as in 20261027120000_changed_answers.sql, except that a question about a
-- suggestion goes to its suggester (while they still see the list) instead of the
-- owner and parents, and its answer comes without a name. `suggestion` says which.
drop function public.claim_question_notices();

create function public.claim_question_notices()
returns table (
  kind text,
  question_id uuid,
  item_id uuid,
  item_name text,
  list_id uuid,
  list_name text,
  question text,
  answer text,
  answerer_name text,
  -- A question about the recipient's own list, not their child's.
  own_list boolean,
  email text,
  locale text,
  -- About a suggestion: to its suggester, or answered by them.
  suggestion boolean
)
language sql security definer set search_path = ''
as $$
  with pending as (
    select
      q.id,
      q.question_mailed_at is null as new_question,
      q.answered_at is not null and q.answer_mailed_at is null as new_answer
    from public.item_questions q
    where q.question_mailed_at is null
      or (q.answered_at is not null and q.answer_mailed_at is null)
    for update skip locked
  ),
  claimed as (
    update public.item_questions q
    set question_mailed_at = case when p.new_question then now() else q.question_mailed_at end,
        answer_mailed_at = case when p.new_answer then now() else q.answer_mailed_at end
    from pending p
    where q.id = p.id
    returning q.id, q.item_id, q.question, q.answer, q.answered_by, q.asked_by,
      q.answer_changed, p.new_question, p.new_answer
  ),
  recipients as (
    -- New questions: the owner and the parents.
    select 'question' as kind, c.id, c.item_id, c.question, null::text as answer,
      null::uuid as answered_by, true as own_list, lp.account_id
    from claimed c
    join public.items i on i.id = c.item_id
    join public.profiles lp on lp.id = i.profile_id
    where c.new_question and not i.suggested and lp.account_id is not null
    union
    select 'question', c.id, c.item_id, c.question, null, null, false, mp.account_id
    from claimed c
    join public.items i on i.id = c.item_id
    join public.profile_managers pm on pm.profile_id = i.profile_id
    join public.profiles mp on mp.id = pm.manager_profile_id
    where c.new_question and not i.suggested and mp.account_id is not null
    union
    -- New questions about a suggestion: its suggester, if they still see the list.
    select 'question', c.id, c.item_id, c.question, null, null, false, sp.account_id
    from claimed c
    join public.items i on i.id = c.item_id
    join public.item_suggestions s on s.item_id = c.item_id
    join public.profiles sp on sp.id = s.suggested_by
    where c.new_question and i.suggested and sp.account_id is not null
      and public.profile_sees_item(sp.id, i.profile_id, true, '{}')
    union
    -- New or changed answers: the one who asked.
    select case when c.answer_changed then 'changed' else 'answer' end, c.id, c.item_id, c.question, c.answer, c.answered_by, false, ap.account_id
    from claimed c
    join public.profiles ap on ap.id = c.asked_by
    where c.new_answer and ap.account_id is not null
  )
  select
    r.kind,
    r.id,
    r.item_id,
    i.name,
    i.profile_id,
    lp.display_name,
    r.question,
    r.answer,
    case when i.suggested then null else bp.display_name end,
    r.own_list,
    u.email,
    coalesce(u.raw_user_meta_data ->> 'locale', 'en'),
    i.suggested
  from recipients r
  join public.items i on i.id = r.item_id
  join public.profiles lp on lp.id = i.profile_id
  left join public.profiles bp on bp.id = r.answered_by
  join auth.users u on u.id = r.account_id
  where u.email is not null
  order by r.kind, r.id;
$$;

-- ---------------------------------------------------------------------------
-- The buyer's email about a removed item says when it was a suggestion
-- ---------------------------------------------------------------------------

-- Same as in 20261025120000_removed_bought_items.sql, plus `suggestion`.
drop function public.claim_removal_notices();

create function public.claim_removal_notices()
returns table (
  item_id uuid,
  item_name text,
  list_id uuid,
  list_name text,
  occasion_name text,
  email text,
  locale text,
  suggestion boolean
)
language sql security definer set search_path = ''
as $$
  with claimed as (
    update public.items i
    set removal_mailed_at = now()
    where i.removed_at is not null and i.removal_mailed_at is null
    returning i.id, i.name, i.profile_id, i.suggested
  )
  select
    c.id,
    c.name,
    c.profile_id,
    lp.display_name,
    o.name,
    u.email,
    coalesce(u.raw_user_meta_data ->> 'locale', 'en'),
    c.suggested
  from claimed c
  join public.profiles lp on lp.id = c.profile_id
  join public.purchases pu on pu.item_id = c.id
  left join public.occasions o on o.id = pu.occasion_id
  join public.profiles bp on bp.id = pu.bought_by
  join auth.users u on u.id = bp.account_id
  where u.email is not null;
$$;

-- ---------------------------------------------------------------------------
-- The digest
-- ---------------------------------------------------------------------------

alter table public.removed_items
  add column suggested boolean not null default false,
  add column suggested_by uuid;

-- Same as in 20261025120000_removed_bought_items.sql, plus the suggestion.
create or replace function public.remember_removed_item()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- The whole list is going (a child's profile was deleted): nobody to tell.
  if not exists (select 1 from public.profiles where id = old.profile_id) then
    return old;
  end if;
  if old.removed_at is not null then
    return old;
  end if;
  insert into public.removed_items
    (item_id, list_id, name, visible_in_all_groups, group_ids, item_created_at, not_wanted,
     bought_by, suggested, suggested_by)
  values (
    old.id,
    old.profile_id,
    old.name,
    old.visible_in_all_groups,
    array(select ig.group_id from public.item_groups ig where ig.item_id = old.id),
    old.created_at,
    old.not_wanted,
    (select pu.bought_by from public.purchases pu where pu.item_id = old.id),
    old.suggested,
    (select s.suggested_by from public.item_suggestions s where s.item_id = old.id)
  )
  on conflict (item_id) do nothing;
  return old;
end;
$$;

-- Same as in 20261025120000_removed_bought_items.sql, except for suggestions:
-- * never in the list owner's digest (they can't follow their own list anyway);
-- * a child's parents do hear about them being added or removed (they didn't do
--   it themselves), the suggester doesn't;
-- * `suggested` marks them.
drop function public.pending_digest(timestamptz);

create function public.pending_digest(upto timestamptz)
returns table (
  follower_id uuid,
  email text,
  locale text,
  list_id uuid,
  list_name text,
  unfollow_token uuid,
  change text,
  item_name text,
  not_wanted boolean,
  suggested boolean
)
language sql stable security definer set search_path = ''
as $$
  with window_ as (
    select sent_up_to as since from public.digest_state
  ),
  follows as (
    select
      f.follower_id,
      f.list_id,
      f.unfollow_token,
      u.email,
      coalesce(u.raw_user_meta_data ->> 'locale', 'en') as locale,
      p.display_name as list_name,
      exists (
        select 1 from public.profile_managers pm
        where pm.profile_id = f.list_id and pm.manager_profile_id = f.follower_id
      ) as is_editor
    from public.list_follows f
    cross join window_ w
    join public.profiles fp on fp.id = f.follower_id
    join auth.users u on u.id = fp.account_id
    join public.profiles p on p.id = f.list_id
    -- Still following on the day the window starts: changes on the last day count.
    where f.until >= (w.since at time zone 'UTC')::date
      and u.email is not null
  ),
  changes as (
    select
      i.profile_id as list_id,
      'added' as change,
      i.name as item_name,
      i.visible_in_all_groups as all_groups,
      array(select ig.group_id from public.item_groups ig where ig.item_id = i.id) as group_ids,
      null::uuid as buyer,
      i.created_at as at,
      i.not_wanted,
      i.suggested,
      (select s.suggested_by from public.item_suggestions s where s.item_id = i.id) as suggester
    from public.items i, window_ w
    where i.created_at > w.since and i.created_at <= upto
      and i.removed_at is null
    union all
    select
      r.list_id, 'removed', r.name, r.visible_in_all_groups, r.group_ids, r.bought_by,
      r.removed_at, r.not_wanted, r.suggested, r.suggested_by
    from public.removed_items r, window_ w
    where r.removed_at > w.since and r.removed_at <= upto
      and r.item_created_at <= w.since
    union all
    select
      i.profile_id,
      'bought',
      i.name,
      i.visible_in_all_groups,
      array(select ig.group_id from public.item_groups ig where ig.item_id = i.id),
      pu.bought_by,
      pu.bought_at,
      i.not_wanted,
      i.suggested,
      null::uuid
    from public.purchases pu
    join public.items i on i.id = pu.item_id
    cross join window_ w
    where pu.bought_at > w.since and pu.bought_at <= upto
  )
  select
    f.follower_id,
    f.email,
    f.locale,
    f.list_id,
    f.list_name,
    f.unfollow_token,
    c.change,
    c.item_name,
    c.not_wanted,
    c.suggested
  from follows f
  join changes c on c.list_id = f.list_id
  where (
      (c.change = 'bought' and c.buyer <> f.follower_id)
      or (
        c.change <> 'bought'
        and case
          when c.suggested then c.suggester is distinct from f.follower_id
          else not f.is_editor
        end
        and c.buyer is distinct from f.follower_id
      )
    )
    and not (c.suggested and f.follower_id = f.list_id)
    and public.profile_sees_item(f.follower_id, f.list_id, c.all_groups, c.group_ids)
  order by f.follower_id, f.list_name, f.list_id, c.change, c.at;
$$;

-- ---------------------------------------------------------------------------
-- After the occasion
-- ---------------------------------------------------------------------------

-- Same as in 20261030120000_occasion_cleanup.sql, minus suggestions: the owner
-- mustn't see them, and they go by themselves (remove_past_suggestions()).
create or replace function public.pending_cleanup(target_profile uuid, on_date date default current_date)
returns table (item_id uuid, item_name text, occasion_name text, occasion_date date)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.name, o.name, o.date
  from public.items i
  join public.purchases pu on pu.item_id = i.id
  join public.occasions o on o.id = pu.occasion_id
  where public.can_edit_profile(target_profile)
    and i.profile_id = target_profile
    and i.removed_at is null
    and not i.suggested
    and o.date < public.cleanup_day(on_date)
  order by o.date, i.created_at;
$$;

create or replace function public.clean_up_bought_items(
  target_profile uuid,
  remove_ids uuid[],
  on_date date default current_date
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  due uuid[];
  gone uuid[];
begin
  if not public.can_edit_profile(target_profile) then
    raise exception 'You can only clean up your own list or your child''s';
  end if;

  select
    coalesce(array_agg(i.id), '{}'),
    coalesce(array_agg(i.id) filter (where i.id = any (remove_ids) or i.removed_at is not null), '{}')
  into due, gone
  from public.items i
  join public.purchases pu on pu.item_id = i.id
  join public.occasions o on o.id = pu.occasion_id
  where i.profile_id = target_profile
    and not i.suggested
    and o.date < public.cleanup_day(on_date);

  -- Purchases first, so deleting a bought item doesn't keep it for its buyer
  -- (keep_bought_item). Items that were already removed go with their purchase
  -- (delete_removed_item).
  delete from public.purchases where item_id = any (due);
  delete from public.items where id = any (gone);
  -- Not a change anyone hears about.
  delete from public.removed_items where item_id = any (gone);

  return cardinality(gone);
end;
$$;

-- Suggestions bought for an occasion that has passed (the day after, in UTC) are
-- deleted for good, with their purchase, pictures and questions. Nobody is told.
-- For the daily digest run only. Returns how many went.
create function public.remove_past_suggestions()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  gone uuid[];
begin
  select coalesce(array_agg(i.id), '{}')
  into gone
  from public.items i
  join public.purchases pu on pu.item_id = i.id
  join public.occasions o on o.id = pu.occasion_id
  where i.suggested
    and o.date < current_date;

  -- Purchases first, as in clean_up_bought_items().
  delete from public.purchases where item_id = any (gone);
  delete from public.items where id = any (gone);
  delete from public.removed_items where item_id = any (gone);

  return cardinality(gone);
end;
$$;

-- ---------------------------------------------------------------------------
-- Secret Santa: the owner adds items when nudged, so only their own count
-- ---------------------------------------------------------------------------

-- Same as in 20261030130000_secret_santa_nudge_and_reminder.sql, minus suggestions.
create or replace function public.secret_santa_buyable_items(target_group uuid, target_profile uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer
  from public.items i
  where i.profile_id = target_profile
    and i.removed_at is null
    and not i.not_wanted
    and not i.suggested
    and not exists (select 1 from public.purchases pu where pu.item_id = i.id)
    and (
      i.visible_in_all_groups
      or exists (
        select 1 from public.item_groups ig
        where ig.item_id = i.id and ig.group_id = target_group
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke execute on function
  public.remember_suggester(),
  public.is_list_owner(uuid),
  public.can_view_list(uuid),
  public.is_my_suggestion(uuid),
  public.can_edit_suggestion(uuid, uuid),
  public.can_edit_item(uuid),
  public.my_suggestions(uuid),
  public.claim_question_notices(),
  public.claim_removal_notices(),
  public.pending_digest(timestamptz),
  public.remove_past_suggestions()
from public, anon;

revoke execute on function
  public.remember_suggester(),
  public.claim_question_notices(),
  public.claim_removal_notices(),
  public.pending_digest(timestamptz),
  public.remove_past_suggestions()
from authenticated;

-- The helpers are used by policies, which run as the signed-in user.
grant execute on function
  public.is_list_owner(uuid),
  public.can_view_list(uuid),
  public.is_my_suggestion(uuid),
  public.can_edit_suggestion(uuid, uuid),
  public.can_edit_item(uuid),
  public.my_suggestions(uuid)
to authenticated;

grant execute on function
  public.claim_question_notices(),
  public.claim_removal_notices(),
  public.pending_digest(timestamptz),
  public.remove_past_suggestions()
to service_role;
