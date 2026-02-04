import { useState, useEffect } from 'react';
import { Package, Plus, Trash2, Check, X, Shield, Building2, Search, Zap, Lock, Unlock, ChevronRight, Grid3x3, TrendingUp, ChevronLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import * as LucideIcons from 'lucide-react';

interface Module {
  module_code: string;
  module_name: string;
  description: string;
  icon: string;
  is_active: boolean;
  auto_enable_for_sectors: string[];
}

interface Company {
  id: string;
  name: string;
  business_sector: string;
}

interface CompanyModule {
  id: string;
  company_id: string;
  module_code: string;
  is_enabled: boolean;
  enabled_at: string;
  module_name?: string;
  module_icon?: string;
}

export default function CompanyModulesManager() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  useEffect(() => {
    loadCompanies();
    loadModules();
  }, []);

  useEffect(() => {
    if (selectedCompany) {
      loadCompanyModules(selectedCompany.id);
    }
  }, [selectedCompany]);

  const loadCompanies = async () => {
    try {
      const adminData = sessionStorage.getItem('portal_admin');
      if (!adminData) {
        return;
      }

      const admin = JSON.parse(adminData);
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-admin-companies`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          admin_id: admin.id,
          action: 'list'
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        return;
      }

      const companiesData = (data.companies || [])
        .filter((c: any) => c.id !== '00000000-0000-0000-0000-000000000000')
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          business_sector: c.business_sector
        }));

      setCompanies(companiesData);
    } catch (error) {
    }
  };

  const loadModules = async () => {
    try {
      const adminData = sessionStorage.getItem('portal_admin');
      if (!adminData) return;

      const admin = JSON.parse(adminData);
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-admin-modules`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          admin_id: admin.id,
          action: 'list_modules'
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        return;
      }

      setModules(data.modules || []);
    } catch (error) {
    }
  };

  const loadCompanyModules = async (companyId: string) => {
    setLoading(true);
    try {
      const adminData = sessionStorage.getItem('portal_admin');
      if (!adminData) return;

      const admin = JSON.parse(adminData);
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-admin-modules`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          admin_id: admin.id,
          action: 'list_company_modules',
          company_id: companyId
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        return;
      }

      const modulesWithInfo = (data.company_modules || []).map((cm: any) => {
        const module = modules.find(m => m.module_code === cm.module_code);
        return {
          ...cm,
          module_name: module?.module_name,
          module_icon: module?.icon
        };
      });

      setCompanyModules(modulesWithInfo);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const isModuleEnabled = (moduleCode: string) => {
    return companyModules.some(cm => cm.module_code === moduleCode && cm.is_enabled);
  };

  const toggleAllModules = async (enable: boolean) => {
    if (!selectedCompany) return;

    setSaving(true);
    try {
      const adminData = sessionStorage.getItem('portal_admin');
      if (!adminData) return;

      const admin = JSON.parse(adminData);

      for (const module of modules) {
        if (!module.is_active) continue;

        const enabled = isModuleEnabled(module.module_code);
        if (enabled === enable) continue;

        const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-admin-modules`;

        await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            admin_id: admin.id,
            action: enable ? 'enable_module' : 'disable_module',
            company_id: selectedCompany.id,
            module_code: module.module_code
          }),
        });
      }

      await loadCompanyModules(selectedCompany.id);
    } catch (error) {
    } finally {
      setSaving(false);
    }
  };

  const toggleModule = async (moduleCode: string) => {
    if (!selectedCompany) return;

    setSaving(true);
    try {
      const adminData = sessionStorage.getItem('portal_admin');
      if (!adminData) return;

      const admin = JSON.parse(adminData);
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-admin-modules`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          admin_id: admin.id,
          action: 'toggle_module',
          company_id: selectedCompany.id,
          module_code: moduleCode
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        alert('Erreur lors de la modification du module');
        return;
      }

      await loadCompanyModules(selectedCompany.id);
    } catch (error) {
      alert('Erreur lors de la modification du module');
    } finally {
      setSaving(false);
    }
  };

  const getIcon = (iconName: string) => {
    const Icon = (LucideIcons as any)[iconName] || Package;
    return Icon;
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeModulesCount = companyModules.filter(m => m.is_enabled).length;
  const totalModulesCount = modules.filter(m => m.is_active).length;

  const totalPages = Math.ceil(modules.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedModules = modules.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCompany]);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header minimaliste */}
      <div className="mb-12">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-3xl font-light text-gray-900 tracking-tight mb-2">Gestion des Modules</h1>
            <p className="text-gray-500 text-base">Configurez les fonctionnalités pour chaque entreprise</p>
          </div>

          {selectedCompany && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => toggleAllModules(true)}
                disabled={saving}
                className="px-4 py-2 bg-[#2362B0] hover:bg-[#1d5091] text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Unlock size={16} />
                <span>Tout activer</span>
              </button>
              <button
                onClick={() => toggleAllModules(false)}
                disabled={saving}
                className="px-4 py-2 bg-white hover:bg-gray-50 text-gray-900 text-sm font-medium rounded-lg border border-gray-300 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Lock size={16} />
                <span>Tout désactiver</span>
              </button>
            </div>
          )}
        </div>

        {selectedCompany && (
          <div className="flex items-center gap-6 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-2 text-sm">
              <Building2 className="text-[#2362B0]" size={16} />
              <span className="text-gray-600 font-medium">{selectedCompany.name}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-300"></div>
              <span className="text-gray-500">{selectedCompany.business_sector}</span>
            </div>
            <div className="ml-auto flex items-center gap-2 text-sm">
              <span className="text-gray-500">Modules actifs:</span>
              <span className="font-semibold text-[#2362B0]">{activeModulesCount}</span>
              <span className="text-gray-400">/</span>
              <span className="text-gray-500">{totalModulesCount}</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Entreprises */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden sticky top-6">
            <div className="p-5 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Entreprises
                </h2>
                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                  {filteredCompanies.length}
                </span>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 bg-white focus:border-[#2362B0] focus:ring-1 focus:ring-[#2362B0] outline-none transition text-sm"
                />
              </div>
            </div>

            <div className="p-2 space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
              {filteredCompanies.map((company) => (
                <button
                  key={company.id}
                  onClick={() => setSelectedCompany(company)}
                  className={`group w-full text-left p-3 rounded-lg transition-all duration-150 ${
                    selectedCompany?.id === company.id
                      ? 'bg-[#2362B0] text-white'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className={`font-medium truncate text-sm mb-0.5 ${
                        selectedCompany?.id === company.id ? 'text-white' : 'text-gray-900'
                      }`}>
                        {company.name}
                      </h3>
                      <p className={`text-xs truncate ${
                        selectedCompany?.id === company.id ? 'text-white/80' : 'text-gray-500'
                      }`}>
                        {company.business_sector}
                      </p>
                    </div>
                    <ChevronRight
                      className={`flex-shrink-0 ml-2 transition-transform ${
                        selectedCompany?.id === company.id ? 'text-white' : 'text-gray-400 group-hover:translate-x-0.5'
                      }`}
                      size={16}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Contenu Principal */}
        <div className="lg:col-span-8">
          {selectedCompany ? (
            <div className="space-y-6">
              {/* Modules Table */}
              {loading ? (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                  <div className="w-12 h-12 border-2 border-[#2362B0] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-gray-500 mt-4 text-sm">Chargement des modules...</p>
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            Module
                          </th>
                          <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            Description
                          </th>
                          <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            Statut
                          </th>
                          <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {paginatedModules.map((module) => {
                          const Icon = getIcon(module.icon);
                          const enabled = isModuleEnabled(module.module_code);
                          const autoEnabled = selectedCompany.business_sector &&
                            module.auto_enable_for_sectors.includes(selectedCompany.business_sector);

                          return (
                            <tr
                              key={module.module_code}
                              className={`hover:bg-gray-50 transition-colors ${
                                enabled ? 'bg-blue-50/30' : ''
                              }`}
                            >
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center gap-3">
                                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                    enabled ? 'bg-[#2362B0]' : 'bg-gray-100'
                                  }`}>
                                    <Icon className={enabled ? 'text-white' : 'text-gray-600'} size={20} />
                                  </div>
                                  <div>
                                    <div className="text-sm font-medium text-gray-900">{module.module_name}</div>
                                    <div className="text-xs text-gray-500">{module.module_code}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <p className="text-sm text-gray-600 line-clamp-2">{module.description}</p>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <div className="flex flex-col items-center gap-1">
                                  {enabled && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2362B0]/10 text-[#2362B0] text-xs font-medium rounded-full">
                                      <div className="w-1.5 h-1.5 rounded-full bg-[#2362B0]"></div>
                                      Activé
                                    </span>
                                  )}
                                  {!enabled && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                                      <div className="w-1.5 h-1.5 rounded-full bg-gray-400"></div>
                                      Inactif
                                    </span>
                                  )}
                                  {autoEnabled && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-medium rounded-full">
                                      <Shield size={10} />
                                      Auto
                                    </span>
                                  )}
                                  {!module.is_active && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 text-xs font-medium rounded-full">
                                      <X size={10} />
                                      Désactivé
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button
                                  onClick={() => toggleModule(module.module_code)}
                                  disabled={saving || !module.is_active}
                                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                    enabled
                                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                                      : 'bg-[#2362B0] hover:bg-[#1d5091] text-white'
                                  }`}
                                >
                                  {enabled ? 'Désactiver' : 'Activer'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="bg-gray-50 border-t border-gray-200 px-6 py-4">
                    <div className="flex items-center justify-between">
                      {/* Info */}
                      <div className="text-sm text-gray-600">
                        Affichage de <span className="font-medium text-gray-900">{startIndex + 1}</span> à{' '}
                        <span className="font-medium text-gray-900">{Math.min(endIndex, modules.length)}</span> sur{' '}
                        <span className="font-medium text-gray-900">{modules.length}</span> modules
                      </div>

                      {/* Pagination Controls */}
                      <div className="flex items-center gap-2">
                        {/* Previous Button */}
                        <button
                          onClick={() => goToPage(currentPage - 1)}
                          disabled={currentPage === 1}
                          className="px-3 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                        >
                          <ChevronLeft size={16} />
                          Précédent
                        </button>

                        {/* Page Numbers */}
                        <div className="flex items-center gap-1">
                          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                            const isCurrentPage = page === currentPage;
                            const showPage =
                              page === 1 ||
                              page === totalPages ||
                              (page >= currentPage - 1 && page <= currentPage + 1);

                            const showEllipsis =
                              (page === currentPage - 2 && currentPage > 3) ||
                              (page === currentPage + 2 && currentPage < totalPages - 2);

                            if (showEllipsis) {
                              return (
                                <span key={page} className="px-2 text-gray-400">
                                  ...
                                </span>
                              );
                            }

                            if (!showPage) return null;

                            return (
                              <button
                                key={page}
                                onClick={() => goToPage(page)}
                                className={`min-w-[40px] h-10 px-3 rounded-lg text-sm font-medium transition-colors ${
                                  isCurrentPage
                                    ? 'bg-[#2362B0] text-white'
                                    : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {page}
                              </button>
                            );
                          })}
                        </div>

                        {/* Next Button */}
                        <button
                          onClick={() => goToPage(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          className="px-3 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                        >
                          Suivant
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-16 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Shield size={32} className="text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Sélectionnez une entreprise
              </h3>
              <p className="text-sm text-gray-500 max-w-sm mx-auto">
                Choisissez une entreprise dans la liste de gauche pour configurer ses modules
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
