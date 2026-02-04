import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export function useSalesAccess() {
  const { user } = useAuth();
  const [hasAccess, setHasAccess] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [isSalesRep, setIsSalesRep] = useState(false);
  const [isDepartmentManager, setIsDepartmentManager] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isDirectorGeneral, setIsDirectorGeneral] = useState(false);

  useEffect(() => {
    checkAccess();
  }, [user?.id]);

  const checkAccess = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      // Vérifier si l'utilisateur est Super Admin (flag dans profiles)
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_superadmin, role_id, role:roles!role_id(name)')
        .eq('id', user.id)
        .single();

      if (profile?.is_superadmin) {
        setIsSuperAdmin(true);
        setHasAccess(true);
        setLoading(false);
        return;
      }

      // Vérifier si l'utilisateur a le rôle de "Super Administrateur" ou "Directeur général"
      const roleName = (profile?.role as any)?.name;

      if (roleName === 'Super Administrateur') {
        setIsSuperAdmin(true);
        setHasAccess(true);
        setLoading(false);
        return;
      }

      if (roleName === 'Directeur général' || roleName === 'Directeur Général') {
        setIsDirectorGeneral(true);
        setHasAccess(true);
        setLoading(false);
        return;
      }

      // Récupérer l'employé
      const { data: employee } = await supabase
        .from('employees')
        .select('id, department_id')
        .eq('user_id', user.id)
        .single();

      if (!employee) {
        setLoading(false);
        return;
      }

      // Vérifier si c'est un commercial
      const { data: salesRep } = await supabase
        .from('sales_representatives')
        .select('id')
        .eq('employee_id', employee.id)
        .single();

      if (salesRep) {
        setIsSalesRep(true);
        setHasAccess(true);
        setLoading(false);
        return;
      }

      // Vérifier si c'est le manager du département Commercial
      const { data: commercialDept } = await supabase
        .from('departments')
        .select('id, manager_id')
        .eq('company_id', user.user_metadata?.company_id)
        .eq('name', 'Commercial')
        .single();

      if (commercialDept?.manager_id === user.id) {
        setIsDepartmentManager(true);
        setHasAccess(true);
      }

    } catch (error) {
      console.error('Erreur vérification accès Commercial:', error);
    } finally {
      setLoading(false);
    }
  };

  return {
    hasAccess,
    loading,
    isSalesRep,
    isDepartmentManager,
    isSuperAdmin,
    isDirectorGeneral
  };
}
