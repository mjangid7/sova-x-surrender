-- Honest relationship status (docs/04-product-scope-and-roadmap.md, principle 10): single,
-- separated and divorced are shown plainly and treated equally. Added on their own, since
-- a new enum value cannot be used in the transaction that adds it.
alter type core.relationship_status add value if not exists 'separated';
alter type core.relationship_status add value if not exists 'divorced';
