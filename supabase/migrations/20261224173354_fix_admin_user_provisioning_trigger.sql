-- GoTrue inserts auth.users before applying app_metadata for auth.admin.createUser().
-- Keep new profiles inactive with a safe role until trusted server metadata arrives.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_station TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Coiffeur'
  );
  v_station := NULLIF(TRIM(NEW.raw_user_meta_data->>'station_name'), '');

  INSERT INTO public.profiles (id, full_name, email, role, commission_rate, station_name, is_active)
  VALUES (NEW.id, v_full_name, NEW.email, 'coiffeur', 50.00, v_station, false)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_barbershop_provisioned_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_commission_text TEXT;
  v_commission NUMERIC(5,2) := 50.00;
BEGIN
  IF COALESCE(NEW.raw_app_meta_data->>'barbershop_provisioned', 'false') <> 'true'
     OR COALESCE(NEW.raw_app_meta_data->>'role', '') <> 'coiffeur' THEN
    RETURN NEW;
  END IF;

  v_commission_text := NEW.raw_app_meta_data->>'commission_rate';
  IF v_commission_text ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' THEN
    v_commission := v_commission_text::NUMERIC(5,2);
  END IF;
  IF v_commission < 0 OR v_commission > 100 THEN
    v_commission := 50.00;
  END IF;

  UPDATE public.profiles
  SET commission_rate = v_commission, is_active = true
  WHERE id = NEW.id AND role = 'coiffeur';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_app_metadata_updated ON auth.users;
CREATE TRIGGER on_auth_user_app_metadata_updated
  AFTER UPDATE OF raw_app_meta_data ON auth.users
  FOR EACH ROW
  WHEN (OLD.raw_app_meta_data IS DISTINCT FROM NEW.raw_app_meta_data)
  EXECUTE FUNCTION public.sync_barbershop_provisioned_user();
