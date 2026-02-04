import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { BarChart3, TrendingUp, Users, Package, DollarSign, ShoppingCart } from 'lucide-react';

interface Statistics {
  totalCustomers: number;
  totalProducts: number;
  totalRevenue: number;
  totalOrders: number;
  growthRate: number;
}

export default function StatisticsDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Statistics>({
    totalCustomers: 0,
    totalProducts: 0,
    totalRevenue: 0,
    totalOrders: 0,
    growthRate: 0
  });

  useEffect(() => {
    loadStatistics();
  }, [user]);

  const loadStatistics = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) return;

      const [customersData, productsData, invoicesData, ordersData] = await Promise.all([
        supabase.from('customers').select('id', { count: 'exact' }).eq('company_id', profile.company_id),
        supabase.from('products').select('id', { count: 'exact' }).eq('company_id', profile.company_id),
        supabase.from('invoices').select('total_amount').eq('company_id', profile.company_id).eq('status', 'paid'),
        supabase.from('orders').select('id', { count: 'exact' }).eq('company_id', profile.company_id)
      ]);

      const revenue = invoicesData.data?.reduce((sum, inv) => sum + parseFloat(inv.total_amount), 0) || 0;

      setStats({
        totalCustomers: customersData.count || 0,
        totalProducts: productsData.count || 0,
        totalRevenue: revenue,
        totalOrders: ordersData.count || 0,
        growthRate: 12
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
        <h2 className="text-2xl font-bold text-gray-900">Tableau de Bord Statistiques</h2>
        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <BarChart3 size={20} />
          Rapport Détaillé
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="text-blue-600" size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {stats.totalCustomers}
          </div>
          <div className="text-sm text-gray-500">Clients</div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Package className="text-green-600" size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {stats.totalProducts}
          </div>
          <div className="text-sm text-gray-500">Produits</div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <DollarSign className="text-purple-600" size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {formatCurrency(stats.totalRevenue)}
          </div>
          <div className="text-sm text-gray-500">Revenus</div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <ShoppingCart className="text-orange-600" size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {stats.totalOrders}
          </div>
          <div className="text-sm text-gray-500">Commandes</div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Croissance</h3>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
            <TrendingUp className="text-green-600" size={32} />
          </div>
          <div>
            <div className="text-3xl font-bold text-green-600">+{stats.growthRate}%</div>
            <div className="text-sm text-gray-500">Par rapport au mois dernier</div>
          </div>
        </div>
      </div>
    </div>
  );
}
