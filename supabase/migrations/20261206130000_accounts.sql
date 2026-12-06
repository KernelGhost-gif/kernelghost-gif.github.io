-- KernelGhost-gif member accounts and private notes.
-- Run once in Supabase Dashboard -> SQL Editor.
-- The application does not store provider passwords or SHA-256 password hashes.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.member_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  body text not null check (char_length(body) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists member_drafts_user_updated_idx on public.member_drafts(user_id, updated_at desc);

alter table public.profiles enable row level security;
alter table public.member_drafts enable row level security;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.member_drafts from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;
grant select, insert, update, delete on table public.member_drafts to authenticated;

drop policy if exists "Members can read their own profile" on public.profiles;
create policy "Members can read their own profile" on public.profiles
 for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Members can update their own display name" on public.profiles;
create policy "Members can update their own display name" on public.profiles
 for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Members can read their own drafts" on public.member_drafts;
create policy "Members can read their own drafts" on public.member_drafts
 for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Members can create their own drafts" on public.member_drafts;
create policy "Members can create their own drafts" on public.member_drafts
 for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Members can update their own drafts" on public.member_drafts;
create policy "Members can update their own drafts" on public.member_drafts
 for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Members can delete their own drafts" on public.member_drafts;
create policy "Members can delete their own drafts" on public.member_drafts
 for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
 for each row execute function public.set_updated_at();
drop trigger if exists member_drafts_set_updated_at on public.member_drafts;
create trigger member_drafts_set_updated_at before update on public.member_drafts
 for each row execute function public.set_updated_at();

create or replace function public.handle_new_member()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare chosen_name text;
begin
  chosen_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'user_name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );
  insert into public.profiles (id, display_name, avatar_url, provider)
  values (
    new.id, chosen_name,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    new.raw_app_meta_data ->> 'provider'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_member() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
 for each row execute procedure public.handle_new_member();
