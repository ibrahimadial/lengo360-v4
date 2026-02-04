/*
  # Ajouter la colonne employee_number à payroll_slips

  1. Modifications
    - Ajoute la colonne `employee_number` à la table `payroll_slips`
    - Copie les données de `employee_code` vers `employee_number` pour les bulletins existants
    - Rend la colonne NOT NULL après la copie des données
  
  2. Raison
    - Le code frontend utilise `employee_number` (cohérent avec la table employees)
    - La table payroll_slips utilisait `employee_code` créant une incohérence
*/

-- Ajouter la colonne employee_number (nullable temporairement)
ALTER TABLE payroll_slips 
ADD COLUMN IF NOT EXISTS employee_number TEXT;

-- Copier les données de employee_code vers employee_number
UPDATE payroll_slips 
SET employee_number = employee_code 
WHERE employee_number IS NULL;

-- Rendre la colonne NOT NULL
ALTER TABLE payroll_slips 
ALTER COLUMN employee_number SET NOT NULL;

-- Créer un index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_payroll_slips_employee_number 
ON payroll_slips(employee_number);
