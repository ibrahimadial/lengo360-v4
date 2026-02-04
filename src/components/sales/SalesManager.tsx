import React, { useState } from 'react';
import { User, Link, BarChart3, Target, Award, Lock, Users, Percent, Edit } from 'lucide-react';
import SalesProfileManager from './SalesProfileManager';
import ProspectLinkGenerator from './ProspectLinkGenerator';
import SalesDashboard from './SalesDashboard';
import SalesTargetsManager from './SalesTargetsManager';
import SalesCommissionsManager from './SalesCommissionsManager';
import CommissionsManager from './CommissionsManager';
import SalesTeamManager from './SalesTeamManager';
import FieldFormFiller from './FieldFormFiller';
import { useSalesAccess } from '../../hooks/useSalesAccess';

type Tab = 'dashboard' | 'profile' | 'links' | 'targets' | 'commissions' | 'manage-commissions' | 'team' | 'fill-form';

export default function SalesManager() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const { hasAccess, loading, isSalesRep, isDepartmentManager, isSuperAdmin } = useSalesAccess();

  // Onglets disponibles selon les rôles
  const tabs = [
    { id: 'dashboard', label: 'Tableau de Bord', icon: BarChart3, roles: ['all'] },
    { id: 'profile', label: 'Mon Profil', icon: User, roles: ['sales'] },
    { id: 'links', label: 'Mes Liens', icon: Link, roles: ['sales'] },
    { id: 'fill-form', label: 'Nouveau Prospect', icon: Edit, roles: ['sales'] },
    { id: 'targets', label: 'Objectifs', icon: Target, roles: ['all'] },
    { id: 'commissions', label: 'Mes Commissions', icon: Award, roles: ['sales'] },
    { id: 'manage-commissions', label: 'Commissions', icon: Percent, roles: ['manager'] },
    { id: 'team', label: 'Gestion Équipe', icon: Users, roles: ['manager'] },
  ];

  const visibleTabs = tabs.filter(tab => {
    if (tab.roles.includes('all')) return true;
    if (tab.roles.includes('sales') && isSalesRep) return true;
    if (tab.roles.includes('manager') && (isSuperAdmin || isDepartmentManager)) return true;
    return false;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Vérification des permissions...</p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Accès Refusé
          </h2>
          <p className="text-gray-600 mb-6">
            Ce module est réservé aux Super Administrateurs, Directeurs Généraux, au Manager du département Commercial et aux Commerciaux.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              Pour accéder à ce module, vous devez avoir le rôle approprié ou être enregistré comme commercial. Contactez votre administrateur pour plus d'informations.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as Tab)}
                  className={`flex items-center space-x-2 py-4 px-3 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="py-6">
        {activeTab === 'dashboard' && <SalesDashboard />}
        {activeTab === 'profile' && <SalesProfileManager />}
        {activeTab === 'links' && <ProspectLinkGenerator />}
        {activeTab === 'fill-form' && <FieldFormFiller />}
        {activeTab === 'targets' && <SalesTargetsManager />}
        {activeTab === 'commissions' && <SalesCommissionsManager />}
        {activeTab === 'manage-commissions' && <CommissionsManager />}
        {activeTab === 'team' && <SalesTeamManager />}
      </div>
    </div>
  );
}