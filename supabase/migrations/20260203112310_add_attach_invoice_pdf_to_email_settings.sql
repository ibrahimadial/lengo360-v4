/*
  # Ajout de l'option pour joindre les factures en PDF aux emails
  
  1. Modifications
    - Ajout de la colonne `attach_invoice_pdf` à la table `email_settings`
      - Type: boolean
      - Default: false
      - Description: Active/désactive l'envoi automatique du PDF de la facture en pièce jointe
  
  2. Notes
    - Par défaut désactivé pour éviter les problèmes de taille de pièce jointe
    - L'utilisateur peut activer cette option dans les paramètres d'email
    - Compatible avec tous les fournisseurs d'email (SMTP, Elastic Email, AWS SES)
*/

-- Ajouter la colonne attach_invoice_pdf
ALTER TABLE email_settings
ADD COLUMN IF NOT EXISTS attach_invoice_pdf boolean DEFAULT false;