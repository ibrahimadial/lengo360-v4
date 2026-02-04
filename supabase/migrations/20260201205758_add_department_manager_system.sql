/*
  # Système de Chef de Département
  
  1. Nouvelles Colonnes
    - Ajoute `is_department_manager` à la table `profiles`
    - Permet d'identifier rapidement les responsables de département
  
  2. Fonctions Helper
    - `is_department_manager(user_id, dept_id)` - Vérifie si un utilisateur est responsable d'un département
    - `get_managed_departments(user_id)` - Retourne les départements gérés par un utilisateur
    - `has_department_access(user_id, dept_id)` - Vérifie si un utilisateur a accès à un département (admin, superadmin ou chef de département)
  
  3. Triggers
    - Synchronise automatiquement `is_department_manager` quand un manager est assigné/retiré
  
  4. Notes importantes
    - Les chefs de département ont un accès complet aux modules et données de leur département
    - Ils ont les mêmes permissions qu'un admin mais limité à leur département
    - Les Super Admin et Admin gardent un accès global
*/

-- Ajouter la colonne is_department_manager à profiles
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'is_department_manager'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_department_manager BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Créer un index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_profiles_department_manager 
ON profiles(is_department_manager) 
WHERE is_department_manager = true;

-- Fonction pour vérifier si un utilisateur est chef de département
CREATE OR REPLACE FUNCTION is_department_manager(user_id uuid, dept_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Si aucun département spécifié, vérifier si l'utilisateur est chef d'au moins un département
  IF dept_id IS NULL THEN
    RETURN EXISTS (
      SELECT 1 FROM departments
      WHERE manager_id = user_id
    );
  END IF;
  
  -- Vérifier si l'utilisateur est chef du département spécifié
  RETURN EXISTS (
    SELECT 1 FROM departments
    WHERE id = dept_id AND manager_id = user_id
  );
END;
$$;

-- Fonction pour obtenir les départements gérés par un utilisateur
CREATE OR REPLACE FUNCTION get_managed_departments(user_id uuid)
RETURNS TABLE(department_id uuid, department_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT id, name
  FROM departments
  WHERE manager_id = user_id;
END;
$$;

-- Fonction pour vérifier si un utilisateur a accès à un département
CREATE OR REPLACE FUNCTION has_department_access(user_id uuid, dept_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_profile RECORD;
BEGIN
  -- Récupérer le profil de l'utilisateur
  SELECT is_superadmin, is_admin, company_id
  INTO user_profile
  FROM profiles
  WHERE id = user_id;
  
  -- Super Admin a accès à tout
  IF user_profile.is_superadmin THEN
    RETURN true;
  END IF;
  
  -- Admin a accès à tous les départements de son entreprise
  IF user_profile.is_admin THEN
    RETURN EXISTS (
      SELECT 1 FROM departments
      WHERE id = dept_id AND company_id = user_profile.company_id
    );
  END IF;
  
  -- Vérifier si l'utilisateur est chef du département
  RETURN is_department_manager(user_id, dept_id);
END;
$$;

-- Trigger pour synchroniser is_department_manager
CREATE OR REPLACE FUNCTION sync_department_manager_flag()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Quand un manager est assigné
  IF NEW.manager_id IS NOT NULL THEN
    UPDATE profiles
    SET is_department_manager = true
    WHERE id = NEW.manager_id;
  END IF;
  
  -- Quand un manager est retiré
  IF OLD.manager_id IS NOT NULL AND (NEW.manager_id IS NULL OR NEW.manager_id != OLD.manager_id) THEN
    -- Vérifier si l'ancien manager a encore d'autres départements
    UPDATE profiles
    SET is_department_manager = EXISTS (
      SELECT 1 FROM departments
      WHERE manager_id = OLD.manager_id AND id != NEW.id
    )
    WHERE id = OLD.manager_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Créer le trigger sur departments
DROP TRIGGER IF EXISTS sync_department_manager_trigger ON departments;
CREATE TRIGGER sync_department_manager_trigger
AFTER INSERT OR UPDATE OF manager_id ON departments
FOR EACH ROW
EXECUTE FUNCTION sync_department_manager_flag();

-- Synchroniser les drapeaux existants
UPDATE profiles p
SET is_department_manager = EXISTS (
  SELECT 1 FROM departments d
  WHERE d.manager_id = p.id
);

-- Créer une vue pour faciliter l'accès aux informations des chefs de département
CREATE OR REPLACE VIEW department_managers_view AS
SELECT 
  d.id as department_id,
  d.name as department_name,
  d.company_id,
  p.id as manager_id,
  CONCAT(p.first_name, ' ', p.last_name) as manager_name,
  p.email as manager_email,
  p.phone as manager_phone,
  p.is_admin,
  p.is_superadmin,
  p.is_department_manager
FROM departments d
INNER JOIN profiles p ON p.id = d.manager_id
WHERE d.manager_id IS NOT NULL;

-- Commenter la vue
COMMENT ON VIEW department_managers_view IS 'Vue des chefs de département avec leurs informations';
