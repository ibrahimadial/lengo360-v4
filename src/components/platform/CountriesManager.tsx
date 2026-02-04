import { useState, useEffect } from 'react';
import { Globe, Check, X, RefreshCw, MessageSquare, Plus, Trash2, Star, MapPin } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface ActiveCountry {
  id: string;
  name: string;
  code: string;
  currency: string;
  phone_prefix: string;
  is_active: boolean;
  sms_verification_enabled: boolean;
  is_default?: boolean;
  regions?: string[];
  created_at: string;
  updated_at: string;
}

const getCountryFlag = (countryCode: string): string => {
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
};

const getCurrencySymbol = (currency: string): string => {
  const symbols: Record<string, string> = {
    'GNF': 'FG',
    'XOF': 'CFA',
    'MAD': 'DH',
    'USD': '$',
    'EUR': '€',
  };
  return symbols[currency] || currency;
};

export default function CountriesManager() {
  const [countries, setCountries] = useState<ActiveCountry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCountry, setNewCountry] = useState({
    name: '',
    code: '',
    currency: '',
    phone_prefix: '',
    regions: ''
  });

  useEffect(() => {
    loadCountries();
  }, []);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const loadCountries = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('active_countries')
        .select('*')
        .order('name');

      if (error) {
        setMessage({ type: 'error', text: `Erreur lors du chargement des pays: ${error.message}` });
        setCountries([]);
      } else if (data) {
        setCountries(data);
      } else {
        setCountries([]);
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Erreur lors du chargement des pays' });
      setCountries([]);
    }
    setLoading(false);
  };

  const toggleCountryStatus = async (country: ActiveCountry) => {
    setUpdating(country.id);

    const { error } = await supabase
      .from('active_countries')
      .update({
        is_active: !country.is_active,
        updated_at: new Date().toISOString()
      })
      .eq('id', country.id);

    if (error) {
      setMessage({ type: 'error', text: `Erreur: ${error.message}` });
    } else {
      setMessage({ type: 'success', text: `Statut du pays modifié avec succès` });
      await loadCountries();
    }

    setUpdating(null);
  };

  const toggleSMSVerification = async (country: ActiveCountry) => {
    setUpdating(country.id);

    const { error } = await supabase
      .from('active_countries')
      .update({
        sms_verification_enabled: !country.sms_verification_enabled,
        updated_at: new Date().toISOString()
      })
      .eq('id', country.id);

    if (error) {
      setMessage({ type: 'error', text: `Erreur: ${error.message}` });
    } else {
      setMessage({
        type: 'success',
        text: `Vérification SMS ${!country.sms_verification_enabled ? 'activée' : 'désactivée'} pour ${country.name}`
      });
      await loadCountries();
    }

    setUpdating(null);
  };

  const setDefaultCountry = async (country: ActiveCountry) => {
    setUpdating(country.id);

    await supabase
      .from('active_countries')
      .update({ is_default: false })
      .neq('id', '00000000-0000-0000-0000-000000000000');

    const { error } = await supabase
      .from('active_countries')
      .update({
        is_default: true,
        is_active: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', country.id);

    if (error) {
      setMessage({ type: 'error', text: `Erreur: ${error.message}` });
    } else {
      setMessage({ type: 'success', text: `${country.name} défini comme pays par défaut` });
      await loadCountries();
    }

    setUpdating(null);
  };

  const deleteCountry = async (country: ActiveCountry) => {
    if (country.is_default) {
      setMessage({ type: 'error', text: 'Impossible de supprimer le pays par défaut' });
      return;
    }

    if (!confirm(`Êtes-vous sûr de vouloir supprimer ${country.name} ?`)) {
      return;
    }

    setUpdating(country.id);

    const { error } = await supabase
      .from('active_countries')
      .delete()
      .eq('id', country.id);

    if (error) {
      setMessage({ type: 'error', text: `Erreur: ${error.message}` });
    } else {
      setMessage({ type: 'success', text: `${country.name} supprimé avec succès` });
      await loadCountries();
    }

    setUpdating(null);
  };

  const addCountry = async () => {
    if (!newCountry.name || !newCountry.code || !newCountry.currency || !newCountry.phone_prefix) {
      setMessage({ type: 'error', text: 'Tous les champs sont requis' });
      return;
    }

    setLoading(true);

    const regionsArray = newCountry.regions
      .split('\n')
      .map(r => r.trim())
      .filter(r => r.length > 0);

    const { error } = await supabase
      .from('active_countries')
      .insert({
        name: newCountry.name,
        code: newCountry.code.toUpperCase(),
        currency: newCountry.currency.toUpperCase(),
        phone_prefix: newCountry.phone_prefix,
        regions: regionsArray.length > 0 ? regionsArray : null,
        is_active: false,
        is_default: false,
        sms_verification_enabled: false
      });

    if (error) {
      setMessage({ type: 'error', text: `Erreur: ${error.message}` });
    } else {
      setMessage({ type: 'success', text: `${newCountry.name} ajouté avec succès` });
      setShowAddModal(false);
      setNewCountry({ name: '', code: '', currency: '', phone_prefix: '', regions: '' });
      await loadCountries();
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="w-12 h-12 border-3 border-gray-200 border-t-gray-800 rounded-full animate-spin"></div>
        <p className="text-sm text-gray-500 font-medium">Chargement des pays...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 p-6">
      {/* Header Section */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-gray-100 rounded-lg">
              <Globe className="text-gray-700" size={24} />
            </div>
            <h1 className="text-3xl font-light text-gray-900">Gestion des Pays</h1>
          </div>
          <p className="text-gray-500 ml-14">Configuration des pays disponibles pour l'inscription</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadCountries}
            className="p-3 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-all duration-200"
            title="Actualiser"
          >
            <RefreshCw size={18} />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-5 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-all duration-200 flex items-center gap-2 font-medium"
          >
            <Plus size={18} />
            Ajouter un pays
          </button>
        </div>
      </div>

      {/* Message Toast */}
      {message && (
        <div className={`p-4 rounded-lg border ${
          message.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-800'
        } animate-fade-in`}>
          <p className="text-sm font-medium">{message.text}</p>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Total Pays</p>
              <p className="text-2xl font-light text-gray-900">{countries.length}</p>
            </div>
            <div className="p-3 bg-gray-100 rounded-lg">
              <Globe className="text-gray-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Pays Actifs</p>
              <p className="text-2xl font-light text-gray-900">
                {countries.filter(c => c.is_active).length}
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <Check className="text-green-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Vérif. SMS</p>
              <p className="text-2xl font-light text-gray-900">
                {countries.filter(c => c.sms_verification_enabled).length}
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <MessageSquare className="text-blue-600" size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* Countries Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {countries.map((country) => (
          <div
            key={country.id}
            className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-all duration-300 group"
          >
            {/* Country Header */}
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="text-5xl">{getCountryFlag(country.code)}</div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-xl font-medium text-gray-900">{country.name}</h3>
                    {country.is_default && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs font-medium">
                        <Star size={12} className="fill-amber-600" />
                        Défaut
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-500">
                    <span className="font-mono font-medium">{country.code}</span>
                    <span className="text-gray-300">•</span>
                    <span>{country.phone_prefix}</span>
                  </div>
                </div>
              </div>

              {/* Status Badge */}
              <div>
                {country.is_active ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                    Actif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium">
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                    Inactif
                  </span>
                )}
              </div>
            </div>

            {/* Currency Info */}
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Devise</span>
                <span className="font-medium text-gray-900">
                  {getCurrencySymbol(country.currency)} <span className="text-gray-500 text-sm">({country.currency})</span>
                </span>
              </div>
            </div>

            {/* Features */}
            <div className="space-y-3 mb-6">
              <div className="flex items-center justify-between py-2 border-b border-gray-100">
                <span className="text-sm text-gray-600 flex items-center gap-2">
                  <MessageSquare size={16} className="text-gray-400" />
                  Vérification SMS
                </span>
                <span className={`text-sm font-medium ${
                  country.sms_verification_enabled ? 'text-blue-600' : 'text-gray-400'
                }`}>
                  {country.sms_verification_enabled ? 'Activée' : 'Désactivée'}
                </span>
              </div>

              {country.regions && country.regions.length > 0 && (
                <div className="flex items-start justify-between py-2">
                  <span className="text-sm text-gray-600 flex items-center gap-2">
                    <MapPin size={16} className="text-gray-400" />
                    Régions
                  </span>
                  <span className="text-sm text-gray-900 text-right">
                    {country.regions.length} région{country.regions.length > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
              <button
                onClick={() => toggleCountryStatus(country)}
                disabled={updating === country.id}
                className={`flex-1 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 ${
                  country.is_active
                    ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    : 'bg-green-50 text-green-700 hover:bg-green-100'
                } disabled:opacity-50`}
              >
                {updating === country.id ? (
                  <RefreshCw size={16} className="animate-spin mx-auto" />
                ) : country.is_active ? (
                  'Désactiver'
                ) : (
                  'Activer'
                )}
              </button>

              <button
                onClick={() => toggleSMSVerification(country)}
                disabled={updating === country.id}
                className="p-2.5 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-all duration-200 disabled:opacity-50"
                title="Vérification SMS"
              >
                <MessageSquare size={16} />
              </button>

              {!country.is_default && (
                <>
                  <button
                    onClick={() => setDefaultCountry(country)}
                    disabled={updating === country.id}
                    className="p-2.5 border border-gray-200 text-gray-600 rounded-lg hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700 transition-all duration-200 disabled:opacity-50"
                    title="Définir comme défaut"
                  >
                    <Star size={16} />
                  </button>

                  <button
                    onClick={() => deleteCountry(country)}
                    disabled={updating === country.id}
                    className="p-2.5 border border-gray-200 text-gray-600 rounded-lg hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-all duration-200 disabled:opacity-50"
                    title="Supprimer"
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {countries.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
          <div className="inline-flex p-4 bg-gray-100 rounded-full mb-4">
            <Globe className="text-gray-400" size={32} />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun pays configuré</h3>
          <p className="text-gray-500 mb-6">Commencez par ajouter un nouveau pays</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-all duration-200"
          >
            Ajouter un pays
          </button>
        </div>
      )}

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-6">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-100 rounded-lg flex-shrink-0">
              <MessageSquare className="text-blue-600" size={20} />
            </div>
            <div>
              <h4 className="font-medium text-blue-900 mb-2">Vérification SMS</h4>
              <p className="text-sm text-blue-800 leading-relaxed">
                Validez les numéros de téléphone lors de l'inscription. Activez uniquement pour les pays où le service SMS est disponible.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-100 rounded-lg p-6">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg flex-shrink-0">
              <Star className="text-amber-600" size={20} />
            </div>
            <div>
              <h4 className="font-medium text-amber-900 mb-2">Pays par défaut</h4>
              <p className="text-sm text-amber-800 leading-relaxed">
                Le pays par défaut est présélectionné lors de l'inscription et ne peut pas être supprimé ou désactivé.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add Country Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-5 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Plus size={20} className="text-gray-700" />
                  </div>
                  <h2 className="text-xl font-medium text-gray-900">Ajouter un nouveau pays</h2>
                </div>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setNewCountry({ name: '', code: '', currency: '', phone_prefix: '', regions: '' });
                  }}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X size={20} className="text-gray-500" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nom du pays <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newCountry.name}
                  onChange={(e) => setNewCountry({ ...newCountry, name: e.target.value })}
                  placeholder="Ex: Guinée"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Code ISO <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newCountry.code}
                    onChange={(e) => setNewCountry({ ...newCountry, code: e.target.value.toUpperCase() })}
                    placeholder="GN"
                    maxLength={2}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all uppercase font-mono"
                  />
                  <p className="text-xs text-gray-500 mt-1">2 lettres (ISO 3166-1 alpha-2)</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Devise <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newCountry.currency}
                    onChange={(e) => setNewCountry({ ...newCountry, currency: e.target.value.toUpperCase() })}
                    placeholder="GNF"
                    maxLength={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all uppercase font-mono"
                  />
                  <p className="text-xs text-gray-500 mt-1">Code ISO 4217 (3 lettres)</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Préfixe téléphonique <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newCountry.phone_prefix}
                  onChange={(e) => setNewCountry({ ...newCountry, phone_prefix: e.target.value })}
                  placeholder="+224"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all font-mono"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Régions (optionnel)
                </label>
                <textarea
                  value={newCountry.regions}
                  onChange={(e) => setNewCountry({ ...newCountry, regions: e.target.value })}
                  placeholder="Une région par ligne&#10;Ex:&#10;Conakry&#10;Kindia&#10;Labé"
                  rows={6}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all resize-none"
                />
                <p className="text-xs text-gray-500 mt-1">Entrez une région par ligne</p>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <p className="text-sm text-gray-700">
                  Le pays sera créé avec le statut <strong>Inactif</strong>. Vous pourrez l'activer après création.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 rounded-b-xl flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewCountry({ name: '', code: '', currency: '', phone_prefix: '', regions: '' });
                }}
                className="px-5 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-all font-medium"
              >
                Annuler
              </button>
              <button
                onClick={addCountry}
                disabled={loading}
                className="px-5 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-all font-medium disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    Ajout...
                  </>
                ) : (
                  <>
                    <Check size={18} />
                    Ajouter
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
