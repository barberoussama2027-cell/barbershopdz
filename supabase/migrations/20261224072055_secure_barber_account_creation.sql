-- Les rôles et taux viennent des métadonnées protégées, écrites par le serveur.
-- Les inscriptions publiques (métadonnées utilisateur seulement) sont rejetées.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_commission NUMERIC(5,2);
  v_commission_text TEXT;
  v_full_name TEXT;
  v_station TEXT;
BEGIN
  IF COALESCE(NEW.raw_app_meta_data->>'barbershop_provisioned', 'false') <> 'true'
     OR COALESCE(NEW.raw_app_meta_data->>'role', '') <> 'coiffeur' THEN
    RAISE EXCEPTION 'Les comptes doivent être créés par un gérant.';
  END IF;

  v_role := 'coiffeur';
  v_commission_text := NEW.raw_app_meta_data->>'commission_rate';
  IF v_commission_text ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' THEN
    v_commission := v_commission_text::NUMERIC(5,2);
  ELSE
    v_commission := 50.00;
  END IF;
  IF v_commission < 0 OR v_commission > 100 THEN
    v_commission := 50.00;
  END IF;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );
  v_station := NULLIF(TRIM(NEW.raw_user_meta_data->>'station_name'), '');

  INSERT INTO public.profiles (id, full_name, email, role, commission_rate, station_name, is_active)
  VALUES (NEW.id, v_full_name, NEW.email, v_role, v_commission, v_station, true)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
