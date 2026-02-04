/*
  # Ajout de l'option pour activer/désactiver les cartes de visite

  1. Modifications
    - Ajout de la colonne `enable_business_cards` à `platform_settings`
    - Par défaut activé (true)

  2. Notes
    - Permet aux administrateurs du portail de désactiver la fonctionnalité de cartes de visite
    - Si désactivé, les utilisateurs ne pourront pas créer ou consulter de cartes de visite
*/

-- Ajouter la colonne enable_business_cards
ALTER TABLE platform_settings
ADD COLUMN IF NOT EXISTS enable_business_cards boolean DEFAULT true NOT NULL;

-- Mettre à jour la ligne existante si elle existe
UPDATE platform_settings
SET enable_business_cards = true
WHERE enable_business_cards IS NULL;
