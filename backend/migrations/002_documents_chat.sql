-- Documents, their versions, embedded chunks (pgvector), and chats.
-- Requires the pgvector extension to be installed on the server.
create extension if not exists vector;

create table documents (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users (id) on delete cascade,
  name              text not null,
  mime_type         text not null,
  -- The version answers come from. Null until the first version is ready.
  active_version_id uuid,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index documents_user_id_idx on documents (user_id, updated_at desc);

create table document_versions (
  id             uuid primary key default gen_random_uuid(),
  document_id    uuid not null references documents (id) on delete cascade,
  user_id        uuid not null references users (id) on delete cascade,
  version_number int not null,
  status         text not null default 'queued'
                 check (status in ('queued', 'parsing', 'embedding', 'ready', 'failed')),
  progress       int not null default 0 check (progress between 0 and 100),
  failure_reason text,
  size_bytes     int not null,
  page_count     int,
  -- Original bytes, kept until the version is ready so a failed one can be retried.
  file           bytea,
  created_at     timestamptz not null default now(),
  unique (document_id, version_number)
);

alter table documents
  add constraint documents_active_version_fk
  foreign key (active_version_id) references document_versions (id) on delete set null;

-- bge-small-en-v1.5 embeddings: 384 dimensions, normalised.
create table chunks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  document_id uuid not null references documents (id) on delete cascade,
  version_id  uuid not null references document_versions (id) on delete cascade,
  chunk_index int not null,
  page        int,
  content     text not null,
  embedding   vector(384) not null
);
-- Retrieval filters by owner first and scans that user's chunks exactly, so the
-- per-user filter can never make an approximate index skip relevant results.
create index chunks_user_version_idx on chunks (user_id, version_id);

create table chats (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references users (id) on delete cascade,
  title              text not null,
  scope_document_ids uuid[] not null default '{}',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index chats_user_id_idx on chats (user_id, updated_at desc);

create table messages (
  id         uuid primary key default gen_random_uuid(),
  chat_id    uuid not null references chats (id) on delete cascade,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null,
  citations  jsonb not null default '[]',
  no_answer  boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_chat_id_idx on messages (chat_id, created_at);
