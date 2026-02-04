/*
  # Fix notify_new_document function - Remove p.full_name reference

  1. Changes
    - Replace `p.full_name` with proper concatenation of `p.first_name` and `p.last_name`
    - The profiles table doesn't have a full_name column, only first_name and last_name
*/

CREATE OR REPLACE FUNCTION public.notify_new_document()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_uploader_name text;
BEGIN
  -- Récupérer le nom de l'uploader (fix: use first_name/last_name from profiles)
  SELECT COALESCE(
    e.first_name || ' ' || e.last_name, 
    p.first_name || ' ' || p.last_name, 
    'Un membre'
  )
  INTO v_uploader_name
  FROM employees e
  LEFT JOIN profiles p ON e.user_id = p.id
  WHERE e.user_id = NEW.uploaded_by;

  -- Créer les notifications pour tous les membres du département (sauf l'uploader)
  PERFORM notify_department_members(
    NEW.department_id,
    NEW.company_id,
    'new_document',
    'Nouveau document',
    v_uploader_name || ' a partagé un document : ' || NEW.name,
    NEW.id,
    NEW.uploaded_by,
    v_uploader_name,
    NULL,
    NEW.uploaded_by
  );

  RETURN NEW;
END;
$function$;
