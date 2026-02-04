/*
  # Allow Sales Reps to Create Public Links
  
  1. Changes
    - Allow sales reps to create their own public prospect links
    - Allow sales reps to manage (update/delete) their own links
  
  2. Security
    - Sales reps can only create/manage their own links
    - Must be an active sales representative
*/

-- Allow sales reps to create their own public links
CREATE POLICY "Sales reps can create their own public links"
  ON sales_tracking_links
  FOR INSERT
  TO authenticated
  WITH CHECK (
    link_type = 'public'
    AND sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE user_id = auth.uid()
      )
      AND active = true
    )
  );

-- Allow sales reps to view their own links
CREATE POLICY "Sales reps can view their own links"
  ON sales_tracking_links
  FOR SELECT
  TO authenticated
  USING (
    sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE user_id = auth.uid()
      )
    )
  );

-- Allow sales reps to update their own links
CREATE POLICY "Sales reps can update their own links"
  ON sales_tracking_links
  FOR UPDATE
  TO authenticated
  USING (
    sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE user_id = auth.uid()
      )
    )
  );

-- Allow sales reps to delete their own links
CREATE POLICY "Sales reps can delete their own links"
  ON sales_tracking_links
  FOR DELETE
  TO authenticated
  USING (
    sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (
        SELECT id FROM employees 
        WHERE user_id = auth.uid()
      )
    )
  );
