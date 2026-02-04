import React, { useState, useEffect } from 'react';
import { TrendingUp, Users, DollarSign, Target, Award, Calendar, BarChart3, CheckCircle, AlertTriangle, Trophy, TrendingDown } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/formatCurrency';

interface DashboardStats {
  totalVisits: number;
  totalConversions: number;
  conversionRate: number;
  totalProspects: number;
  totalOpportunities: number;
  totalRevenue: number;
  totalCommissions: number;
  pendingCommissions: number;
  monthlyTarget: number;
  monthlyProgress: number;
}

interface RecentActivity {
  id: string;
  type: 'visit' | 'conversion' | 'sale';
  description: string;
  timestamp: string;
  amount?: number;
}

interface SalesRepPerformance {
  id: string;
  name: string;
  totalRevenue: number;
  totalCommissions: number;
  conversions: number;
  prospects: number;
  target: number;
  progress: number;
  lastActivity?: string;
}

export default function SalesDashboard() {
  const { user, currentCompany } = useAuth();
  const companyId = currentCompany;
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    totalVisits: 0,
    totalConversions: 0,
    conversionRate: 0,
    totalProspects: 0,
    totalOpportunities: 0,
    totalRevenue: 0,
    totalCommissions: 0,
    pendingCommissions: 0,
    monthlyTarget: 0,
    monthlyProgress: 0
  });
  const [activities, setActivities] = useState<RecentActivity[]>([]);
  const [salesRepId, setSalesRepId] = useState<string | null>(null);
  const [currency, setCurrency] = useState('GNF');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isDirectorGeneral, setIsDirectorGeneral] = useState(false);
  const [teamPerformance, setTeamPerformance] = useState<SalesRepPerformance[]>([]);
  const [alerts, setAlerts] = useState<{ type: string; message: string; severity: 'warning' | 'danger' }[]>([]);

  useEffect(() => {
    const initializeDashboard = async () => {
      if (!user?.id || !companyId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        // Vérifier le statut admin
        let isAdminUser = false;
        let isDirectorUser = false;

        const { data: profile } = await supabase
          .from('profiles')
          .select('is_superadmin, is_admin, role_id, roles(name)')
          .eq('id', user.id)
          .maybeSingle();

        if (profile?.is_superadmin || profile?.roles?.name === 'Super Administrateur' || profile?.roles?.name === 'super_admin') {
          isAdminUser = true;
          setIsSuperAdmin(true);
        } else if (profile?.roles?.name === 'Directeur général' || profile?.roles?.name === 'Directeur Général' || profile?.is_admin) {
          isDirectorUser = true;
          setIsDirectorGeneral(true);
        }

        // Charger la devise
        const { data: companyData } = await supabase
          .from('companies')
          .select('currency')
          .eq('id', companyId)
          .maybeSingle();

        if (companyData?.currency) {
          setCurrency(companyData.currency);
        }

        // Charger le sales rep ID
        let repId = null;
        const { data: employee } = await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (employee) {
          const { data: salesRep } = await supabase
            .from('sales_representatives')
            .select('id')
            .eq('employee_id', employee.id)
            .maybeSingle();

          if (salesRep) {
            repId = salesRep.id;
            setSalesRepId(repId);
          }
        }

        // Charger les stats si on a les droits
        if (repId || isAdminUser || isDirectorUser) {
          await loadStatsWithId(repId, isAdminUser, isDirectorUser);
          await loadActivitiesWithId(repId, isAdminUser, isDirectorUser);

          // Charger les données d'équipe pour les admins
          if (isAdminUser || isDirectorUser) {
            const teamData = await loadTeamPerformanceData();
            if (teamData.length > 0) {
              setTeamPerformance(teamData);
              loadAlertsFromTeam(teamData);
            }
          }
        }
      } catch (error) {
        console.error('Erreur initialisation:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeDashboard();
  }, [user?.id, companyId]);

  const loadStatsWithId = async (repId: string | null, isAdmin: boolean, isDirector: boolean) => {
    try {
      // Si admin, charger les stats globales, sinon uniquement pour le commercial
      const isAdminOrDirector = isAdmin || isDirector;

      // Statistiques des liens
      let linksQuery = supabase
        .from('sales_tracking_links')
        .select('total_visits, total_conversions');

      if (!isAdminOrDirector && repId) {
        linksQuery = linksQuery.eq('sales_rep_id', repId);
      } else if (!isAdminOrDirector) {
        // Commercial sans ID, pas de données
        return;
      }

      const { data: links } = await linksQuery;

      const totalVisits = links?.reduce((sum, l) => sum + l.total_visits, 0) || 0;
      const totalConversions = links?.reduce((sum, l) => sum + l.total_conversions, 0) || 0;
      const conversionRate = totalVisits > 0 ? (totalConversions / totalVisits) * 100 : 0;

      // Prospects CRM
      let prospectsQuery = supabase
        .from('crm_contacts')
        .select('*', { count: 'exact', head: true })
        .eq('company_id', companyId);

      if (!isAdminOrDirector) {
        prospectsQuery = prospectsQuery.eq('created_by', user?.id);
      }

      const { count: prospectsCount } = await prospectsQuery;

      // Opportunités
      let opportunitiesQuery = supabase
        .from('crm_opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('company_id', companyId);

      if (!isAdminOrDirector) {
        opportunitiesQuery = opportunitiesQuery.eq('created_by', user?.id);
      }

      const { count: opportunitiesCount } = await opportunitiesQuery;

      // Commissions
      let commissionsQuery = supabase
        .from('sales_commissions')
        .select('commission_amount, status, sales_rep_id');

      if (!isAdminOrDirector && repId) {
        commissionsQuery = commissionsQuery.eq('sales_rep_id', repId);
      }

      const { data: commissions } = await commissionsQuery;

      const totalCommissions = commissions?.reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;
      const pendingCommissions = commissions?.filter(c => c.status === 'pending')
        .reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;

      // Revenue total (somme des ventes)
      let salesQuery = supabase
        .from('sales_commissions')
        .select('amount, sales_rep_id');

      if (!isAdminOrDirector && repId) {
        salesQuery = salesQuery.eq('sales_rep_id', repId);
      }

      const { data: salesData } = await salesQuery;

      const totalRevenue = salesData?.reduce((sum, s) => sum + parseFloat(s.amount || '0'), 0) || 0;

      // Objectif mensuel (somme de tous les objectifs si admin)
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      let targetQuery = supabase
        .from('sales_targets')
        .select('target_revenue')
        .eq('period_type', 'monthly')
        .gte('period_end', startOfMonth.toISOString());

      if (!isAdminOrDirector && repId) {
        targetQuery = targetQuery.eq('sales_rep_id', repId);
      }

      const { data: targets } = await targetQuery;

      const monthlyTarget = targets?.reduce((sum, t) => sum + parseFloat(t.target_revenue || '0'), 0) || 0;
      const monthlyProgress = monthlyTarget > 0 ? (totalRevenue / monthlyTarget) * 100 : 0;

      setStats({
        totalVisits,
        totalConversions,
        conversionRate,
        totalProspects: prospectsCount || 0,
        totalOpportunities: opportunitiesCount || 0,
        totalRevenue,
        totalCommissions,
        pendingCommissions,
        monthlyTarget,
        monthlyProgress
      });
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
  };

  const loadActivitiesWithId = async (repId: string | null, isAdmin: boolean, isDirector: boolean) => {
    try {
      const isAdminOrDirector = isAdmin || isDirector;
      const recentActivities: RecentActivity[] = [];

      // Récentes visites
      let visitsQuery = supabase
        .from('sales_link_visits')
        .select('*, sales_tracking_links!inner(sales_rep_id)')
        .order('visited_at', { ascending: false })
        .limit(5);

      if (!isAdminOrDirector && repId) {
        visitsQuery = visitsQuery.eq('sales_tracking_links.sales_rep_id', repId);
      } else if (!isAdminOrDirector) {
        // Commercial sans ID, pas d'activités
        setActivities([]);
        return;
      }

      const { data: visits } = await visitsQuery;

      visits?.forEach(visit => {
        recentActivities.push({
          id: visit.id,
          type: visit.converted ? 'conversion' : 'visit',
          description: visit.converted ? 'Nouveau prospect converti' : 'Nouvelle visite du lien',
          timestamp: visit.visited_at
        });
      });

      // Récentes commissions
      let commissionsQuery = supabase
        .from('sales_commissions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      if (!isAdminOrDirector && repId) {
        commissionsQuery = commissionsQuery.eq('sales_rep_id', repId);
      }

      const { data: commissions } = await commissionsQuery;

      commissions?.forEach(commission => {
        recentActivities.push({
          id: commission.id,
          type: 'sale',
          description: 'Nouvelle vente enregistrée',
          timestamp: commission.created_at,
          amount: parseFloat(commission.amount)
        });
      });

      // Trier par date
      recentActivities.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      setActivities(recentActivities.slice(0, 10));
    } catch (error) {
      console.error('Erreur chargement activités:', error);
    }
  };

  const loadTeamPerformanceData = async (): Promise<SalesRepPerformance[]> => {
    try {
      if (!companyId) return [];

      // Récupérer tous les commerciaux
      const { data: salesReps } = await supabase
        .from('sales_representatives')
        .select(`
          id,
          employee_id,
          employees!inner(
            first_name,
            last_name,
            user_id
          )
        `)
        .eq('employees.company_id', companyId)
        .eq('active', true);

      if (!salesReps) return [];

      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const performance: SalesRepPerformance[] = await Promise.all(
        salesReps.map(async (rep) => {
          // Revenue
          const { data: commissions } = await supabase
            .from('sales_commissions')
            .select('amount, commission_amount, created_at')
            .eq('sales_rep_id', rep.id)
            .gte('created_at', startOfMonth.toISOString());

          const totalRevenue = commissions?.reduce((sum, c) => sum + parseFloat(c.amount || '0'), 0) || 0;
          const totalCommissions = commissions?.reduce((sum, c) => sum + parseFloat(c.commission_amount || '0'), 0) || 0;

          // Conversions
          const { data: links } = await supabase
            .from('sales_tracking_links')
            .select('total_conversions')
            .eq('sales_rep_id', rep.id);

          const conversions = links?.reduce((sum, l) => sum + l.total_conversions, 0) || 0;

          // Prospects
          const { count: prospectsCount } = await supabase
            .from('crm_contacts')
            .select('*', { count: 'exact', head: true })
            .eq('company_id', companyId)
            .eq('created_by', rep.employees.user_id)
            .gte('created_at', startOfMonth.toISOString());

          // Target
          const { data: targets } = await supabase
            .from('sales_targets')
            .select('target_revenue')
            .eq('sales_rep_id', rep.id)
            .eq('period_type', 'monthly')
            .gte('period_end', startOfMonth.toISOString());

          const target = targets?.reduce((sum, t) => sum + parseFloat(t.target_revenue || '0'), 0) || 0;
          const progress = target > 0 ? (totalRevenue / target) * 100 : 0;

          // Last activity
          const { data: lastCommission } = await supabase
            .from('sales_commissions')
            .select('created_at')
            .eq('sales_rep_id', rep.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          return {
            id: rep.id,
            name: `${rep.employees.first_name} ${rep.employees.last_name}`,
            totalRevenue,
            totalCommissions,
            conversions,
            prospects: prospectsCount || 0,
            target,
            progress,
            lastActivity: lastCommission?.created_at
          };
        })
      );

      // Trier par revenue décroissant
      performance.sort((a, b) => b.totalRevenue - a.totalRevenue);
      return performance;
    } catch (error) {
      console.error('Erreur chargement performances équipe:', error);
      return [];
    }
  };

  const loadAlertsFromTeam = (teamData: SalesRepPerformance[]) => {
    try {
      const newAlerts: { type: string; message: string; severity: 'warning' | 'danger' }[] = [];

      // Vérifier les objectifs en danger
      teamData.forEach(rep => {
        if (rep.target > 0) {
          if (rep.progress < 50) {
            newAlerts.push({
              type: 'target',
              message: `${rep.name} - Objectif à ${rep.progress.toFixed(0)}% (risque élevé)`,
              severity: 'danger'
            });
          } else if (rep.progress < 75) {
            newAlerts.push({
              type: 'target',
              message: `${rep.name} - Objectif à ${rep.progress.toFixed(0)}%`,
              severity: 'warning'
            });
          }
        }
      });

      // Vérifier les commerciaux inactifs
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

      teamData.forEach(rep => {
        if (!rep.lastActivity || new Date(rep.lastActivity) < threeDaysAgo) {
          newAlerts.push({
            type: 'inactive',
            message: `${rep.name} - Aucune activité depuis ${rep.lastActivity ? Math.floor((Date.now() - new Date(rep.lastActivity).getTime()) / (1000 * 60 * 60 * 24)) : '30+'} jours`,
            severity: 'warning'
          });
        }
      });

      setAlerts(newAlerts);
    } catch (error) {
      console.error('Erreur chargement alertes:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Afficher le chargement
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Un super admin ou directeur général peut voir le dashboard même sans être commercial
  // Un utilisateur normal doit être commercial pour accéder
  if (!isSuperAdmin && !isDirectorGeneral && !salesRepId) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Vous n'êtes pas enregistré comme commercial.</p>
        <p className="text-sm text-gray-400 mt-2">
          Contactez votre administrateur pour obtenir les droits d'accès.
        </p>
      </div>
    );
  }

  // Vue Admin/DG : Stats globales de l'équipe
  if (isSuperAdmin || isDirectorGeneral) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Tableau de Bord Commercial - Vue Équipe</h2>
          <p className="text-gray-600 mt-1">Stats globales et performances de l'équipe commerciale</p>
        </div>

        {/* Alertes */}
        {alerts.length > 0 && (
          <div className="mb-6 space-y-2">
            {alerts.map((alert, index) => (
              <div
                key={index}
                className={`flex items-start space-x-3 p-4 rounded-lg ${
                  alert.severity === 'danger'
                    ? 'bg-red-50 border border-red-200'
                    : 'bg-yellow-50 border border-yellow-200'
                }`}
              >
                <AlertTriangle
                  className={`w-5 h-5 mt-0.5 ${
                    alert.severity === 'danger' ? 'text-red-600' : 'text-yellow-600'
                  }`}
                />
                <div>
                  <p className={`font-medium ${
                    alert.severity === 'danger' ? 'text-red-900' : 'text-yellow-900'
                  }`}>
                    {alert.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Objectif mensuel global */}
        {stats.monthlyTarget > 0 && (
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 mb-6 text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <Target className="w-6 h-6" />
                <h3 className="text-lg font-semibold">Objectif Global du Mois</h3>
              </div>
              <span className="text-2xl font-bold">{stats.monthlyProgress.toFixed(1)}%</span>
            </div>
            <div className="bg-white bg-opacity-20 rounded-full h-4 mb-2">
              <div
                className="bg-white rounded-full h-4 transition-all duration-500"
                style={{ width: `${Math.min(stats.monthlyProgress, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-sm">
              <span>{formatCurrency(stats.totalRevenue, currency)}</span>
              <span>{formatCurrency(stats.monthlyTarget, currency)}</span>
            </div>
          </div>
        )}

        {/* Cartes statistiques globales */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">Visites Totales</span>
              <BarChart3 className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{stats.totalVisits}</p>
            <p className="text-sm text-gray-500 mt-1">
              {stats.totalConversions} conversions ({stats.conversionRate.toFixed(1)}%)
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">Prospects Totaux</span>
              <Users className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{stats.totalProspects}</p>
            <p className="text-sm text-gray-500 mt-1">
              {stats.totalOpportunities} opportunités
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">CA Global</span>
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatCurrency(stats.totalRevenue, currency)}
            </p>
            <p className="text-sm text-gray-500 mt-1">Chiffre d'affaires total</p>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">Commissions Totales</span>
              <Award className="w-5 h-5 text-yellow-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatCurrency(stats.totalCommissions, currency)}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              {formatCurrency(stats.pendingCommissions, currency)} en attente
            </p>
          </div>
        </div>

        {/* Classement des commerciaux */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Trophy className="w-5 h-5 mr-2 text-yellow-600" />
            Classement des Commerciaux
          </h3>

          {teamPerformance.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rang</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Commercial</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">CA Généré</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Commissions</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Conversions</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Prospects</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Objectif</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Progression</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {teamPerformance.map((rep, index) => (
                    <tr key={rep.id} className={index < 3 ? 'bg-yellow-50' : ''}>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          {index === 0 && <Trophy className="w-4 h-4 text-yellow-500 mr-1" />}
                          {index === 1 && <Trophy className="w-4 h-4 text-gray-400 mr-1" />}
                          {index === 2 && <Trophy className="w-4 h-4 text-orange-600 mr-1" />}
                          <span className="font-semibold text-gray-900">#{index + 1}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="font-medium text-gray-900">{rep.name}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(rep.totalRevenue, currency)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="text-green-600 font-medium">
                          {formatCurrency(rep.totalCommissions, currency)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="text-gray-900">{rep.conversions}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="text-gray-900">{rep.prospects}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="text-gray-600">
                          {formatCurrency(rep.target, currency)}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <div className="w-24 bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${
                                rep.progress >= 100
                                  ? 'bg-green-500'
                                  : rep.progress >= 75
                                  ? 'bg-blue-500'
                                  : rep.progress >= 50
                                  ? 'bg-yellow-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${Math.min(rep.progress, 100)}%` }}
                            />
                          </div>
                          <span className={`font-semibold ${
                            rep.progress >= 100
                              ? 'text-green-600'
                              : rep.progress >= 75
                              ? 'text-blue-600'
                              : rep.progress >= 50
                              ? 'text-yellow-600'
                              : 'text-red-600'
                          }`}>
                            {rep.progress.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center text-gray-500 py-8">Aucun commercial actif</p>
          )}
        </div>

        {/* Tendances et prévisions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-green-600" />
              Top Performers
            </h3>
            <div className="space-y-3">
              {teamPerformance.slice(0, 3).map((rep, index) => (
                <div key={rep.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      index === 0 ? 'bg-yellow-100' : index === 1 ? 'bg-gray-100' : 'bg-orange-100'
                    }`}>
                      <span className="font-bold text-sm">#{index + 1}</span>
                    </div>
                    <span className="font-medium text-gray-900">{rep.name}</span>
                  </div>
                  <span className="font-bold text-green-600">
                    {formatCurrency(rep.totalRevenue, currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <TrendingDown className="w-5 h-5 mr-2 text-red-600" />
              Nécessite Attention
            </h3>
            <div className="space-y-3">
              {teamPerformance
                .filter(rep => rep.progress < 75 && rep.target > 0)
                .slice(0, 3)
                .map((rep) => (
                  <div key={rep.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div>
                      <span className="font-medium text-gray-900">{rep.name}</span>
                      <p className="text-xs text-gray-500">
                        {formatCurrency(rep.totalRevenue, currency)} / {formatCurrency(rep.target, currency)}
                      </p>
                    </div>
                    <span className="font-bold text-red-600">{rep.progress.toFixed(0)}%</span>
                  </div>
                ))}
              {teamPerformance.filter(rep => rep.progress < 75 && rep.target > 0).length === 0 && (
                <p className="text-center text-gray-500 py-4">Tous les commerciaux sont sur la bonne voie</p>
              )}
            </div>
          </div>
        </div>

        {/* Activités récentes de l'équipe */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Calendar className="w-5 h-5 mr-2" />
            Activités Récentes de l'Équipe
          </h3>

          {activities.length > 0 ? (
            <div className="space-y-3">
              {activities.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-50"
                >
                  <div className={`p-2 rounded-full ${
                    activity.type === 'sale' ? 'bg-green-100' :
                    activity.type === 'conversion' ? 'bg-blue-100' :
                    'bg-gray-100'
                  }`}>
                    {activity.type === 'sale' ? (
                      <DollarSign className="w-4 h-4 text-green-600" />
                    ) : activity.type === 'conversion' ? (
                      <CheckCircle className="w-4 h-4 text-blue-600" />
                    ) : (
                      <BarChart3 className="w-4 h-4 text-gray-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{activity.description}</p>
                    {activity.amount && (
                      <p className="text-sm text-green-600 font-semibold">
                        {formatCurrency(activity.amount, currency)}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(activity.timestamp).toLocaleString('fr-FR')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-8">Aucune activité récente</p>
          )}
        </div>
      </div>
    );
  }

  // Vue Commercial : Performances individuelles
  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Tableau de Bord Commercial</h2>
        <p className="text-gray-600 mt-1">Suivez vos performances en temps réel</p>
      </div>

      {/* Objectif mensuel */}
      {stats.monthlyTarget > 0 && (
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 mb-6 text-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Target className="w-6 h-6" />
              <h3 className="text-lg font-semibold">Objectif du Mois</h3>
            </div>
            <span className="text-2xl font-bold">{stats.monthlyProgress.toFixed(1)}%</span>
          </div>
          <div className="bg-white bg-opacity-20 rounded-full h-4 mb-2">
            <div
              className="bg-white rounded-full h-4 transition-all duration-500"
              style={{ width: `${Math.min(stats.monthlyProgress, 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-sm">
            <span>{formatCurrency(stats.totalRevenue, currency)}</span>
            <span>{formatCurrency(stats.monthlyTarget, currency)}</span>
          </div>
        </div>
      )}

      {/* Cartes statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-600 text-sm">Visites Totales</span>
            <BarChart3 className="w-5 h-5 text-blue-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.totalVisits}</p>
          <p className="text-sm text-gray-500 mt-1">
            {stats.totalConversions} conversions ({stats.conversionRate.toFixed(1)}%)
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-600 text-sm">Prospects</span>
            <Users className="w-5 h-5 text-green-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.totalProspects}</p>
          <p className="text-sm text-gray-500 mt-1">
            {stats.totalOpportunities} opportunités
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-600 text-sm">CA Généré</span>
            <TrendingUp className="w-5 h-5 text-purple-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {formatCurrency(stats.totalRevenue, currency)}
          </p>
          <p className="text-sm text-gray-500 mt-1">Chiffre d'affaires total</p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-600 text-sm">Commissions</span>
            <Award className="w-5 h-5 text-yellow-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {formatCurrency(stats.totalCommissions, currency)}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {formatCurrency(stats.pendingCommissions, currency)} en attente
          </p>
        </div>
      </div>

      {/* Activités récentes */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Calendar className="w-5 h-5 mr-2" />
          Activités Récentes
        </h3>

        {activities.length > 0 ? (
          <div className="space-y-3">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-50"
              >
                <div className={`p-2 rounded-full ${
                  activity.type === 'sale' ? 'bg-green-100' :
                  activity.type === 'conversion' ? 'bg-blue-100' :
                  'bg-gray-100'
                }`}>
                  {activity.type === 'sale' ? (
                    <DollarSign className="w-4 h-4 text-green-600" />
                  ) : activity.type === 'conversion' ? (
                    <CheckCircle className="w-4 h-4 text-blue-600" />
                  ) : (
                    <BarChart3 className="w-4 h-4 text-gray-600" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{activity.description}</p>
                  {activity.amount && (
                    <p className="text-sm text-green-600 font-semibold">
                      {formatCurrency(activity.amount, currency)}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(activity.timestamp).toLocaleString('fr-FR')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-gray-500 py-8">Aucune activité récente</p>
        )}
      </div>
    </div>
  );
}