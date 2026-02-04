import React, { useState, useEffect } from 'react';
import { Percent, Save, Users, Edit2, X, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface SalesRep {
  id: string;
  employee_id: string;
  default_commission_rate: number;
  active: boolean;
  employees: {
    first_name: string;
    last_name: string;
    email: string;
  };
}

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface NewCommission {
  employee_id: string;
  commission_rate: number;
}

export default function CommissionsManager() {
  const { user, currentCompany } = useAuth();
  const companyId = currentCompany;
  const [loading, setLoading] = useState(true);
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState<number>(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCommission, setNewCommission] = useState<NewCommission>({
    employee_id: '',
    commission_rate: 0
  });

  useEffect(() => {
    if (user?.id && companyId) {
      checkAdminStatus();
    }
  }, [user, companyId]);

  useEffect(() => {
    if (isAdmin) {
      loadSalesReps();
      loadAllEmployees();
    }
  }, [isAdmin]);

  const loadAllEmployees = async () => {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, first_name, last_name, email')
        .eq('company_id', companyId)
        .order('last_name');

      if (error) throw error;

      setAllEmployees(data || []);
    } catch (error) {
      console.error('Erreur chargement employés:', error);
    }
  };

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
          profile?.roles?.name === 'Chef de Département' ||
          profile?.is_admin) {
        setIsAdmin(true);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Erreur vérification admin:', error);
      setLoading(false);
    }
  };

  const loadSalesReps = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sales_representatives')
        .select(`
          id,
          employee_id,
          default_commission_rate,
          active,
          employees!inner (
            first_name,
            last_name,
            email
          )
        `)
        .eq('employees.company_id', companyId)
        .order('employees(last_name)');

      if (error) throw error;

      setSalesReps(data || []);
    } catch (error) {
      console.error('Erreur chargement commerciaux:', error);
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (rep: SalesRep) => {
    setEditingId(rep.id);
    setEditRate(rep.default_commission_rate || 0);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRate(0);
  };

  const saveCommissionRate = async (repId: string) => {
    if (editRate < 0 || editRate > 100) {
      alert('Le taux de commission doit être entre 0 et 100%');
      return;
    }

    try {
      const { error } = await supabase
        .from('sales_representatives')
        .update({ default_commission_rate: editRate })
        .eq('id', repId);

      if (error) throw error;

      await loadSalesReps();
      setEditingId(null);
      setEditRate(0);
      alert('Taux de commission mis à jour avec succès!');
    } catch (error) {
      console.error('Erreur mise à jour commission:', error);
      alert('Erreur lors de la mise à jour du taux de commission');
    }
  };

  const toggleActiveStatus = async (repId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('sales_representatives')
        .update({ active: !currentStatus })
        .eq('id', repId);

      if (error) throw error;

      await loadSalesReps();
      alert(`Commercial ${!currentStatus ? 'activé' : 'désactivé'} avec succès!`);
    } catch (error) {
      console.error('Erreur changement statut:', error);
      alert('Erreur lors du changement de statut');
    }
  };

  const openAddModal = () => {
    setNewCommission({
      employee_id: '',
      commission_rate: 0
    });
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setNewCommission({
      employee_id: '',
      commission_rate: 0
    });
  };

  const handleCreateCommission = async () => {
    if (!newCommission.employee_id) {
      alert('Veuillez sélectionner un commercial');
      return;
    }

    if (newCommission.commission_rate < 0 || newCommission.commission_rate > 100) {
      alert('Le taux de commission doit être entre 0 et 100%');
      return;
    }

    try {
      const { data: existingRep } = await supabase
        .from('sales_representatives')
        .select('id')
        .eq('employee_id', newCommission.employee_id)
        .maybeSingle();

      if (existingRep) {
        const { error } = await supabase
          .from('sales_representatives')
          .update({ default_commission_rate: newCommission.commission_rate })
          .eq('id', existingRep.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('sales_representatives')
          .insert({
            employee_id: newCommission.employee_id,
            default_commission_rate: newCommission.commission_rate,
            active: true
          });

        if (error) throw error;
      }

      await loadSalesReps();
      alert('Taux de commission mis à jour avec succès!');
      closeAddModal();
    } catch (error) {
      console.error('Erreur mise à jour commission:', error);
      alert('Erreur lors de la mise à jour du taux de commission');
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <Users className="w-12 h-12 mx-auto text-yellow-600 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Accès restreint</h3>
          <p className="text-gray-600">
            Cette section est réservée aux Super Administrateurs, Directeurs Généraux et Chefs de Département.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const activeReps = salesReps.filter(rep => rep.active);
  const inactiveReps = salesReps.filter(rep => !rep.active);
  const avgCommission = salesReps.length > 0
    ? salesReps.reduce((sum, rep) => sum + (rep.default_commission_rate || 0), 0) / salesReps.length
    : 0;

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gestion des Commissions</h2>
          <p className="text-gray-600 mt-1">Définissez les taux de commission de vos commerciaux</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Ajouter une Commission</span>
        </button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Commerciaux Actifs</span>
            <Users className="w-5 h-5" />
          </div>
          <p className="text-3xl font-bold">{activeReps.length}</p>
          <p className="text-xs opacity-75 mt-1">Sur {salesReps.length} total</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Commission Moyenne</span>
            <Percent className="w-5 h-5" />
          </div>
          <p className="text-3xl font-bold">{avgCommission.toFixed(1)}%</p>
          <p className="text-xs opacity-75 mt-1">Taux moyen configuré</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Commerciaux Inactifs</span>
            <Users className="w-5 h-5" />
          </div>
          <p className="text-3xl font-bold">{inactiveReps.length}</p>
          <p className="text-xs opacity-75 mt-1">Temporairement désactivés</p>
        </div>
      </div>

      {/* Liste des commerciaux actifs */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden mb-6">
        <div className="bg-gray-50 px-6 py-4 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Commerciaux Actifs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Commercial
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Taux de Commission
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {activeReps.map((rep) => (
                <tr key={rep.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-semibold">
                        {rep.employees.first_name.charAt(0)}{rep.employees.last_name.charAt(0)}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">
                          {rep.employees.first_name} {rep.employees.last_name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-500">{rep.employees.email}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {editingId === rep.id ? (
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          value={editRate}
                          onChange={(e) => setEditRate(parseFloat(e.target.value))}
                          className="w-24 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                          min="0"
                          max="100"
                          step="0.1"
                        />
                        <span className="text-sm text-gray-500">%</span>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <Percent className="w-4 h-4 text-gray-400" />
                        <span className="text-sm font-semibold text-gray-900">
                          {rep.default_commission_rate || 0}%
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {editingId === rep.id ? (
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => saveCommissionRate(rep.id)}
                          className="flex items-center space-x-1 px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                        >
                          <Save className="w-4 h-4" />
                          <span>Sauvegarder</span>
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="flex items-center space-x-1 px-3 py-1 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm"
                        >
                          <X className="w-4 h-4" />
                          <span>Annuler</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => startEdit(rep)}
                          className="flex items-center space-x-1 px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                        >
                          <Edit2 className="w-4 h-4" />
                          <span>Modifier</span>
                        </button>
                        <button
                          onClick={() => toggleActiveStatus(rep.id, rep.active)}
                          className="px-3 py-1 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm"
                        >
                          Désactiver
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {activeReps.length === 0 && (
            <div className="text-center py-12">
              <Users className="w-16 h-16 mx-auto text-gray-400 mb-4" />
              <p className="text-gray-500">Aucun commercial actif</p>
              <p className="text-sm text-gray-400 mt-1">Ajoutez des commerciaux dans la section Équipe Commerciale</p>
            </div>
          )}
        </div>
      </div>

      {/* Liste des commerciaux inactifs */}
      {inactiveReps.length > 0 && (
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b">
            <h3 className="text-lg font-semibold text-gray-900">Commerciaux Inactifs</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Commercial
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Taux de Commission
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {inactiveReps.map((rep) => (
                  <tr key={rep.id} className="hover:bg-gray-50 opacity-60">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-semibold">
                          {rep.employees.first_name.charAt(0)}{rep.employees.last_name.charAt(0)}
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {rep.employees.first_name} {rep.employees.last_name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">{rep.employees.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <Percent className="w-4 h-4 text-gray-400" />
                        <span className="text-sm font-semibold text-gray-900">
                          {rep.default_commission_rate || 0}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => toggleActiveStatus(rep.id, rep.active)}
                        className="px-3 py-1 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 text-sm"
                      >
                        Réactiver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal d'ajout de commission */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
            <div className="bg-blue-600 rounded-t-lg px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">Ajouter une Commission</h3>
              <button
                onClick={closeAddModal}
                className="text-white hover:text-gray-200"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Sélection du commercial */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Commercial *
                </label>
                <select
                  value={newCommission.employee_id}
                  onChange={(e) => {
                    const selectedRep = salesReps.find(rep => rep.employee_id === e.target.value);
                    setNewCommission({
                      employee_id: e.target.value,
                      commission_rate: selectedRep?.default_commission_rate || 0
                    });
                  }}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Sélectionnez un commercial</option>
                  {allEmployees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Taux de commission */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Taux de Commission * (général pour toutes les ventes)
                </label>
                <div className="relative">
                  <Percent className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="number"
                    value={newCommission.commission_rate || ''}
                    onChange={(e) => setNewCommission({
                      ...newCommission,
                      commission_rate: parseFloat(e.target.value) || 0
                    })}
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    max="100"
                    step="0.1"
                    required
                  />
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Ce taux s'appliquera à toutes les ventes de ce commercial
                </p>
              </div>
            </div>

            <div className="bg-gray-50 px-6 py-4 border-t flex justify-end space-x-3 rounded-b-lg">
              <button
                onClick={closeAddModal}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Annuler
              </button>
              <button
                onClick={handleCreateCommission}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Save className="w-4 h-4" />
                <span>Enregistrer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
