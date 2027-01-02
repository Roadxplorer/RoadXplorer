-- Reiscode-herstel via geverifieerd e-mailadres (alleen hashes, geen platte e-mailopslag)
alter table trips add column recovery_email_hash text;
alter table trips add column recovery_email_verified_at text;
alter table trips add column recovery_verify_token_hash text;
alter table trips add column recovery_verify_expires_at text;
alter table trips add column recovery_token_hash text;
alter table trips add column recovery_token_expires_at text;

create index if not exists idx_trips_recovery_email_hash on trips(recovery_email_hash);

-- Legacy onbevestigde owner-emailopslag verwijderen.
drop table if exists trip_owner_emails;

update trips
set plan_data = json_remove(plan_data, '$._reiscodeOwnerEmails')
where json_valid(plan_data)
  and json_extract(plan_data, '$._reiscodeOwnerEmails') is not null;
