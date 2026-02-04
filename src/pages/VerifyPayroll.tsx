import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle, XCircle, Search, FileText, Calendar, User, Building2, DollarSign } from 'lucide-react';
import { useSEO } from '../hooks/useSEO';

export default function VerifyPayroll() {
  useSEO({
    title: 'Vérifier un bulletin de paie',
    description: 'Vérifiez l\'authenticité d\'un bulletin de paie en scannant le QR code ou en saisissant le code de vérification',
    keywords: 'vérification, bulletin de paie, authenticité, RH, paie'
  });

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [error, setError] = useState('');

  // Check URL for code parameter
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlCode = urlParams.get('code');
    if (urlCode) {
      setCode(urlCode);
      verifyPayroll(urlCode);
    }
  }, []);

  const verifyPayroll = async (verificationCode: string) => {
    if (!verificationCode || verificationCode.length < 8) {
      setError('Code de vérification invalide');
      return;
    }

    setVerifying(true);
    setError('');
    setVerificationResult(null);

    try {
      // Use the RPC function to verify payroll (bypasses RLS)
      const { data, error } = await supabase
        .rpc('verify_payroll_by_code', {
          p_code: verificationCode.toUpperCase()
        });

      if (error) throw error;

      if (!data || !data.success) {
        setError(data?.error || 'Code de vérification introuvable. Ce bulletin n\'existe pas ou le code est incorrect.');
        return;
      }

      // Transform the result to match the expected format
      setVerificationResult({
        ...data.payroll,
        verification: data.verification,
        company: data.company
      });

    } catch (err: any) {
      console.error('Verification error:', err);
      setError('Erreur lors de la vérification. Veuillez réessayer.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyPayroll(code);
  };

  const formatCurrency = (amount: number) => {
    return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  const formatPosition = (position: string) => {
    if (!position) return '';
    return position.replace(/_/g, ' ');
  };

  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FileText className="h-8 w-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Vérification de bulletin de paie
                </h1>
                <p className="text-sm text-gray-600">
                  Authentifiez un bulletin de paie en scannant le QR code ou en saisissant le code
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Verification Form */}
        {!verificationResult && (
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8 mb-8">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <Search className="h-8 w-8 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Vérifier un bulletin de paie
              </h2>
              <p className="text-gray-600">
                Saisissez le code de vérification présent sur votre bulletin de paie
              </p>
            </div>

            <form onSubmit={handleSubmit} className="max-w-md mx-auto">
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Code de vérification
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setError('');
                  }}
                  placeholder="Ex: A1B2C3D4E5F6"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-lg font-mono tracking-wider"
                  required
                  maxLength={12}
                />
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Le code se trouve en bas à gauche du bulletin, près du QR code
                </p>
              </div>

              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-3">
                  <XCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || code.length < 8}
                className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed font-medium transition-colors"
              >
                {verifying ? 'Vérification en cours...' : 'Vérifier le bulletin'}
              </button>
            </form>
          </div>
        )}

        {/* Verification Result */}
        {verificationResult && (
          <div className="space-y-6">
            {/* Success Message */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-6">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <CheckCircle className="h-10 w-10 text-green-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-green-900">
                    Bulletin de paie authentique
                  </h3>
                  <p className="text-sm text-green-700">
                    Ce bulletin a été vérifié {verificationResult.verification.verified_count + 1} fois
                  </p>
                </div>
              </div>
            </div>

            {/* Payroll Details */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
                <h3 className="text-xl font-bold text-white">
                  Informations du bulletin
                </h3>
              </div>

              <div className="p-6 space-y-6">
                {/* Company Info */}
                <div>
                  <div className="flex items-center space-x-2 mb-3">
                    <Building2 className="h-5 w-5 text-gray-400" />
                    <h4 className="font-semibold text-gray-900">Entreprise</h4>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Nom:</span>{' '}
                      <span className="text-gray-900">{verificationResult.company.name}</span>
                    </p>
                    {verificationResult.company.address && (
                      <p className="text-sm">
                        <span className="font-medium text-gray-700">Adresse:</span>{' '}
                        <span className="text-gray-900">{verificationResult.company.address}</span>
                      </p>
                    )}
                    {verificationResult.company.rccm && (
                      <p className="text-sm">
                        <span className="font-medium text-gray-700">RCCM:</span>{' '}
                        <span className="text-gray-900">{verificationResult.company.rccm}</span>
                      </p>
                    )}
                    {verificationResult.company.cnss_number && (
                      <p className="text-sm">
                        <span className="font-medium text-gray-700">CNSS:</span>{' '}
                        <span className="text-gray-900">{verificationResult.company.cnss_number}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Employee Info */}
                <div>
                  <div className="flex items-center space-x-2 mb-3">
                    <User className="h-5 w-5 text-gray-400" />
                    <h4 className="font-semibold text-gray-900">Employé</h4>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Nom:</span>{' '}
                      <span className="text-gray-900">{verificationResult.employee_name}</span>
                    </p>
                    {verificationResult.employee_number && (
                      <p className="text-sm">
                        <span className="font-medium text-gray-700">Matricule:</span>{' '}
                        <span className="text-gray-900">{verificationResult.employee_number}</span>
                      </p>
                    )}
                    {verificationResult.position && (
                      <p className="text-sm">
                        <span className="font-medium text-gray-700">Poste:</span>{' '}
                        <span className="text-gray-900">{formatPosition(verificationResult.position)}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Period Info */}
                <div>
                  <div className="flex items-center space-x-2 mb-3">
                    <Calendar className="h-5 w-5 text-gray-400" />
                    <h4 className="font-semibold text-gray-900">Période</h4>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Mois:</span>{' '}
                      <span className="text-gray-900">
                        {months[verificationResult.period_month - 1]} {verificationResult.period_year}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Salary Info */}
                <div>
                  <div className="flex items-center space-x-2 mb-3">
                    <DollarSign className="h-5 w-5 text-gray-400" />
                    <h4 className="font-semibold text-gray-900">Rémunération</h4>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Salaire brut:</span>{' '}
                      <span className="text-gray-900">{formatCurrency(verificationResult.gross_salary)} GNF</span>
                    </p>
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Salaire net:</span>{' '}
                      <span className="text-lg font-bold text-blue-600">{formatCurrency(verificationResult.net_salary)} GNF</span>
                    </p>
                    <p className="text-sm">
                      <span className="font-medium text-gray-700">Statut:</span>{' '}
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        verificationResult.status === 'paid' ? 'bg-green-100 text-green-800' :
                        verificationResult.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {verificationResult.status === 'paid' ? 'Payé' :
                         verificationResult.status === 'pending' ? 'En attente' :
                         verificationResult.status === 'draft' ? 'Brouillon' : verificationResult.status}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Verification Info */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <p className="text-xs text-blue-800">
                    <span className="font-medium">Code de vérification:</span> {verificationResult.verification.verification_code}
                  </p>
                  <p className="text-xs text-blue-700 mt-1">
                    Bulletin créé le {new Date(verificationResult.verification.created_at).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
            </div>

            {/* New Verification Button */}
            <div className="text-center">
              <button
                onClick={() => {
                  setVerificationResult(null);
                  setCode('');
                  setError('');
                  // Clear URL parameters
                  window.history.pushState({}, '', '/verify-payroll');
                }}
                className="inline-flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Search className="h-5 w-5" />
                <span>Vérifier un autre bulletin</span>
              </button>
            </div>
          </div>
        )}

        {/* Info Section */}
        <div className="mt-12 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <h3 className="font-semibold text-blue-900 mb-3">À propos de la vérification</h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li className="flex items-start space-x-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Chaque bulletin de paie contient un code unique et un QR code pour vérification</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Cette vérification garantit l'authenticité du document</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Seules les informations de base sont affichées pour protéger la confidentialité</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="text-blue-600 mt-1">•</span>
              <span>Pour toute question, contactez le service RH de votre entreprise</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
