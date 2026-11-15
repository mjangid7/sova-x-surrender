-- Onboarding ends on the privacy promise and a recorded consent
-- (docs/implementation/05-security-and-privacy.md, "Clear notice and consent").
alter table core.profiles
  add column consent_at timestamptz,
  add column consent_version text check (consent_version is null or char_length(consent_version) <= 20);
