/*
  # Add Public Prospect Creation Policy
  
  1. Changes
    - Add INSERT policy to allow public creation of prospects via sales links
    - Restrict to only prospect status
    - Add SELECT policy for public access to company data for prospect form
  
  2. Security
    - Only allows inserting prospects (account_status='prospect')
    - Does not allow modifying existing data
    - Company data is readable for displaying company info on prospect page
*/

-- Allow public users to create prospects
CREATE POLICY "Public can create prospects via sales links"
  ON customers
  FOR INSERT
  TO anon
  WITH CHECK (
    account_status = 'prospect'
    AND sales_rep IS NOT NULL
    AND company_id IS NOT NULL
  );

-- Allow public to read company basic info for the prospect page
DROP POLICY IF EXISTS "Public can view company basic info for prospects" ON companies;
CREATE POLICY "Public can view company basic info for prospects"
  ON companies
  FOR SELECT
  TO anon
  USING (true);
