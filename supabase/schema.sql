-- ตารางข้อมูลของแอปวางแผนเที่ยว (รันครั้งเดียวใน Supabase > SQL Editor)
-- ทุกทริปมี "รหัสทริป" (trip_key) ยาว 24 ตัวอักษร ซึ่งอยู่ในลิงก์ที่แชร์ให้เพื่อน (#t=...)
-- เว็บส่งรหัสนี้มาใน header ชื่อ x-trip-key แล้ว RLS ด้านล่างจะยอมให้อ่าน/เขียนเฉพาะแถวของทริปนั้น
-- คนที่ไม่มีลิงก์จึงไม่เห็นข้อมูลทริปของเรา แม้ anon key จะอยู่ในหน้าเว็บสาธารณะก็ตาม

create table if not exists public.trip_docs (
  trip_key   text        not null,
  kind       text        not null,
  id         text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_by text,
  updated_at timestamptz not null default now(),
  primary key (trip_key, kind, id),
  constraint trip_key_long_enough check (char_length(trip_key) >= 16)
);

-- ขนาดข้อมูลต่อแถว: รูปที่อัปโหลด (kind = 'img') ไม่เกินราว 1.5 MB ข้อมูลอื่นไม่เกิน 20 KB
-- ถ้าเคยรัน schema รุ่นก่อนแล้ว คำสั่งชุดนี้จะปรับเงื่อนไขให้เอง รันซ้ำได้
alter table public.trip_docs drop constraint if exists data_not_huge;
alter table public.trip_docs add constraint data_not_huge
  check (pg_column_size(data) < case when kind = 'img' then 1500000 else 20000 end);

alter table public.trip_docs enable row level security;

drop policy if exists "trip members by link" on public.trip_docs;
create policy "trip members by link" on public.trip_docs
  for all
  to anon, authenticated
  using (
    trip_key = coalesce(current_setting('request.headers', true)::json ->> 'x-trip-key', '')
  )
  with check (
    trip_key = coalesce(current_setting('request.headers', true)::json ->> 'x-trip-key', '')
  );

grant select, insert, update, delete on public.trip_docs to anon, authenticated;
