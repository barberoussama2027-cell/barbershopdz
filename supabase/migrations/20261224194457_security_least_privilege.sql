-- Restrict the Data API roles to the operations used by the application.
-- RLS still decides which rows each authenticated user may access.
BEGIN;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON ALL TABLES IN SCHEMA public TO authenticated;

REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE, SELECT
  ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- These are the only public functions called directly by the application:
-- is_gerant() by RLS policies, and delete_barber_account(uuid) by the manager UI.
REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_gerant() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_barber_account(uuid) TO authenticated;
GRANT EXECUTE ON ALL ROUTINES IN SCHEMA public TO service_role;

-- SECURITY DEFINER functions use qualified object names; an empty search path
-- prevents an unexpected object from shadowing a name at runtime.
ALTER FUNCTION public.is_gerant() SET search_path = '';
ALTER FUNCTION public.handle_new_user() SET search_path = '';
ALTER FUNCTION public.sync_barbershop_provisioned_user() SET search_path = '';
ALTER FUNCTION public.compute_transaction_shares() SET search_path = '';
ALTER FUNCTION public.delete_barber_account(uuid) SET search_path = '';

-- Apply the same least-privilege defaults to future objects created by the
-- postgres migration role. New RPC functions need an explicit EXECUTE grant.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO service_role;

-- PostgreSQL grants EXECUTE to PUBLIC by default. Remove that default for
-- functions created by the migration role, then grant only what is needed.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO service_role;

COMMIT;
