/*
  # Système de Profil Commercial et Liens de Prospection

  1. Nouvelles Tables
    - `sales_tracking_links` - Liens de prospection générés par commerciaux
    - `sales_link_visits` - Tracking des visites de liens
    - `sales_targets` - Objectifs commerciaux
    - `sales_commissions` - Commissions commerciales

  2. Amélioration de sales_representatives
    - Colonnes pour profil enrichi

  3. Sécurité
    - Enable RLS sur toutes les tables
    - Politiques pour commerciaux et managers
*/

-- Amélioration de la table sales_representatives
ALTER TABLE sales_representatives 
ADD COLUMN IF NOT EXISTS avatar_url text,
ADD COLUMN IF NOT EXISTS signature text,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS territory text,
ADD COLUMN IF NOT EXISTS specialties text[],
ADD COLUMN IF NOT EXISTS default_commission_rate numeric DEFAULT 10,
ADD COLUMN IF NOT EXISTS phone_country_code text DEFAULT '+224',
ADD COLUMN IF NOT EXISTS whatsapp text,
ADD COLUMN IF NOT EXISTS linkedin_url text,
ADD COLUMN IF NOT EXISTS employee_id uuid REFERENCES employees(id);

-- Créer un index sur employee_id
CREATE INDEX IF NOT EXISTS idx_sales_reps_employee_id ON sales_representatives(employee_id);

-- Table des liens de prospection
CREATE TABLE IF NOT EXISTS sales_tracking_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id uuid NOT NULL REFERENCES sales_representatives(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  unique_code text NOT NULL UNIQUE,
  custom_slug text,
  qr_code_url text,
  landing_page_config jsonb DEFAULT '{
    "title": "Contactez-moi",
    "description": "Je suis à votre disposition pour répondre à vos besoins",
    "show_products": true,
    "show_services": true,
    "fields": ["name", "email", "phone", "company", "message"]
  }'::jsonb,
  is_active boolean DEFAULT true,
  total_visits integer DEFAULT 0,
  total_conversions integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_sales_links_unique_code ON sales_tracking_links(unique_code);
CREATE INDEX IF NOT EXISTS idx_sales_links_sales_rep ON sales_tracking_links(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_sales_links_company ON sales_tracking_links(company_id);

-- Table tracking des visites
CREATE TABLE IF NOT EXISTS sales_link_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES sales_tracking_links(id) ON DELETE CASCADE,
  visitor_ip text,
  visitor_country text,
  visitor_city text,
  user_agent text,
  referrer text,
  converted boolean DEFAULT false,
  contact_id uuid REFERENCES crm_contacts(id),
  visited_at timestamptz DEFAULT now()
);

-- Index pour analytics
CREATE INDEX IF NOT EXISTS idx_visits_link_id ON sales_link_visits(link_id);
CREATE INDEX IF NOT EXISTS idx_visits_visited_at ON sales_link_visits(visited_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_converted ON sales_link_visits(converted) WHERE converted = true;

-- Table des objectifs
CREATE TABLE IF NOT EXISTS sales_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id uuid NOT NULL REFERENCES sales_representatives(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  period_type text NOT NULL CHECK (period_type IN ('monthly', 'quarterly', 'yearly')),
  period_start date NOT NULL,
  period_end date NOT NULL,
  target_revenue numeric NOT NULL DEFAULT 0,
  target_new_clients integer NOT NULL DEFAULT 0,
  target_opportunities integer NOT NULL DEFAULT 0,
  current_revenue numeric DEFAULT 0,
  current_clients integer DEFAULT 0,
  current_opportunities integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index pour recherche d'objectifs
CREATE INDEX IF NOT EXISTS idx_targets_sales_rep ON sales_targets(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_targets_period ON sales_targets(period_start, period_end);

-- Table des commissions
CREATE TABLE IF NOT EXISTS sales_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id uuid NOT NULL REFERENCES sales_representatives(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES invoices(id),
  order_id uuid REFERENCES orders(id),
  amount numeric NOT NULL,
  commission_rate numeric NOT NULL,
  commission_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
  paid_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Index pour calculs de commissions
CREATE INDEX IF NOT EXISTS idx_commissions_sales_rep ON sales_commissions(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_commissions_status ON sales_commissions(status);
CREATE INDEX IF NOT EXISTS idx_commissions_created_at ON sales_commissions(created_at DESC);

-- Enable RLS
ALTER TABLE sales_tracking_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_link_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_commissions ENABLE ROW LEVEL SECURITY;

-- Politiques RLS pour sales_tracking_links
CREATE POLICY "Commerciaux peuvent voir leurs propres liens"
  ON sales_tracking_links FOR SELECT
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND company_id = sales_tracking_links.company_id
        AND is_superadmin = true
      )
    )
  );

CREATE POLICY "Commerciaux peuvent créer leurs liens"
  ON sales_tracking_links FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND sales_rep_id IN (
      SELECT id FROM sales_representatives 
      WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Commerciaux peuvent modifier leurs liens"
  ON sales_tracking_links FOR UPDATE
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND company_id = sales_tracking_links.company_id
        AND is_superadmin = true
      )
    )
  );

-- Politiques RLS pour sales_link_visits
CREATE POLICY "Commerciaux peuvent voir visites de leurs liens"
  ON sales_link_visits FOR SELECT
  TO authenticated
  USING (
    link_id IN (
      SELECT id FROM sales_tracking_links 
      WHERE sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
      OR company_id IN (
        SELECT company_id FROM profiles 
        WHERE id = auth.uid() AND is_superadmin = true
      )
    )
  );

CREATE POLICY "Insertion publique des visites"
  ON sales_link_visits FOR INSERT
  WITH CHECK (true);

-- Politiques RLS pour sales_targets
CREATE POLICY "Commerciaux peuvent voir leurs objectifs"
  ON sales_targets FOR SELECT
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND company_id = sales_targets.company_id
        AND is_superadmin = true
      )
    )
  );

CREATE POLICY "Super admin peut gérer objectifs"
  ON sales_targets FOR ALL
  TO authenticated
  USING (
    company_id IN (
      SELECT company_id FROM profiles 
      WHERE id = auth.uid() AND is_superadmin = true
    )
  );

-- Politiques RLS pour sales_commissions
CREATE POLICY "Commerciaux peuvent voir leurs commissions"
  ON sales_commissions FOR SELECT
  TO authenticated
  USING (
    company_id IN (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      sales_rep_id IN (
        SELECT id FROM sales_representatives 
        WHERE employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND company_id = sales_commissions.company_id
        AND is_superadmin = true
      )
    )
  );

CREATE POLICY "Super admin peut gérer commissions"
  ON sales_commissions FOR ALL
  TO authenticated
  USING (
    company_id IN (
      SELECT company_id FROM profiles 
      WHERE id = auth.uid() AND is_superadmin = true
    )
  );

-- Fonction pour générer un code unique
CREATE OR REPLACE FUNCTION generate_unique_link_code()
RETURNS text AS $$
DECLARE
  new_code text;
  done bool;
BEGIN
  done := false;
  WHILE NOT done LOOP
    new_code := lower(substr(md5(random()::text), 1, 8));
    done := NOT EXISTS(SELECT 1 FROM sales_tracking_links WHERE unique_code = new_code);
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour incrémenter le compteur de visites
CREATE OR REPLACE FUNCTION increment_link_visits()
RETURNS trigger AS $$
BEGIN
  UPDATE sales_tracking_links
  SET total_visits = total_visits + 1,
      updated_at = now()
  WHERE id = NEW.link_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_visit_increment
  AFTER INSERT ON sales_link_visits
  FOR EACH ROW
  EXECUTE FUNCTION increment_link_visits();

-- Trigger pour incrémenter le compteur de conversions
CREATE OR REPLACE FUNCTION increment_link_conversions()
RETURNS trigger AS $$
BEGIN
  IF NEW.converted = true AND (OLD.converted IS NULL OR OLD.converted = false) THEN
    UPDATE sales_tracking_links
    SET total_conversions = total_conversions + 1,
        updated_at = now()
    WHERE id = NEW.link_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_conversion_increment
  AFTER INSERT OR UPDATE ON sales_link_visits
  FOR EACH ROW
  EXECUTE FUNCTION increment_link_conversions();

-- Fonction pour créer automatiquement une commission lors d'une vente
CREATE OR REPLACE FUNCTION auto_create_commission()
RETURNS trigger AS $$
DECLARE
  v_sales_rep_id uuid;
  v_commission_rate numeric;
  v_commission_amount numeric;
BEGIN
  -- Récupérer le commercial de la facture
  SELECT created_by INTO v_sales_rep_id
  FROM invoices
  WHERE id = NEW.invoice_id;

  -- Vérifier si le créateur est un commercial
  IF v_sales_rep_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM sales_representatives WHERE employee_id IN (
      SELECT id FROM employees WHERE user_id = v_sales_rep_id
    )
  ) THEN
    -- Récupérer le taux de commission
    SELECT default_commission_rate INTO v_commission_rate
    FROM sales_representatives
    WHERE employee_id IN (SELECT id FROM employees WHERE user_id = v_sales_rep_id)
    LIMIT 1;

    -- Calculer la commission
    v_commission_amount := NEW.amount * (v_commission_rate / 100);

    -- Insérer la commission
    INSERT INTO sales_commissions (
      sales_rep_id,
      company_id,
      invoice_id,
      amount,
      commission_rate,
      commission_amount,
      status
    )
    SELECT 
      sr.id,
      NEW.company_id,
      NEW.invoice_id,
      NEW.amount,
      v_commission_rate,
      v_commission_amount,
      'pending'
    FROM sales_representatives sr
    JOIN employees e ON e.id = sr.employee_id
    WHERE e.user_id = v_sales_rep_id
    LIMIT 1;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger sur les paiements pour créer les commissions
CREATE TRIGGER on_payment_create_commission
  AFTER INSERT ON payments
  FOR EACH ROW
  WHEN (NEW.invoice_id IS NOT NULL AND NEW.status = 'completed')
  EXECUTE FUNCTION auto_create_commission();