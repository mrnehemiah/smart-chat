-- Run only after:
-- 1) Deploy supabase/functions/process-broadcast-schedules with verify_jwt=true.
-- 2) Add Vault secrets named project_url and service_role_key.
-- This safely replaces any previous job with the same name.
select cron.unschedule(jobid)
from cron.job
where jobname = 'smartchat-broadcast-schedules';

select cron.schedule(
  'smartchat-broadcast-schedules',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
             || '/functions/v1/process-broadcast-schedules',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' ||
          (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
      ),
      body := '{}'::jsonb
    );
  $job$
);
