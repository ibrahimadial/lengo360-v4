/*
  # Correction de la synchronisation employés pour la messagerie Workspace
  
  1. Problème
    - Les utilisateurs ne reçoivent pas les messages car ils n'ont pas d'enregistrement dans la table employees avec leur user_id
    - La politique RLS vérifie l'existence d'un enregistrement employees avec user_id = auth.uid()
  
  2. Solution
    - Synchroniser tous les profils existants avec la table employees
    - Créer un trigger pour maintenir la synchronisation automatique
    - Mettre à jour les enregistrements employees existants avec le user_id correct
  
  3. Sécurité
    - Maintenir l'intégrité référentielle
    - S'assurer que chaque utilisateur peut envoyer et recevoir des messages
*/

-- Fonction pour synchroniser les employés avec les profils
CREATE OR REPLACE FUNCTION sync_employee_user_id()
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Mettre à jour les employés existants avec leur user_id depuis profiles
  UPDATE employees e
  SET user_id = p.id
  FROM profiles p
  WHERE e.email = p.email
  AND e.company_id = p.company_id
  AND e.user_id IS NULL;

  -- Pour les profils qui ont un employee_id mais l'employee n'a pas de user_id
  UPDATE employees e
  SET user_id = p.id
  FROM profiles p
  WHERE p.employee_id = e.id
  AND e.user_id IS NULL;
END;
$$;

-- Exécuter la synchronisation immédiatement
SELECT sync_employee_user_id();

-- Fonction trigger pour maintenir la synchronisation automatique
CREATE OR REPLACE FUNCTION sync_profile_to_employee()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Si le profil a un employee_id, mettre à jour l'employee avec le user_id
  IF NEW.employee_id IS NOT NULL THEN
    UPDATE employees
    SET user_id = NEW.id,
        updated_at = now()
    WHERE id = NEW.employee_id
    AND (user_id IS NULL OR user_id != NEW.id);
  END IF;

  -- Si pas d'employee_id mais un email correspondant, lier l'employee
  IF NEW.employee_id IS NULL AND NEW.company_id IS NOT NULL THEN
    UPDATE employees
    SET user_id = NEW.id,
        updated_at = now()
    WHERE email = NEW.email
    AND company_id = NEW.company_id
    AND user_id IS NULL
    RETURNING id INTO NEW.employee_id;
  END IF;

  RETURN NEW;
END;
$$;

-- Supprimer le trigger s'il existe
DROP TRIGGER IF EXISTS sync_profile_to_employee_trigger ON profiles;

-- Créer le trigger
CREATE TRIGGER sync_profile_to_employee_trigger
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION sync_profile_to_employee();

-- Fonction pour créer automatiquement un employee si le profil n'en a pas
CREATE OR REPLACE FUNCTION auto_create_employee_if_missing()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  -- Si le profil n'a pas d'employee_id et a une entreprise
  IF NEW.employee_id IS NULL AND NEW.company_id IS NOT NULL THEN
    -- Chercher un employee existant par email
    SELECT id INTO v_employee_id
    FROM employees
    WHERE email = NEW.email
    AND company_id = NEW.company_id
    LIMIT 1;

    -- Si trouvé, mettre à jour le profil
    IF v_employee_id IS NOT NULL THEN
      NEW.employee_id := v_employee_id;
      
      -- Mettre à jour l'employee avec le user_id
      UPDATE employees
      SET user_id = NEW.id,
          first_name = COALESCE(first_name, NEW.first_name),
          last_name = COALESCE(last_name, NEW.last_name),
          phone = COALESCE(phone, NEW.phone),
          updated_at = now()
      WHERE id = v_employee_id;
    ELSE
      -- Créer un nouvel employee si aucun n'existe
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
      RETURNING id INTO v_employee_id;

      NEW.employee_id := v_employee_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Supprimer le trigger s'il existe
DROP TRIGGER IF EXISTS auto_create_employee_if_missing_trigger ON profiles;

-- Créer le trigger AVANT l'autre pour s'assurer qu'un employee existe
CREATE TRIGGER auto_create_employee_if_missing_trigger
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_employee_if_missing();

-- Forcer une synchronisation complète pour tous les profils existants
DO $$
DECLARE
  profile_record RECORD;
  v_employee_id uuid;
BEGIN
  FOR profile_record IN 
    SELECT * FROM profiles 
    WHERE company_id IS NOT NULL
  LOOP
    -- Si le profil a un employee_id, mettre à jour l'employee
    IF profile_record.employee_id IS NOT NULL THEN
      UPDATE employees
      SET user_id = profile_record.id,
          updated_at = now()
      WHERE id = profile_record.employee_id
      AND (user_id IS NULL OR user_id != profile_record.id);
    ELSE
      -- Chercher un employee par email
      SELECT id INTO v_employee_id
      FROM employees
      WHERE email = profile_record.email
      AND company_id = profile_record.company_id
      LIMIT 1;

      IF v_employee_id IS NOT NULL THEN
        -- Lier l'employee au profil
        UPDATE profiles
        SET employee_id = v_employee_id,
            updated_at = now()
        WHERE id = profile_record.id;

        UPDATE employees
        SET user_id = profile_record.id,
            updated_at = now()
        WHERE id = v_employee_id;
      ELSE
        -- Créer un nouvel employee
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
          profile_record.company_id,
          profile_record.first_name,
          profile_record.last_name,
          profile_record.email,
          profile_record.phone,
          profile_record.id,
          'user',
          'full_time',
          'active',
          CURRENT_DATE
        )
        RETURNING id INTO v_employee_id;

        UPDATE profiles
        SET employee_id = v_employee_id,
            updated_at = now()
        WHERE id = profile_record.id;
      END IF;
    END IF;
  END LOOP;
END $$;
