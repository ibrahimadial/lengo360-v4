# Système d'authentification des bulletins de paie

## Vue d'ensemble

Le système de bulletin de paie intègre un **QR Code d'authentification** permettant de vérifier l'authenticité de chaque bulletin de manière simple et rapide.

## QR Code d'authentification

### Fonctionnement

Chaque bulletin de paie génère automatiquement :
- Un **code de vérification unique** (12 caractères alphanumériques)
- Un **QR code** qui pointe vers une page publique de vérification

### Base de données

**Table `payroll_verifications`**
```sql
- id (uuid)
- payroll_id (uuid) - Référence vers le bulletin
- verification_code (text, unique) - Code de vérification
- created_at (timestamptz)
- verified_count (integer) - Nombre de vérifications
- last_verified_at (timestamptz) - Dernière vérification
```

**Fonctions automatiques :**
- `generate_payroll_verification_code()` - Génère un code unique
- `increment_payroll_verification()` - Incrémente le compteur de vérification

### Affichage sur le bulletin

**Position :** En haut à gauche de la zone de vérification (à partir de 215mm du haut)

**Design minimaliste et élégant :**
- Cadre gris clair compact (34mm x 34mm) autour du QR code
- QR code centré dans le cadre (30mm x 30mm) - taille réduite pour discrétion
- **Texte positionné EN DESSOUS du cadre** (à partir de 251mm) :
  - "Scannez pour vérifier" (taille 7pt, gris 100)
  - "l'authenticité" (taille 7pt, gris 100) à +3.5mm
  - "Code: XXXX" (taille 6pt, gris 120) à +8mm
- Pas de ligne de séparation - design épuré

**Espacement professionnel :**
- 2mm d'espace entre le cadre et le QR code
- 2mm d'espace entre le QR code et le texte (évite le chevauchement)
- 3.5mm entre les lignes de texte pour une lecture facile
- Texte aligné à gauche (position x: 20mm)
- QR code remonté de 15mm pour plus de clarté

### Page de vérification publique

**URL :** `/verify-payroll?code=XXXXXXXXXXXX`

**Accès :** Public (aucune authentification requise)

**Fonctionnalités :**
- Scan du QR code ou saisie manuelle du code
- Affichage des informations du bulletin :
  - Entreprise (nom, RCCM, CNSS)
  - Employé (nom, matricule, poste)
  - Période (mois/année)
  - Salaire brut et net
  - Statut du paiement
- Compteur de vérifications
- Date de création du bulletin

## Structure du bulletin de paie

### Zone de vérification (bas de page)

```
┌──────────────┐
│              │
│  [QR CODE]   │  ← QR code compact (30x30mm) à partir de 215mm
│              │
└──────────────┘

Scannez pour vérifier  ← 251mm
l'authenticité         ← 254.5mm
Code: A1B2C3D4E5F6     ← 259mm

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ (Espace libre - 265mm)

Note : Ajuster baremes IRPP et plafonds CNSS selon la periode
et la reglementation DGI/CNSS en vigueur.
```

### Avantages du nouveau design

1. **Design épuré** - Pas de ligne de séparation, look minimaliste et moderne
2. **QR code discret** - Taille réduite à 30x30mm pour ne pas surcharger le bulletin
3. **Gain d'espace** - Le QR code remonté de 15mm libère de l'espace pour les notes
4. **Focus sur l'essentiel** - Seulement le QR code de vérification, sans cachet superflu
5. **Lisibilité optimale** - Espacements calculés pour une lecture facile (3.5mm entre lignes)
6. **Positionnement professionnel** - Texte du QR code bien en dessous du cadre, sans chevauchement
7. **Clarté visuelle** - Zone de vérification bien délimitée en haut de page
8. **Espace préservé** - Plus de place pour les notes légales et informations importantes

## Utilisation

### Pour les RH / Gestionnaires de paie

1. **Générer un bulletin :**
   - Créer le bulletin normalement
   - Le code de vérification et le QR code sont générés automatiquement
   - Le QR code apparaît en haut de la zone de vérification (format compact)

2. **Vérifier un bulletin :**
   - Scanner le QR code
   - Ou accéder à `/verify-payroll` et saisir le code manuellement

### Pour les employés

1. **Recevoir un bulletin :**
   - Le bulletin contient un QR code en bas à gauche
   - Le code de vérification est affiché sous le QR code

2. **Vérifier l'authenticité :**
   - Scanner le QR code avec un smartphone
   - Ou aller sur le site et saisir le code manuellement
   - Les informations du bulletin s'affichent

### Pour les tiers (banques, administrations, etc.)

- Peuvent vérifier l'authenticité du bulletin
- Pas besoin de compte ou d'authentification
- Accès public via QR code ou code de vérification

## Sécurité

### Code de vérification
- **Unique** pour chaque bulletin
- **Non modifiable** après création
- **Généré aléatoirement** (MD5 + timestamp)
- **12 caractères** alphanumériques

### Données exposées publiquement
Seules les informations essentielles sont visibles :
- Nom de l'entreprise et numéros officiels
- Nom de l'employé et poste
- Période et montants (brut/net)
- Statut du paiement

**Informations cachées :**
- Détails des cotisations
- Primes et déductions détaillées
- Coordonnées bancaires
- Observations privées

### Row Level Security (RLS)

**Lecture publique :**
```sql
CREATE POLICY "Public can verify payroll"
  ON payroll_verifications FOR SELECT
  TO public USING (true);
```

**Écriture réservée :**
```sql
CREATE POLICY "Authenticated users can create verifications"
  ON payroll_verifications FOR INSERT
  TO authenticated
  WITH CHECK (company match);
```

## Statistiques de vérification

Le système enregistre :
- **Nombre total de vérifications** (`verified_count`)
- **Date de dernière vérification** (`last_verified_at`)

Ces données permettent de :
- Détecter les bulletins fréquemment vérifiés
- Identifier les éventuelles tentatives de fraude
- Fournir des statistiques aux entreprises

## Maintenance

### Suppression d'un bulletin

Lors de la suppression d'un bulletin de paie :
- Le code de vérification est automatiquement supprimé (CASCADE)
- Le QR code devient invalide
- L'historique de vérification est perdu

### Migration des bulletins existants

Les bulletins créés avant cette mise à jour :
- N'ont pas de code de vérification
- Le code sera généré lors de la première génération de PDF
- Les anciens PDF générés ne contiennent pas de QR code

## Tests

### Tester le QR code

1. Générer un bulletin de paie
2. Télécharger/Visualiser le PDF
3. Scanner le QR code avec un smartphone
4. Vérifier la redirection vers la page de vérification
5. Confirmer l'affichage correct des informations
6. Vérifier la taille réduite du QR code (30x30mm) et son positionnement

### Tester la vérification manuelle

1. Aller sur `/verify-payroll`
2. Saisir un code de vérification valide
3. Vérifier l'affichage des informations
4. Tester avec un code invalide
5. Confirmer le message d'erreur approprié

## Dépannage

### Le QR code ne fonctionne pas

**Causes possibles :**
1. URL de base incorrecte (`VITE_PUBLIC_URL`)
2. Code de vérification non généré
3. Problème de réseau

**Solutions :**
1. Vérifier la variable d'environnement `VITE_PUBLIC_URL`
2. Re-générer le bulletin pour créer un nouveau code
3. Vérifier la connexion internet lors du scan

### La page de vérification affiche une erreur

**Causes possibles :**
1. Code de vérification invalide
2. Bulletin supprimé
3. Problème de base de données

**Solutions :**
1. Vérifier le code saisi (12 caractères)
2. Confirmer que le bulletin existe toujours
3. Consulter les logs Supabase

## Fichiers modifiés

### Composants
- `src/components/hr/PayrollManager.tsx` - Génération PDF avec QR code et cachet

### Pages
- `src/pages/VerifyPayroll.tsx` - Page publique de vérification (NOUVEAU)

### Routes
- `src/App.tsx` - Ajout de la route `/verify-payroll`

### Base de données
- Migration : `add_payroll_verification_system.sql`
- Table : `payroll_verifications`
- Fonctions : `generate_payroll_verification_code()`, `increment_payroll_verification()`

### Dépendances
- `qrcode` (déjà installé) - Génération des QR codes

## Améliorations futures

1. **Notifications de vérification**
   - Alerter l'entreprise quand un bulletin est vérifié
   - Détecter les vérifications suspectes (multiples en peu de temps)

2. **Export des statistiques**
   - Rapport des bulletins les plus vérifiés
   - Analyse des vérifications par période

3. **Personnalisation du QR code**
   - Ajouter le logo de l'entreprise au centre
   - Couleurs personnalisées

4. **Signature électronique**
   - Intégrer une signature électronique pour le manager
   - Horodatage certifié

5. **Multi-langues**
   - Page de vérification en plusieurs langues
   - QR code avec langue détectée automatiquement
