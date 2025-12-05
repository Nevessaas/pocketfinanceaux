-- Remover explicitamente permissões de modificação para todos os roles (exceto service_role que bypassa RLS)
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions FROM public;

-- Garantir que authenticated só pode SELECT (já controlado por RLS)
GRANT SELECT ON public.subscriptions TO authenticated;