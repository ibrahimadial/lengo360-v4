import { useState, useEffect } from 'react';
import { Plus, Calendar, TrendingDown, Edit2, Trash2, CheckCircle, XCircle, Clock, Filter, PieChart, FileText, Package, Car, UtensilsCrossed, Wrench, MessageSquare, Laptop, Fuel, ParkingCircle, Route, Hotel, Zap, MoreHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCompanyCurrency } from '../../hooks/useCompanyCurrency';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatCurrency } from '../../utils/formatCurrency';

interface DailyExpense {
  id: string;
  company_id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  employee_id: string | null;
  receipt_url: string | null;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
}

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
}

export default function DailyExpenses() {
  const { user } = useAuth();
  const { currency } = useCompanyCurrency();
  const [showForm, setShowForm] = useState(false);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [allExpenses, setAllExpenses] = useState<DailyExpense[]>([]);
  const itemsPerPage = 10;
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    category: '',
    description: '',
    amount: '',
    paymentMethod: 'cash',
    employeeId: '',
    notes: '',
    status: 'approved' as 'pending' | 'approved' | 'rejected'
  });

  useEffect(() => {
    loadCompanyId();
  }, [user]);

  useEffect(() => {
    if (companyId) {
      loadAllExpensesForStats();
      loadExpenses();
      loadEmployees();
    }
  }, [companyId, filterCategory, filterStatus]);

  useEffect(() => {
    if (companyId) {
      loadExpenses();
    }
  }, [currentPage]);

  const loadCompanyId = async () => {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profileData?.company_id) {
        setCompanyId(profileData.company_id);
      }
    } catch (error) {
          }
  };

  const loadAllExpensesForStats = async () => {
    if (!companyId) return;

    try {
      let query = supabase
        .from('daily_expenses')
        .select('*')
        .eq('company_id', companyId);

      if (filterCategory !== 'all') {
        query = query.eq('category', filterCategory);
      }

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      setAllExpenses(data || []);
    } catch (error) {
          }
  };

  const loadExpenses = async () => {
    if (!companyId) return;

    setLoading(true);
    try {
      let countQuery = supabase
        .from('daily_expenses')
        .select('*', { count: 'exact', head: true })
        .eq('company_id', companyId);

      if (filterCategory !== 'all') {
        countQuery = countQuery.eq('category', filterCategory);
      }

      if (filterStatus !== 'all') {
        countQuery = countQuery.eq('status', filterStatus);
      }

      const { count } = await countQuery;
      setTotalCount(count || 0);

      const from = (currentPage - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;

      let query = supabase
        .from('daily_expenses')
        .select('*')
        .eq('company_id', companyId)
        .order('expense_date', { ascending: false })
        .range(from, to);

      if (filterCategory !== 'all') {
        query = query.eq('category', filterCategory);
      }

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      setExpenses(data || []);
    } catch (error) {
          } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async () => {
    if (!companyId) return;

    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, first_name, last_name')
        .eq('company_id', companyId)
        .order('first_name');

      if (error) throw error;
      setEmployees(data || []);
    } catch (error) {
          }
  };

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      fournitures: 'Fournitures',
      transport: 'Transport',
      repas: 'Repas',
      maintenance: 'Maintenance',
      communication: 'Communication',
      informatique: 'Informatique',
      carburant: 'Carburant',
      parking: 'Parking',
      peage: 'Péage',
      hebergement: 'Hébergement',
      electricite: 'Électricité',
      autre: 'Autre'
    };
    return labels[category] || category;
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, any> = {
      fournitures: Package,
      transport: Car,
      repas: UtensilsCrossed,
      maintenance: Wrench,
      communication: MessageSquare,
      informatique: Laptop,
      carburant: Fuel,
      parking: ParkingCircle,
      peage: Route,
      hebergement: Hotel,
      electricite: Zap,
      autre: MoreHorizontal
    };
    return icons[category] || MoreHorizontal;
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, { bg: string; text: string; border: string }> = {
      fournitures: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
      transport: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
      repas: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
      maintenance: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
      communication: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
      informatique: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200' },
      carburant: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
      parking: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
      peage: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
      hebergement: { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200' },
      electricite: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
      autre: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' }
    };
    return colors[category] || colors.autre;
  };

  const getPaymentMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      cash: 'Espèces',
      bank: 'Banque',
      mobile_money: 'Mobile Money',
      card: 'Carte',
      check: 'Chèque'
    };
    return labels[method] || method;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
          <CheckCircle size={14} /> Approuvé
        </span>;
      case 'pending':
        return <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">
          <Clock size={14} /> En attente
        </span>;
      case 'rejected':
        return <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
          <XCircle size={14} /> Rejeté
        </span>;
      default:
        return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;

    try {
      const expenseData = {
        company_id: companyId,
        expense_date: formData.date,
        category: formData.category,
        description: formData.description,
        amount: parseFloat(formData.amount),
        payment_method: formData.paymentMethod,
        employee_id: formData.employeeId || null,
        notes: formData.notes || null,
        status: formData.status,
        created_by: user?.id
      };

      if (editingId) {
        const { error } = await supabase
          .from('daily_expenses')
          .update(expenseData)
          .eq('id', editingId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('daily_expenses')
          .insert([expenseData]);

        if (error) throw error;
      }

      setShowForm(false);
      setEditingId(null);
      resetForm();
      loadAllExpensesForStats();
      loadExpenses();
    } catch (error) {
            alert('Erreur lors de l\'enregistrement de la dépense');
    }
  };

  const handleEdit = (expense: DailyExpense) => {
    setFormData({
      date: expense.expense_date,
      category: expense.category,
      description: expense.description,
      amount: expense.amount.toString(),
      paymentMethod: expense.payment_method,
      employeeId: expense.employee_id || '',
      notes: expense.notes || '',
      status: expense.status
    });
    setEditingId(expense.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette dépense ?')) return;

    try {
      const { error } = await supabase
        .from('daily_expenses')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadAllExpensesForStats();
      loadExpenses();
    } catch (error) {
            alert('Erreur lors de la suppression');
    }
  };

  const resetForm = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      category: '',
      description: '',
      amount: '',
      paymentMethod: 'cash',
      employeeId: '',
      notes: '',
      status: 'approved'
    });
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    resetForm();
  };

  const handleFilterChange = (filterType: 'category' | 'status', value: string) => {
    setCurrentPage(1);
    if (filterType === 'category') {
      setFilterCategory(value);
    } else {
      setFilterStatus(value);
    }
  };

  const totalPages = Math.ceil(totalCount / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(currentPage * itemsPerPage, totalCount);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  };

  // Calculer les statistiques
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();

  const stats = {
    today: allExpenses
      .filter(e => e.expense_date === today && e.status === 'approved')
      .reduce((sum, e) => sum + e.amount, 0),
    thisMonth: allExpenses
      .filter(e => {
        const date = new Date(e.expense_date);
        return date.getMonth() === now.getMonth() &&
               date.getFullYear() === now.getFullYear() &&
               e.status === 'approved';
      })
      .reduce((sum, e) => sum + e.amount, 0),
    total: allExpenses
      .filter(e => e.status === 'approved')
      .reduce((sum, e) => sum + e.amount, 0),
    pending: allExpenses
      .filter(e => e.status === 'pending')
      .reduce((sum, e) => sum + e.amount, 0),
    byCategory: allExpenses
      .filter(e => e.status === 'approved')
      .reduce((acc, e) => {
        acc[e.category] = (acc[e.category] || 0) + e.amount;
        return acc;
      }, {} as Record<string, number>)
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dépenses / jour</h2>
          <p className="text-gray-600 mt-1">Suivi des dépenses quotidiennes</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={20} />
          Nouvelle dépense
        </button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <TrendingDown className="text-red-500" size={24} />
            <span className="text-xs text-gray-500">Aujourd'hui</span>
          </div>
          <div className="text-2xl font-bold text-red-600">{formatCurrency(stats.today, currency)}</div>
          <div className="text-xs text-gray-500 mt-1">{allExpenses.filter(e => e.expense_date === today && e.status === 'approved').length} dépenses</div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <Calendar className="text-orange-500" size={24} />
            <span className="text-xs text-gray-500">Ce mois</span>
          </div>
          <div className="text-2xl font-bold text-orange-600">{formatCurrency(stats.thisMonth, currency)}</div>
          <div className="text-xs text-gray-500 mt-1">Mois en cours</div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <TrendingDown className="text-blue-500" size={24} />
            <span className="text-xs text-gray-500">Total</span>
          </div>
          <div className="text-2xl font-bold text-blue-600">{formatCurrency(stats.total, currency)}</div>
          <div className="text-xs text-gray-500 mt-1">Toutes les dépenses</div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <Clock className="text-yellow-500" size={24} />
            <span className="text-xs text-gray-500">En attente</span>
          </div>
          <div className="text-2xl font-bold text-yellow-600">{formatCurrency(stats.pending, currency)}</div>
          <div className="text-xs text-gray-500 mt-1">{allExpenses.filter(e => e.status === 'pending').length} à valider</div>
        </div>
      </div>

      {/* Répartition par catégorie */}
      {Object.keys(stats.byCategory).length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <PieChart className="text-blue-600" size={22} />
            <h3 className="text-lg font-semibold text-gray-900">Répartition par catégorie</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(stats.byCategory)
              .sort(([, a], [, b]) => b - a)
              .map(([category, amount]) => {
                const percentage = (amount / stats.total) * 100;
                const Icon = getCategoryIcon(category);
                const colors = getCategoryColor(category);

                return (
                  <div
                    key={category}
                    className={`${colors.bg} ${colors.border} border rounded-lg p-4 transition-all hover:shadow-md`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`${colors.text} bg-white p-2 rounded-lg`}>
                          <Icon size={20} />
                        </div>
                        <div>
                          <div className={`text-sm font-medium ${colors.text}`}>
                            {getCategoryLabel(category)}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {percentage.toFixed(1)}% du total
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mb-2">
                      <div className="text-2xl font-bold text-gray-900">
                        {formatCurrency(amount, currency)}
                      </div>
                    </div>

                    <div className="relative h-2 bg-white rounded-full overflow-hidden">
                      <div
                        className={`absolute top-0 left-0 h-full ${colors.text.replace('text-', 'bg-')} transition-all duration-500`}
                        style={{ width: `${Math.min(percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Formulaire */}
      {showForm && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            {editingId ? 'Modifier la dépense' : 'Nouvelle dépense'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date *</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Catégorie *</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Sélectionner</option>
                  <option value="fournitures">Fournitures</option>
                  <option value="transport">Transport</option>
                  <option value="repas">Repas</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="communication">Communication</option>
                  <option value="informatique">Informatique</option>
                  <option value="carburant">Carburant</option>
                  <option value="parking">Parking</option>
                  <option value="peage">Péage</option>
                  <option value="hebergement">Hébergement</option>
                  <option value="electricite">Électricité</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Montant ({currency}) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Mode de paiement *</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="cash">Espèces</option>
                  <option value="bank">Banque</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="card">Carte</option>
                  <option value="check">Chèque</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Employé</label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Non assigné</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Statut *</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="approved">Approuvé</option>
                  <option value="pending">En attente</option>
                  <option value="rejected">Rejeté</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Description *</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={2}
                placeholder="Description de la dépense..."
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={2}
                placeholder="Notes supplémentaires (optionnel)..."
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                {editingId ? 'Mettre à jour' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filtres */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter size={20} className="text-gray-500" />
          <span className="text-sm font-medium text-gray-700">Filtres :</span>
        </div>
        <select
          value={filterCategory}
          onChange={(e) => handleFilterChange('category', e.target.value)}
          className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">Toutes catégories</option>
          <option value="fournitures">Fournitures</option>
          <option value="transport">Transport</option>
          <option value="repas">Repas</option>
          <option value="maintenance">Maintenance</option>
          <option value="communication">Communication</option>
          <option value="informatique">Informatique</option>
          <option value="carburant">Carburant</option>
          <option value="parking">Parking</option>
          <option value="peage">Péage</option>
          <option value="hebergement">Hébergement</option>
          <option value="electricite">Électricité</option>
          <option value="autre">Autre</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">Tous statuts</option>
          <option value="approved">Approuvé</option>
          <option value="pending">En attente</option>
          <option value="rejected">Rejeté</option>
        </select>
      </div>

      {/* Liste des dépenses */}
      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Chargement...</p>
        </div>
      ) : expenses.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <FileText className="mx-auto text-gray-400 mb-4" size={64} />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Aucune dépense</h3>
          <p className="text-gray-600">Commencez par enregistrer une nouvelle dépense quotidienne</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Catégorie
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Montant
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Mode
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Statut
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {expenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-sm text-gray-900">
                          <Calendar size={14} className="text-gray-400" />
                          {new Date(expense.expense_date).toLocaleDateString('fr-FR')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-900">{getCategoryLabel(expense.category)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{expense.description}</div>
                        {expense.notes && (
                          <div className="text-xs text-gray-500 mt-1">{expense.notes}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {formatCurrency(expense.amount, currency)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-700">{getPaymentMethodLabel(expense.payment_method)}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(expense.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(expense)}
                            className="text-blue-600 hover:text-blue-900 p-1 hover:bg-blue-50 rounded"
                            title="Modifier"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(expense.id)}
                            className="text-red-600 hover:text-red-900 p-1 hover:bg-red-50 rounded"
                            title="Supprimer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalCount > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 px-6 py-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="text-sm text-gray-700">
                  Affichage de <span className="font-medium">{startIndex}</span> à <span className="font-medium">{endIndex}</span> sur <span className="font-medium">{totalCount}</span> résultats
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`flex items-center gap-1 px-3 py-2 rounded-lg border transition-colors ${
                      currentPage === 1
                        ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <ChevronLeft size={16} />
                    <span className="text-sm font-medium">Précédent</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {getPageNumbers().map((page, index) => (
                      <button
                        key={index}
                        onClick={() => typeof page === 'number' && goToPage(page)}
                        disabled={page === '...'}
                        className={`min-w-[40px] h-10 rounded-lg text-sm font-medium transition-colors ${
                          page === currentPage
                            ? 'bg-blue-600 text-white'
                            : page === '...'
                            ? 'text-gray-400 cursor-default'
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`flex items-center gap-1 px-3 py-2 rounded-lg border transition-colors ${
                      currentPage === totalPages
                        ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-sm font-medium">Suivant</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
