/*
  # Correction : Ajouter la catégorie "informatique" aux dépenses quotidiennes
  
  1. Changements
    - Modifier la contrainte CHECK de la colonne category dans daily_expenses
    - Ajouter "informatique" aux valeurs autorisées
  
  2. Notes
    - La catégorie existe déjà dans le formulaire frontend
    - Cette correction évite les erreurs lors de l'enregistrement
*/

-- Supprimer l'ancienne contrainte
ALTER TABLE daily_expenses 
DROP CONSTRAINT IF EXISTS daily_expenses_category_check;

-- Ajouter la nouvelle contrainte avec "informatique" inclus
ALTER TABLE daily_expenses 
ADD CONSTRAINT daily_expenses_category_check 
CHECK (category IN (
  'fournitures', 
  'transport', 
  'repas', 
  'maintenance', 
  'communication', 
  'informatique',
  'carburant', 
  'parking', 
  'peage', 
  'hebergement', 
  'autre'
));
