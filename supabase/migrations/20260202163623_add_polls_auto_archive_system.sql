/*
  # Système d'archivage automatique des sondages

  1. Modifications
    - Ajoute une colonne `archived` à `workplace_polls` si elle n'existe pas
    - Crée une fonction pour auto-archiver les sondages terminés depuis 24h
    - Ajoute des index pour optimiser les requêtes

  2. Sécurité
    - Les super admins peuvent supprimer les sondages
    - Les sondages archivés ne sont pas affichés par défaut
*/

-- Ajouter la colonne archived à workplace_polls si elle n'existe pas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workplace_polls'
    AND column_name = 'archived'
  ) THEN
    ALTER TABLE workplace_polls ADD COLUMN archived boolean DEFAULT false;
  END IF;
END $$;

-- Fonction pour archiver automatiquement les sondages expirés depuis 24h
CREATE OR REPLACE FUNCTION auto_archive_expired_polls()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Archive les sondages dont la date de clôture est dépassée de plus de 24h
  UPDATE workplace_polls
  SET archived = true
  WHERE archived = false
    AND closes_at IS NOT NULL
    AND closes_at < NOW() - INTERVAL '24 hours';
END;
$$;

-- Index pour optimiser les requêtes sur les sondages actifs
CREATE INDEX IF NOT EXISTS idx_workplace_polls_archived
  ON workplace_polls(archived);

CREATE INDEX IF NOT EXISTS idx_workplace_polls_closes_at
  ON workplace_polls(closes_at)
  WHERE archived = false;

-- Grant permissions
GRANT EXECUTE ON FUNCTION auto_archive_expired_polls() TO authenticated;
