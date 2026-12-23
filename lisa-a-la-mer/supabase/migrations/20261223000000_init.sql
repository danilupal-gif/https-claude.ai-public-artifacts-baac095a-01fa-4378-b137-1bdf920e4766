-- LISA À LA MER: schema, access control and business rules.
--
-- Who can touch what
--   anon            nothing. Every table is RLS-protected with no anon policy.
--   authenticated   only users listed in public.hosts (Lisa and the organizer).
--   service_role    the Next.js server, on behalf of a guest whose signed
--                   invitation cookie it has already verified.

-- ───────────────────────── tables ─────────────────────────

create table public.hosts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role text not null default 'organizer' check (role in ('honoree', 'organizer')),
  created_at timestamptz not null default now()
);

create table public.event (
  id int primary key default 1 check (id = 1),
  event_date date,
  arrival_time time,
  departure_time time,
  return_time time,
  timezone text not null default 'America/New_York',
  rsvp_deadline date,
  date_confirmed boolean not null default false,
  published boolean not null default false,
  passenger_limit int not null default 13 check (passenger_limit between 1 and 200),
  reserved_spots int not null default 1 check (reserved_spots >= 0),
  auto_approve boolean not null default false,
  address_line1 text,
  address_line2 text,
  latitude double precision,
  longitude double precision,
  marine_zones text not null default 'AMZ630,AMZ651',
  parking text,
  slip text,
  yacht_name text,
  captain_name text,
  yacht_features text[] not null default '{}',
  dress_code text,
  announcement text,
  weather_note text,
  dining_note text default 'We’ll dock at a restaurant along the way and sit down to a meal together. Order exactly what you’re craving; each guest will take care of their own.',
  drinks_note text default 'The bar is yours to curate. It’s BYOB, so bring the bottle you love and we’ll raise a glass to Lisa out on the water.',
  itinerary_extra jsonb not null default '[]',
  contact_name text,
  contact_phone text,
  contact_email text,
  zelle_name text,
  zelle_id text,
  cashtag text check (cashtag ~ '^[A-Za-z][A-Za-z0-9_-]{0,19}$'),
  registry_url text check (registry_url ~ '^https://'),
  wishlist_url text check (wishlist_url ~ '^https://'),
  playlist_url text check (playlist_url ~ '^https://'),
  gallery_mode text not null default 'auto' check (gallery_mode in ('auto', 'open', 'closed')),
  updated_at timestamptz not null default now(),
  check (reserved_spots <= passenger_limit),
  check (not published or (date_confirmed and event_date is not null and arrival_time is not null
    and departure_time is not null and return_time is not null and rsvp_deadline is not null
    and address_line1 is not null))
);
insert into public.event (id) values (1);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  email text check (length(email) <= 254),
  phone text check (length(phone) <= 40),
  invite_code text not null unique,
  rsvp_status text not null default 'pending'
    check (rsvp_status in ('pending', 'requested', 'confirmed', 'waitlisted', 'declined', 'not_approved')),
  rsvp_name text check (length(rsvp_name) <= 120),
  dietary text check (length(dietary) <= 1000),
  responded_at timestamptz,
  waitlisted_at timestamptz,
  approved_at timestamptz,
  confirmation_no text unique,
  pass_token uuid not null default gen_random_uuid() unique,
  pass_saved_at timestamptz,
  checked_in_at timestamptz,
  opened_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index guests_email_unique on public.guests (lower(email)) where email is not null;

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid references public.guests (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  from_rsvp boolean not null default false,
  status text not null default 'new' check (status in ('new', 'approved', 'passed')),
  created_at timestamptz not null default now()
);
create unique index songs_one_per_rsvp on public.songs (guest_id) where from_rsvp;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid references public.guests (id) on delete set null,
  author_name text not null check (length(author_name) <= 120),
  kind text not null check (kind in ('wish', 'memory', 'compliment', 'private')),
  body text not null check (length(btrim(body)) between 1 and 4000),
  media_id uuid,
  from_rsvp boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index messages_one_per_rsvp on public.messages (guest_id) where from_rsvp;

create table public.media (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid references public.guests (id) on delete set null,
  author_name text not null,
  purpose text not null check (purpose in ('gallery', 'letter')),
  path text not null unique,
  mime text not null,
  caption text check (length(caption) <= 300),
  -- uploading: signed URL issued, file not verified yet
  status text not null default 'uploading' check (status in ('uploading', 'review', 'approved', 'hidden')),
  created_at timestamptz not null default now()
);
create index media_status on public.media (purpose, status, created_at);
alter table public.messages add foreign key (media_id) references public.media (id) on delete set null;

-- Host-managed pictures: Lisa's portrait, the reserved yacht, style looks, Zelle QR.
create table public.site_media (
  slot text primary key check (slot in ('hero', 'yacht', 'style_1', 'style_2', 'style_3', 'style_4', 'style_5', 'style_6', 'style_7', 'zelle_qr', 'music')),
  path text not null,
  mime text not null,
  updated_at timestamptz not null default now()
);

create table public.faqs (
  key text primary key,
  sort int not null,
  question text not null,
  answer text -- null = unconfirmed, never shown to guests
);

create table public.reminders (
  kind text primary key check (kind in ('rsvp_soon', 'rsvp_day', 'week_before', 'day_before', 'event_morning')),
  subject text not null,
  body text not null,
  armed boolean not null default false, -- nothing sends until a host arms it
  armed_at timestamptz,
  completed_at timestamptz
);

create table public.reminder_deliveries (
  kind text not null references public.reminders (kind) on delete cascade,
  guest_id uuid not null references public.guests (id) on delete cascade,
  channel text not null check (channel in ('email', 'sms')),
  sent_at timestamptz not null default now(),
  primary key (kind, guest_id, channel)
);

create table public.activity (
  id bigint generated always as identity primary key,
  guest_id uuid references public.guests (id) on delete set null,
  summary text not null,
  created_at timestamptz not null default now()
);

create table public.code_attempts (
  ip_hash text not null,
  attempted_at timestamptz not null default now()
);
create index code_attempts_recent on public.code_attempts (ip_hash, attempted_at);

-- ───────────────────────── helpers ─────────────────────────

create function public.is_host() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.hosts where user_id = (select auth.uid()));
$$;

-- No 0/O/1/I/L, so codes survive being read aloud.
create function public.random_code(len int) returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  out text := '';
  b int;
begin
  while length(out) < len loop
    bytes := extensions.gen_random_bytes(32);
    for i in 0..31 loop
      b := get_byte(bytes, i);
      if b < 248 and length(out) < len then -- 248 = 31 * 8, avoids modulo bias
        out := out || substr(alphabet, (b % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  return out;
end $$;

alter table public.guests alter column invite_code set default public.random_code(10);

create function public.rsvp_closes_at(e public.event) returns timestamptz
language sql stable set search_path = '' as $$
  select (e.rsvp_deadline + 1)::timestamp at time zone e.timezone;
$$;

-- ───────────────────────── capacity ─────────────────────────
-- "requested" holds a seat too, so approving everyone who asked can never
-- overfill the boat. The event row lock serializes simultaneous RSVPs.

create function public.enforce_capacity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  e public.event;
  held int;
begin
  if new.rsvp_status in ('requested', 'confirmed')
     and (tg_op = 'INSERT' or old.rsvp_status not in ('requested', 'confirmed')) then
    select * into e from public.event where id = 1 for update;
    select count(*) into held from public.guests
      where rsvp_status in ('requested', 'confirmed') and id <> new.id;
    if held + e.reserved_spots + 1 > e.passenger_limit then
      raise exception 'CAPACITY_FULL' using errcode = 'P0001',
        hint = 'The captain-approved passenger limit has been reached.';
    end if;
  end if;

  if new.rsvp_status = 'confirmed' then
    new.approved_at := coalesce(new.approved_at, now());
    new.confirmation_no := coalesce(new.confirmation_no, 'LALM-' || public.random_code(5));
  else
    new.approved_at := null;
    new.confirmation_no := null;
    new.checked_in_at := null;
    new.pass_saved_at := null;
  end if;

  if new.rsvp_status = 'waitlisted' then
    new.waitlisted_at := coalesce(new.waitlisted_at, now());
  else
    new.waitlisted_at := null;
  end if;
  return new;
end $$;

create trigger guests_capacity before insert or update on public.guests
  for each row execute function public.enforce_capacity();

create function public.enforce_limit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare held int;
begin
  new.updated_at := now();
  if new.passenger_limit is distinct from old.passenger_limit
     or new.reserved_spots is distinct from old.reserved_spots then
    select count(*) into held from public.guests where rsvp_status in ('requested', 'confirmed');
    if held + new.reserved_spots > new.passenger_limit then
      raise exception 'LIMIT_BELOW_HELD' using errcode = 'P0001',
        hint = format('%s seats are already held.', held + new.reserved_spots);
    end if;
  end if;
  return new;
end $$;

create trigger event_limit before update on public.event
  for each row execute function public.enforce_limit_change();

-- ───────────────────────── guest operations (server only) ─────────────────────────

-- Exchange an invitation code for a guest. 10 misses per 15 minutes per address.
create function public.redeem_code(p_code text, p_ip_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  g uuid;
  misses int;
begin
  delete from public.code_attempts where attempted_at < now() - interval '1 day';
  select count(*) into misses from public.code_attempts
    where ip_hash = p_ip_hash and attempted_at > now() - interval '15 minutes';
  if misses >= 10 then
    raise exception 'TOO_MANY_ATTEMPTS' using errcode = 'P0001';
  end if;
  update public.guests set opened_at = coalesce(opened_at, now())
    where invite_code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'))
    returning id into g;
  if g is null then
    insert into public.code_attempts (ip_hash) values (p_ip_hash);
  end if;
  return g;
end $$;

create function public.submit_rsvp(
  p_guest uuid, p_attending boolean, p_name text, p_email text, p_phone text,
  p_dietary text, p_song text, p_message text
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  e public.event;
  g public.guests;
  held int;
  waiting int;
  next_status text;
begin
  -- Lock the event first everywhere, so guests queue instead of deadlocking.
  select * into e from public.event where id = 1 for update;
  if not e.published then raise exception 'NOT_PUBLISHED' using errcode = 'P0001'; end if;
  if now() >= public.rsvp_closes_at(e) then raise exception 'RSVP_CLOSED' using errcode = 'P0001'; end if;

  select * into g from public.guests where id = p_guest for update;
  if not found then raise exception 'NO_GUEST' using errcode = 'P0001'; end if;
  if g.rsvp_status = 'not_approved' then raise exception 'CONTACT_HOST' using errcode = 'P0001'; end if;

  if not p_attending then
    next_status := 'declined';
  elsif g.rsvp_status in ('requested', 'confirmed', 'waitlisted') then
    next_status := g.rsvp_status; -- editing details keeps your place
  else
    select count(*) filter (where rsvp_status in ('requested', 'confirmed')),
           count(*) filter (where rsvp_status = 'waitlisted')
      into held, waiting from public.guests where id <> p_guest;
    -- Anyone already waiting has first claim on an open seat.
    if e.passenger_limit - e.reserved_spots - held > waiting then
      next_status := case when e.auto_approve then 'confirmed' else 'requested' end;
    else
      next_status := 'waitlisted';
    end if;
  end if;

  update public.guests set
    rsvp_status = next_status,
    rsvp_name = btrim(p_name),
    email = nullif(lower(btrim(p_email)), ''),
    phone = nullif(btrim(p_phone), ''),
    dietary = nullif(btrim(p_dietary), ''),
    responded_at = now()
  where id = p_guest;

  if nullif(btrim(p_song), '') is null then
    delete from public.songs where guest_id = p_guest and from_rsvp;
  else
    insert into public.songs (guest_id, title, from_rsvp) values (p_guest, btrim(p_song), true)
    on conflict (guest_id) where from_rsvp do update
      set title = excluded.title,
          status = case when public.songs.title = excluded.title then public.songs.status else 'new' end;
  end if;

  if nullif(btrim(p_message), '') is null then
    delete from public.messages where guest_id = p_guest and from_rsvp;
  else
    insert into public.messages (guest_id, author_name, kind, body, from_rsvp)
      values (p_guest, btrim(p_name), 'wish', btrim(p_message), true)
    on conflict (guest_id) where from_rsvp do update
      set body = excluded.body, author_name = excluded.author_name;
  end if;

  if next_status is distinct from g.rsvp_status then
    insert into public.activity (guest_id, summary) values (p_guest, btrim(p_name) || case next_status
      when 'requested' then ' would love to come and is waiting for your approval'
      when 'confirmed' then ' is confirmed'
      when 'waitlisted' then ' joined the waitlist'
      else ' can’t make it' end);
  end if;
  return next_status;
end $$;

-- ───────────────────────── access control ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['hosts','event','guests','songs','messages','media','site_media','faqs',
                           'reminders','reminder_deliveries','activity','code_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if t not in ('hosts', 'code_attempts') then
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy host_all on public.%I for all to authenticated
                      using ((select public.is_host())) with check ((select public.is_host()))', t);
    end if;
  end loop;
end $$;
-- Hosts can see who the hosts are; only the service role can add one.
grant select on public.hosts to authenticated;
create policy host_read on public.hosts for select to authenticated using ((select public.is_host()));

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_host() to authenticated;
grant execute on function public.random_code(int) to authenticated;
grant execute on all functions in schema public to service_role;

-- Everything uploaded is private: no storage policies means no direct access.
-- The server hands out short-lived signed URLs after checking the session.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private', 'private', false, 52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','audio/mpeg','audio/mp4'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ───────────────────────── starting content ─────────────────────────

insert into public.faqs (key, sort, question, answer) values
  ('arrive', 1, 'What time should I arrive?', '{arrival} SHARP, at the dock. That is thirty minutes before we leave, and it is the time that matters.'),
  ('late', 2, 'What happens if I’m late?', 'The yacht departs at {departure} and will not wait. Late guests can’t be accommodated, so please be at the dock by {arrival}.'),
  ('where', 3, 'Where do we meet?', 'At the dock: {address}. Give yourself extra time for traffic, parking and finding us.'),
  ('park', 4, 'Where should I park?', null),
  ('wear', 5, 'What should I wear?', null),
  ('shoes', 6, 'What shoes are appropriate?', null),
  ('plus_one', 7, 'Can I bring a guest?', 'Space on board is limited, so your invitation is for you alone. Plus-ones need to be approved by the host.'),
  ('food', 8, 'Will food and drinks be provided?', 'We’ll dock at a restaurant during the voyage to eat together. Order whatever you like, with each guest looking after their own meal. Drinks on board are BYOB.'),
  ('byob', 9, 'Can I bring my own drinks?', 'Please do. The yacht is BYOB, so bring your favorite bottle and enough to enjoy for the afternoon.'),
  ('weather', 10, 'What happens if the weather changes?', 'The captain decides whether conditions are safe for boating. Check the forecast on this page as the day gets closer.'),
  ('seasick', 11, 'What if I get seasick?', null),
  ('gift', 12, 'Can I bring a birthday gift?', 'Your presence is the greatest gift. If you’d like to do a little extra, see “Spoil the Birthday Girl.” It is entirely optional.'),
  ('contact', 13, 'Who should I contact with questions?', null);

insert into public.reminders (kind, subject, body) values
  ('rsvp_soon', 'Lisa is saving you a spot', 'Hi {name}, there’s still time to RSVP for Lisa à la Mer. Kindly reply by {deadline}: {link}'),
  ('rsvp_day', 'Last call to RSVP', 'Hi {name}, today is the last day to RSVP for Lisa à la Mer. Are you coming aboard? {link}'),
  ('week_before', 'One week until we set sail', 'Hi {name}, one week to go! Be at the dock on {date} by {arrival} SHARP. We leave at {departure}. Your boarding pass: {link}'),
  ('day_before', 'Tomorrow, we sail', 'Hi {name}, tomorrow’s the day. Dock by {arrival} SHARP at {address}. The yacht leaves at {departure} and waits for no one. It’s BYOB, so bring your favorite bottle. We’ll dock at a restaurant to eat, each guest taking care of their own meal. {link}'),
  ('event_morning', 'Today. {arrival} sharp.', 'Good morning {name}! Be at the dock by {arrival} SHARP: {address}. We leave at {departure}. Boarding pass: {link}');
