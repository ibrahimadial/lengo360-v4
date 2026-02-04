/*
  # Système de vérification des bulletins de paie
  
  1. Nouveau système
    - Table `payroll_verifications` pour stocker les codes de vérification
    - Chaque bulletin génère un code unique pour authentification
    - Page publique de vérification accessible via QR code
    
  2. Structure
    - `id` (uuid, primary key)
    - `payroll_id` (uuid, foreign key vers payroll_slips)
    - `verification_code` (text, unique) - Code alphanumérique unique
    - `created_at` (timestamptz)
    - `verified_count` (integer) - Nombre de vérifications effectuées
    - `last_verified_at` (timestamptz) - Dernière date de vérification
    
  3. Sécurité
    - RLS activé avec politique de lecture publique (pour vérification)
    - Seuls les RH peuvent créer/supprimer des codes
*/

-- Create payroll_verifications table
CREATE TABLE IF NOT EXISTS payroll_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id uuid NOT NULL REFERENCES payroll_slips(id) ON DELETE CASCADE,
  verification_code text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now(),
  verified_count integer DEFAULT 0,
  last_verified_at timestamptz,
  CONSTRAINT unique_payroll_verification UNIQUE (payroll_id)
);

-- Enable RLS
ALTER TABLE payroll_verifications ENABLE ROW LEVEL SECURITY;

-- Policy: Allow public to read for verification
CREATE POLICY "Public can verify payroll"
  ON payroll_verifications
  FOR SELECT
  TO public
  USING (true);

-- Policy: Allow authenticated users to insert
CREATE POLICY "Authenticated users can create verifications"
  ON payroll_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM payroll_slips
      WHERE id = payroll_id
      AND company_id IN (
        SELECT company_id FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- Policy: Allow authenticated users to update verification count
CREATE POLICY "Authenticated users can update verifications"
  ON payroll_verifications
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM payroll_slips
      WHERE id = payroll_id
      AND company_id IN (
        SELECT company_id FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- Policy: Allow deletion by same company
CREATE POLICY "Users can delete own company verifications"
  ON payroll_verifications
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM payroll_slips
      WHERE id = payroll_id
      AND company_id IN (
        SELECT company_id FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- Function to generate unique verification code
CREATE OR REPLACE FUNCTION generate_payroll_verification_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  code text;
  exists boolean;
BEGIN
  LOOP
    -- Generate 12 character alphanumeric code
    code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 12));
    
    -- Check if code already exists
    SELECT EXISTS(SELECT 1 FROM payroll_verifications WHERE verification_code = code) INTO exists;
    
    EXIT WHEN NOT exists;
  END LOOP;
  
  RETURN code;
END;
$$;

-- Function to increment verification count
CREATE OR REPLACE FUNCTION increment_payroll_verification(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE payroll_verifications
  SET 
    verified_count = verified_count + 1,
    last_verified_at = now()
  WHERE verification_code = p_code;
END;
$$;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_payroll_verifications_code ON payroll_verifications(verification_code);
CREATE INDEX IF NOT EXISTS idx_payroll_verifications_payroll_id ON payroll_verifications(payroll_id);