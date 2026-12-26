-- 소솜피부과 결정 앱: 데이터베이스 설정
-- 비어 있는 새 Supabase 프로젝트의 SQL Editor에 전체를 붙여 넣고 한 번 실행합니다.
-- 여러 번 실행해도 저장된 답변은 지워지지 않습니다.

begin;

create extension if not exists pgcrypto with schema extensions;

-- 1. 답변 저장 표 -------------------------------------------------------------
create table if not exists public.decide_sessions (
  token      text primary key check (token ~ '^[A-Za-z0-9_-]{32,128}$'),
  label      text,
  answers    jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 정책을 하나도 만들지 않습니다. 화면(anon, authenticated)에서는 표를 직접 읽거나 쓸 수 없고,
-- 아래 함수로만 접근합니다.
alter table public.decide_sessions enable row level security;
revoke all on table public.decide_sessions from public, anon, authenticated;

-- 2. 불러오기 -------------------------------------------------------------------
create or replace function public.decide_load(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('answers', s.answers, 'updated_at', s.updated_at)
  from public.decide_sessions as s
  where s.token = p_token;
$$;

-- 3. 저장하기 (한 문항씩) -------------------------------------------------------
create or replace function public.decide_save(p_token text, p_key text, p_value jsonb)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_answers jsonb;
  v_now     timestamptz;
begin
  -- 행을 잠가 동시에 들어온 저장이 서로를 덮어쓰지 않게 합니다.
  select s.answers into v_answers
  from public.decide_sessions as s
  where s.token = p_token
  for update;

  if not found then
    raise exception 'unknown_token';
  end if;

  if p_key is null or length(p_key) > 80 or p_key !~ '^[a-z0-9._-]+$' then
    raise exception 'invalid_key';
  end if;

  if p_value is null or jsonb_typeof(p_value) = 'null' then
    v_answers := v_answers - p_key;
  else
    if octet_length(p_value::text) > 61440 then          -- 60 kB
      raise exception 'value_too_large';
    end if;

    v_answers := v_answers || jsonb_build_object(p_key, p_value);

    if (select count(*) from jsonb_object_keys(v_answers)) > 400 then
      raise exception 'too_many_keys';
    end if;

    if octet_length(v_answers::text) > 1572864 then      -- 1.5 MB
      raise exception 'answers_too_large';
    end if;
  end if;

  v_now := clock_timestamp();

  update public.decide_sessions as s
  set answers = v_answers, updated_at = v_now
  where s.token = p_token;

  return v_now;
end;
$$;

revoke all on function public.decide_load(text) from public, anon, authenticated;
revoke all on function public.decide_save(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.decide_load(text) to anon, authenticated;
grant execute on function public.decide_save(text, text, jsonb) to anon, authenticated;

-- 4. 새 링크 만들기 (SQL Editor에서만 실행) --------------------------------------
create or replace function public.decide_new_session(p_label text)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_token text;
begin
  -- 무작위 32바이트를 주소에 쓸 수 있는 43글자로 바꿉니다.
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  insert into public.decide_sessions (token, label) values (v_token, p_label);
  return v_token;
end;
$$;

revoke all on function public.decide_new_session(text) from public, anon, authenticated;

-- 5. 파일 올리기 ----------------------------------------------------------------
-- 비공개 버킷입니다. SVG는 로고 원본으로 받을 수 있어 허용합니다.
-- (SVG에는 스크립트가 들어갈 수 있으므로, 내려받은 뒤 브라우저로 바로 열지 않습니다.)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'decide-uploads',
  'decide-uploads',
  false,
  15728640,  -- 15 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
        'image/svg+xml', 'application/pdf']
)
on conflict (id) do update
set public             = excluded.public,
    file_size_limit    = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- 저장소 정책이 답변 표를 직접 읽지 않고 링크 값만 확인할 수 있게 합니다.
-- API에 공개되지 않는 별도 스키마에 두어, 화면에서 함수로 부를 수 없게 합니다.
create schema if not exists decide_private;
revoke all on schema decide_private from public;
grant usage on schema decide_private to anon, authenticated;

create or replace function decide_private.token_ok(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.decide_sessions as s where s.token = p_token);
$$;

revoke all on function decide_private.token_ok(text) from public, anon, authenticated;
grant execute on function decide_private.token_ok(text) to anon, authenticated;

-- 올리기(INSERT)만 허용합니다. 읽기·목록·수정·삭제 정책은 만들지 않습니다.
-- 경로는 <링크 값>/<파일 이름> 두 칸이고, 파일 이름은 영문·숫자·. _ - 만 씁니다.
drop policy if exists decide_uploads_insert on storage.objects;
create policy decide_uploads_insert
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'decide-uploads'
  and name ~ '^[A-Za-z0-9_-]{32,128}/[A-Za-z0-9_-][A-Za-z0-9._-]{0,159}$'
  and decide_private.token_ok(split_part(name, '/', 1))
);

-- 이전 판에서 public에 만들었던 함수가 있으면 지웁니다(정책을 바꾼 뒤에 지워야 합니다).
drop function if exists public.decide_token_ok(text);

commit;

-- 새 링크 만들기: 아래 줄의 앞 "--"를 지우고 그 줄만 실행합니다.
-- select public.decide_new_session('김협 원장님');
