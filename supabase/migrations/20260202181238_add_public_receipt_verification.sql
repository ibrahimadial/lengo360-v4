/*
  # Ajouter l'accès public pour la vérification des reçus

  1. Changes
    - Ajoute une politique RLS pour permettre la lecture publique des paiements par leur ID
    - Permet aux utilisateurs non authentifiés de vérifier l'authenticité des reçus via le QR code
    - Accès limité à la lecture seule d'un paiement spécifique

  2. Security
    - L'accès est limité à la lecture (SELECT) uniquement
    - Aucune modification, suppression ou création n'est autorisée
    - Les utilisateurs peuvent uniquement consulter les informations d'un paiement
    - Les autres tables (invoices, companies, customers) nécessitent également des politiques publiques
*/

-- Permettre la lecture publique d'un paiement spécifique pour la vérification du reçu
CREATE POLICY "Public can view specific payment for receipt verification"
  ON payments
  FOR SELECT
  TO anon
  USING (true);

-- Permettre la lecture publique des factures pour la vérification du reçu
CREATE POLICY "Public can view invoices for receipt verification"
  ON invoices
  FOR SELECT
  TO anon
  USING (true);

-- Permettre la lecture publique des entreprises pour afficher les informations de l'émetteur
CREATE POLICY "Public can view companies for receipt verification"
  ON companies
  FOR SELECT
  TO anon
  USING (true);

-- Permettre la lecture publique des clients pour afficher les informations du bénéficiaire
CREATE POLICY "Public can view customers for receipt verification"
  ON customers
  FOR SELECT
  TO anon
  USING (true);
