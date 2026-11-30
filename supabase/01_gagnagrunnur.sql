-- Húsverkaleikurinn: gagnagrunnur (keyrist einu sinni í Supabase SQL Editor)
-- Allur aðgangur fer í gegnum föll (RPC) sem athuga hver er innskráður.
-- Töflurnar sjálfar eru læstar (RLS án reglna), svo enginn les þær eða breytir beint.

create extension if not exists pgcrypto with schema extensions;

-- ===== Töflur =====
create table members(
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 30),
  role text not null check (role in ('parent','child')),
  color text not null default '#2f6fed',
  pw_hash text,
  created_at timestamptz not null default now()
);

create table sessions(
  token uuid primary key default gen_random_uuid(),
  member_id uuid not null references members on delete cascade,
  created_at timestamptz not null default now()
);

create table chores(
  id bigint generated always as identity primary key,
  title text not null check (length(title) between 1 and 80),
  tier smallint not null check (tier between 1 and 4),          -- 1=Þrif 40, 2=Mikilvægt 30, 3=Venjulegt 20, 4=Smáverk 10
  freq text not null check (freq in ('day','week','month')),    -- dagsverk / vikuverk / mánaðarverk
  due_date date not null,                                       -- dagur; mánudagur vikunnar; 1. dagur mánaðar
  assignee uuid not null references members on delete cascade,
  partner uuid references members on delete set null,
  status text not null default 'todo' check (status in ('todo','offered','pending','done','missed')),
  created_by uuid references members on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  reviewed_by uuid references members on delete set null
);
create index on chores(due_date);

create table ledger(
  id bigint generated always as identity primary key,
  member_id uuid not null references members on delete cascade,
  chore_id bigint references chores on delete set null,
  amount int not null,
  reason text not null,
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create index on ledger(day);

create table shop_items(
  id bigint generated always as identity primary key,
  title text not null check (length(title) between 1 and 80),
  created_by uuid references members on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table prize_claims(
  week_start date primary key,
  member_id uuid not null references members on delete cascade,
  item_id bigint references shop_items on delete set null,
  item_title text not null,
  claimed_at timestamptz not null default now()
);

alter table members enable row level security;
alter table sessions enable row level security;
alter table chores enable row level security;
alter table ledger enable row level security;
alter table shop_items enable row level security;
alter table prize_claims enable row level security;
revoke all on members, sessions, chores, ledger, shop_items, prize_claims from anon, authenticated;

-- ===== Heimilisfólk =====
insert into members(name, role, color) values
  ('Daníel','parent','#2f6fed'),
  ('Bogi','parent','#d6457a'),
  ('Hlín','parent','#e07b12'),
  ('Bragi','child','#7c4ddb'),
  ('Sóley','child','#12957a');

-- ===== Innri hjálparföll (ekki aðgengileg utan frá) =====
create function tier_points(t smallint) returns int language sql immutable
as $$ select (array[40,30,20,10])[t] $$;

create function _me(p_token uuid) returns members
language plpgsql security definer set search_path = public as $$
declare m members;
begin
  select mb.* into m from sessions s join members mb on mb.id = s.member_id where s.token = p_token;
  if m.id is null then raise exception 'Ekki innskráð' using errcode = '28000'; end if;
  return m;
end $$;

create function _parent(p_token uuid) returns members
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  if m.role <> 'parent' then raise exception 'Aðeins foreldrar mega þetta'; end if;
  return m;
end $$;

create function _award(c chores) returns void
language plpgsql security definer set search_path = public as $$
declare pts int := tier_points(c.tier);
begin
  if c.partner is null then
    insert into ledger(member_id, chore_id, amount, reason) values (c.assignee, c.id, pts, c.title);
  else
    insert into ledger(member_id, chore_id, amount, reason) values
      (c.assignee, c.id, pts/2, c.title || ' (saman)'),
      (c.partner,  c.id, pts/2, c.title || ' (saman)');
  end if;
end $$;

-- Foreldrar fá mínus (helming stiganna) fyrir dagsverk sem kláraðist ekki innan dagsins
create function _apply_penalties() returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  for c in
    select ch.* from chores ch join members m on m.id = ch.assignee
    where ch.freq = 'day' and ch.due_date < current_date
      and ch.status in ('todo','offered') and m.role = 'parent'
    for update of ch
  loop
    update chores set status = 'missed' where id = c.id;
    insert into ledger(member_id, chore_id, amount, reason, day)
      values (c.assignee, c.id, -(tier_points(c.tier)/2), 'Ekki klárað: ' || c.title, c.due_date);
  end loop;
end $$;

revoke execute on function _me(uuid), _parent(uuid), _award(chores), _apply_penalties() from public, anon, authenticated;

-- ===== Innskráning =====
create function members_public() returns json
language sql security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id',id,'name',name,'role',role,'color',color,'has_password',pw_hash is not null) order by created_at),'[]')
  from members
$$;

-- Fyrsta innskráning velur aðgangsorðið, eftir það er það athugað
create function login(p_member uuid, p_password text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare h text; t uuid;
begin
  if length(coalesce(p_password,'')) < 4 then raise exception 'Aðgangsorð þarf að vera minnst 4 stafir'; end if;
  select pw_hash into h from members where id = p_member;
  if not found then raise exception 'Notandi finnst ekki'; end if;
  if h is null then
    update members set pw_hash = crypt(p_password, gen_salt('bf')) where id = p_member;
  elsif h <> crypt(p_password, h) then
    perform pg_sleep(1);
    raise exception 'Rangt aðgangsorð';
  end if;
  insert into sessions(member_id) values (p_member) returning token into t;
  return t;
end $$;

create function logout(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from sessions where token = p_token $$;

create function change_password(p_token uuid, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare m members := _me(p_token);
begin
  if length(coalesce(p_password,'')) < 4 then raise exception 'Aðgangsorð þarf að vera minnst 4 stafir'; end if;
  update members set pw_hash = crypt(p_password, gen_salt('bf')) where id = m.id;
end $$;

-- ===== Öll gögn appsins í einu kalli =====
create function get_state(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  perform _apply_penalties();
  return json_build_object(
    'me', m.id,
    'today', current_date,
    'members', (select coalesce(json_agg(json_build_object('id',id,'name',name,'role',role,'color',color,'has_password',pw_hash is not null) order by created_at),'[]') from members),
    'chores', (select coalesce(json_agg(c order by c.due_date, c.id),'[]') from chores c
               where c.due_date >= date_trunc('month', current_date) - interval '1 month'),
    'ledger', (select coalesce(json_agg(json_build_object('member_id',member_id,'amount',amount,'day',day,'reason',reason) order by day),'[]') from ledger
               where day >= date_trunc('month', current_date) - interval '2 months'),
    'xp', (select coalesce(json_object_agg(member_id, s),'{}') from (select member_id, sum(amount) s from ledger group by member_id) x),
    'shop', (select coalesce(json_agg(json_build_object('id',id,'title',title) order by id),'[]') from shop_items where active),
    'claims', (select coalesce(json_agg(pc order by pc.week_start desc),'[]') from (select * from prize_claims order by week_start desc limit 30) pc)
  );
end $$;

-- ===== Verk =====
create function add_chore(p_token uuid, p_title text, p_tier smallint, p_freq text, p_due date, p_assignee uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token); d date := p_due; new_id bigint;
begin
  if p_freq = 'week' then d := date_trunc('week', p_due)::date;
  elsif p_freq = 'month' then d := date_trunc('month', p_due)::date; end if;
  insert into chores(title, tier, freq, due_date, assignee, created_by)
    values (trim(p_title), p_tier, p_freq, d, p_assignee, m.id) returning id into new_id;
  return new_id;
end $$;

create function delete_chore(p_token uuid, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token);
begin
  delete from chores where id = p_id;
end $$;

-- Lokið: börn fara í samþykkt hjá foreldri, fullorðnir fá stigin strax
create function complete_chore(p_token uuid, p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token); c chores;
begin
  select * into c from chores where id = p_id for update;
  if c.id is null then raise exception 'Verk finnst ekki'; end if;
  if m.id <> c.assignee and m.id is distinct from c.partner then raise exception 'Þetta er ekki þitt verk'; end if;
  if c.status not in ('todo','offered') then raise exception 'Verkið er ekki opið'; end if;
  if m.role = 'child' then
    update chores set status = 'pending', done_at = now() where id = p_id;
    return 'pending';
  end if;
  perform _award(c);
  update chores set status = 'done', done_at = now() where id = p_id;
  return 'done';
end $$;

-- Foreldri velur Klárað eða Óklárað
create or replace function review_chore(p_token uuid, p_id bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token); c chores;
begin
  select * into c from chores where id = p_id for update;
  if c.id is null or c.status <> 'pending' then raise exception 'Verkið bíður ekki samþykkis'; end if;
  if p_ok then
    perform _award(c);
    update chores set status = 'done', reviewed_by = m.id where id = p_id;
  else
    -- Óklárað: barnið fær mínus upp á hálf stig verksins og verkinu er lokað
    update chores set status = 'missed', reviewed_by = m.id where id = p_id;
    insert into ledger(member_id, chore_id, amount, reason) values (c.assignee, c.id, -(tier_points(c.tier)/2), 'Óklárað: ' || c.title);
  end if;
end $$;

create function offer_chore(p_token uuid, p_id bigint, p_offer boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  update chores set status = case when p_offer then 'offered' else 'todo' end
    where id = p_id and assignee = m.id and status in ('todo','offered');
  if not found then raise exception 'Ekki hægt að bjóða þetta verk fram'; end if;
end $$;

-- Sá sem tekur vaktina fær stigin
create function take_chore(p_token uuid, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  update chores set assignee = m.id, status = 'todo',
         partner = case when partner = m.id then null else partner end
    where id = p_id and status = 'offered' and assignee <> m.id;
  if not found then raise exception 'Vaktin er ekki lengur í boði'; end if;
end $$;

-- Liðsvinna: stigum skipt 50/50
create function set_partner(p_token uuid, p_id bigint, p_partner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  update chores set partner = p_partner
    where id = p_id and assignee = m.id and status = 'todo' and (p_partner is null or p_partner <> m.id);
  if not found then raise exception 'Ekki hægt að bæta við liðsfélaga'; end if;
end $$;

-- ===== Búðin =====
create function add_shop_item(p_token uuid, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token);
begin
  insert into shop_items(title, created_by) values (trim(p_title), m.id);
end $$;

create function remove_shop_item(p_token uuid, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token);
begin
  update shop_items set active = false where id = p_id;
end $$;

-- Sigurvegari síðustu viku velur einn hlut
create function claim_prize(p_token uuid, p_item bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _me(p_token); lw date := (date_trunc('week', current_date) - interval '7 days')::date;
        winner uuid; t text;
begin
  select member_id into winner from ledger where day between lw and lw + 6
    group by member_id having sum(amount) > 0 order by sum(amount) desc limit 1;
  if winner is distinct from m.id then raise exception 'Aðeins sigurvegari síðustu viku má velja'; end if;
  if exists (select 1 from prize_claims where week_start = lw) then raise exception 'Búið að velja fyrir þessa viku'; end if;
  select title into t from shop_items where id = p_item and active;
  if t is null then raise exception 'Hlutur finnst ekki'; end if;
  insert into prize_claims(week_start, member_id, item_id, item_title) values (lw, m.id, p_item, t);
end $$;

-- ===== Stillingar foreldra =====
create function set_role(p_token uuid, p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token);
begin
  if p_role not in ('parent','child') then raise exception 'Ógilt hlutverk'; end if;
  update members set role = p_role where id = p_member;
  if not exists (select 1 from members where role = 'parent') then raise exception 'Það verður að vera minnst eitt foreldri'; end if;
end $$;

create function reset_password(p_token uuid, p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token);
begin
  update members set pw_hash = null where id = p_member;
  delete from sessions where member_id = p_member;
end $$;

create function add_member(p_token uuid, p_name text, p_role text, p_color text) returns void
language plpgsql security definer set search_path = public as $$
declare m members := _parent(p_token);
begin
  insert into members(name, role, color) values (trim(p_name), p_role, coalesce(p_color,'#2f6fed'));
end $$;

grant execute on function members_public(), login(uuid,text), logout(uuid), change_password(uuid,text), get_state(uuid),
  add_chore(uuid,text,smallint,text,date,uuid), delete_chore(uuid,bigint), complete_chore(uuid,bigint),
  review_chore(uuid,bigint,boolean), offer_chore(uuid,bigint,boolean), take_chore(uuid,bigint),
  set_partner(uuid,bigint,uuid), add_shop_item(uuid,text), remove_shop_item(uuid,bigint), claim_prize(uuid,bigint),
  set_role(uuid,uuid,text), reset_password(uuid,uuid), add_member(uuid,text,text,text)
  to anon, authenticated;
