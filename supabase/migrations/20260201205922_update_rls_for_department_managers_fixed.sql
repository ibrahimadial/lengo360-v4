/*
  # Mise à jour des RLS pour les Chefs de Département
  
  1. Mise à jour des Policies
    - Donne aux chefs de département un accès complet aux données de leur département
    - Les chefs de département peuvent gérer les employés, tâches, projets, etc. de leur département
    - Maintient la séparation entre départements
  
  2. Tables concernées
    - employees (accès aux employés du département)
    - personal_tasks (accès aux tâches personnelles du département)
    - leave_requests (gestion des demandes de congés du département)
    - break_requests (gestion des demandes de pause du département)
    - time_entries (accès aux temps de travail du département)
  
  3. Sécurité
    - Les chefs de département ne peuvent accéder qu'aux données de leur département
    - Les Super Admin gardent un accès global
    - Les Admin gardent un accès à toute l'entreprise
*/

-- ============================================================================
-- EMPLOYEES - Accès pour les chefs de département
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les employés de leur département
DROP POLICY IF EXISTS "Department managers can view their department employees" ON employees;
CREATE POLICY "Department managers can view their department employees"
ON employees FOR SELECT
TO authenticated
USING (
  department_id IN (
    SELECT id FROM departments WHERE manager_id = auth.uid()
  )
);

-- Policy pour que les chefs de département puissent mettre à jour les employés de leur département
DROP POLICY IF EXISTS "Department managers can update their department employees" ON employees;
CREATE POLICY "Department managers can update their department employees"
ON employees FOR UPDATE
TO authenticated
USING (
  department_id IN (
    SELECT id FROM departments WHERE manager_id = auth.uid()
  )
)
WITH CHECK (
  department_id IN (
    SELECT id FROM departments WHERE manager_id = auth.uid()
  )
);

-- Policy pour que les chefs de département puissent insérer des employés dans leur département
DROP POLICY IF EXISTS "Department managers can insert employees in their department" ON employees;
CREATE POLICY "Department managers can insert employees in their department"
ON employees FOR INSERT
TO authenticated
WITH CHECK (
  department_id IN (
    SELECT id FROM departments WHERE manager_id = auth.uid()
  )
);

-- ============================================================================
-- PERSONAL_TASKS - Accès pour les chefs de département
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les tâches de leur département
DROP POLICY IF EXISTS "Department managers can view department tasks" ON personal_tasks;
CREATE POLICY "Department managers can view department tasks"
ON personal_tasks FOR SELECT
TO authenticated
USING (
  user_id IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Policy pour que les chefs de département puissent gérer les tâches de leur département
DROP POLICY IF EXISTS "Department managers can manage department tasks" ON personal_tasks;
CREATE POLICY "Department managers can manage department tasks"
ON personal_tasks FOR ALL
TO authenticated
USING (
  user_id IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
)
WITH CHECK (
  user_id IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- ============================================================================
-- LEAVE_REQUESTS - Gestion pour les chefs de département
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les demandes de congés de leur département
DROP POLICY IF EXISTS "Department managers can view department leave requests" ON leave_requests;
CREATE POLICY "Department managers can view department leave requests"
ON leave_requests FOR SELECT
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Policy pour que les chefs de département puissent approuver/rejeter les demandes de leur département
DROP POLICY IF EXISTS "Department managers can manage department leave requests" ON leave_requests;
CREATE POLICY "Department managers can manage department leave requests"
ON leave_requests FOR UPDATE
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
)
WITH CHECK (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- ============================================================================
-- BREAK_REQUESTS - Gestion pour les chefs de département
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les demandes de pause de leur département
DROP POLICY IF EXISTS "Department managers can view department break requests" ON break_requests;
CREATE POLICY "Department managers can view department break requests"
ON break_requests FOR SELECT
TO authenticated
USING (
  requested_by IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Policy pour que les chefs de département puissent gérer les demandes de pause de leur département
DROP POLICY IF EXISTS "Department managers can manage department break requests" ON break_requests;
CREATE POLICY "Department managers can manage department break requests"
ON break_requests FOR UPDATE
TO authenticated
USING (
  requested_by IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
)
WITH CHECK (
  requested_by IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- ============================================================================
-- TIME_ENTRIES - Accès pour les chefs de département
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les entrées de temps de leur département
DROP POLICY IF EXISTS "Department managers can view department time entries" ON time_entries;
CREATE POLICY "Department managers can view department time entries"
ON time_entries FOR SELECT
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Policy pour que les chefs de département puissent gérer les entrées de temps de leur département
DROP POLICY IF EXISTS "Department managers can update department time entries" ON time_entries;
CREATE POLICY "Department managers can update department time entries"
ON time_entries FOR UPDATE
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
)
WITH CHECK (
  employee_id IN (
    SELECT id FROM employees 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- ============================================================================
-- TASKS - Accès pour les chefs de département (basé sur assigned_to)
-- ============================================================================

-- Policy pour que les chefs de département puissent voir les tâches assignées à leur département
DROP POLICY IF EXISTS "Department managers can view department assigned tasks" ON tasks;
CREATE POLICY "Department managers can view department assigned tasks"
ON tasks FOR SELECT
TO authenticated
USING (
  assigned_to IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Policy pour que les chefs de département puissent gérer les tâches de leur département
DROP POLICY IF EXISTS "Department managers can manage department assigned tasks" ON tasks;
CREATE POLICY "Department managers can manage department assigned tasks"
ON tasks FOR ALL
TO authenticated
USING (
  assigned_to IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
)
WITH CHECK (
  assigned_to IN (
    SELECT id FROM profiles 
    WHERE department_id IN (
      SELECT id FROM departments WHERE manager_id = auth.uid()
    )
  )
);

-- Créer des index pour améliorer les performances des requêtes
CREATE INDEX IF NOT EXISTS idx_employees_department_id ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_profiles_department_id ON profiles(department_id) WHERE department_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_departments_manager_id ON departments(manager_id) WHERE manager_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to) WHERE assigned_to IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_time_entries_employee_id ON time_entries(employee_id);
