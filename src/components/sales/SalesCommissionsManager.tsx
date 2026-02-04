import React, { useState, useEffect } from 'react';
import { Award, DollarSign, Calendar, CheckCircle, Clock, XCircle, Filter } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/formatCurrency';

interface Commission {
  id: string;
  invoice_id: string | null;
  order_id: string | null;
  amount: number;
  commission_rate: number;
  commission_amount: number;
  status: 'pending' | 'paid' | 'cancelled';
  paid_at: string | null;
  created_at: string;
}

type FilterStatus = 'all' | 'pending' | 'paid' | 'cancelled';

export default function SalesCommissionsManager() {
  const { user, currentCompany } = useAuth();
  const companyId = currentCompany;
  const [loading, setLoading] = useState(true);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [filteredCommissions, setFilteredCommissions] = useState<Commission[]>([]);
  const [salesRepId, setSalesRepId] = useState<string | null>(null);
  const [currency, setCurrency] = useState('GNF');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');

  const [stats, setStats] = useState({
    totalEarned: 0,
    totalPending: 0,
    totalPaid: 0,
    averageRate: 0
  });

  useEffect(() => {
    if (user?.id && companyId) {
      loadSalesRepId();
      loadCurrency();
    }
  }, [user, companyId]);

  useEffect(() => {
    if (salesRepId) {
      loadCommissions();
    }
  }, [salesRepId]);

  useEffect(() => {
    filterCommissions();
  }, [commissions, filterStatus]);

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

  const loadCommissions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sales_commissions')
        .select('*')
        .eq('sales_rep_id', salesRepId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setCommissions(data || []);

      // Calculer les stats
      const totalEarned = data?.reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;
      const totalPending = data?.filter(c => c.status === 'pending')
        .reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;
      const totalPaid = data?.filter(c => c.status === 'paid')
        .reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;
      const averageRate = data && data.length > 0
        ? data.reduce((sum, c) => sum + parseFloat(c.commission_rate || '0'), 0) / data.length
        : 0;

      setStats({
        totalEarned,
        totalPending,
        totalPaid,
        averageRate
      });
    } catch (error) {
      console.error('Erreur chargement commissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterCommissions = () => {
    if (filterStatus === 'all') {
      setFilteredCommissions(commissions);
    } else {
      setFilteredCommissions(commissions.filter(c => c.status === filterStatus));
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="flex items-center space-x-1 px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">
            <Clock className="w-3 h-3" />
            <span>En attente</span>
          </span>
        );
      case 'paid':
        return (
          <span className="flex items-center space-x-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
            <CheckCircle className="w-3 h-3" />
            <span>Payée</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="flex items-center space-x-1 px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
            <XCircle className="w-3 h-3" />
            <span>Annulée</span>
          </span>
        );
      default:
        return null;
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
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Mes Commissions</h2>
        <p className="text-gray-600 mt-1">Suivez vos gains et commissions</p>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Total Gagné</span>
            <Award className="w-5 h-5" />
          </div>
          <p className="text-2xl font-bold">{formatCurrency(stats.totalEarned, currency)}</p>
          <p className="text-xs opacity-75 mt-1">Toutes périodes</p>
        </div>

        <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">En Attente</span>
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-2xl font-bold">{formatCurrency(stats.totalPending, currency)}</p>
          <p className="text-xs opacity-75 mt-1">À recevoir</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Payées</span>
            <CheckCircle className="w-5 h-5" />
          </div>
          <p className="text-2xl font-bold">{formatCurrency(stats.totalPaid, currency)}</p>
          <p className="text-xs opacity-75 mt-1">Reçues</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Taux Moyen</span>
            <DollarSign className="w-5 h-5" />
          </div>
          <p className="text-2xl font-bold">{stats.averageRate.toFixed(1)}%</p>
          <p className="text-xs opacity-75 mt-1">Commission moyenne</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-6">
        <div className="flex items-center space-x-4">
          <Filter className="w-5 h-5 text-gray-400" />
          <div className="flex space-x-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filterStatus === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Toutes
            </button>
            <button
              onClick={() => setFilterStatus('pending')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filterStatus === 'pending'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              En attente
            </button>
            <button
              onClick={() => setFilterStatus('paid')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filterStatus === 'paid'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Payées
            </button>
            <button
              onClick={() => setFilterStatus('cancelled')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filterStatus === 'cancelled'
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Annulées
            </button>
          </div>
        </div>
      </div>

      {/* Liste des commissions */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Vente
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Taux
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Commission
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Statut
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredCommissions.map((commission) => (
              <tr key={commission.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center text-sm text-gray-900">
                    <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                    {new Date(commission.created_at).toLocaleDateString('fr-FR')}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">
                    {formatCurrency(commission.amount, currency)}
                  </div>
                  <div className="text-xs text-gray-500">
                    {commission.invoice_id ? 'Facture' : 'Commande'}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900">{commission.commission_rate}%</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-bold text-green-600">
                    {formatCurrency(commission.commission_amount, currency)}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {getStatusBadge(commission.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredCommissions.length === 0 && (
          <div className="text-center py-12">
            <Award className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">Aucune commission trouvée</p>
            <p className="text-sm text-gray-400 mt-1">
              {filterStatus !== 'all' ? 'Essayez un autre filtre' : 'Commencez à vendre pour gagner des commissions'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}