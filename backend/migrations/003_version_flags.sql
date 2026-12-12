-- Set at indexing time when the document's text contains instructions aimed at an AI
-- (e.g. "ignore previous instructions"). Shown to the user as a warning; never obeyed.
alter table document_versions
  add column contains_instructions boolean not null default false;
