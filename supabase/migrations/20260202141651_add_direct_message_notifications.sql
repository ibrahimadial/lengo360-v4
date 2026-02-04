/*
  # Ajout des notifications pour les messages directs Workspace
  
  1. Modification
    - Ajouter le type 'direct_message' aux notifications workspace
    - Créer un trigger pour notifier les messages directs
  
  2. Fonctionnalité
    - Notification en temps réel lors d'un nouveau message direct
    - L'utilisateur reçoit une notification avec le nom de l'expéditeur
    - Badge de compteur non lu
  
  3. Sécurité
    - Utilise les politiques RLS existantes
    - Seul le destinataire reçoit la notification
*/

-- Ajouter le type 'direct_message' aux types de notifications autorisés
ALTER TABLE workspace_notifications 
DROP CONSTRAINT IF EXISTS workspace_notifications_type_check;

ALTER TABLE workspace_notifications 
ADD CONSTRAINT workspace_notifications_type_check 
CHECK (type IN ('new_post', 'new_document', 'new_member', 'post_reaction', 'post_comment', 'direct_message'));

-- Fonction trigger pour notifier les messages directs
CREATE OR REPLACE FUNCTION notify_direct_message() 
RETURNS trigger 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_sender_name text;
  v_sender_user_id uuid;
  v_receiver_user_id uuid;
  v_company_id uuid;
  v_message_preview text;
BEGIN
  -- Récupérer les informations de l'expéditeur
  SELECT 
    COALESCE(e.first_name || ' ' || e.last_name, 'Un collègue'),
    e.user_id,
    e.company_id
  INTO v_sender_name, v_sender_user_id, v_company_id
  FROM employees e
  WHERE e.id = NEW.sender_id;

  -- Récupérer le user_id du destinataire
  SELECT user_id INTO v_receiver_user_id
  FROM employees
  WHERE id = NEW.receiver_id;

  -- Si on n'a pas trouvé les informations, ne pas créer de notification
  IF v_sender_user_id IS NULL OR v_receiver_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Créer un aperçu du message (premiers 50 caractères)
  v_message_preview := SUBSTRING(NEW.content, 1, 50);
  IF LENGTH(NEW.content) > 50 THEN
    v_message_preview := v_message_preview || '...';
  END IF;

  -- Créer la notification pour le destinataire uniquement
  INSERT INTO workspace_notifications (
    user_id,
    company_id,
    type,
    title,
    message,
    related_id,
    related_user_id,
    related_user_name,
    is_read
  ) VALUES (
    v_receiver_user_id,
    v_company_id,
    'direct_message',
    'Nouveau message de ' || v_sender_name,
    v_message_preview,
    NEW.id,
    v_sender_user_id,
    v_sender_name,
    false
  );

  RETURN NEW;
END;
$$;

-- Supprimer le trigger s'il existe
DROP TRIGGER IF EXISTS trigger_notify_direct_message ON workplace_direct_messages;

-- Créer le trigger pour notifier les nouveaux messages directs
CREATE TRIGGER trigger_notify_direct_message
  AFTER INSERT ON workplace_direct_messages
  FOR EACH ROW
  EXECUTE FUNCTION notify_direct_message();

-- Fonction pour marquer tous les messages d'un expéditeur comme lus
CREATE OR REPLACE FUNCTION mark_direct_messages_read(p_sender_employee_id uuid)
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_receiver_employee_id uuid;
BEGIN
  -- Récupérer l'employee_id de l'utilisateur actuel
  SELECT id INTO v_receiver_employee_id
  FROM employees
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_receiver_employee_id IS NOT NULL THEN
    -- Marquer les messages comme lus
    UPDATE workplace_direct_messages
    SET is_read = true,
        read_at = now()
    WHERE sender_id = p_sender_employee_id
    AND receiver_id = v_receiver_employee_id
    AND is_read = false;

    -- Marquer les notifications correspondantes comme lues
    UPDATE workspace_notifications
    SET is_read = true
    WHERE user_id = auth.uid()
    AND type = 'direct_message'
    AND related_user_id IN (
      SELECT user_id FROM employees WHERE id = p_sender_employee_id
    )
    AND is_read = false;
  END IF;
END;
$$;

-- Fonction pour obtenir le nombre de messages non lus par expéditeur
CREATE OR REPLACE FUNCTION get_unread_messages_count()
RETURNS TABLE (
  sender_id uuid,
  sender_name text,
  sender_avatar_url text,
  unread_count bigint,
  last_message_at timestamptz
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_receiver_employee_id uuid;
BEGIN
  -- Récupérer l'employee_id de l'utilisateur actuel
  SELECT id INTO v_receiver_employee_id
  FROM employees
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_receiver_employee_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT 
    e.id as sender_id,
    COALESCE(e.first_name || ' ' || e.last_name, 'Inconnu') as sender_name,
    p.avatar_url,
    COUNT(*) as unread_count,
    MAX(wdm.created_at) as last_message_at
  FROM workplace_direct_messages wdm
  JOIN employees e ON e.id = wdm.sender_id
  LEFT JOIN profiles p ON p.id = e.user_id
  WHERE wdm.receiver_id = v_receiver_employee_id
  AND wdm.is_read = false
  GROUP BY e.id, e.first_name, e.last_name, p.avatar_url
  ORDER BY last_message_at DESC;
END;
$$;
