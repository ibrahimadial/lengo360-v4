# Guide du Système de Chef de Département

## Vue d'ensemble

Le système de chef de département permet d'assigner des **Responsables** ou **Directeurs** à chaque département de l'entreprise. Ces chefs de département ont les **mêmes pouvoirs qu'un Admin** mais **limités aux modules et données de leur département**.

## Caractéristiques

### 1. Hiérarchie des Permissions

```
Super Admin (accès global à tout)
    ↓
Admin (accès complet à l'entreprise)
    ↓
Chef de Département (accès complet à son département)
    ↓
Utilisateur avec rôle (permissions définies par le rôle)
```

### 2. Capacités des Chefs de Département

Les chefs de département peuvent :

- **Voir** tous les employés de leur département
- **Gérer** les demandes de congés et absences
- **Approuver/Rejeter** les demandes de pause
- **Consulter** les temps de travail (time entries)
- **Gérer** les tâches et projets assignés à leur département
- **Modifier** les informations des employés de leur département
- **Créer** de nouveaux employés dans leur département

### 3. Restrictions

Les chefs de département :

- **NE PEUVENT PAS** accéder aux données d'autres départements
- **NE PEUVENT PAS** modifier les paramètres globaux de l'entreprise
- **NE PEUVENT PAS** gérer les abonnements ou paiements
- Ont accès uniquement aux modules liés à la gestion RH et opérationnelle

## Configuration

### Assigner un Chef de Département

1. Aller dans **RH > Gestion des Départements**
2. Cliquer sur **Modifier** à côté du département
3. Sélectionner un **Manager du département** dans la liste déroulante
4. Sauvegarder

> **Note**: Seuls les employés ayant un compte utilisateur (user_id) peuvent être assignés comme managers.

### Vérifier les Chefs de Département

```sql
-- Voir tous les chefs de département
SELECT
  d.name as department_name,
  CONCAT(p.first_name, ' ', p.last_name) as manager_name,
  p.email as manager_email,
  p.is_department_manager
FROM departments d
INNER JOIN profiles p ON p.id = d.manager_id
WHERE d.manager_id IS NOT NULL
ORDER BY d.name;
```

## Fonctions SQL Disponibles

### `is_department_manager(user_id, dept_id)`

Vérifie si un utilisateur est chef d'un département.

```sql
-- Vérifier si l'utilisateur est chef d'un département spécifique
SELECT is_department_manager('user-uuid', 'dept-uuid');

-- Vérifier si l'utilisateur est chef d'au moins un département
SELECT is_department_manager('user-uuid');
```

### `get_managed_departments(user_id)`

Retourne la liste des départements gérés par un utilisateur.

```sql
SELECT * FROM get_managed_departments('user-uuid');
```

### `has_department_access(user_id, dept_id)`

Vérifie si un utilisateur a accès à un département (Super Admin, Admin ou Chef).

```sql
SELECT has_department_access('user-uuid', 'dept-uuid');
```

## Utilisation dans le Code Frontend

### Hook usePermissions

Le hook `usePermissions` expose maintenant :

```typescript
const {
  isDepartmentManager,      // boolean: l'utilisateur est-il chef de département ?
  managedDepartments,        // array: liste des départements gérés
  hasPermission,             // function: vérifier une permission
  canAccessModule           // function: vérifier l'accès à un module
} = usePermissions();
```

### Exemple d'utilisation

```typescript
import { usePermissions } from '../hooks/usePermissions';

function MyComponent() {
  const { isDepartmentManager, managedDepartments } = usePermissions();

  if (isDepartmentManager) {
    return (
      <div>
        <h2>Vous gérez {managedDepartments.length} département(s)</h2>
        <ul>
          {managedDepartments.map(dept => (
            <li key={dept.department_id}>{dept.department_name}</li>
          ))}
        </ul>
      </div>
    );
  }

  return <p>Vous n'êtes pas chef de département</p>;
}
```

## Sécurité RLS (Row Level Security)

Les policies RLS ont été mises à jour pour :

### Employees
- Les chefs de département peuvent voir/gérer les employés de leur département

### Leave Requests
- Les chefs de département peuvent voir/approuver les demandes de congés de leur département

### Break Requests
- Les chefs de département peuvent voir/gérer les demandes de pause de leur département

### Time Entries
- Les chefs de département peuvent consulter les temps de travail de leur département

### Tasks
- Les chefs de département peuvent gérer les tâches assignées à leur département

## Synchronisation Automatique

Le système utilise des **triggers** pour synchroniser automatiquement le flag `is_department_manager` :

- Quand un manager est **assigné** → `is_department_manager = true`
- Quand un manager est **retiré** → vérifie s'il gère encore d'autres départements
- Si non → `is_department_manager = false`

## Vue Département Managers

Une vue SQL est disponible pour faciliter les requêtes :

```sql
SELECT * FROM department_managers_view;
```

Cette vue retourne :
- ID du département
- Nom du département
- ID du manager
- Nom complet du manager
- Email et téléphone du manager
- Flags is_admin, is_superadmin, is_department_manager

## Tests

### Test 1 : Assigner un Chef de Département

1. Créer un département
2. Assigner un utilisateur comme manager
3. Vérifier que `is_department_manager = true` dans profiles
4. Vérifier que l'utilisateur peut accéder aux données du département

### Test 2 : Retirer un Chef de Département

1. Retirer le manager d'un département
2. Vérifier que `is_department_manager = false` (si pas d'autres départements)
3. Vérifier que l'utilisateur n'a plus accès aux données

### Test 3 : Permissions

1. Se connecter en tant que chef de département
2. Vérifier l'accès aux modules RH
3. Vérifier la limitation aux données du département
4. Vérifier l'impossibilité d'accéder aux autres départements

## Dépannage

### Le flag is_department_manager ne se met pas à jour

```sql
-- Forcer la synchronisation
UPDATE profiles p
SET is_department_manager = EXISTS (
  SELECT 1 FROM departments d
  WHERE d.manager_id = p.id
);
```

### Vérifier les RLS policies

```sql
-- Lister toutes les policies pour employees
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename = 'employees'
ORDER BY policyname;
```

## Migration Future

Si vous souhaitez étendre les capacités des chefs de département à d'autres tables :

1. Créer une policy RLS similaire
2. Utiliser la fonction `has_department_access()` pour vérifier l'accès
3. Tester la policy avec différents scénarios

Exemple :

```sql
CREATE POLICY "Department managers can view department data"
ON my_table FOR SELECT
TO authenticated
USING (
  department_id IN (
    SELECT id FROM departments WHERE manager_id = auth.uid()
  )
);
```
