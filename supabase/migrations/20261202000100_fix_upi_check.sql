-- The original UPI check used {2,256}; Postgres regexes cap repetition counts at 255,
-- so saving any UPI ID raised "invalid repetition count". Real UPI handles are far shorter.
alter table public.profiles drop constraint profiles_upi_id_check;
alter table public.profiles add constraint profiles_upi_id_check
  check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,64}$');
