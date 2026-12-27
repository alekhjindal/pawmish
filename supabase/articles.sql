-- Run once in the Supabase SQL editor to enable articles.

create table if not exists public.articles (
  id text primary key,
  title text not null,
  body text not null,
  image_url text not null,
  created_at timestamptz not null default now()
);

create index if not exists articles_created_at_idx
  on public.articles (created_at desc);

-- Only the server (service role key) touches this table directly.
alter table public.articles enable row level security;

-- Public bucket for article photos.
insert into storage.buckets (id, name, public)
values ('article-images', 'article-images', true)
on conflict (id) do nothing;
