/*
  # Système de Formulaires de Prospection Commerciale
  
  1. Nouvelles Tables
    - `field_form_templates` : Modèles de formulaires créés par les admins
    - `field_form_submissions` : Réponses aux formulaires par les commerciaux
    - `field_form_fields` : Configuration des champs du formulaire
  
  2. Sécurité
    - RLS activé sur toutes les tables
    - Super admins et chefs commerciaux peuvent créer des templates
    - Commerciaux peuvent soumettre des formulaires
    - Tout le monde dans l'entreprise peut voir les soumissions
  
  3. Fonctionnalités
    - Templates personnalisables
    - Champs prédéfinis avec options multiples
    - Liaison automatique avec prospects/clients
    - Suivi des soumissions par commercial
*/

-- Table des modèles de formulaires
CREATE TABLE IF NOT EXISTS field_form_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Table des champs de formulaire (structure JSON)
CREATE TABLE IF NOT EXISTS field_form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid REFERENCES field_form_templates(id) ON DELETE CASCADE NOT NULL,
  section_name text NOT NULL,
  field_name text NOT NULL,
  field_type text NOT NULL CHECK (field_type IN ('text', 'email', 'phone', 'textarea', 'select', 'radio', 'checkbox', 'date', 'datetime')),
  field_label text NOT NULL,
  options jsonb,
  is_required boolean DEFAULT false,
  order_index integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Table des soumissions de formulaires
CREATE TABLE IF NOT EXISTS field_form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  template_id uuid REFERENCES field_form_templates(id) ON DELETE SET NULL,
  template_name text NOT NULL,
  submitted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  sales_rep_id uuid REFERENCES sales_representatives(id) ON DELETE SET NULL,
  
  -- Données du prospect
  prospect_name text,
  prospect_firstname text,
  prospect_role text,
  prospect_company text,
  prospect_phone text,
  prospect_whatsapp text,
  prospect_email text,
  prospect_city text,
  prospect_country text,
  
  -- Profil activité
  business_type text,
  business_sector text,
  business_size text,
  
  -- Besoin
  main_challenge text,
  current_solution text,
  pain_points text,
  
  -- Maturité
  priority_level text,
  has_budget text,
  decision_maker text,
  
  -- Contact
  how_heard text,
  desired_action text,
  availability_date date,
  availability_time text,
  
  -- Données complètes en JSON
  form_data jsonb NOT NULL,
  
  -- Statut
  status text DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'converted', 'rejected')),
  notes text,
  
  -- Liaison
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  opportunity_id uuid REFERENCES crm_opportunities(id) ON DELETE SET NULL,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_field_form_templates_company ON field_form_templates(company_id);
CREATE INDEX IF NOT EXISTS idx_field_form_fields_template ON field_form_fields(template_id);
CREATE INDEX IF NOT EXISTS idx_field_form_submissions_company ON field_form_submissions(company_id);
CREATE INDEX IF NOT EXISTS idx_field_form_submissions_sales_rep ON field_form_submissions(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_field_form_submissions_status ON field_form_submissions(status);

-- Enable RLS
ALTER TABLE field_form_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_form_submissions ENABLE ROW LEVEL SECURITY;

-- Policies for field_form_templates
CREATE POLICY "Users can view templates in their company"
  ON field_form_templates FOR SELECT
  TO authenticated
  USING (company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can create templates"
  ON field_form_templates FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_templates.company_id AND is_superadmin = true)
      OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_templates.company_id AND d.manager_id = auth.uid())
    )
  );

CREATE POLICY "Admins can update templates"
  ON field_form_templates FOR UPDATE
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_templates.company_id AND is_superadmin = true)
      OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_templates.company_id AND d.manager_id = auth.uid())
    )
  );

CREATE POLICY "Admins can delete templates"
  ON field_form_templates FOR DELETE
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_templates.company_id AND is_superadmin = true)
      OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_templates.company_id AND d.manager_id = auth.uid())
    )
  );

-- Policies for field_form_fields
CREATE POLICY "Users can view fields in their company"
  ON field_form_fields FOR SELECT
  TO authenticated
  USING (template_id IN (SELECT id FROM field_form_templates WHERE company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())));

CREATE POLICY "Admins can manage fields"
  ON field_form_fields FOR ALL
  TO authenticated
  USING (
    template_id IN (
      SELECT id FROM field_form_templates 
      WHERE company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
      AND (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_templates.company_id AND is_superadmin = true)
        OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_templates.company_id AND d.manager_id = auth.uid())
      )
    )
  );

-- Policies for field_form_submissions
CREATE POLICY "Users can view submissions in their company"
  ON field_form_submissions FOR SELECT
  TO authenticated
  USING (company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Sales reps can create submissions"
  ON field_form_submissions FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      submitted_by = auth.uid()
      OR sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
    )
  );

CREATE POLICY "Admins and submitters can update submissions"
  ON field_form_submissions FOR UPDATE
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      submitted_by = auth.uid()
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_submissions.company_id AND is_superadmin = true)
      OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_submissions.company_id AND d.manager_id = auth.uid())
    )
  );

CREATE POLICY "Admins can delete submissions"
  ON field_form_submissions FOR DELETE
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND company_id = field_form_submissions.company_id AND is_superadmin = true)
      OR EXISTS (SELECT 1 FROM departments d WHERE d.name = 'Commercial' AND d.company_id = field_form_submissions.company_id AND d.manager_id = auth.uid())
    )
  );

-- Fonction pour créer le template par défaut
CREATE OR REPLACE FUNCTION create_default_field_form_template(p_company_id uuid, p_created_by uuid)
RETURNS uuid AS $$
DECLARE
  v_template_id uuid;
BEGIN
  -- Créer le template
  INSERT INTO field_form_templates (company_id, name, description, created_by)
  VALUES (
    p_company_id,
    'Formulaire de Prospection Standard',
    'Formulaire complet pour qualifier les prospects lors des déplacements commerciaux',
    p_created_by
  )
  RETURNING id INTO v_template_id;
  
  -- Ajouter les champs - Section 1: Informations générales
  INSERT INTO field_form_fields (template_id, section_name, field_name, field_type, field_label, is_required, order_index)
  VALUES
    (v_template_id, 'Informations générales', 'nom', 'text', 'Nom', true, 1),
    (v_template_id, 'Informations générales', 'prenom', 'text', 'Prénom', true, 2),
    (v_template_id, 'Informations générales', 'fonction', 'text', 'Fonction / Rôle dans l''entreprise', true, 3),
    (v_template_id, 'Informations générales', 'entreprise', 'text', 'Nom de l''entreprise / activité', true, 4),
    (v_template_id, 'Informations générales', 'telephone', 'phone', 'Numéro de téléphone (WhatsApp)', true, 5),
    (v_template_id, 'Informations générales', 'email', 'email', 'Adresse email professionnelle', true, 6),
    (v_template_id, 'Informations générales', 'ville', 'text', 'Ville', true, 7),
    (v_template_id, 'Informations générales', 'pays', 'text', 'Pays', true, 8);
  
  -- Section 2: Profil de l'activité
  INSERT INTO field_form_fields (template_id, section_name, field_name, field_type, field_label, options, is_required, order_index)
  VALUES
    (v_template_id, 'Profil de l''activité', 'type_activite', 'radio', 'Type d''activité', 
     '["Commerce", "Prestataire de services", "Startup", "ONG / Association", "Institution", "Autre"]'::jsonb, true, 9),
    (v_template_id, 'Profil de l''activité', 'secteur', 'radio', 'Secteur d''activité', 
     '["Retail / Boutique", "Transport / Logistique", "Santé", "Éducation", "Restauration / Hôtellerie", "Digital / Tech", "Autre"]'::jsonb, true, 10),
    (v_template_id, 'Profil de l''activité', 'taille', 'radio', 'Taille de l''activité', 
     '["Auto-entrepreneur", "1–5 employés", "6–20 employés", "+20 employés"]'::jsonb, true, 11);
  
  -- Section 3: Problème / Besoin
  INSERT INTO field_form_fields (template_id, section_name, field_name, field_type, field_label, options, is_required, order_index)
  VALUES
    (v_template_id, 'Problème / Besoin', 'defi_principal', 'checkbox', 'Quel est aujourd''hui votre principal défi ?', 
     '["Encaisser facilement", "Gagner du temps", "Augmenter les ventes", "Réduire les erreurs / fraudes", "Mieux suivre les paiements", "Autre"]'::jsonb, true, 12),
    (v_template_id, 'Problème / Besoin', 'gestion_actuelle', 'checkbox', 'Comment gérez-vous actuellement ce besoin ?', 
     '["Cash", "Mobile Money", "Virement bancaire", "Solution digitale", "Aucun système clair"]'::jsonb, true, 13),
    (v_template_id, 'Problème / Besoin', 'problemes', 'textarea', 'Qu''est-ce qui ne fonctionne pas bien aujourd''hui ?', null, true, 14);
  
  -- Section 4: Intention & maturité
  INSERT INTO field_form_fields (template_id, section_name, field_name, field_type, field_label, options, is_required, order_index)
  VALUES
    (v_template_id, 'Intention & maturité', 'priorite', 'radio', 'À quel point ce besoin est-il prioritaire ?', 
     '["Urgent", "Important", "À moyen terme", "Simple curiosité"]'::jsonb, true, 15),
    (v_template_id, 'Intention & maturité', 'budget', 'radio', 'Avez-vous déjà un budget prévu pour ce type de solution ?', 
     '["Oui", "Non", "En réflexion"]'::jsonb, true, 16),
    (v_template_id, 'Intention & maturité', 'decideur', 'radio', 'Qui prend la décision finale ?', 
     '["Moi", "Associé", "Direction", "Autre"]'::jsonb, true, 17);
  
  -- Section 5: Point de contact
  INSERT INTO field_form_fields (template_id, section_name, field_name, field_type, field_label, options, is_required, order_index)
  VALUES
    (v_template_id, 'Point de contact & suite', 'comment_entendu', 'radio', 'Comment avez-vous entendu parler de nous ?', 
     '["Réseaux sociaux", "Recommandation", "Événement", "Publicité", "Autre"]'::jsonb, true, 18),
    (v_template_id, 'Point de contact & suite', 'souhait', 'checkbox', 'Souhaitez-vous :', 
     '["Une démonstration", "Un appel explicatif", "Une offre personnalisée", "Être rappelé plus tard"]'::jsonb, true, 19),
    (v_template_id, 'Point de contact & suite', 'disponibilite_jour', 'date', 'Disponibilité - Jour', null, false, 20),
    (v_template_id, 'Point de contact & suite', 'disponibilite_heure', 'text', 'Disponibilité - Heure', null, false, 21);
  
  RETURN v_template_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE field_form_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE field_form_submissions;
