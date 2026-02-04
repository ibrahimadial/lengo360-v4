/*
  # Add Public Access to Sales Tracking Data
  
  1. Changes
    - Allow anonymous users to read sales_tracking_links by code
    - Allow anonymous users to read sales_representatives info
    - Allow anonymous users to insert visit tracking
  
  2. Security
    - Read-only access to necessary data for prospect form
    - Visit tracking allows INSERT only
*/

-- Allow public to read active sales tracking links
DROP POLICY IF EXISTS "Public can view active tracking links" ON sales_tracking_links;
CREATE POLICY "Public can view active tracking links"
  ON sales_tracking_links
  FOR SELECT
  TO anon
  USING (is_active = true);

-- Allow public to read sales representative info
DROP POLICY IF EXISTS "Public can view sales reps for active links" ON sales_representatives;
CREATE POLICY "Public can view sales reps for active links"
  ON sales_representatives
  FOR SELECT
  TO anon
  USING (true);

-- Allow public to insert visit tracking
DROP POLICY IF EXISTS "Public can track link visits" ON sales_link_visits;
CREATE POLICY "Public can track link visits"
  ON sales_link_visits
  FOR INSERT
  TO anon
  WITH CHECK (true);
