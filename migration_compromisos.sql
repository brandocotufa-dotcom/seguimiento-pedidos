-- Ejecutar una sola vez en Supabase SQL Editor antes de publicar la nueva interfaz.
-- Agrega los datos de colaborador líder y entregables sin borrar las fechas existentes.
begin;
alter table public.requests add column if not exists lead_name text;
alter table public.requests add column if not exists deliverables jsonb not null default '[]'::jsonb;
alter table public.requests alter column type set default 'Compromiso';
update public.requests
set deliverables = jsonb_build_array(jsonb_build_object(
  'id', gen_random_uuid()::text,
  'title', 'Entrega principal',
  'startDate', coalesce(request_date::text, created_at::date::text, due_date::text),
  'endDate', due_date::text
))
where due_date is not null
  and jsonb_typeof(deliverables) = 'array'
  and jsonb_array_length(deliverables) = 0;
comment on column public.requests.lead_name is 'Colaborador que coordina el compromiso, compartido por el equipo';
comment on column public.requests.deliverables is 'Lista de entregables con fecha de inicio y fecha de fin';
commit;
