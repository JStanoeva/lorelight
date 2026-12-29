-- 009: Everything the redesign needs: drawn covers, lore built from fields, folders inside folders,
-- earlier versions, and deleting your own account

-- Projects and profiles ---------------------------------------------------
-- cover_art is the name of a drawn cover. Only its shape is checked, so a new cover needs no migration.

alter table public.projects
  add column cover_art text,
  add constraint projects_cover_art_format
    check (cover_art is null or cover_art ~ '^[a-z0-9-]{1,30}$'),
  drop constraint projects_title_length,
  add constraint projects_title_length
    check (char_length(btrim(title)) >= 1 and char_length(title) <= 80);

grant insert (cover_art), update (cover_art) on public.projects to authenticated;

alter table public.profiles
  drop constraint profiles_star_color_valid,
  add constraint profiles_star_color_valid check (star_color in (
    'gold', 'violet', 'teal', 'rose', 'blue', 'silver', 'black', 'white'
  ));

-- Lore: titles, length and categories -------------------------------------
-- Lore is saved while it's being written, so only public lore needs a title.
-- 'creature' and 'event' stay allowed for entries that already have them.

alter table public.lore_entries
  drop constraint lore_entries_title_length,
  add constraint lore_entries_title_length
    check (char_length(title) <= 100 and (not is_public or char_length(btrim(title)) >= 1)),
  drop constraint lore_entries_description_length,
  add constraint lore_entries_description_length check (char_length(description) <= 50000),
  drop constraint lore_entries_category_valid,
  add constraint lore_entries_category_valid check (category in (
    'character', 'location', 'faction', 'history', 'religion', 'politics', 'culture',
    'technology', 'artifact', 'flora', 'fauna', 'economy', 'magic', 'other', 'creature', 'event'
  ));

-- Lore: reading the words out of the fields -------------------------------
-- body = {"version": 1, "rows": [[field, field], [field]]}, field = {"id", "type", ...}.
-- "begin atomic" links these functions when they're created, so writers need no access to the schema.

create function private.is_lore_body(body jsonb)
returns boolean
language sql
immutable
parallel safe
begin atomic
  select coalesce(
    jsonb_typeof(body) = 'object'
    and jsonb_typeof(body -> 'rows') = 'array'
    and jsonb_array_length(body -> 'rows') <= 300
    and not jsonb_path_exists(body, 'strict $.rows[*] ? (@.type() != "array" || @.size() > 6)')
    and octet_length(body::text) <= 1000000,
    false
  );
end;

-- A formatted text, one line per paragraph. A mention counts with the name written on the page.
create function private.rich_text_words(doc jsonb, with_headings boolean)
returns text
language sql
immutable
parallel safe
begin atomic
  select coalesce(string_agg(line, e'\n' order by n), '')
  from (
    select n, coalesce((
      select string_agg(
        case part ->> 'type'
          when 'hardBreak' then e'\n'
          when 'mention' then part #>> '{attrs,label}'
          else part ->> 'text'
        end, '' order by m)
      from jsonb_path_query(block, 'strict $.** ? (@.type == "text" || @.type == "hardBreak" || @.type == "mention")')
        with ordinality as parts(part, m)
    ), '') as line
    from jsonb_path_query(doc, 'strict $.** ? (@.type == "paragraph" || @.type == "heading")')
      with ordinality as blocks(block, n)
    where with_headings or block ->> 'type' = 'paragraph'
  ) lines;
end;

-- used_for: 'limit' = every word, 'search' = without spoilers, 'card' = only running text,
-- and a table only when there is nothing else. Every type uses the same few keys, so a new one needs no migration.
create function private.lore_body_words(body jsonb, used_for text)
returns text
language sql
immutable
parallel safe
begin atomic
  select coalesce(string_agg(words, e'\n\n' order by r, c)
    filter (where words <> '' and not (used_for = 'card' and type = 'table' and has_text)), '')
  from (
    select r, c, type, words, bool_or(words <> '' and type <> 'table') over () as has_text
    from (
      select r, c, coalesce(field ->> 'type', '') as type,
        case
          when used_for = 'card' and coalesce(field ->> 'type', '') not in ('text', 'highlight', 'quote', 'table') then ''
          when used_for = 'search' and field ->> 'type' = 'spoiler' then ''
          else concat_ws(e'\n',
            -- A suggested detail that nobody has filled in counts as nothing
            case when coalesce(field ->> 'type', '') not in ('detail', 'number', 'date') or field ->> 'value' <> '' then
              nullif(concat_ws(': ', nullif(field ->> 'label', ''), nullif(field ->> 'value', '')), '')
            end,
            nullif(private.rich_text_words(field -> 'content', used_for <> 'card'), ''),
            case when used_for <> 'card' then nullif(field ->> 'credit', '') end,
            nullif(field ->> 'caption', ''),
            nullif(field ->> 'alt', ''))
        end as words
      from jsonb_array_elements(body -> 'rows') with ordinality as rows(fields, r),
        jsonb_array_elements(fields) with ordinality as cells(field, c)
    ) read
  ) marked;
end;

-- Lore: fields only the writer sees ---------------------------------------
-- {"hidden": true} on a field hides it from everyone else.

-- Anything but "hidden": false hides a field, so a mistake hides too much and never too little.
-- Widths that don't add up would tell that a field is missing, so its row loses them.
create function private.visible_body(body jsonb)
returns jsonb
language sql
immutable
parallel safe
begin atomic
  select body || jsonb_build_object('rows', coalesce((
    select jsonb_agg(fields order by r)
    from (
      select r, jsonb_agg(
        case
          when jsonb_typeof(field) <> 'object' then field
          when shown = written then field - 'hidden'
          when shown = 1 then field - 'hidden' - 'cell'
          when field #> '{cell,align}' is null then field - 'hidden' - 'cell'
          else field - 'hidden' || jsonb_build_object('cell', jsonb_build_object('align', field #> '{cell,align}'))
        end order by c) as fields
      from (
        select r, c, field, jsonb_array_length(fields) as written, count(*) over (partition by r) as shown
        from jsonb_array_elements(body -> 'rows') with ordinality as rows(fields, r),
          jsonb_array_elements(fields) with ordinality as cells(field, c)
        where not (jsonb_typeof(field) = 'object' and field ? 'hidden' and field -> 'hidden' <> 'false')
      ) visible
      group by r
    ) shown_rows
  ), '[]'::jsonb));
end;

create function private.hides_tags(body jsonb)
returns boolean
language sql
immutable
parallel safe
begin atomic
  select exists (
    select 1 from jsonb_path_query(body, '$.rows[*][*] ? (@.type == "tags")') as field
    where field ? 'hidden' and field -> 'hidden' <> 'false'
  );
end;

-- body holds only what visitors may read. excerpt and hides_cover are for lists, which don't load the body.
alter table public.lore_entries
  add column body jsonb,
  add constraint lore_entries_body_shape check (body is null or private.is_lore_body(body)),
  add constraint lore_entries_nothing_hidden
    check (body is null or not (body ? 'whole' or jsonb_path_exists(body, '$.**.hidden'))),
  add column excerpt text not null
    generated always as (left(case when body is null then description else private.lore_body_words(body, 'card') end, 400)) stored,
  add column hides_cover boolean not null
    generated always as (body is not null and body ->> 'cover' is not distinct from 'none') stored;

grant insert (body), update (body) on public.lore_entries to authenticated;

-- The whole entry with its hidden fields. A row exists only while something is hidden, and only the database writes it.
create table public.lore_full_bodies (
  -- deferrable: on insert this row is written just before its entry
  lore_id uuid primary key references public.lore_entries (id) on delete cascade deferrable initially deferred,
  body jsonb not null,
  -- For the writer's own search, hidden tags included
  words text not null generated always as (
    private.lore_body_words(body, 'search') || ' ' || jsonb_path_query_array(body, '$.rows[*][*] ? (@.type == "tags").tags[*]')::text
  ) stored,

  constraint lore_full_bodies_shape check (private.is_lore_body(body))
);

alter table public.lore_full_bodies enable row level security;

-- Guests may ask too and get nothing, so everyone's page can use the same request
grant select on public.lore_full_bodies to anon, authenticated;

create policy "Authors can read their hidden fields"
  on public.lore_full_bodies for select
  to authenticated
  using (
    exists (
      select 1 from public.lore_entries l
      where l.id = lore_id and l.author_id = (select auth.uid())
    )
  );

-- The app sends the whole entry, with "whole" = the updated_at it started from. This keeps the visitors' part in the
-- entry and the rest apart, and refuses an old tab, which could show a hidden field to everyone again.
-- Conflicts use PT409 (HTTP 409): the API may repeat a request that fails with 40001.
create function private.split_lore_body()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  whole jsonb := new.body - 'whole';
  -- What trim() removes in the browser
  blanks constant text := e' \t\n\r\u000b\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff';
begin
  if tg_op = 'UPDATE' then
    if new.body is not distinct from old.body then
      if new.body is not null then
        if btrim(new.description, blanks) <> btrim(old.description, blanks) then
          raise exception 'This entry was saved by a newer version of Lorelight' using errcode = 'PT409';
        end if;
        new.description := old.description;
      end if;
      if new.tags <> '{}' and exists (
        select 1 from public.lore_full_bodies f where f.lore_id = new.id and private.hides_tags(f.body)
      ) then
        raise exception 'The tags of this entry are hidden'
          using errcode = 'check_violation', detail = 'lore_entries_tags_hidden';
      end if;
      return new;
    end if;

    if new.body is null then
      if exists (select 1 from public.lore_full_bodies f where f.lore_id = new.id) then
        raise exception 'This entry has hidden fields that would be lost' using errcode = 'PT409';
      end if;
    elsif new.body -> 'whole' is distinct from to_jsonb(old.updated_at) then
      raise exception 'This entry has changed in the meantime' using errcode = 'PT409';
    end if;
  end if;

  if whole is null then
    return new;
  end if;

  if char_length(private.lore_body_words(whole, 'limit')) > 50000 then
    raise exception 'Lore can have up to 50,000 characters'
      using errcode = 'check_violation', detail = 'lore_entries_description_length';
  end if;

  -- Everyone reads the column tags, so hidden tags stand in their field instead
  if private.hides_tags(whole) then
    if new.tags <> '{}'
      and not jsonb_path_exists(whole, '$.rows[*][*] ? (@.type == "tags" && exists(@.hidden) && exists(@.tags))') then
      raise exception 'Hidden tags belong in their field'
        using errcode = 'check_violation', detail = 'lore_entries_tags_hidden';
    end if;
    new.tags := '{}';
  end if;

  new.body := private.visible_body(whole);
  -- The plain words, for search and for pages that don't know fields
  new.description := private.lore_body_words(new.body, 'search');

  -- "on conflict do nothing" gets here too, for an entry that then stays as it is
  if tg_op = 'INSERT' and exists (select 1 from public.lore_entries l where l.id = new.id) then
    return new;
  end if;

  if new.body = whole then
    delete from public.lore_full_bodies f where f.lore_id = new.id;
  else
    insert into public.lore_full_bodies as f (lore_id, body) values (new.id, whole)
    on conflict (lore_id) do update set body = excluded.body;
  end if;

  return new;
end;
$$;

create trigger lore_entries_split_body
  before insert or update of body, description, tags on public.lore_entries
  for each row execute function private.split_lore_body();

-- Checks and generated columns run with the writer's own rights
grant execute on function private.is_lore_body(jsonb), private.rich_text_words(jsonb, boolean),
  private.lore_body_words(jsonb, text) to authenticated;

-- Lore: earlier versions --------------------------------------------------
-- One row = how an entry looked before a change, hidden fields included.
-- body is null for entries without fields; description then holds the words.

create table public.lore_versions (
  id uuid primary key default gen_random_uuid(),
  lore_id uuid not null references public.lore_entries (id) on delete cascade,
  saved_at timestamptz not null,
  kept_at timestamptz not null default now(),
  title text not null,
  category text not null,
  tags text[] not null,
  image_url text,
  body jsonb,
  description text,
  was_public boolean not null,
  before_deletion boolean not null default false
);

create index lore_versions_lore_id_kept_at_idx on public.lore_versions (lore_id, kept_at desc);

alter table public.lore_versions enable row level security;

grant select on public.lore_versions to authenticated;

create policy "Authors can read earlier versions of their lore"
  on public.lore_versions for select
  to authenticated
  using (
    exists (
      select 1 from public.lore_entries l
      where l.id = lore_id and l.author_id = (select auth.uid())
    )
  );

-- The API may answer how many rows Postgres expects, and that number ignores who asks. Without statistics it says nothing.
alter table public.lore_full_bodies
  alter column lore_id set statistics 0, alter column body set statistics 0, alter column words set statistics 0;
alter table public.lore_versions
  alter column lore_id set statistics 0, alter column saved_at set statistics 0, alter column kept_at set statistics 0,
  alter column title set statistics 0, alter column category set statistics 0, alter column tags set statistics 0,
  alter column image_url set statistics 0, alter column body set statistics 0, alter column description set statistics 0,
  alter column was_public set statistics 0, alter column before_deletion set statistics 0;
alter table public.lore_entries alter column excerpt set statistics 0;

-- Keeps everything from the last day, then the last one of each day for 30 days, then of each month.
-- What was there before a big deletion stays for a week. At most 200, and the last ones of a day or month go last.
create function private.keep_version(entry public.lore_entries, before_deletion boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.lore_versions
    (lore_id, saved_at, title, category, tags, image_url, body, description, was_public, before_deletion)
  values (
    entry.id, entry.updated_at, entry.title, entry.category, entry.tags, entry.image_url,
    coalesce((select f.body from public.lore_full_bodies f where f.lore_id = entry.id), entry.body),
    case when entry.body is null then entry.description end,
    entry.is_public, keep_version.before_deletion
  );

  delete from public.lore_versions v
  using (
    select id, stays, row_number() over (order by last_of_period desc, saved_at desc) as place
    from (
      select id, saved_at,
        row_number() over (partition by period order by saved_at desc) = 1 as last_of_period,
        row_number() over (partition by period order by saved_at desc) = 1
          or saved_at > now() - case when kept.before_deletion then interval '7 days' else interval '1 day' end as stays
      from public.lore_versions kept,
        lateral (select to_char(kept.saved_at at time zone 'UTC',
          case when kept.saved_at > now() - interval '30 days' then 'YYYY-MM-DD' else 'YYYY-MM' end) as period) named
      where kept.lore_id = entry.id
    ) marked
  ) ranked
  where v.id = ranked.id and (not ranked.stays or ranked.place > 200);
$$;

-- How many characters two texts share at their beginning, found by halving
create function private.shared_start(a text, b text)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  low int := 0;
  high int := least(char_length(a), char_length(b));
  middle int;
begin
  while low < high loop
    middle := (low + high + 1) / 2;
    if left(a, middle) = left(b, middle) then
      low := middle;
    else
      high := middle - 1;
    end if;
  end loop;
  return low;
end;
$$;

-- How many characters are gone. Paragraphs that only moved don't count, and neither does a letter typed into a long one.
create function private.characters_gone(words_before text, words_after text)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  lines_before text[] := string_to_array(words_before, e'\n');
  lines_after text[] := string_to_array(words_after, e'\n');
  gone text;
  added text;
  same_start int;
begin
  select coalesce(string_agg(line, e'\n' order by n), '') into gone
  from unnest(lines_before) with ordinality as x(line, n)
  where not exists (select 1 from unnest(lines_after) as y(line) where y.line = x.line);

  select coalesce(string_agg(line, e'\n' order by n), '') into added
  from unnest(lines_after) with ordinality as x(line, n)
  where not exists (select 1 from unnest(lines_before) as y(line) where y.line = x.line);

  same_start := private.shared_start(gone, added);
  return char_length(gone) - same_start
    - private.shared_start(reverse(substr(gone, same_start + 1)), reverse(substr(added, same_start + 1)));
end;
$$;

-- Lore saves itself every few seconds, so a version is kept at most every 10 minutes,
-- or right away when more than 300 characters (or all of them) disappear.
create function private.keep_lore_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  whole_before jsonb := coalesce((select f.body from public.lore_full_bodies f where f.lore_id = old.id), old.body);
  whole_after jsonb := case when new.body is not distinct from old.body then whole_before else new.body - 'whole' end;
  words_before text;
  words_after text;
  last_kept timestamptz;
  much_gone boolean;
begin
  if (old.title, old.category, old.tags, old.image_url, whole_before)
      is not distinct from (new.title, new.category, new.tags, new.image_url, whole_after)
    and (whole_after is not null or new.description = old.description) then
    return new;
  end if;

  words_before := case when whole_before is null then old.description else private.lore_body_words(whole_before, 'limit') end;
  words_after := case when whole_after is null then new.description else private.lore_body_words(whole_after, 'limit') end;
  if old.title = '' and words_before = '' and old.tags = '{}' and old.image_url is null
    and coalesce(whole_before -> 'rows', '[]') = '[]' then
    return new;
  end if;

  much_gone := private.characters_gone(words_before, words_after) > 300 or (words_after = '' and words_before <> '');
  -- Cut, undo, cut again: the same words are kept once
  if much_gone and exists (
    select 1 from public.lore_versions v
    where v.lore_id = old.id and v.before_deletion and v.saved_at > now() - interval '1 day'
      and (v.title, v.category, v.tags, v.image_url) is not distinct from (old.title, old.category, old.tags, old.image_url)
      and v.body is not distinct from whole_before
      and (whole_before is not null or v.description = old.description)
  ) then
    return new;
  end if;

  last_kept := (select max(v.kept_at) from public.lore_versions v where v.lore_id = old.id);
  if much_gone or last_kept is null or last_kept <= now() - interval '10 minutes' then
    perform private.keep_version(old, much_gone);
  end if;
  return new;
end;
$$;

-- Triggers run in the order of their names: "keep" before "split", while the whole entry from before is still there
create trigger lore_entries_keep_version
  before update of title, category, tags, image_url, body, description on public.lore_entries
  for each row execute function private.keep_lore_version();

-- Lore: an order of its own -----------------------------------------------
-- null = not placed by hand: comes last, oldest first.

alter table public.lore_entries
  add column position integer,
  add constraint lore_entries_position_valid check (position > 0);

grant update (position) on public.lore_entries to authenticated;

-- Saves the whole order in one request, with the caller's own rights
create function public.set_lore_order(project_id uuid, lore_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.lore_entries l
  set position = placed.place::integer
  from unnest(lore_ids) with ordinality as placed(id, place)
  where l.id = placed.id
    and l.project_id = set_lore_order.project_id
    and l.position is distinct from placed.place::integer;
$$;

revoke execute on function public.set_lore_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_lore_order(uuid, uuid[]) to authenticated;

-- A new place alone isn't an edit, so it leaves the date as it is
create or replace trigger lore_entries_set_updated_at
  before update on public.lore_entries
  for each row
  when (
    old.position is not distinct from new.position
    or (old.project_id, old.folder_id, old.title, old.category, old.description, old.image_url, old.tags, old.is_public, old.body)
      is distinct from (new.project_id, new.folder_id, new.title, new.category, new.description, new.image_url, new.tags, new.is_public, new.body)
  )
  execute function public.set_updated_at();

-- In another Project an entry also starts without a place
create or replace function public.clear_folder_on_project_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.project_id is distinct from old.project_id then
    new.position = null;
    if new.folder_id is not distinct from old.folder_id then
      new.folder_id = null;
    end if;
  end if;
  return new;
end;
$$;

-- Folders inside folders --------------------------------------------------
-- Up to three levels, inside one Project. position: null = by name.

alter table public.lore_folders
  add column parent_id uuid,
  add column position integer,
  add constraint lore_folders_position_valid check (position > 0),
  -- deferrable: the subfolders of a deleted folder move up first
  add constraint lore_folders_parent_fkey foreign key (parent_id, project_id)
    references public.lore_folders (id, project_id) deferrable initially deferred;

create index lore_folders_parent_id_idx on public.lore_folders (parent_id, project_id);

grant insert (parent_id), update (parent_id, position) on public.lore_folders to authenticated;

-- Names only have to differ between folders that stand next to each other
drop index public.lore_folders_project_name_key;
create unique index lore_folders_project_name_key
  on public.lore_folders (project_id, parent_id, lower(btrim(name))) nulls not distinct;

-- Without a list the folders go back to A-Z
create function public.set_folder_order(project_id uuid, folder_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.lore_folders f
  set position = array_position(folder_ids, f.id)
  where f.project_id = set_folder_order.project_id
    and f.position is distinct from array_position(folder_ids, f.id);
$$;

revoke execute on function public.set_folder_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_folder_order(uuid, uuid[]) to authenticated;

-- No loops and no fourth level. Locking the Project makes two moves at the same moment take turns.
create function private.check_folder_place()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  above uuid[];
  levels_below int;
begin
  if new.parent_id is null then
    return new;
  end if;

  perform 1 from public.projects p where p.id = new.project_id for no key update;

  with recursive up as (
    select f.id, f.parent_id from public.lore_folders f where f.id = new.parent_id
    union
    select f.id, f.parent_id from public.lore_folders f join up on f.id = up.parent_id
  )
  select array_agg(id) into above from up;

  with recursive down as (
    select new.id as id, 1 as level
    union
    select f.id, down.level + 1 from public.lore_folders f join down on f.parent_id = down.id where down.level < 4
  )
  select max(level) into levels_below from down;

  if new.id = any (above) or cardinality(above) + levels_below > 3 then
    raise exception 'A folder can''t stand there'
      using errcode = 'check_violation', detail = 'lore_folders_place';
  end if;
  return new;
end;
$$;

create trigger lore_folders_check_place
  before insert or update of parent_id on public.lore_folders
  for each row execute function private.check_folder_place();

-- Deleting a folder moves its subfolders up one level. A namesake up there gives the newcomer a number.
-- security definer: when an account is deleted, Supabase's own role gets here, and it has no rights on this table.
create function private.lift_subfolders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  above uuid := (select f.id from public.lore_folders f where f.id = old.parent_id);
  child record;
  new_name text;
  n int;
begin
  for child in
    select f.id, f.name from public.lore_folders f where f.parent_id = old.id order by f.name
  loop
    new_name := child.name;
    n := 1;
    while exists (
      select 1 from public.lore_folders f
      where f.project_id = old.project_id
        and f.parent_id is not distinct from above
        and lower(btrim(f.name)) = lower(btrim(new_name))
    ) loop
      n := n + 1;
      new_name := left(child.name, 47 - char_length(n::text)) || ' (' || n || ')';
    end loop;
    update public.lore_folders set parent_id = above, name = new_name where id = child.id;
  end loop;
  return null;
end;
$$;

create trigger lore_folders_lift_subfolders
  after delete on public.lore_folders
  for each row execute function private.lift_subfolders();

-- Visitors see a folder while it, or a folder inside it, holds public lore, so the way to an entry is never broken
create function private.holds_public_lore(folder_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with recursive inside as (
    select holds_public_lore.folder_id as id
    union
    select f.id from public.lore_folders f join inside on f.parent_id = inside.id
  )
  select exists (
    select 1 from public.lore_entries l join inside on l.folder_id = inside.id
    where private.is_lore_public(l.id)
  );
$$;

grant execute on function private.holds_public_lore(uuid) to anon, authenticated;

alter policy "Folders are readable by owners or when holding public lore"
  on public.lore_folders
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = (select auth.uid())
    )
    or private.holds_public_lore(id)
  );

-- Deleting your own account -----------------------------------------------
-- The page asks for the password by logging in again, so only a login from the last 5 minutes counts.
-- Projects, lore, appreciations and saves go with the account (on delete cascade).

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if not exists (
    select 1 from auth.sessions s
    where s.id = (auth.jwt() ->> 'session_id')::uuid
      and s.user_id = caller
      and s.created_at > now() - interval '5 minutes'
  ) then
    raise exception 'Please confirm your password again' using errcode = '28000';
  end if;

  delete from auth.users where id = caller;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
