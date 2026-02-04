/*
  # Ajout des champs de qualification détaillée pour les prospects

  1. Nouveaux champs ajoutés
    - **Section 2: Profil de l'activité**
      - `activity_type` (type d'activité)
      - `activity_level` (niveau d'activité estimé)
      - `customer_flow` (flux clients observé)
    
    - **Section 3: Système actuel**
      - `current_payment_mode` (mode d'encaissement principal)
      - `observed_problems` (problèmes visibles - array)
    
    - **Section 4: Intérêt du prospect**
      - `presentation_reaction` (réaction à la présentation)
      - `prospect_key_phrase` (phrase exacte du prospect)
    
    - **Section 5: Capacité & décision**
      - `decision_maker_present` (décideur présent)
      - `decision_maker_name` (nom du décideur à contacter)
      - `decision_maker_function` (fonction du décideur)
      - `decision_maker_contact` (contact du décideur)
      - `payment_capacity` (capacité de paiement estimée)
    
    - **Section 6: Prochaine action**
      - `next_action` (action prévue)
      - `follow_up_date` (date de suivi)
      - `follow_up_responsible` (responsable du suivi)
    
    - **Section 7: Commentaire libre**
      - `agent_comment` (commentaire libre de l'agent)
    
    - **Section 8: Scoring**
      - `interest_score` (intérêt sur 5)
      - `urgency_score` (urgence sur 5)
      - `capacity_score` (capacité sur 5)
      - `total_score` (score total sur 15)
      - `lead_temperature` (chaud/tiède/froid)

  2. Sécurité
    - Les champs sont optionnels pour permettre la saisie rapide
    - RLS policies existantes s'appliquent automatiquement
*/

-- Section 2: Profil de l'activité
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS activity_type text,
ADD COLUMN IF NOT EXISTS activity_level text CHECK (activity_level IN ('Faible', 'Moyen', 'Élevé')),
ADD COLUMN IF NOT EXISTS customer_flow text CHECK (customer_flow IN ('Faible', 'Moyen', 'Élevé'));

-- Section 3: Système actuel
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS current_payment_mode text,
ADD COLUMN IF NOT EXISTS observed_problems text[];

-- Section 4: Intérêt du prospect
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS presentation_reaction text CHECK (presentation_reaction IN ('Très intéressé', 'Intéressé', 'Neutre', 'Peu intéressé', 'Refus clair')),
ADD COLUMN IF NOT EXISTS prospect_key_phrase text;

-- Section 5: Capacité & décision
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS decision_maker_present boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS decision_maker_name text,
ADD COLUMN IF NOT EXISTS decision_maker_function text,
ADD COLUMN IF NOT EXISTS decision_maker_contact text,
ADD COLUMN IF NOT EXISTS payment_capacity text CHECK (payment_capacity IN ('Faible', 'Moyenne', 'Bonne'));

-- Section 6: Prochaine action
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS next_action text CHECK (next_action IN ('Rappel', 'Démonstration', 'Envoi d''offre', 'Abandon')),
ADD COLUMN IF NOT EXISTS follow_up_date date,
ADD COLUMN IF NOT EXISTS follow_up_responsible uuid REFERENCES profiles(id);

-- Section 7: Commentaire libre
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS agent_comment text;

-- Section 8: Scoring
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS interest_score integer CHECK (interest_score BETWEEN 1 AND 5),
ADD COLUMN IF NOT EXISTS urgency_score integer CHECK (urgency_score BETWEEN 1 AND 5),
ADD COLUMN IF NOT EXISTS capacity_score integer CHECK (capacity_score BETWEEN 1 AND 5),
ADD COLUMN IF NOT EXISTS total_score integer CHECK (total_score BETWEEN 0 AND 15),
ADD COLUMN IF NOT EXISTS lead_temperature text CHECK (lead_temperature IN ('Chaud', 'Tiède', 'Froid'));

-- Index pour améliorer les performances des recherches par scoring
CREATE INDEX IF NOT EXISTS idx_customers_lead_temperature ON customers(lead_temperature);
CREATE INDEX IF NOT EXISTS idx_customers_total_score ON customers(total_score DESC);
CREATE INDEX IF NOT EXISTS idx_customers_follow_up_date ON customers(follow_up_date);
CREATE INDEX IF NOT EXISTS idx_customers_next_action ON customers(next_action);

-- Commentaires pour documentation
COMMENT ON COLUMN customers.activity_type IS 'Type d''activité: Commerce, Service, Restaurant/Bar, Pharmacie, Boutique en ligne, Autre';
COMMENT ON COLUMN customers.activity_level IS 'Niveau d''activité estimé par l''agent';
COMMENT ON COLUMN customers.customer_flow IS 'Flux clients observé sur le terrain';
COMMENT ON COLUMN customers.current_payment_mode IS 'Mode d''encaissement principal: Cash, Mobile Money, Carte bancaire, Mixte, Aucun système clair';
COMMENT ON COLUMN customers.observed_problems IS 'Problèmes visibles ou déclarés (array)';
COMMENT ON COLUMN customers.presentation_reaction IS 'Réaction du prospect à la présentation';
COMMENT ON COLUMN customers.prospect_key_phrase IS 'Phrase exacte du prospect (mot clé commercial)';
COMMENT ON COLUMN customers.decision_maker_present IS 'Le décideur était-il présent lors de la visite?';
COMMENT ON COLUMN customers.payment_capacity IS 'Capacité de paiement estimée';
COMMENT ON COLUMN customers.next_action IS 'Prochaine action prévue';
COMMENT ON COLUMN customers.follow_up_date IS 'Date de suivi prévue';
COMMENT ON COLUMN customers.follow_up_responsible IS 'ID du commercial responsable du suivi';
COMMENT ON COLUMN customers.agent_comment IS 'Commentaire libre de l''agent terrain';
COMMENT ON COLUMN customers.interest_score IS 'Score d''intérêt sur 5 étoiles';
COMMENT ON COLUMN customers.urgency_score IS 'Score d''urgence sur 5 étoiles';
COMMENT ON COLUMN customers.capacity_score IS 'Score de capacité sur 5 étoiles';
COMMENT ON COLUMN customers.total_score IS 'Score total sur 15 (intérêt + urgence + capacité)';
COMMENT ON COLUMN customers.lead_temperature IS 'Classification du lead: Chaud (≥11), Tiède (7-10), Froid (≤6)';
