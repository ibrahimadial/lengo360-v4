/*
  # Add Public Prospect Interaction Tracking
  
  1. Changes
    - Allow anonymous users to create CRM interactions for prospects
    - Allow anonymous users to update sales_link_visits for conversion tracking
    - Allow anonymous users to update sales_tracking_links conversion counter
  
  2. Security
    - Restricted to specific use cases
    - No access to sensitive data
*/

-- Allow public to create CRM interactions for prospect submissions
DROP POLICY IF EXISTS "Public can create prospect interactions" ON crm_interactions;
CREATE POLICY "Public can create prospect interactions"
  ON crm_interactions
  FOR INSERT
  TO anon
  WITH CHECK (
    interaction_type = 'formulaire'
    AND subject LIKE '%lien de prospection%'
  );

-- Allow public to update link visits for conversion tracking
DROP POLICY IF EXISTS "Public can update visit conversions" ON sales_link_visits;
CREATE POLICY "Public can update visit conversions"
  ON sales_link_visits
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (converted = true);

-- Allow public to update tracking link conversion counter
DROP POLICY IF EXISTS "Public can update link conversion stats" ON sales_tracking_links;
CREATE POLICY "Public can update link conversion stats"
  ON sales_tracking_links
  FOR UPDATE
  TO anon
  USING (is_active = true)
  WITH CHECK (is_active = true);
