/*
  # Ajout de la catégorie "Informatique" pour les frais informatiques

  Cette migration ajoute la catégorie "Informatique" dans le système de dépenses
  avec le mapping comptable approprié pour les deux systèmes comptables.

  ## Modifications

  1. **Notes importantes**
     - La catégorie "informatique" sera utilisée pour tous les frais liés à l'informatique
     - Matériel informatique, logiciels, licences, cloud, maintenance, prestations, etc.

  2. **Mapping comptable**
     - **SYSCOHADA** : Compte 626 (Frais postaux et télécommunications) et 634 (Redevances pour brevets, licences)
     - **Plan Comptable Marocain** : Compte 6133 (Entretien et réparations) et 6136 (Rémunérations d'intermédiaires et honoraires)

  3. **Tables concernées**
     - daily_expenses (dépenses quotidiennes)
     - expense_reports (notes de frais)
     - platform_expenses (dépenses de plateforme)
*/

-- Aucune modification de structure n'est nécessaire car la colonne "category" est déjà de type TEXT
-- Cette migration sert principalement de documentation pour le mapping comptable

-- Commentaire sur le mapping comptable pour la catégorie "informatique"
COMMENT ON COLUMN daily_expenses.category IS
  'Catégories: fournitures, transport, repas, maintenance, communication, carburant, parking, peage, hebergement, informatique, autre.
   Informatique (SYSCOHADA: 626/634, Marocain: 6133/6136)';

COMMENT ON COLUMN platform_expenses.category IS
  'Catégories: hebergement, plugin, service, marketing, infrastructure, informatique, autre.
   Informatique (SYSCOHADA: 626/634, Marocain: 6133/6136)';