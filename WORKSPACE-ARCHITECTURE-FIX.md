# Correction Architecture Workspace - Clés Étrangères

## Problème Identifié

Lors de la création de posts, événements, sondages et commentaires dans le Workspace, l'application utilisait incorrectement `user.id` (l'ID de l'utilisateur d'authentification) au lieu de l'`employee_id` pour les champs `author_id`, `organizer_id`, etc.

### Erreur Rencontrée

```
Erreur: insert or update on table "workplace_posts" violates foreign key constraint "workplace_posts_author_id_fkey"
```

## Cause Racine

Les tables du workspace (workplace_posts, workplace_comments, workplace_events, etc.) ont des contraintes de clés étrangères qui référencent la table `employees`, pas la table `profiles` ou `auth.users`.

### Architecture Correcte

```
auth.users (Supabase Auth)
    ↓
profiles (table publique)
    ↓
employees (table de l'entreprise)
    ↓
workplace_posts, workplace_comments, workplace_events, etc.
```

## Fichiers Corrigés

### 1. EventsCalendar.tsx
### 2. NewPostModal.tsx
### 3. PostsFeed.tsx
### 4. PollsManager.tsx

## Solution Appliquée

Récupération systématique de l'`employee_id` avant toute insertion :

```typescript
// 1. Récupérer le company_id
const { data: profile } = await supabase
  .from('profiles')
  .select('company_id')
  .eq('id', user.id)
  .maybeSingle();

// 2. Récupérer l'employee_id
const { data: employee } = await supabase
  .from('employees')
  .select('id')
  .eq('user_id', user.id)
  .eq('company_id', profile.company_id)
  .maybeSingle();

// 3. Utiliser employee.id
author_id: employee.id  // ✅ Correct
```

## Résultat

✅ Création de posts dans le workspace
✅ Création d'événements d'équipe
✅ Création de sondages
✅ Ajout de commentaires
✅ Toutes les fonctionnalités du workspace sont maintenant opérationnelles
