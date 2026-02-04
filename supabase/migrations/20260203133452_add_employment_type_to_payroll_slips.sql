/*
  # Ajouter la colonne employment_type à payroll_slips

  1. Modifications
    - Ajoute la colonne `employment_type` à la table `payroll_slips`
    - Copie les données de `contract_type` vers `employment_type` pour les bulletins existants
    - Rend la colonne NOT NULL après la copie des données
  
  2. Raison
    - Le code frontend utilise `employment_type` (cohérent avec la table employees)
    - La table payroll_slips utilisait `contract_type` créant une incohérence
    - On garde les deux colonnes pour compatibilité et synchronisation
*/

-- Ajouter la colonne employment_type (nullable temporairement)
ALTER TABLE payroll_slips 
ADD COLUMN IF NOT EXISTS employment_type TEXT;

-- Copier les données de contract_type vers employment_type
UPDATE payroll_slips 
SET employment_type = contract_type 
WHERE employment_type IS NULL;

-- Rendre la colonne NOT NULL avec valeur par défaut
ALTER TABLE payroll_slips 
ALTER COLUMN employment_type SET DEFAULT 'CDI';

ALTER TABLE payroll_slips 
ALTER COLUMN employment_type SET NOT NULL;

-- Créer un index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_payroll_slips_employment_type 
ON payroll_slips(employment_type);
