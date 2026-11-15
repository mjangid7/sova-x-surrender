-- Local development seed data. Never applied to staging or production.
insert into core.lessons (position, title, body, published)
values
  (1, 'Understanding', 'Placeholder lesson text for local development.', true),
  (2, 'Compatibility', 'Placeholder lesson text for local development.', true),
  (3, 'Accountability', 'Draft lesson, not yet published.', false);
