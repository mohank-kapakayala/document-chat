-- Users and server-side sessions.
-- Requires Postgres 13+ (gen_random_uuid is built in).

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  name          text not null,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- Emails are compared case-insensitively.
create unique index users_email_lower_key on users (lower(email));

-- Only a SHA-256 hash of the session token is stored, so a database leak
-- does not hand out live sessions.
create table sessions (
  token_hash bytea primary key,
  user_id    uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index sessions_user_id_idx on sessions (user_id);
create index sessions_expires_at_idx on sessions (expires_at);
