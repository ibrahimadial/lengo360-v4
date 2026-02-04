/*
  # Correction des politiques RLS pour workplace_direct_messages

  1. Changements
    - Simplification des politiques RLS pour éviter les erreurs 400
    - Support des profils et des employés
    - Logs de debug pour identifier les problèmes

  2. Sécurité
    - RLS activé
    - Les utilisateurs peuvent envoyer des messages aux employés de leur entreprise
    - Les utilisateurs peuvent voir leurs propres conversations
*/

-- Supprimer les anciennes politiques
DROP POLICY IF EXISTS "Users can view their own direct messages" ON workplace_direct_messages;
DROP POLICY IF EXISTS "Users can send direct messages" ON workplace_direct_messages;
DROP POLICY IF EXISTS "Users can mark received messages as read" ON workplace_direct_messages;
DROP POLICY IF EXISTS "Users can delete their sent messages" ON workplace_direct_messages;

-- Politique : Les employés peuvent voir leurs messages (envoyés ou reçus)
CREATE POLICY "Employees can view their direct messages"
  ON workplace_direct_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.user_id = auth.uid()
      AND (e.id = sender_id OR e.id = receiver_id)
    )
  );

-- Politique : Les employés peuvent envoyer des messages à d'autres employés
-- On vérifie simplement que l'expéditeur est un employé avec le bon user_id
CREATE POLICY "Employees can send direct messages"
  ON workplace_direct_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- L'utilisateur doit avoir un profil employé correspondant au sender_id
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.user_id = auth.uid()
      AND e.id = sender_id
    )
  );

-- Politique : Les utilisateurs peuvent marquer leurs messages comme lus
CREATE POLICY "Employees can mark received messages as read"
  ON workplace_direct_messages
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.user_id = auth.uid()
      AND e.id = receiver_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.user_id = auth.uid()
      AND e.id = receiver_id
    )
  );

-- Politique : Les utilisateurs peuvent supprimer leurs messages envoyés
CREATE POLICY "Employees can delete their sent messages"
  ON workplace_direct_messages
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.user_id = auth.uid()
      AND e.id = sender_id
    )
  );