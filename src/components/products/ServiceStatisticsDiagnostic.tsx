import { BarChart3 } from 'lucide-react';

export default function ServiceStatisticsDiagnostic() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
      <div className="flex items-start gap-4">
        <BarChart3 className="text-blue-600" size={24} />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2">Diagnostic des Services</h3>
          <p className="text-gray-600 text-sm">
            Analyse statistique des services
          </p>
        </div>
      </div>
    </div>
  );
}
