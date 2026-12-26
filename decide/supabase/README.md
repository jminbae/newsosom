# 결정 앱 데이터베이스

`schema.sql`은 답변을 저장하는 표, 불러오기·저장 함수, 파일을 받는 비공개 버킷 `decide-uploads`를 만듭니다. 화면에서는 링크 값(토큰)을 아는 사람만 그 링크의 답변을 읽고 쓸 수 있습니다. 올린 파일은 화면에서 다시 읽거나 지울 수 없습니다.

## 처음 한 번

1. 비어 있는 새 Supabase 프로젝트를 만듭니다.
2. SQL Editor에 `schema.sql` 전체를 붙여 넣고 실행합니다.
3. Authentication의 Sign In / Providers에서 `Allow new users to sign up`을 끕니다. 켜 두면 publishable 키를 본 누구나 계정을 만들 수 있습니다. 이 앱은 계정을 쓰지 않습니다.
4. `decide/config.js`에 프로젝트 URL과 publishable 키(`sb_publishable_...`)를 적습니다.

secret 키(`sb_secret_...`)와 `service_role` 키는 `config.js`를 비롯한 어떤 파일에도 적지 않습니다. 이 앱에는 필요하지 않습니다.

## 새 링크 만들기

SQL Editor에서 실행합니다.

```sql
select public.decide_new_session('김협 원장님');
```

나온 값을 주소 뒤에 붙입니다: `https://jminbae.github.io/newsosom/decide/?k=<값>`

이 값이 비밀번호 역할을 합니다. 저장소, 문서, 화면 캡처에 남기지 않고 원장님께만 보냅니다.

## 답변 읽기

```sql
select label, updated_at, jsonb_pretty(answers)
from public.decide_sessions
order by updated_at desc;
```

## 올린 파일 내려받기

Supabase 대시보드의 Storage에서 `decide-uploads` 버킷을 열고, 링크 값과 이름이 같은 폴더에서 내려받습니다. 원래 파일 이름은 답변의 `files[].name`에 있고, 저장된 경로는 `files[].path`에 있습니다. SVG 파일은 브라우저로 바로 열지 않습니다.

## 링크가 새어 나갔을 때

답변은 그대로 두고 링크 값만 바꿉니다. 옛 링크는 바로 쓸 수 없게 됩니다. 이미 올린 파일은 옛 값 폴더에 남습니다.

```sql
update public.decide_sessions
set token = rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=')
where label = '김협 원장님'
returning token;
```

## 알아둘 한계

- publishable 키는 누구나 볼 수 있습니다. 답변을 지키는 것은 43글자의 링크 값이며, 이 값은 추측으로 맞힐 수 없습니다.
- 화면은 파일을 덮어쓰지 않고 매번 새 이름으로 올립니다. `x-upsert: true`로 올리면 읽기·수정 정책이 없어 거절됩니다.
- 화면에서 「빼기」를 누른 파일은 답변 목록에서만 빠지고 저장소에는 남습니다.
- 링크 값은 주소(`?k=`)에 들어가므로 방문 기록에 남습니다. 답과 링크 값은 같은 주소(`jminbae.github.io`)의 다른 화면이 읽을 수 있는 브라우저 저장 공간에도 남습니다.
- Supabase 기본 제한 말고 따로 둔 요청 횟수 제한은 없습니다.
- 링크를 가진 사람은 파일을 개수 제한 없이 올릴 수 있습니다(파일 하나는 15 MB까지). 링크가 새면 저장 공간이 찰 수 있습니다.
- 지난 답변의 이력은 남지 않고 마지막 값만 남습니다.
- 결정이 끝나면 프로젝트를 일시 중지하거나 지우는 것이 가장 확실합니다.
