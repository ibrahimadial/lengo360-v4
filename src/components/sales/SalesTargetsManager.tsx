import React, { useState, useEffect } from 'react';
import { Target, Plus, Calendar, TrendingUp, Users, DollarSign, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/formatCurrency';

interface SalesTarget {
  id: string;
  period_type: 'monthly' | 'quarterly' | 'yearly';
  period_start: string;
  period_end: string;
  target_revenue: number;
  target_new_clients: number;
  target_opportunities: number;
  current_revenue: number;
  current_clients: number;
  current_opportunities: number;
  sales_representatives?: {
    id: string;
    employees: {
      first_name: string;
      last_name: string;
    };
  };
}

interface SalesRep {
  id: string;
  employee_id: string;
  employees: {
    first_name: string;
    last_name: string;
  };
}

export default function SalesTargetsManager() {
  const { user, currentCompany } = useAuth();
  const companyId = currentCompany;
  const [loading, setLoading] = useState(true);
  const [targets, setTargets] = useState<SalesTarget[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [salesRepId, setSalesRepId] = useState<string | null>(null);
  const [currency, setCurrency] = useState('GNF');
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const [formData, setFormData] = useState({
    sales_rep_id: '',
    period_type: 'monthly' as 'monthly' | 'quarterly' | 'yearly',
    target_revenue: 0,
    target_new_clients: 0,
    target_opportunities: 0
  });

  useEffect(() => {
    if (user?.id && companyId) {
      checkAdminStatus();
      loadSalesRepId();
      loadCurrency();
      loadSalesReps();
    }
  }, [user, companyId]);

  useEffect(() => {
    if (salesRepId || isAdmin) {
      loadTargets();
    }
  }, [salesRepId, isAdmin]);

  const checkAdminStatus = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_superadmin, is_admin, role_id, roles(name)')
        .eq('id', user?.id)
        .maybeSingle();

      if (profile?.is_superadmin ||
          profile?.roles?.name === 'Super Administrateur' ||
          profile?.roles?.name === 'super_admin' ||
          profile?.roles?.name === 'Directeur général' ||
          profile?.roles?.name === 'Directeur Général' ||
          profile?.is_admin) {
        setIsAdmin(true);
      }
    } catch (error) {
      console.error('Erreur vérification admin:', error);
    }
  };

  const loadCurrency = async () => {
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('currency')
        .eq('id', companyId)
        .maybeSingle();

      if (error) {
        console.error('Erreur:', error);
        return;
      }

      if (data?.currency) {
        setCurrency(data.currency);
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const loadSalesReps = async () => {
    try {
      const { data, error } = await supabase
        .from('sales_representatives')
        .select(`
          id,
          employee_id,
          employees!inner (
            first_name,
            last_name
          )
        `)
        .eq('employees.company_id', companyId)
        .eq('active', true)
        .order('employees(last_name)');

      if (error) {
        console.error('Erreur chargement commerciaux:', error);
        return;
      }

      setSalesReps(data || []);
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const loadSalesRepId = async () => {
    try {
      const { data: employee, error: empError } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (empError) {
        console.error('Erreur employee:', empError);
        setLoading(false);
        return;
      }

      if (!employee) {
        setLoading(false);
        return;
      }

      const { data: salesRep, error: repError } = await supabase
        .from('sales_representatives')
        .select('id')
        .eq('employee_id', employee.id)
        .maybeSingle();

      if (repError) {
        console.error('Erreur sales rep:', repError);
        setLoading(false);
        return;
      }

      if (salesRep) {
        setSalesRepId(salesRep.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Erreur:', error);
      setLoading(false);
    }
  };

  const loadTargets = async () => {
    try {
      setLoading(true);

      let query = supabase
        .from('sales_targets')
        .select(`
          *,
          sales_representatives!inner (
            id,
            employees!inner (
              first_name,
              last_name
            )
          )
        `);

      // Si l'utilisateur n'est pas admin, filtrer par son propre sales_rep_id
      if (!isAdmin && salesRepId) {
        query = query.eq('sales_rep_id', salesRepId);
      } else if (isAdmin) {
        // Pour les admins, filtrer par company_id
        query = query.eq('company_id', companyId);
      }

      const { data, error } = await query.order('period_start', { ascending: false });

      if (error) throw error;
      setTargets(data || []);
    } catch (error) {
      console.error('Erreur chargement objectifs:', error);
    } finally {
      setLoading(false);
    }
  };

  const createTarget = async () => {
    // Pour les admins, utiliser le commercial sélectionné, sinon utiliser le salesRepId de l'utilisateur
    const targetSalesRepId = isAdmin && formData.sales_rep_id ? formData.sales_rep_id : salesRepId;

    if (!targetSalesRepId || !companyId) {
      alert('Veuillez sélectionner un commercial');
      return;
    }

    try {
      const now = new Date();
      let period_start: Date;
      let period_end: Date;

      if (formData.period_type === 'monthly') {
        period_start = new Date(now.getFullYear(), now.getMonth(), 1);
        period_end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      } else if (formData.period_type === 'quarterly') {
        const quarter = Math.floor(now.getMonth() / 3);
        period_start = new Date(now.getFullYear(), quarter * 3, 1);
        period_end = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
      } else {
        period_start = new Date(now.getFullYear(), 0, 1);
        period_end = new Date(now.getFullYear(), 11, 31);
      }

      const { error } = await supabase
        .from('sales_targets')
        .insert([{
          sales_rep_id: targetSalesRepId,
          company_id: companyId,
          period_type: formData.period_type,
          period_start: period_start.toISOString().split('T')[0],
          period_end: period_end.toISOString().split('T')[0],
          target_revenue: formData.target_revenue,
          target_new_clients: formData.target_new_clients,
          target_opportunities: formData.target_opportunities
        }]);

      if (error) throw error;

      await loadTargets();
      setShowModal(false);
      resetForm();
      alert('Objectif créé avec succès!');
    } catch (error) {
      console.error('Erreur création objectif:', error);
      alert('Erreur lors de la création de l\'objectif');
    }
  };

  const resetForm = () => {
    setFormData({
      sales_rep_id: '',
      period_type: 'monthly',
      target_revenue: 0,
      target_new_clients: 0,
      target_opportunities: 0
    });
  };

  const getProgressPercentage = (current: number, target: number) => {
    if (target === 0) return 0;
    return Math.min((current / target) * 100, 100);
  };

  const getPeriodLabel = (type: string) => {
    switch (type) {
      case 'monthly': return 'Mensuel';
      case 'quarterly': return 'Trimestriel';
      case 'yearly': return 'Annuel';
      default: return type;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            {isAdmin ? 'Objectifs de Vente' : 'Mes Objectifs'}
          </h2>
          <p className="text-gray-600 mt-1">
            {isAdmin ? 'Gérez les objectifs de vos commerciaux' : 'Définissez et suivez vos objectifs de vente'}
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          <span>Nouvel objectif</span>
        </button>
      </div>

      <div className="space-y-6">
        {targets.map((target) => (
          <div key={target.id} className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Objectif {getPeriodLabel(target.period_type)}
                </h3>
                {isAdmin && target.sales_representatives && (
                  <p className="text-sm font-medium text-blue-600 mb-1">
                    {target.sales_representatives.employees.first_name} {target.sales_representatives.employees.last_name}
                  </p>
                )}
                <p className="text-sm text-gray-500">
                  {new Date(target.period_start).toLocaleDateString()} - {new Date(target.period_end).toLocaleDateString()}
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                new Date(target.period_end) < new Date() ? 'bg-gray-100 text-gray-800' : 'bg-green-100 text-green-800'
              }`}>
                {new Date(target.period_end) < new Date() ? 'Terminé' : 'En cours'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Chiffre d'affaires */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center text-gray-600">
                    <DollarSign className="w-4 h-4 mr-1" />
                    <span className="text-sm font-medium">Chiffre d'affaires</span>
                  </div>
                  <span className="text-sm font-semibold text-blue-600">
                    {getProgressPercentage(target.current_revenue, target.target_revenue).toFixed(1)}%
                  </span>
                </div>
                <div className="bg-gray-200 rounded-full h-2 mb-2">
                  <div
                    className="bg-blue-600 rounded-full h-2 transition-all duration-500"
                    style={{ width: `${getProgressPercentage(target.current_revenue, target.target_revenue)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{formatCurrency(target.current_revenue, currency)}</span>
                  <span>{formatCurrency(target.target_revenue, currency)}</span>
                </div>
              </div>

              {/* Nouveaux clients */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center text-gray-600">
                    <Users className="w-4 h-4 mr-1" />
                    <span className="text-sm font-medium">Nouveaux clients</span>
                  </div>
                  <span className="text-sm font-semibold text-green-600">
                    {getProgressPercentage(target.current_clients, target.target_new_clients).toFixed(1)}%
                  </span>
                </div>
                <div className="bg-gray-200 rounded-full h-2 mb-2">
                  <div
                    className="bg-green-600 rounded-full h-2 transition-all duration-500"
                    style={{ width: `${getProgressPercentage(target.current_clients, target.target_new_clients)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{target.current_clients}</span>
                  <span>{target.target_new_clients}</span>
                </div>
              </div>

              {/* Opportunités */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center text-gray-600">
                    <TrendingUp className="w-4 h-4 mr-1" />
                    <span className="text-sm font-medium">Opportunités</span>
                  </div>
                  <span className="text-sm font-semibold text-purple-600">
                    {getProgressPercentage(target.current_opportunities, target.target_opportunities).toFixed(1)}%
                  </span>
                </div>
                <div className="bg-gray-200 rounded-full h-2 mb-2">
                  <div
                    className="bg-purple-600 rounded-full h-2 transition-all duration-500"
                    style={{ width: `${getProgressPercentage(target.current_opportunities, target.target_opportunities)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{target.current_opportunities}</span>
                  <span>{target.target_opportunities}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {targets.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Target className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500">Aucun objectif défini</p>
          <p className="text-sm text-gray-400 mt-1">Créez votre premier objectif pour commencer le suivi</p>
        </div>
      )}

      {/* Modal création */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="p-6 flex justify-between items-center" style={{ backgroundColor: '#2362B0' }}>
              <h3 className="text-xl font-bold text-white">Nouvel objectif</h3>
              <button onClick={() => setShowModal(false)} className="text-white hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Commercial <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.sales_rep_id}
                    onChange={(e) => setFormData({ ...formData, sales_rep_id: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Sélectionner un commercial</option>
                    {salesReps.map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.employees.first_name} {rep.employees.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Période
                </label>
                <select
                  value={formData.period_type}
                  onChange={(e) => setFormData({ ...formData, period_type: e.target.value as any })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="monthly">Mensuel</option>
                  <option value="quarterly">Trimestriel</option>
                  <option value="yearly">Annuel</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Objectif CA ({currency})
                </label>
                <input
                  type="number"
                  value={formData.target_revenue}
                  onChange={(e) => setFormData({ ...formData, target_revenue: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="0"
                  step="1000"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nouveaux clients
                </label>
                <input
                  type="number"
                  value={formData.target_new_clients}
                  onChange={(e) => setFormData({ ...formData, target_new_clients: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Opportunités
                </label>
                <input
                  type="number"
                  value={formData.target_opportunities}
                  onChange={(e) => setFormData({ ...formData, target_opportunities: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="0"
                />
              </div>
            </div>

            <div className="p-6 border-t flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Annuler
              </button>
              <button
                onClick={createTarget}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Créer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}