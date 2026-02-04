import { FileText } from 'lucide-react';

export default function SupplierInvoiceForm() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
      <div className="flex items-start gap-4">
        <FileText className="text-blue-600" size={24} />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2">Facture Fournisseur</h3>
          <p className="text-gray-600 text-sm">
            Formulaire de création de facture fournisseur
          </p>
        </div>
      </div>
    </div>
  );
}
