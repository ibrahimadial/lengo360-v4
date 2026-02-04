/*
  # Fix notify_new_post function - Remove p.full_name reference

  1. Changes
    - Replace `p.full_name` with proper concatenation of `p.first_name` and `p.last_name`
    - The profiles table doesn't have a full_name column, only first_name and last_name
*/

CREATE OR REPLACE FUNCTION public.notify_new_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_author_name text;
  v_channel_name text;
  v_department_id uuid;
BEGIN
  -- Récupérer le nom de l'auteur (fix: use first_name/last_name from profiles)
  SELECT COALESCE(
    e.first_name || ' ' || e.last_name, 
    p.first_name || ' ' || p.last_name, 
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

  -- Créer les notifications pour tous les membres du département (sauf l'auteur)
  PERFORM notify_department_members(
    v_department_id,
    NEW.company_id,
    'new_post',
    'Nouveau post dans ' || COALESCE(v_channel_name, 'un canal'),
    v_author_name || ' a publié un nouveau post',
    NEW.id,
    (SELECT user_id FROM employees WHERE id = NEW.author_id),
    v_author_name,
    NEW.channel_id,
    (SELECT user_id FROM employees WHERE id = NEW.author_id)
  );

  RETURN NEW;
END;
$function$;
