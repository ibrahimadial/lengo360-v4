/*
  # Allow Admins to Delete Sales Links
  
  1. Changes
    - Allow super admins to delete any sales tracking links in their company
    - Allow department managers (chef de département commercial) to delete links
  
  2. Security
    - Must be authenticated
    - Must be in the same company
    - Must be super admin or sales department manager
*/

-- Allow super admins and sales managers to delete links
CREATE POLICY "Admins can delete sales links"
  ON sales_tracking_links
  FOR DELETE
  TO authenticated
  USING (
    company_id IN (
      SELECT company_id FROM profiles WHERE id = auth.uid()
    )
    AND (
      -- Super admin
      EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND company_id = sales_tracking_links.company_id 
        AND is_superadmin = true
      )
      OR
      -- Sales department manager
      EXISTS (
        SELECT 1 FROM departments d
        JOIN employees e ON e.department_id = d.id
        WHERE d.name = 'Commercial'
        AND d.company_id = sales_tracking_links.company_id
        AND d.manager_id = auth.uid()
      )
    )
  );
