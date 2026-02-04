/*
  # Ajouter les politiques de suppression pour les super admins
  
  1. Politiques
    - Permettre aux super admins de supprimer n'importe quel post du workplace
    - Permettre aux super admins de supprimer n'importe quel vote de sondage
    
  2. Sécurité
    - Seuls les super admins (is_superadmin = true) peuvent utiliser ces politiques
*/

-- Politique pour permettre aux super admins de supprimer n'importe quel post
DROP POLICY IF EXISTS "Super admins can delete any post" ON workplace_posts;
CREATE POLICY "Super admins can delete any post"
  ON workplace_posts FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND is_superadmin = true
    )
  );

-- Politique pour permettre aux super admins de supprimer n'importe quel vote
DROP POLICY IF EXISTS "Super admins can delete any vote" ON workplace_poll_votes;
CREATE POLICY "Super admins can delete any vote"
  ON workplace_poll_votes FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND is_superadmin = true
    )
  );
