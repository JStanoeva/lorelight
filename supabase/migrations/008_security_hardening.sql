-- 008: Security hardening

-- Visibility helper -------------------------------------------------------
-- Only the policies and one trigger need is_lore_public(), so it moves out of the API.
-- The policies keep working: Postgres links them to the function itself, not to its name.

create schema private;

alter function public.is_lore_public(uuid) set schema private;

-- The only function that calls it by name.
create or replace function public.remove_saves_of_hidden_lore()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_lore_public(new.id) then
    delete from public.constellation_saves where lore_id = new.id;
  end if;
  return null;
end;
$$;

-- Creating rows -----------------------------------------------------------
-- 002 and 005 allowed every column on insert, so a request could pick its own id or dates.
-- Now only the columns the app fills in; the database sets the rest.

revoke insert on public.projects, public.lore_folders, public.lore_entries,
  public.appreciations, public.constellation_saves
  from authenticated;

grant insert (owner_id, title, description, cover_url, genre, format, is_public)
  on public.projects to authenticated;

grant insert (project_id, name) on public.lore_folders to authenticated;

grant insert (
  author_id, project_id, folder_id, title, category, description, image_url, tags, is_public
) on public.lore_entries to authenticated;

grant insert (user_id, lore_id)
  on public.appreciations, public.constellation_saves to authenticated;

-- Limits ------------------------------------------------------------------
-- Image links were the only text without a maximum length, and tags could hold lists of lists.

alter table public.profiles
  add constraint profiles_avatar_url_length
    check (avatar_url is null or char_length(avatar_url) <= 2048);

alter table public.projects
  add constraint projects_cover_url_length
    check (cover_url is null or char_length(cover_url) <= 2048);

-- array_ndims() is null for an empty list, which is allowed.
alter table public.lore_entries
  add constraint lore_entries_image_url_length
    check (image_url is null or char_length(image_url) <= 2048),
  add constraint lore_entries_tags_one_level check (coalesce(array_ndims(tags), 1) = 1);

-- Image uploads -----------------------------------------------------------
-- The app doesn't upload images yet, so the bucket stays private and closed until it does.

update storage.buckets set public = false where id = 'images';

drop policy "Users can upload images into their own folder" on storage.objects;

-- New tables and functions ------------------------------------------------
-- Supabase used to open every new table and function to the API roles. From now on they start
-- closed, and each migration grants what it needs. Existing ones don't change.

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

-- Without a schema: Postgres itself lets everyone run new functions, in every schema.
alter default privileges for role postgres revoke execute on functions from public;
