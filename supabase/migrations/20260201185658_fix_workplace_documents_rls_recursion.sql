/*
  # Fix Workplace Documents RLS Recursion Issue

  1. Changes
    - Drop existing policies on workplace_documents that cause recursion
    - Create new policies that use auth.uid() directly without subqueries on profiles
    - Use a security definer function to safely get the user's company_id

  2. Security
    - Users can view documents in their company
    - Users can upload documents to their company
    - Users can delete their own documents

  3. Notes
    - This fixes the issue where document count shows 0 due to RLS recursion
    - The function bypasses RLS to get company_id safely
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view documents in their company" ON workplace_documents;
DROP POLICY IF EXISTS "Users can upload documents" ON workplace_documents;
DROP POLICY IF EXISTS "Users can delete their own documents" ON workplace_documents;

-- Create a security definer function to get user's company_id
CREATE OR REPLACE FUNCTION get_user_company_id(user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT company_id FROM profiles WHERE id = user_id LIMIT 1;
$$;

-- Create improved RLS policies using the security definer function
CREATE POLICY "Users can view documents in their company"
  ON workplace_documents
  FOR SELECT
  TO authenticated
  USING (company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Users can upload documents"
  ON workplace_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = get_user_company_id(auth.uid())
    AND uploaded_by = auth.uid()
  );

CREATE POLICY "Users can update their own documents"
  ON workplace_documents
  FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (
    company_id = get_user_company_id(auth.uid())
    AND uploaded_by = auth.uid()
  );

CREATE POLICY "Users can delete their own documents"
  ON workplace_documents
  FOR DELETE
  TO authenticated
  USING (uploaded_by = auth.uid());