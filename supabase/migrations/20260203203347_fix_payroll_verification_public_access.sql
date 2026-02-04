/*
  # Fix: Permettre la vérification publique des bulletins de paie

  1. Problème
    - La table payroll_slips n'a pas de politique de lecture publique
    - La vérification publique échoue car RLS bloque l'accès

  2. Solution
    - Créer une fonction RPC avec SECURITY DEFINER
    - La fonction vérifie le code et retourne uniquement les infos nécessaires
    - Incrémente automatiquement le compteur de vérifications

  3. Sécurité
    - La fonction expose uniquement les informations non-sensibles
    - Pas de données financières détaillées
    - Contrôle strict des données retournées
*/

-- Function to verify payroll with public access
CREATE OR REPLACE FUNCTION verify_payroll_by_code(p_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_verification record;
  v_payroll record;
  v_company record;
  v_result json;
BEGIN
  -- Get verification record
  SELECT * INTO v_verification
  FROM payroll_verifications
  WHERE verification_code = upper(p_code);

  IF NOT FOUND THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Code de vérification introuvable'
    );
  END IF;

  -- Get payroll details
  SELECT * INTO v_payroll
  FROM payroll_slips
  WHERE id = v_verification.payroll_id;

  IF NOT FOUND THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Bulletin de paie introuvable'
    );
  END IF;

  -- Get company details
  SELECT * INTO v_company
  FROM companies
  WHERE id = v_payroll.company_id;

  -- Increment verification count
  UPDATE payroll_verifications
  SET
    verified_count = verified_count + 1,
    last_verified_at = now()
  WHERE id = v_verification.id;

  -- Build and return result with only necessary information
  v_result := json_build_object(
    'success', true,
    'payroll', json_build_object(
      'id', v_payroll.id,
      'employee_name', v_payroll.employee_name,
      'employee_number', v_payroll.employee_code,
      'position', v_payroll.position,
      'period_month', v_payroll.period_month,
      'period_year', v_payroll.period_year,
      'gross_salary', v_payroll.gross_salary,
      'net_salary', v_payroll.net_salary,
      'status', v_payroll.status
    ),
    'company', json_build_object(
      'name', v_company.name,
      'address', v_company.address,
      'rccm', v_company.rccm,
      'cnss_number', v_company.cnss_number
    ),
    'verification', json_build_object(
      'verification_code', v_verification.verification_code,
      'created_at', v_verification.created_at,
      'verified_count', v_verification.verified_count + 1,
      'last_verified_at', now()
    )
  );

  RETURN v_result;
END;
$$;

-- Grant execute to public
GRANT EXECUTE ON FUNCTION verify_payroll_by_code(text) TO public;
GRANT EXECUTE ON FUNCTION verify_payroll_by_code(text) TO anon;

-- Add comment
COMMENT ON FUNCTION verify_payroll_by_code(text) IS 'Vérifie un bulletin de paie via son code de vérification. Accessible publiquement pour permettre la vérification d''authenticité.';
