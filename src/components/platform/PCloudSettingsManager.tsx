import { Cloud } from 'lucide-react';

export default function PCloudSettingsManager() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Paramètres pCloud</h2>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
        <Cloud className="mx-auto text-gray-400 mb-4" size={48} />
        <h3 className="text-xl font-bold text-gray-900 mb-2">pCloud</h3>
        <p className="text-gray-600">Module de gestion des paramètres pCloud</p>
      </div>
    </div>
  );
}
