/*
  # Fix fix_orphaned_user_companies function - Remove p.full_name reference

  1. Changes
    - Replace `p.full_name` with proper concatenation of `p.first_name` and `p.last_name`
    - The profiles table doesn't have a full_name column, only first_name and last_name
*/

CREATE OR REPLACE FUNCTION public.fix_orphaned_user_companies()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  orphaned_user RECORD;
  new_company_id uuid;
  user_full_name text;
BEGIN
  -- Find users without companies
  FOR orphaned_user IN 
    SELECT 
      p.id,
      COALESCE(p.first_name || ' ' || p.last_name, 'User') as full_name,
      au.email,
      au.created_at
    FROM profiles p
    INNER JOIN auth.users au ON p.id = au.id
    WHERE p.company_id IS NULL
  LOOP
    -- Create a company for this user
    INSERT INTO companies (
      name,
      email,
      phone,
      business_type
    ) VALUES (
      COALESCE(orphaned_user.full_name || '''s Company', 'New Company'),
      orphaned_user.email,
      '+224000000000',
      'both'
    )
    RETURNING id INTO new_company_id;

    -- Update the profile with the new company
    UPDATE profiles
    SET company_id = new_company_id
    WHERE id = orphaned_user.id;

    -- Log the fix
    INSERT INTO platform_activity_logs (
      company_id,
      action,
      details,
      ip_address
    ) VALUES (
      new_company_id,
      'company_created',
      jsonb_build_object(
        'note', 'Auto-created for orphaned user',
        'user_name', orphaned_user.full_name,
        'email', orphaned_user.email
      ),
      NULL
    );

    RAISE NOTICE 'Fixed orphaned user: % with new company: %', orphaned_user.email, new_company_id;
  END LOOP;
END;
$function$;
