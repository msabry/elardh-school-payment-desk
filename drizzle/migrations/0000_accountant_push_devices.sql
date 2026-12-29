CREATE TABLE public.accountant_push_devices (
 token text PRIMARY KEY CHECK (length(token) BETWEEN 1 AND 4096),
 user_id uuid NOT NULL,
 email text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX accountant_push_devices_user_idx ON public.accountant_push_devices(user_id);
CREATE INDEX accountant_push_devices_email_idx ON public.accountant_push_devices(email);
GRANT ALL ON public.accountant_push_devices TO service_role;
ALTER TABLE public.accountant_push_devices ENABLE ROW LEVEL SECURITY;