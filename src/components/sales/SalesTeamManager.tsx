import React, { useState, useEffect } from 'react';
import { Users, UserCheck, UserX, Link, Plus, QrCode, Copy, Trash2, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  position: string;
  salesRep?: {
    id: string;
    active: boolean;
  };
}

interface SalesLink {
  id: string;
  unique_code: string;
  custom_slug: string | null;
  is_active: boolean;
  total_visits: number;
  total_conversions: number;
  created_at: string;
  sales_rep_id: string;
  link_type: 'public' | 'commercial';
}

export default function SalesTeamManager() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [links, setLinks] = useState<SalesLink[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [customSlug, setCustomSlug] = useState('');
  const [linkType, setLinkType] = useState<'public' | 'commercial'>('commercial');
  const [companyId, setCompanyId] = useState<string>('');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    loadData();
  }, [user]);

  useEffect(() => {
    // Si super admin et modal ouverte, forcer le type "commercial"
    if (isSuperAdmin && showLinkModal && linkType === 'public') {
      setLinkType('commercial');
    }
  }, [isSuperAdmin, showLinkModal]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Récupérer company_id et vérifier si super admin
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id, is_superadmin, is_admin, role_id, roles(name)')
        .eq('id', user?.id)
        .single();

      if (!profile) return;
      setCompanyId(profile.company_id);

      // Vérifier si l'utilisateur est super admin
      const isSuper = profile.is_superadmin ||
                     profile.roles?.name === 'Super Administrateur' ||
                     profile.roles?.name === 'super_admin' ||
                     profile.roles?.name === 'Directeur général' ||
                     profile.roles?.name === 'Directeur Général';
      setIsSuperAdmin(isSuper);

      // Récupérer tous les employés avec leur profil commercial
      const { data: empData, error: empError } = await supabase
        .from('employees')
        .select(`
          id,
          first_name,
          last_name,
          email,
          position
        `)
        .eq('company_id', profile.company_id)
        .order('last_name');

      if (empError) throw empError;

      // Pour chaque employé, vérifier s'il a un profil commercial
      const employeesWithSalesInfo = await Promise.all(
        (empData || []).map(async (emp) => {
          const { data: salesRep } = await supabase
            .from('sales_representatives')
            .select('id, active')
            .eq('employee_id', emp.id)
            .eq('company_id', profile.company_id)
            .maybeSingle();

          return {
            ...emp,
            salesRep: salesRep || undefined
          };
        })
      );

      setEmployees(employeesWithSalesInfo);
    } catch (error) {
      console.error('Erreur chargement données:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadLinksForEmployee = async (salesRepId: string) => {
    try {
      const { data, error } = await supabase
        .from('sales_tracking_links')
        .select('*')
        .eq('sales_rep_id', salesRepId)
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLinks(data || []);
    } catch (error) {
      console.error('Erreur chargement liens:', error);
    }
  };

  const toggleSalesProfile = async (employee: Employee) => {
    try {
      if (employee.salesRep) {
        // Désactiver le profil commercial
        const { error } = await supabase
          .from('sales_representatives')
          .update({ active: !employee.salesRep.active })
          .eq('id', employee.salesRep.id);

        if (error) throw error;
        alert(employee.salesRep.active ? 'Profil commercial désactivé' : 'Profil commercial activé');
      } else {
        // Créer un nouveau profil commercial
        const { error } = await supabase
          .from('sales_representatives')
          .insert([{
            employee_id: employee.id,
            company_id: companyId,
            active: true
          }]);

        if (error) throw error;
        alert('Profil commercial créé et activé');
      }

      loadData();
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur lors de la modification du profil commercial');
    }
  };

  const createLink = async () => {
    if (!selectedEmployee?.salesRep) return;

    try {
      const uniqueCode = await generateUniqueCode();

      const { data, error } = await supabase
        .from('sales_tracking_links')
        .insert([{
          sales_rep_id: selectedEmployee.salesRep.id,
          company_id: companyId,
          custom_slug: customSlug || null,
          unique_code: uniqueCode,
          is_active: true,
          link_type: linkType,
          landing_page_config: linkType === 'public' ? {
            title: `Contactez ${selectedEmployee.first_name} ${selectedEmployee.last_name}`,
            description: 'Remplissez ce formulaire et je vous contacterai dans les plus brefs délais.',
            show_products: false,
            show_services: false,
            fields: ['name', 'email', 'phone', 'company', 'message']
          } : null
        }])
        .select()
        .single();

      if (error) throw error;

      const urlPath = linkType === 'commercial' ? '/saisie-prospect/' : '/prospect/';
      const linkUrl = `${window.location.origin}${urlPath}${customSlug || uniqueCode}`;

      const message = linkType === 'commercial'
        ? `Lien de saisie créé avec succès !\n\nLien pour ${selectedEmployee.first_name} ${selectedEmployee.last_name} :\n${linkUrl}\n\nCe lien permet au commercial de saisir les prospects rencontrés en déplacement.`
        : `Lien public créé avec succès !\n\nLien de prospection :\n${linkUrl}\n\nPartagez ce lien pour collecter des prospects automatiquement.`;

      alert(message);
      setShowLinkModal(false);
      setCustomSlug('');
      setLinkType('commercial');
      loadLinksForEmployee(selectedEmployee.salesRep.id);
    } catch (error) {
      console.error('Erreur création lien:', error);
      alert('Erreur lors de la création du lien');
    }
  };

  const generateUniqueCode = async (): Promise<string> => {
    const code = Math.random().toString(36).substring(2, 10);
    const { data } = await supabase
      .from('sales_tracking_links')
      .select('id')
      .eq('unique_code', code)
      .maybeSingle();

    if (data) return generateUniqueCode();
    return code;
  };

  const toggleLinkStatus = async (linkId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('sales_tracking_links')
        .update({ is_active: !currentStatus })
        .eq('id', linkId);

      if (error) throw error;

      if (selectedEmployee?.salesRep) {
        loadLinksForEmployee(selectedEmployee.salesRep.id);
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const deleteLink = async (linkId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce lien définitivement ?')) return;

    try {
      const { error } = await supabase
        .from('sales_tracking_links')
        .delete()
        .eq('id', linkId);

      if (error) {
        console.error('Erreur suppression:', error);
        alert(`Erreur lors de la suppression: ${error.message}`);
        throw error;
      }

      alert('Lien supprimé avec succès !');
      if (selectedEmployee?.salesRep) {
        loadLinksForEmployee(selectedEmployee.salesRep.id);
      }
    } catch (error) {
      console.error('Erreur complète:', error);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Lien copié !');
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Gestion de l'Équipe Commerciale</h1>
        <p className="text-gray-600">
          Activez les profils commerciaux et créez des liens de prospection pour votre équipe
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Liste des employés */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center">
              <Users className="w-5 h-5 mr-2" />
              Employés
            </h2>
          </div>
          <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
            {employees.map((employee) => (
              <div
                key={employee.id}
                className={`p-4 hover:bg-gray-50 cursor-pointer ${
                  selectedEmployee?.id === employee.id ? 'bg-blue-50' : ''
                }`}
                onClick={() => {
                  setSelectedEmployee(employee);
                  if (employee.salesRep) {
                    loadLinksForEmployee(employee.salesRep.id);
                  } else {
                    setLinks([]);
                  }
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900">
                      {employee.first_name} {employee.last_name}
                    </h3>
                    <p className="text-sm text-gray-500">{employee.position || 'Non spécifié'}</p>
                    <p className="text-sm text-gray-400">{employee.email}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {employee.salesRep ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSalesProfile(employee);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          employee.salesRep.active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {employee.salesRep.active ? (
                          <span className="flex items-center">
                            <UserCheck className="w-3 h-3 mr-1" />
                            Actif
                          </span>
                        ) : (
                          <span className="flex items-center">
                            <UserX className="w-3 h-3 mr-1" />
                            Inactif
                          </span>
                        )}
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSalesProfile(employee);
                        }}
                        className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 hover:bg-blue-200"
                      >
                        Activer commercial
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Liens de l'employé sélectionné */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center">
              <Link className="w-5 h-5 mr-2" />
              Liens de prospection
            </h2>
            {selectedEmployee?.salesRep && (
              <button
                onClick={() => setShowLinkModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center text-sm"
              >
                <Plus className="w-4 h-4 mr-1" />
                Créer un lien
              </button>
            )}
          </div>

          <div className="p-6">
            {!selectedEmployee ? (
              <div className="text-center py-12 text-gray-500">
                Sélectionnez un employé pour voir ses liens
              </div>
            ) : !selectedEmployee.salesRep ? (
              <div className="text-center py-12 text-gray-500">
                Cet employé n'a pas de profil commercial actif
              </div>
            ) : links.length === 0 ? (
              <div className="text-center py-12">
                <div className="max-w-md mx-auto">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Link className="w-8 h-8 text-blue-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Aucun lien de prospection</h3>
                  <p className="text-gray-600 mb-4">
                    Créez un lien personnalisé pour collecter des prospects. Le lien contiendra un formulaire de contact et tous les prospects seront automatiquement assignés à ce commercial.
                  </p>
                  <button
                    onClick={() => setShowLinkModal(true)}
                    className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    <Plus className="w-5 h-5 mr-2" />
                    Créer mon premier lien
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {links
                  .filter(link => !isSuperAdmin || link.link_type === 'commercial')
                  .map((link) => {
                  const urlPath = link.link_type === 'commercial' ? '/saisie-prospect/' : '/prospect/';
                  const url = `${window.location.origin}${urlPath}${link.custom_slug || link.unique_code}`;
                  const conversionRate = link.total_visits > 0 ? ((link.total_conversions / link.total_visits) * 100).toFixed(1) : 0;

                  return (
                    <div key={link.id} className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              link.link_type === 'commercial'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}>
                              {link.link_type === 'commercial' ? 'Saisie Commercial' : 'Lien Public'}
                            </span>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              link.is_active
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}>
                              {link.is_active ? 'Actif' : 'Inactif'}
                            </span>
                            <span className="text-xs text-gray-500">
                              Créé le {new Date(link.created_at).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                          <div className="bg-gray-50 rounded px-3 py-2 font-mono text-sm text-gray-700 break-all">
                            {url}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4 mb-3">
                        <div className="text-center p-2 bg-blue-50 rounded">
                          <div className="text-2xl font-bold text-blue-600">{link.total_visits || 0}</div>
                          <div className="text-xs text-gray-600">Visites</div>
                        </div>
                        <div className="text-center p-2 bg-green-50 rounded">
                          <div className="text-2xl font-bold text-green-600">{link.total_conversions || 0}</div>
                          <div className="text-xs text-gray-600">Prospects</div>
                        </div>
                        <div className="text-center p-2 bg-purple-50 rounded">
                          <div className="text-2xl font-bold text-purple-600">{conversionRate}%</div>
                          <div className="text-xs text-gray-600">Taux</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between space-x-2 pt-3 border-t border-gray-200">
                        <button
                          onClick={() => copyToClipboard(url)}
                          className="flex-1 flex items-center justify-center space-x-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                        >
                          <Copy className="w-4 h-4" />
                          <span>Copier le lien</span>
                        </button>
                        <button
                          onClick={() => toggleLinkStatus(link.id, link.is_active)}
                          className={`px-3 py-2 rounded-lg text-sm ${
                            link.is_active
                              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                          title={link.is_active ? 'Désactiver' : 'Activer'}
                        >
                          {link.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => deleteLink(link.id)}
                          className="px-3 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg text-sm"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal création de lien */}
      {showLinkModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
            <div className="px-6 py-4 bg-blue-600 text-white rounded-t-lg">
              <h3 className="text-lg font-semibold">
                Créer un lien de prospection
              </h3>
              <p className="text-sm opacity-90 mt-1">
                Pour {selectedEmployee?.first_name} {selectedEmployee?.last_name}
              </p>
            </div>
            <div className="p-6">
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Type de lien *
                </label>
                <div className={`grid ${isSuperAdmin ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                  <button
                    type="button"
                    onClick={() => setLinkType('commercial')}
                    className={`p-4 border-2 rounded-lg text-left transition-all ${
                      linkType === 'commercial'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold text-gray-900 mb-1">Saisie Commercial</div>
                    <div className="text-xs text-gray-600">
                      Pour que le commercial saisisse les prospects en déplacement
                    </div>
                  </button>
                  {!isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setLinkType('public')}
                      className={`p-4 border-2 rounded-lg text-left transition-all ${
                        linkType === 'public'
                          ? 'border-purple-600 bg-purple-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="font-semibold text-gray-900 mb-1">Lien Public</div>
                      <div className="text-xs text-gray-600">
                        Pour partager et collecter des prospects automatiquement
                      </div>
                    </button>
                  )}
                </div>
              </div>

              {linkType === 'commercial' ? (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-semibold text-blue-900 mb-2">Saisie en déplacement</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Interface mobile optimisée pour le commercial</li>
                    <li>• Saisie rapide des coordonnées des prospects rencontrés</li>
                    <li>• Historique des prospects saisis dans la journée</li>
                    <li>• Synchronisation automatique avec le CRM</li>
                  </ul>
                </div>
              ) : !isSuperAdmin ? (
                <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <h4 className="font-semibold text-purple-900 mb-2">Collecte automatique</h4>
                  <ul className="text-sm text-purple-800 space-y-1">
                    <li>• Page de destination personnalisée avec formulaire</li>
                    <li>• Les visiteurs remplissent le formulaire eux-mêmes</li>
                    <li>• Tracking des visites et taux de conversion</li>
                    <li>• Parfait pour réseaux sociaux, email, campagnes</li>
                  </ul>
                </div>
              ) : null}

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Slug personnalisé (optionnel)
                </label>
                <input
                  type="text"
                  value={customSlug}
                  onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="mon-nom-commercial"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Exemple: "{selectedEmployee?.first_name?.toLowerCase()}-{selectedEmployee?.last_name?.toLowerCase()}"
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Votre lien sera: {linkType === 'commercial' ? '/saisie-prospect/' : '/prospect/'}{customSlug || 'code-auto'}
                </p>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={() => {
                    setShowLinkModal(false);
                    setCustomSlug('');
                    setLinkType('commercial');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  onClick={createLink}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Créer le lien
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
