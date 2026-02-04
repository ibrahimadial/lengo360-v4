/*
  # Fix Sales Tracking Links RLS for Super Admins
  
  1. Changes
    - Update INSERT policy to allow super admins to create links for any sales rep
    - Keep existing check for sales reps creating their own links
  
  2. Security
    - Maintains existing security for sales reps
    - Adds super admin capability to manage all links
*/

-- Drop existing INSERT policy
DROP POLICY IF EXISTS "Commerciaux peuvent créer leurs liens" ON sales_tracking_links;

-- Create new INSERT policy that allows both sales reps and super admins
CREATE POLICY "Commerciaux et admins peuvent créer des liens"
  ON sales_tracking_links
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- User is from the same company
    company_id IN (
      SELECT company_id FROM profiles WHERE id = auth.uid()
    )
    AND (
      -- User is a super admin
      EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND company_id = sales_tracking_links.company_id
        AND is_superadmin = true
      )
      OR
      -- User is the sales rep themselves
      sales_rep_id IN (
        SELECT id FROM sales_representatives
        WHERE employee_id IN (
          SELECT id FROM employees
          WHERE user_id = auth.uid()
        )
      )
    )
  );
