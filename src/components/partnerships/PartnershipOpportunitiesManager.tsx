import { Target } from 'lucide-react';

export default function PartnershipOpportunitiesManager() {
  return (
    <div className="space-y-6">
      <h3 className="text-xl font-bold text-gray-900">Opportunités de Partenariat</h3>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex items-start gap-4">
          <Target className="text-blue-600" size={24} />
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900 mb-2">Opportunités</h4>
            <p className="text-gray-600 text-sm">
              Gérez les opportunités de partenariat
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
