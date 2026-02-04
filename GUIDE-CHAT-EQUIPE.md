# Guide du Chat d'Équipe - Système de Messagerie Directe

## Vue d'ensemble

Le système de chat d'équipe permet aux collègues d'une même entreprise de s'envoyer des messages directs en temps réel avec persistance complète de l'historique.

## Fonctionnalités principales

### 1. Messagerie en Temps Réel

✅ **Envoi de messages instantané** : Les messages sont envoyés et reçus en temps réel
✅ **Historique complet** : Tous les messages sont sauvegardés dans Supabase
✅ **Bidirectionnel** : Les deux collègues voient leurs messages mutuels
✅ **Sans perte** : Les messages persistent même après fermeture du navigateur

### 2. Persistance Complète

Le système utilise deux niveaux de persistance :

#### A. Persistance en Base de Données (Supabase)
```sql
-- Table: workplace_direct_messages
- id (uuid)
- company_id (uuid)
- sender_id (uuid) → Référence à l'employé expéditeur
- receiver_id (uuid) → Référence à l'employé destinataire
- content (text) → Contenu du message
- is_read (boolean) → Statut de lecture
- read_at (timestamptz) → Date de lecture
- created_at (timestamptz) → Date d'envoi
```

#### B. Persistance dans localStorage
```typescript
- 'team_chat_open' → État ouvert/fermé du chat
- 'team_chat_selected_employee' → Employé avec qui on discute
- 'team_chat_minimized' → État minimisé/agrandi
```

### 3. Indicateurs Visuels

✅ **Badges de messages non lus** : Compteur rouge sur le bouton "Chat"
✅ **Marquage automatique comme lu** : Dès l'ouverture d'une conversation
✅ **Horodatage** : Heure d'envoi affichée sur chaque message
✅ **Bulles de couleur** :
   - Bleu pour vos messages
   - Blanc pour les messages reçus

### 4. Temps Réel avec Supabase Realtime

Le système s'abonne à deux canaux realtime :

#### Canal 1 : Messages de la conversation
```typescript
channel: 'direct_messages_conversation_{currentEmployeeId}_{selectedEmployeeId}'
```
- Capture tous les nouveaux messages INSERT dans la conversation
- Met à jour automatiquement l'affichage
- Évite les doublons

#### Canal 2 : Compteurs de messages non lus
```typescript
channel: 'unread_messages_{currentEmployeeId}'
```
- Met à jour les badges sur les cartes d'employés
- Recharge les compteurs à chaque changement
- Affiche le nombre de messages non lus par collègue

## Utilisation

### Envoyer un message

1. **Accéder à l'onglet "Équipe"** dans le Workspace
2. **Cliquer sur "Chat"** sur la carte d'un collègue
3. **Écrire le message** dans le champ de saisie
4. **Envoyer** en appuyant sur Entrée ou le bouton d'envoi

### Consulter l'historique

1. **Ouvrir le chat** avec un collègue
2. **Tous les messages précédents** sont automatiquement chargés
3. **Scroll automatique** vers le dernier message
4. **L'historique est permanent** et accessible à tout moment

### Gestion de la fenêtre de chat

- **Minimiser** : Cliquer sur l'icône "-" (le chat reste accessible en bas à droite)
- **Agrandir** : Cliquer sur la barre de titre
- **Fermer** : Cliquer sur l'icône "X"
- **Réouverture** : Le chat se rouvre automatiquement au refresh avec la conversation active

### Messages non lus

1. **Badge rouge** sur le bouton "Chat" indique des messages non lus
2. **Le nombre** est affiché dans le badge
3. **Marquage automatique** comme lu à l'ouverture du chat
4. **Mise à jour en temps réel** des compteurs

## Architecture Technique

### Flux d'envoi de message

```
1. Utilisateur tape un message
2. Validation (non vide, employé connecté)
3. INSERT dans workplace_direct_messages
4. Supabase Realtime déclenche un événement
5. Les deux utilisateurs reçoivent le message instantanément
6. Affichage dans l'interface
```

### Flux de réception de message

```
1. Supabase Realtime détecte un nouveau message
2. Vérification : fait-il partie de la conversation ?
3. Ajout à l'état local (si pas de doublon)
4. Si message reçu → marquage automatique comme lu
5. Mise à jour du compteur de messages non lus
6. Scroll automatique vers le nouveau message
```

### Chargement de l'historique

```
1. Ouverture d'un chat
2. Requête SQL avec filtre bidirectionnel :
   (sender_id = moi ET receiver_id = lui)
   OU
   (sender_id = lui ET receiver_id = moi)
3. Tri chronologique (created_at ASC)
4. Affichage des messages
5. Marquage des messages reçus comme lus
```

## Sécurité (RLS)

### Politique de lecture
```sql
-- Les employés peuvent voir leurs messages (envoyés ou reçus)
WHERE e.user_id = auth.uid()
AND (e.id = sender_id OR e.id = receiver_id)
AND e.company_id = workplace_direct_messages.company_id
```

### Politique d'insertion
```sql
-- Les employés peuvent envoyer des messages
WHERE e.user_id = auth.uid()
AND e.id = sender_id
AND e.company_id = company_id
AND receiver_id existe dans la même entreprise
```

### Politique de mise à jour
```sql
-- Les utilisateurs peuvent marquer leurs messages reçus comme lus
WHERE e.user_id = auth.uid()
AND e.id = receiver_id
```

## Test du Système

### Scénario de test

1. **Ouvrir deux navigateurs/onglets** avec deux comptes différents
2. **Se connecter** avec deux employés de la même entreprise
3. **Aller dans Workspace → Équipe** sur les deux comptes
4. **Ouvrir le chat** entre les deux employés

### Résultats attendus

✅ **Envoi de messages** : Les messages s'affichent instantanément des deux côtés
✅ **Historique** : En rafraîchissant, tous les messages sont conservés
✅ **Badge** : Le compteur de messages non lus s'affiche et se met à jour
✅ **Persistance** : Le chat reste ouvert après refresh
✅ **Temps réel** : Moins de 1 seconde de latence pour recevoir un message
✅ **Bidirectionnel** : Les deux utilisateurs peuvent envoyer et recevoir

## Dépannage

### Le chat ne s'ouvre pas
- Vérifier que l'utilisateur est bien lié à un employé
- Vérifier la connexion Supabase
- Consulter la console pour les erreurs

### Les messages ne s'envoient pas
- Vérifier que `currentEmployeeId` est défini
- Vérifier les permissions RLS dans Supabase
- Vérifier que les deux employés sont dans la même entreprise

### Les messages ne s'affichent pas en temps réel
- Vérifier que Realtime est activé dans Supabase
- Vérifier la souscription aux canaux
- Consulter les logs du navigateur

### L'historique ne se charge pas
- Vérifier la requête SQL dans la console
- Vérifier les IDs des employés
- Vérifier les permissions RLS

## Améliorations Futures Possibles

1. **Pièces jointes** : Support des images et fichiers
2. **Indicateurs de frappe** : "X est en train d'écrire..."
3. **Notifications push** : Notifications navigateur pour nouveaux messages
4. **Groupes de discussion** : Chat de groupe multi-utilisateurs
5. **Recherche** : Recherche dans l'historique des messages
6. **Émojis et réactions** : Support des émojis et réactions sur les messages
7. **Messages vocaux** : Enregistrement de messages audio
8. **Vidéo** : Appels vidéo directement depuis le chat

## Conclusion

Le système de chat d'équipe est maintenant **100% fonctionnel** avec :
- ✅ Persistance complète de l'historique
- ✅ Temps réel bidirectionnel
- ✅ Compteurs de messages non lus
- ✅ Marquage automatique comme lu
- ✅ Restauration de l'état après refresh
- ✅ Sécurité RLS complète
- ✅ Interface utilisateur intuitive

Les collègues peuvent maintenant communiquer efficacement et leur historique de conversation est préservé indéfiniment !
