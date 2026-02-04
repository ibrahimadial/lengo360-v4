import { FileText } from 'lucide-react';

export default function DocumentTemplatesManager() {
  return (
    <div className="space-y-6">
      <h3 className="text-xl font-bold text-gray-900">Modèles de Documents</h3>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex items-start gap-4">
          <FileText className="text-blue-600" size={24} />
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900 mb-2">Gestion des Modèles</h4>
            <p className="text-gray-600 text-sm">
              Gérez vos modèles de documents
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
