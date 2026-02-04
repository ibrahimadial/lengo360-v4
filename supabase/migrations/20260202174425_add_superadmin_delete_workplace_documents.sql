/*
  # Ajouter politique de suppression pour Super Admin sur workplace_documents

  1. Changements
    - Ajoute une politique permettant au super admin de supprimer tous les documents
    - Le super admin peut supprimer n'importe quel document de son entreprise

  2. Sécurité
    - Vérifie que l'utilisateur a role = 'super_admin' dans profiles
    - Vérifie que le document appartient à la même entreprise
*/

-- Supprimer la politique existante si elle existe
DROP POLICY IF EXISTS "Super admin can delete all company documents" ON workplace_documents;

-- Créer la politique pour super admin
CREATE POLICY "Super admin can delete all company documents"
  ON workplace_documents FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
        AND profiles.company_id = workplace_documents.company_id
    )
  );
