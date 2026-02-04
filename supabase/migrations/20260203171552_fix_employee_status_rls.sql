/*
  # Fix Employee Availability Status RLS

  1. Changes
    - Drop and recreate RLS policy for employee status updates
    - Allow employees to update their own status via user_id or email match
    - Add better error handling

  2. Security
    - Employees can update their own availability status
    - Match by user_id OR email for better compatibility
*/

-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Employees can update own availability status" ON employees;

-- Create improved policy that matches by user_id OR email
CREATE POLICY "Employees can update own availability status"
  ON employees
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR
    (SELECT email FROM auth.users WHERE id = auth.uid()) = email
  )
  WITH CHECK (
    auth.uid() = user_id
    OR
    (SELECT email FROM auth.users WHERE id = auth.uid()) = email
  );
