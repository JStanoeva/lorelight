-- 010: Two small gaps: guessed row counts, and texts nested in a way no editor writes

-- Guessed row counts ------------------------------------------------------
-- With a "Prefer" header, a read can ask the API how many rows Postgres expects, and that guess includes private lore.
-- The header is refused whatever it says: if it's sent twice, only one of the two can be seen here.

create function public.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if current_setting('request.method', true) in ('GET', 'HEAD') then
    if nullif(current_setting('request.headers', true), '')::jsonb ? 'prefer' then
      raise exception 'Reading with a Prefer header is switched off';
    end if;
  end if;
end;
$$;

revoke execute on function public.check_request() from public, anon, authenticated;
grant execute on function public.check_request() to anon, authenticated, service_role;

-- The API runs it before every request.
alter role authenticator set pgrst.db_pre_request = 'public.check_request';
notify pgrst, 'reload config';

-- Nested texts ------------------------------------------------------------
-- Counting the words of paragraphs inside paragraphs takes seconds, and so does anything nested without an end.
-- Lists in lists inside a table reach about 60 levels.

create or replace function private.is_lore_body(body jsonb)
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
    and octet_length(body::text) <= 1000000
    and not jsonb_path_exists(body, '$.**{100}')
    and not jsonb_path_exists(body, '$.** ? (@.type == "paragraph" || @.type == "heading").**{1 to last} ? (@.type == "paragraph" || @.type == "heading")'),
    false
  );
end;

-- The same as in 009, except for the first check of the text.
create or replace function private.split_lore_body()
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

  -- Before anything reads the words, because the rules of the table are only checked afterwards
  if not private.is_lore_body(whole) then
    raise exception 'This text can''t be saved'
      using errcode = 'check_violation', detail = 'lore_entries_body_shape';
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
