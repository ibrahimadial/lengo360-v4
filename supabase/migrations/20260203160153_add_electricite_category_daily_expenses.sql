/*
  # Ajout de la catégorie "Électricité" aux dépenses quotidiennes
  
  1. Changements
    - Modifier la contrainte CHECK de la colonne category dans daily_expenses
    - Ajouter "electricite" aux valeurs autorisées
  
  2. Notes
    - Ajout d'une nouvelle catégorie pour les dépenses électriques
*/

-- Supprimer l'ancienne contrainte
ALTER TABLE daily_expenses 
DROP CONSTRAINT IF EXISTS daily_expenses_category_check;

-- Ajouter la nouvelle contrainte avec "electricite" inclus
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
  'electricite',
  'autre'
));
