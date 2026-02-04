/*
  # Vérification et correction de la synchronisation employees-profiles
  
  1. Objectif
    - S'assurer que chaque utilisateur actif a un enregistrement employee avec son user_id
    - Corriger les incohérences dans la synchronisation
    - Permettre le chargement de l'historique des messages
  
  2. Actions
    - Vérifier et corriger les employees sans user_id
    - Vérifier et corriger les profiles sans employee_id
    - Forcer une synchronisation complète
  
  3. Sécurité
    - Maintenir l'intégrité référentielle
    - Log les modifications pour audit
*/

-- Fonction pour afficher le statut de synchronisation
CREATE OR REPLACE FUNCTION check_employee_sync_status()
RETURNS TABLE (
  issue_type text,
  count bigint,
  details text
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Profils sans employee_id mais avec company_id
  RETURN QUERY
  SELECT 
    'profiles_without_employee'::text,
    COUNT(*)::bigint,
    'Profils avec company_id mais sans employee_id'::text
  FROM profiles
  WHERE company_id IS NOT NULL
  AND employee_id IS NULL;

  -- Employees sans user_id
  RETURN QUERY
  SELECT 
    'employees_without_user'::text,
    COUNT(*)::bigint,
    'Employés sans user_id'::text
  FROM employees
  WHERE user_id IS NULL;

  -- Profils avec employee_id mais employee sans user_id
  RETURN QUERY
  SELECT 
    'mismatched_sync'::text,
    COUNT(*)::bigint,
    'Profils avec employee_id mais employee sans user_id'::text
  FROM profiles p
  JOIN employees e ON e.id = p.employee_id
  WHERE p.id IS NOT NULL
  AND e.user_id IS NULL;
END;
$$;

-- Fonction pour forcer la synchronisation complète
CREATE OR REPLACE FUNCTION force_complete_employee_sync()
RETURNS TABLE (
  action text,
  records_affected bigint
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_updated_employees bigint := 0;
  v_updated_profiles bigint := 0;
  v_created_employees bigint := 0;
BEGIN
  -- 1. Mettre à jour les employees qui ont un email correspondant à un profile
  WITH updated AS (
    UPDATE employees e
    SET user_id = p.id,
        updated_at = now()
    FROM profiles p
    WHERE e.email = p.email
    AND e.company_id = p.company_id
    AND e.user_id IS NULL
    AND p.id IS NOT NULL
    RETURNING e.id
  )
  SELECT COUNT(*) INTO v_updated_employees FROM updated;

  RETURN QUERY SELECT 'employees_updated_with_user_id'::text, v_updated_employees;

  -- 2. Mettre à jour les profiles qui ont un employee_id mais l'employee n'a pas de user_id
  WITH updated AS (
    UPDATE employees e
    SET user_id = p.id,
        updated_at = now()
    FROM profiles p
    WHERE p.employee_id = e.id
    AND e.user_id IS NULL
    RETURNING e.id
  )
  SELECT COUNT(*) INTO v_updated_employees FROM updated;

  RETURN QUERY SELECT 'employees_synced_via_profile_link'::text, v_updated_employees;

  -- 3. Mettre à jour les profiles qui n'ont pas d'employee_id
  WITH updated AS (
    UPDATE profiles p
    SET employee_id = e.id,
        updated_at = now()
    FROM employees e
    WHERE e.email = p.email
    AND e.company_id = p.company_id
    AND p.employee_id IS NULL
    AND p.company_id IS NOT NULL
    RETURNING p.id
  )
  SELECT COUNT(*) INTO v_updated_profiles FROM updated;

  RETURN QUERY SELECT 'profiles_linked_to_employees'::text, v_updated_profiles;

  -- 4. Créer des employees pour les profiles qui n'en ont pas
  WITH inserted AS (
    INSERT INTO employees (
      company_id,
      first_name,
      last_name,
      email,
      phone,
      user_id,
      position,
      employment_type,
      status,
      hire_date
    )
    SELECT 
      p.company_id,
      p.first_name,
      p.last_name,
      p.email,
      p.phone,
      p.id,
      'user',
      'full_time',
      'active',
      CURRENT_DATE
    FROM profiles p
    WHERE p.company_id IS NOT NULL
    AND p.employee_id IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM employees e
      WHERE e.email = p.email
      AND e.company_id = p.company_id
    )
    RETURNING id, user_id
  )
  SELECT COUNT(*) INTO v_created_employees FROM inserted;

  -- Mettre à jour les profiles avec le nouvel employee_id
  UPDATE profiles p
  SET employee_id = e.id,
      updated_at = now()
  FROM employees e
  WHERE e.user_id = p.id
  AND p.employee_id IS NULL
  AND e.company_id = p.company_id;

  RETURN QUERY SELECT 'employees_created_for_profiles'::text, v_created_employees;

  -- 5. Synchronisation finale : s'assurer que tous les liens sont corrects
  WITH final_sync AS (
    UPDATE employees e
    SET user_id = p.id,
        updated_at = now()
    FROM profiles p
    WHERE p.employee_id = e.id
    AND (e.user_id IS NULL OR e.user_id != p.id)
    RETURNING e.id
  )
  SELECT COUNT(*) INTO v_updated_employees FROM final_sync;

  RETURN QUERY SELECT 'final_sync_corrections'::text, v_updated_employees;
END;
$$;

-- Exécuter la synchronisation immédiatement
SELECT * FROM force_complete_employee_sync();

-- Afficher le statut après synchronisation
SELECT * FROM check_employee_sync_status();

-- Créer un trigger pour maintenir la synchronisation automatiquement
CREATE OR REPLACE FUNCTION auto_sync_employee_on_profile_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Si le profil a un employee_id, synchroniser le user_id
  IF NEW.employee_id IS NOT NULL THEN
    UPDATE employees
    SET user_id = NEW.id,
        updated_at = now()
    WHERE id = NEW.employee_id
    AND (user_id IS NULL OR user_id != NEW.id);
  END IF;

  -- Si le profil a une company mais pas d'employee, en créer un ou le lier
  IF NEW.company_id IS NOT NULL AND NEW.employee_id IS NULL THEN
    -- Chercher un employee existant
    SELECT id INTO NEW.employee_id
    FROM employees
    WHERE email = NEW.email
    AND company_id = NEW.company_id
    LIMIT 1;

    -- Si trouvé, synchroniser
    IF NEW.employee_id IS NOT NULL THEN
      UPDATE employees
      SET user_id = NEW.id,
          first_name = COALESCE(first_name, NEW.first_name),
          last_name = COALESCE(last_name, NEW.last_name),
          phone = COALESCE(phone, NEW.phone),
          updated_at = now()
      WHERE id = NEW.employee_id;
    ELSE
      -- Sinon, créer un nouvel employee
      INSERT INTO employees (
        company_id,
        first_name,
        last_name,
        email,
        phone,
        user_id,
        position,
        employment_type,
        status,
        hire_date
      ) VALUES (
        NEW.company_id,
        NEW.first_name,
        NEW.last_name,
        NEW.email,
        NEW.phone,
        NEW.id,
        'user',
        'full_time',
        'active',
        CURRENT_DATE
      )
      RETURNING id INTO NEW.employee_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Supprimer le trigger s'il existe
DROP TRIGGER IF EXISTS auto_sync_employee_on_profile_change_trigger ON profiles;

-- Créer le trigger
CREATE TRIGGER auto_sync_employee_on_profile_change_trigger
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION auto_sync_employee_on_profile_change();
