/*
  # Correction de la politique de suppression pour Super Admin sur workplace_documents

  1. Changements
    - Améliore la politique pour prendre en compte tous les cas de super admin
    - Vérifie role = 'super_admin' OU is_superadmin = true OU is_admin = true
    - Assure que le document appartient à la même entreprise

  2. Sécurité
    - Vérifie plusieurs conditions pour identifier un super admin
    - Maintient l'isolation par entreprise
*/

-- Supprimer l'ancienne politique
DROP POLICY IF EXISTS "Super admin can delete all company documents" ON workplace_documents;

-- Créer la nouvelle politique avec vérification complète
CREATE POLICY "Super admin can delete all company documents"
  ON workplace_documents FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.company_id = workplace_documents.company_id
        AND (
          profiles.role = 'super_admin' 
          OR profiles.is_superadmin = true 
          OR profiles.is_admin = true
        )
    )
  );
