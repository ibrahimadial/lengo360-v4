/*
  # Add Channel Post Notifications

  1. Changes
    - Create function to notify all members of a channel when a new post is created
    - Update notify_new_post trigger to use the new channel-specific notification function
    
  2. Security
    - Only notifies members who are actually in the channel
    - Excludes the post author from notifications
*/

-- Create function to notify all channel members
CREATE OR REPLACE FUNCTION notify_channel_members(
  p_channel_id uuid,
  p_company_id uuid,
  p_type text,
  p_title text,
  p_message text,
  p_related_id uuid DEFAULT NULL,
  p_related_user_id uuid DEFAULT NULL,
  p_related_user_name text DEFAULT NULL,
  p_department_id uuid DEFAULT NULL,
  p_exclude_user_id uuid DEFAULT NULL
) RETURNS void AS $$
BEGIN
  -- Créer une notification pour chaque membre du canal (sauf l'auteur)
  INSERT INTO workspace_notifications (
    user_id,
    company_id,
    department_id,
    channel_id,
    type,
    title,
    message,
    related_id,
    related_user_id,
    related_user_name
  )
  SELECT 
    wcm.user_id,
    p_company_id,
    p_department_id,
    p_channel_id,
    p_type,
    p_title,
    p_message,
    p_related_id,
    p_related_user_id,
    p_related_user_name
  FROM workplace_channel_members wcm
  WHERE wcm.channel_id = p_channel_id
    AND (p_exclude_user_id IS NULL OR wcm.user_id != p_exclude_user_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update notify_new_post to notify channel members instead of department members
CREATE OR REPLACE FUNCTION public.notify_new_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_author_name text;
  v_author_user_id uuid;
  v_channel_name text;
  v_department_id uuid;
BEGIN
  -- Récupérer l'user_id de l'auteur
  SELECT user_id INTO v_author_user_id
  FROM employees
  WHERE id = NEW.author_id;

  -- Récupérer le nom de l'auteur
  SELECT COALESCE(
    e.first_name || ' ' || e.last_name, 
    p.full_name,
    'Un membre'
  )
  INTO v_author_name
  FROM employees e
  LEFT JOIN profiles p ON e.user_id = p.id
  WHERE e.id = NEW.author_id;

  -- Récupérer le nom du canal et le department_id
  SELECT name, department_id
  INTO v_channel_name, v_department_id
  FROM workplace_channels
  WHERE id = NEW.channel_id;

  -- Créer les notifications pour tous les membres du canal (sauf l'auteur)
  PERFORM notify_channel_members(
    NEW.channel_id,
    NEW.company_id,
    'new_post',
    'Nouveau post dans ' || COALESCE(v_channel_name, 'un canal'),
    v_author_name || ' a publié un nouveau post',
    NEW.id,
    v_author_user_id,
    v_author_name,
    v_department_id,
    v_author_user_id
  );

  RETURN NEW;
END;
$function$;
