/*
  # Add Employee Availability Status
  
  1. Changes
    - Add availability_status column to employees table
    - Add availability_message column for custom status messages
    - Add indexes for better query performance
    
  2. Status Options
    - available: Disponible
    - busy: Occupé
    - away: Absent
    - dnd: Ne pas déranger (Do Not Disturb)
    - offline: Hors ligne
    
  3. Security
    - Employees can update their own status
*/

-- Add availability status columns
ALTER TABLE employees
ADD COLUMN IF NOT EXISTS availability_status text DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'away', 'dnd', 'offline')),
ADD COLUMN IF NOT EXISTS availability_message text,
ADD COLUMN IF NOT EXISTS status_updated_at timestamptz DEFAULT now();

-- Create index for faster status queries
CREATE INDEX IF NOT EXISTS idx_employees_availability ON employees(availability_status);
CREATE INDEX IF NOT EXISTS idx_employees_company_availability ON employees(company_id, availability_status);

-- Update existing employees to have 'available' status
UPDATE employees
SET availability_status = 'available'
WHERE availability_status IS NULL;

-- Add RLS policy for employees to update their own status
CREATE POLICY "Employees can update own availability status"
  ON employees
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);