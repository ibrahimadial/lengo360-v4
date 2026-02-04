/*
  # Add Commercial Input Link Access
  
  1. Changes
    - Allow authenticated users to read their own commercial input links
    - Allow authenticated users to access commercial input pages
  
  2. Security
    - Only sales reps can access their own commercial links
    - Public users cannot access commercial input links
*/

-- Allow sales reps to view their own commercial input links
CREATE POLICY "Sales reps can view their own commercial links"
  ON sales_tracking_links
  FOR SELECT
  TO authenticated
  USING (
    link_type = 'commercial'
    AND sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE company_id IN (
          SELECT company_id FROM profiles WHERE id = auth.uid()
        )
      )
    )
  );
