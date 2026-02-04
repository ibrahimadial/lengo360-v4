/*
  # Correction des politiques RLS pour workplace_posts avec référence employees
  
  1. Modifications
    - Mettre à jour la politique INSERT pour vérifier que l'author_id (employee_id) appartient à l'utilisateur connecté
    - Mettre à jour la politique UPDATE pour vérifier l'ownership via la table employees
    - Mettre à jour la politique DELETE pour vérifier l'ownership via la table employees
  
  2. Sécurité
    - L'utilisateur ne peut créer des posts qu'avec un employee_id qui lui appartient
    - L'utilisateur ne peut modifier/supprimer que ses propres posts
*/

-- DROP existing policies
DROP POLICY IF EXISTS "Users can create posts in their company" ON workplace_posts;
DROP POLICY IF EXISTS "Users can update their own posts" ON workplace_posts;
DROP POLICY IF EXISTS "Users can delete their own posts" ON workplace_posts;

-- CREATE new corrected policies

-- Policy for INSERT: user can only create posts with their own employee_id
CREATE POLICY "Users can create posts in their company"
  ON workplace_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM profiles WHERE id = auth.uid()
    )
    AND author_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Policy for UPDATE: user can only update posts created by their employee record
CREATE POLICY "Users can update their own posts"
  ON workplace_posts FOR UPDATE
  TO authenticated
  USING (
    author_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    author_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Policy for DELETE: user can only delete posts created by their employee record
CREATE POLICY "Users can delete their own posts"
  ON workplace_posts FOR DELETE
  TO authenticated
  USING (
    author_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );
