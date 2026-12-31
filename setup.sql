-- Student space: база і права доступу. Запустити один раз у новому проєкті Supabase (SQL Editor → Run).
-- Повторний запуск безпечний: дані не зітруться.

create table if not exists public.teachers (
  uid uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Заготовки
create table if not exists public.units (
  id uuid primary key,
  teacher uuid not null default auth.uid() references public.teachers(uid) on delete cascade,
  title text not null, uk text not null default '', level text not null default 'A1',
  words jsonb not null default '[]', pos int not null default 0
);
-- Книга, до якої належить урок, і завдання з вибором відповіді
alter table public.units add column if not exists book text not null default '';
alter table public.units add column if not exists tasks jsonb not null default '[]';
-- Слайди інтерактивного уроку (show.js)
alter table public.units add column if not exists slides jsonb not null default '[]';

-- Код учня: 10 знаків без схожих літер і цифр, з криптографічного генератора
create or replace function public.make_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 0) % 31, 1), '')
  from generate_series(1, 10) $$;

create table if not exists public.students (
  id uuid primary key,
  teacher uuid not null default auth.uid() references public.teachers(uid) on delete cascade,
  name text not null, grp text not null default 'teen', level text not null default 'A1',
  units jsonb not null default '[]',     -- які заготовки має
  ov jsonb not null default '{}',        -- особисті зміни до них
  foku text, saved jsonb not null default '[]',
  code text not null unique default public.make_code(),
  seen timestamptz, created_at timestamptz not null default now()
);
create index if not exists students_teacher on public.students(teacher);

-- Пристрої, на яких учень увійшов за кодом
create table if not exists public.devices (
  uid uuid primary key references auth.users(id) on delete cascade,
  student uuid references public.students(id) on delete cascade,
  tries int not null default 0
);

-- Відповіді та завершені вправи
create table if not exists public.events (
  id uuid primary key,
  student uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('log', 'run')),
  data jsonb not null check (length(data::text) < 6000),
  ts timestamptz not null default now()
);
create index if not exists events_student on public.events(student, ts desc);

-- Власні речення учнів
create table if not exists public.subs (
  id uuid primary key,
  student uuid not null references public.students(id) on delete cascade,
  unit uuid, word text not null default '' check (length(word) < 200), body text not null check (length(body) < 2000),
  status text not null default 'new' check (status in ('new', 'ok', 'fix')), note text not null default '',
  seen boolean not null default false, ts timestamptz not null default now()
);
create index if not exists subs_student on public.subs(student, ts desc);

-- Хто я
create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teachers where uid = (select auth.uid())) $$;
create or replace function public.my_student() returns uuid language sql stable security definer set search_path = '' as $$
  select student from public.devices where uid = (select auth.uid()) $$;
create or replace function public.owns_student(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.students where id = s and teacher = (select auth.uid())) $$;
create or replace function public.has_unit(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.students where id = public.my_student() and units ? u::text) $$;

-- Учителькою стає лише перший акаунт з поштою. Решта акаунтів не отримує нічого.
create or replace function public.claim_teacher() returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return false; end if;
  lock table public.teachers in exclusive mode;
  if not exists (select 1 from public.teachers) then insert into public.teachers(uid) values (auth.uid()); end if;
  return public.is_teacher();
end $$;

-- Вхід учня за кодом: до 10 спроб на пристрій
create or replace function public.claim_code(c text) returns boolean language plpgsql security definer set search_path = '' as $$
declare s uuid; n int;
begin
  if auth.uid() is null or public.is_teacher() then return false; end if;
  insert into public.devices(uid, tries) values (auth.uid(), 1)
    on conflict (uid) do update set tries = public.devices.tries + 1 returning tries into n;
  if n > 10 then return false; end if;
  select id into s from public.students where code = regexp_replace(upper(c), '[^A-Z0-9]', '', 'g');
  if s is null then return false; end if;
  update public.devices set student = s, tries = 0 where uid = auth.uid();
  return true;
end $$;

-- Новий код: старі пристрої виходять
create or replace function public.reset_code(s uuid) returns text language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.owns_student(s) then return null; end if;
  delete from public.devices where student = s;
  update public.students set code = public.make_code() where id = s returning code into c;
  return c;
end $$;

-- Єдине, що учень може змінити у своєму профілі
create or replace function public.set_me(f text, sv jsonb) returns void language sql security definer set search_path = '' as $$
  update public.students set foku = left(f, 20), saved = case when length(sv::text) < 60000 then sv else saved end where id = public.my_student() $$;
create or replace function public.touch_me() returns void language sql security definer set search_path = '' as $$
  update public.students set seen = now() where id = public.my_student() $$;
create or replace function public.seen_sub(i uuid) returns void language sql security definer set search_path = '' as $$
  update public.subs set seen = true where id = i and student = public.my_student() $$;

alter table public.teachers enable row level security;
alter table public.units enable row level security;
alter table public.students enable row level security;
alter table public.devices enable row level security;
alter table public.events enable row level security;
alter table public.subs enable row level security;

drop policy if exists "units teacher" on public.units;
create policy "units teacher" on public.units for all to authenticated using (teacher = (select auth.uid()) and (select public.is_teacher())) with check (teacher = (select auth.uid()) and (select public.is_teacher()));
drop policy if exists "units student" on public.units;
create policy "units student" on public.units for select to authenticated using (public.has_unit(id));

drop policy if exists "students teacher" on public.students;
create policy "students teacher" on public.students for all to authenticated using (teacher = (select auth.uid()) and (select public.is_teacher())) with check (teacher = (select auth.uid()) and (select public.is_teacher()));
drop policy if exists "students self" on public.students;
create policy "students self" on public.students for select to authenticated using (id = (select public.my_student()));

drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select to authenticated using (student = (select public.my_student()) or public.owns_student(student));
drop policy if exists "events add" on public.events;
create policy "events add" on public.events for insert to authenticated with check (student = (select public.my_student()));

drop policy if exists "subs read" on public.subs;
create policy "subs read" on public.subs for select to authenticated using (student = (select public.my_student()) or public.owns_student(student));
drop policy if exists "subs add" on public.subs;
create policy "subs add" on public.subs for insert to authenticated with check (student = (select public.my_student()) and status = 'new' and note = '' and not seen);
drop policy if exists "subs review" on public.subs;
create policy "subs review" on public.subs for update to authenticated using (public.owns_student(student)) with check (public.owns_student(student));

-- Без входу не видно нічого; після входу діють правила вище
revoke all on public.teachers, public.units, public.students, public.devices, public.events, public.subs from anon, authenticated;
grant select, insert, update, delete on public.units, public.students to authenticated;
grant select, insert on public.events, public.subs to authenticated;
grant update (status, note, seen) on public.subs to authenticated;
-- Підписи учнів для вчительки: окрема таблиця, бо свій рядок у students учень може прочитати
create table if not exists public.labels (id uuid primary key references public.students(id) on delete cascade, label text not null default '' check (length(label) <= 80));
alter table public.labels enable row level security;
revoke all on public.labels from anon, authenticated;
grant select, insert, update, delete on public.labels to authenticated;
drop policy if exists "labels teacher" on public.labels;
create policy "labels teacher" on public.labels for all to authenticated using (public.owns_student(id)) with check (public.owns_student(id));
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_teacher(), public.my_student(), public.owns_student(uuid), public.has_unit(uuid), public.claim_teacher(), public.claim_code(text),
  public.reset_code(uuid), public.set_me(text, jsonb), public.touch_me(), public.seen_sub(uuid), public.make_code() to authenticated;

-- Готові уроки цілими сторінками: закрите сховище. Файл відкриває вчителька або учень, якому дали цей урок
-- (підзапит до units сам обмежений правилами доступу вище).
do $$ begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public) values ('lessons', 'lessons', false) on conflict (id) do nothing;
    drop policy if exists "lessons read" on storage.objects;
    create policy "lessons read" on storage.objects for select to authenticated using (bucket_id = 'lessons' and exists (select 1 from public.units u where u.slides->0->>'file' = storage.objects.name));
  end if;
end $$;
