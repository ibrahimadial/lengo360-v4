/*
  # Fix Sales Dashboard Super Admin Access

  1. Updates
    - Ensure all super admins can access the sales dashboard
    - Add sales access permissions for admins
  
  2. Security
    - Maintains existing RLS policies
*/

-- Vérifier et mettre à jour les super admins existants
UPDATE profiles p
SET is_superadmin = true
FROM roles r
WHERE p.role_id = r.id
AND r.name IN ('Super Administrateur', 'super_admin')
AND p.is_superadmin IS NOT TRUE;

-- S'assurer que les directeurs généraux ont aussi accès
UPDATE profiles p
SET is_admin = true
FROM roles r
WHERE p.role_id = r.id
AND r.name IN ('Directeur général', 'Directeur Général')
AND p.is_admin IS NOT TRUE;