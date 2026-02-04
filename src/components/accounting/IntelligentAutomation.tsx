import { useState } from 'react';
import { Zap, Settings, CheckCircle, AlertCircle } from 'lucide-react';

export default function IntelligentAutomation() {
  const [automations, setAutomations] = useState([
    { id: 1, name: 'Comptabilisation automatique des factures', active: true },
    { id: 2, name: 'Rapprochement bancaire automatique', active: false },
    { id: 3, name: 'Classification des dépenses', active: true },
    { id: 4, name: 'Alertes de seuil de trésorerie', active: true }
  ]);

  const toggleAutomation = (id: number) => {
    setAutomations(automations.map(auto =>
      auto.id === id ? { ...auto, active: !auto.active } : auto
    ));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Automatisation Intelligente</h2>
        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <Settings size={20} />
          Configurer
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Zap className="text-blue-600 flex-shrink-0 mt-0.5" size={20} />
          <div>
            <h3 className="font-semibold text-blue-900 mb-1">
              Gagnez du temps avec l'automatisation
            </h3>
            <p className="text-sm text-blue-800">
              Automatisez vos tâches comptables récurrentes et concentrez-vous sur l'essentiel.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {automations.map((automation) => (
          <div
            key={automation.id}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  {automation.active ? (
                    <CheckCircle className="text-green-500" size={20} />
                  ) : (
                    <AlertCircle className="text-gray-400" size={20} />
                  )}
                  <h3 className="font-semibold text-gray-900">
                    {automation.name}
                  </h3>
                </div>
                <p className="text-sm text-gray-600">
                  {automation.active ? 'Automation active' : 'Automation désactivée'}
                </p>
              </div>
              <button
                onClick={() => toggleAutomation(automation.id)}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  automation.active
                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {automation.active ? 'Actif' : 'Inactif'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
