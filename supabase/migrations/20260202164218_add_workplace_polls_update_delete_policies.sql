/*
  # Ajouter les politiques RLS pour workplace_polls
  
  1. Politiques
    - Ajouter la politique UPDATE pour permettre aux utilisateurs d'archiver les sondages
    - Ajouter la politique DELETE pour permettre aux super admins de supprimer les sondages
    
  2. Sécurité
    - Les utilisateurs peuvent archiver/désarchiver les sondages de leur équipe
    - Seuls les super admins peuvent supprimer définitivement les sondages
*/

-- Politique pour permettre l'update (archivage) des sondages par les membres de l'équipe
DROP POLICY IF EXISTS "Users can update polls" ON workplace_polls;
CREATE POLICY "Users can update polls"
  ON workplace_polls FOR UPDATE
  TO authenticated
  USING (
    post_id IN (
      SELECT p.id
      FROM workplace_posts p
      JOIN workplace_channels c ON p.channel_id = c.id
      JOIN workplace_team_members tm ON c.team_id = tm.team_id
      WHERE tm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    post_id IN (
      SELECT p.id
      FROM workplace_posts p
      JOIN workplace_channels c ON p.channel_id = c.id
      JOIN workplace_team_members tm ON c.team_id = tm.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- Politique pour permettre la suppression par les super admins
DROP POLICY IF EXISTS "Super admins can delete polls" ON workplace_polls;
CREATE POLICY "Super admins can delete polls"
  ON workplace_polls FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND is_superadmin = true
    )
  );
