# Guide Complet du Système Commercial

## Architecture du Système

Le système commercial est maintenant structuré en **deux niveaux de permissions** :

### 1. **Gestion Équipe** (Super Admin & Responsable Commercial)
Page : `Commercial > Gestion Équipe`

**Responsabilités** :
- Voir tous les employés de l'entreprise
- Activer/Désactiver le profil commercial des employés
- Créer des liens de prospection personnalisés pour chaque commercial
- Gérer les liens (activer/désactiver, supprimer)

**Qui a accès** :
- ✅ Super Administrateur
- ✅ Directeur Général
- ✅ Chef du département Commercial

### 2. **Mes Liens** (Commerciaux)
Page : `Commercial > Mes Liens`

**Fonctionnalités** :
- Consulter les liens créés pour eux par les responsables
- Copier et partager les liens
- Télécharger les QR codes
- Voir les statistiques en temps réel (visites, conversions, taux)

**Qui a accès** :
- ✅ Uniquement les commerciaux avec profil actif
- ❌ Super Admin et Responsables (sauf s'ils ont aussi un profil commercial actif)

---

## Corrections Apportées

### Problème Initial
L'onglet "Mes Liens" affichait un **spinner infini** car :
1. Les commerciaux n'avaient pas de profil activé
2. Le système attendait indéfiniment la création du profil
3. Pas de message d'erreur clair

### Solution Implémentée

**1. Nouveau composant : SalesTeamManager**
- Interface de gestion pour Super Admin et Responsables
- Activation des profils commerciaux en 1 clic
- Création de liens pour les commerciaux
- Vue en deux colonnes : Employés | Liens

**2. Composant modifié : ProspectLinkGenerator**
- Mode **lecture seule** pour les commerciaux
- Affichage des liens créés pour eux
- Statistiques détaillées avec taux de conversion
- Instructions d'utilisation claires

**3. Architecture des permissions clarifiée**
- Séparation nette : Gestionnaires vs Commerciaux
- Commerciaux ne peuvent PAS créer leurs liens
- Responsables créent et gèrent les liens pour l'équipe

---

## Workflow Complet

### Étape 1 : Activer un Commercial

**Qui** : Super Admin ou Responsable Commercial  
**Où** : Commercial > Gestion Équipe

1. Cliquer sur l'onglet **"Gestion Équipe"**
2. Voir la liste de tous les employés
3. Cliquer sur un employé
4. Cliquer sur **"Activer commercial"**
5. Le statut devient **"Actif"**

### Étape 2 : Créer un Lien

**Qui** : Super Admin ou Responsable  
**Où** : Commercial > Gestion Équipe

1. Sélectionner un employé avec profil actif
2. Cliquer sur **"+ Créer un lien"**
3. Saisir un slug personnalisé (optionnel)
4. Le lien est créé automatiquement

### Étape 3 : Utilisation par le Commercial

**Qui** : Commercial  
**Où** : Commercial > Mes Liens

1. Accéder à **"Mes Liens"**
2. Voir tous les liens créés
3. Copier et partager
4. Télécharger les QR codes
5. Suivre les statistiques

---

## Cas d'Usage Pratiques

### Cas 1 : Onboarding Nouveau Commercial

1. **RH** : Crée l'employé
2. **Responsable** : Active son profil commercial
3. **Responsable** : Crée 3 liens :
   - `jean-linkedin` (profil LinkedIn)
   - `jean-email` (signature email)
   - `jean-carte` (carte de visite)
4. **Jean** : Télécharge ses QR codes et partage ses liens

### Cas 2 : Campagne Multi-Canaux

**Responsable** crée 4 liens pour Marie :
- `marie-facebook` → Publicités Facebook
- `marie-email` → Newsletters
- `marie-sms` → Campagnes SMS
- `marie-salon` → QR code pour salon professionnel

**Avantage** : Tracking distinct par canal

### Cas 3 : Commercial Terrain

1. **Responsable** : Crée `marie-terrain`
2. **Marie** : Télécharge le QR code
3. Imprime sur cartes de visite et flyers
4. Les prospects scannent
5. Marie suit les conversions en temps réel

---

## Statistiques et Métriques

### Par Lien
- **Visites** : Nombre de clics
- **Conversions** : Formulaires remplis
- **Taux** : (Conversions / Visites) × 100

### Exemple
- Visites : 150
- Conversions : 23
- Taux : **15,3%**

---

## FAQ

**Q : Un commercial peut-il créer ses propres liens ?**  
R : Non, seuls les responsables peuvent créer des liens.

**Q : Combien de liens par commercial ?**  
R : Illimité.

**Q : Les liens expirent-ils ?**  
R : Non, ils sont permanents (sauf si désactivés).

**Q : Les QR codes sont dynamiques ?**  
R : Oui, ils pointent vers le lien.

**Q : Que se passe-t-il si on désactive un commercial ?**  
R : Ses liens restent actifs mais il n'y a plus accès.

---

**Version** : 1.0  
**Date** : 1er février 2026
