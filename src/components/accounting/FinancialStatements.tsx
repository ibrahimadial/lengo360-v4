import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { FileText, TrendingUp, TrendingDown, DollarSign, Calendar, Download } from 'lucide-react';

interface FinancialData {
  revenue: number;
  expenses: number;
  profit: number;
  assets: number;
  liabilities: number;
  equity: number;
}

export default function FinancialStatements() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month');
  const [financialData, setFinancialData] = useState<FinancialData>({
    revenue: 0,
    expenses: 0,
    profit: 0,
    assets: 0,
    liabilities: 0,
    equity: 0
  });

  useEffect(() => {
    loadFinancialData();
  }, [user, period]);

  const loadFinancialData = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) return;

      const now = new Date();
      let startDate = new Date();

      if (period === 'month') {
        startDate.setMonth(now.getMonth() - 1);
      } else if (period === 'quarter') {
        startDate.setMonth(now.getMonth() - 3);
      } else {
        startDate.setFullYear(now.getFullYear() - 1);
      }

      const { data: invoices } = await supabase
        .from('invoices')
        .select('total_amount, status')
        .eq('company_id', profile.company_id)
        .gte('issue_date', startDate.toISOString())
        .lte('issue_date', now.toISOString());

      const revenue = invoices?.reduce((sum, inv) => {
        if (inv.status === 'paid') {
          return sum + parseFloat(inv.total_amount);
        }
        return sum;
      }, 0) || 0;

      const { data: expenses } = await supabase
        .from('platform_expenses')
        .select('amount')
        .eq('company_id', profile.company_id)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', now.toISOString());

      const totalExpenses = expenses?.reduce((sum, exp) => sum + parseFloat(exp.amount), 0) || 0;

      setFinancialData({
        revenue,
        expenses: totalExpenses,
        profit: revenue - totalExpenses,
        assets: revenue,
        liabilities: totalExpenses,
        equity: revenue - totalExpenses
      });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'GNF',
      minimumFractionDigits: 0
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">États Financiers</h2>
        <div className="flex items-center gap-4">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="month">Ce Mois</option>
            <option value="quarter">Ce Trimestre</option>
            <option value="year">Cette Année</option>
          </select>
          <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            <Download size={20} />
            Exporter
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="text-green-600" size={24} />
            </div>
            <span className="text-sm text-gray-500">Revenus</span>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-2">
            {formatCurrency(financialData.revenue)}
          </div>
          <div className="flex items-center gap-2 text-sm text-green-600">
            <TrendingUp size={16} />
            <span>Performance du période</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <TrendingDown className="text-red-600" size={24} />
            </div>
            <span className="text-sm text-gray-500">Dépenses</span>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-2">
            {formatCurrency(financialData.expenses)}
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Calendar size={16} />
            <span>Total des dépenses</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
              financialData.profit >= 0 ? 'bg-blue-100' : 'bg-red-100'
            }`}>
              <DollarSign className={financialData.profit >= 0 ? 'text-blue-600' : 'text-red-600'} size={24} />
            </div>
            <span className="text-sm text-gray-500">Profit Net</span>
          </div>
          <div className={`text-2xl font-bold mb-2 ${
            financialData.profit >= 0 ? 'text-blue-900' : 'text-red-900'
          }`}>
            {formatCurrency(financialData.profit)}
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FileText size={16} />
            <span>Résultat net</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Bilan Simplifié</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-semibold text-gray-700 mb-3">Actifs</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Total Actifs</span>
                <span className="font-semibold text-gray-900">{formatCurrency(financialData.assets)}</span>
              </div>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-gray-700 mb-3">Passifs</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Total Passifs</span>
                <span className="font-semibold text-gray-900">{formatCurrency(financialData.liabilities)}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                <span className="text-blue-900 font-medium">Capitaux Propres</span>
                <span className="font-bold text-blue-900">{formatCurrency(financialData.equity)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          Les états financiers sont calculés automatiquement à partir de vos factures et dépenses enregistrées.
          Pour un rapport détaillé, veuillez consulter les modules Comptabilité.
        </p>
      </div>
    </div>
  );
}
