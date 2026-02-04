/*
  # Allow Public Field Form Submissions
  
  1. Changes
    - Allow anonymous users to submit field forms via public links
    - Submissions must be linked to a valid active sales tracking link
  
  2. Security
    - Anonymous users can only insert submissions
    - Submissions must have a valid sales_rep_id and company_id
    - The sales tracking link must be active and of type 'commercial'
*/

-- Allow public to submit field forms via commercial links
CREATE POLICY "Public can submit field forms via commercial links"
  ON field_form_submissions
  FOR INSERT
  TO anon
  WITH CHECK (
    sales_rep_id IS NOT NULL
    AND company_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM sales_tracking_links
      WHERE sales_tracking_links.sales_rep_id = field_form_submissions.sales_rep_id
      AND sales_tracking_links.company_id = field_form_submissions.company_id
      AND sales_tracking_links.is_active = true
      AND sales_tracking_links.link_type = 'commercial'
    )
  );
