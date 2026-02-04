import { Link } from 'lucide-react';

export default function IntegrationRequestsManager() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Demandes d'Intégration</h2>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
        <Link className="mx-auto text-gray-400 mb-4" size={48} />
        <h3 className="text-xl font-bold text-gray-900 mb-2">Demandes d'Intégration</h3>
        <p className="text-gray-600">Module de gestion des demandes d'intégration</p>
      </div>
    </div>
  );
}
