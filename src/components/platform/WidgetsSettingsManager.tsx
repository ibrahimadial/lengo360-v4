import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Save, RefreshCw, MessageCircle, Shield, Eye, EyeOff } from 'lucide-react';

interface WidgetsSettings {
  tidio_enabled: boolean;
  tidio_public_key: string;
  axeptio_enabled: boolean;
  axeptio_client_id: string;
  axeptio_cookies_version: string;
}

export default function WidgetsSettingsManager() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showTidioKey, setShowTidioKey] = useState(false);
  const [showAxeptioId, setShowAxeptioId] = useState(false);
  const [settings, setSettings] = useState<WidgetsSettings>({
    tidio_enabled: false,
    tidio_public_key: '',
    axeptio_enabled: false,
    axeptio_client_id: '',
    axeptio_cookies_version: '',
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('tidio_enabled, tidio_public_key, axeptio_enabled, axeptio_client_id, axeptio_cookies_version')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          tidio_enabled: data.tidio_enabled || false,
          tidio_public_key: data.tidio_public_key || '',
          axeptio_enabled: data.axeptio_enabled || false,
          axeptio_client_id: data.axeptio_client_id || '',
          axeptio_cookies_version: data.axeptio_cookies_version || '',
        });
      }
    } catch (error) {
      console.error('Error loading widgets settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('platform_settings')
        .update({
          tidio_enabled: settings.tidio_enabled,
          tidio_public_key: settings.tidio_public_key,
          axeptio_enabled: settings.axeptio_enabled,
          axeptio_client_id: settings.axeptio_client_id,
          axeptio_cookies_version: settings.axeptio_cookies_version,
        })
        .eq('id', (await supabase.from('platform_settings').select('id').single()).data?.id);

      if (error) throw error;

      alert('Paramètres des widgets sauvegardés avec succès');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Erreur lors de la sauvegarde des paramètres');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gestion des Widgets</h2>
          <p className="text-gray-600 mt-1">Configurez les widgets tiers pour le site vitrine (Tidio, Axeptio)</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={loadSettings}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <RefreshCw size={20} />
            Actualiser
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Enregistrement...</span>
              </>
            ) : (
              <>
                <Save size={20} />
                <span>Enregistrer</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tidio Chat Widget */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-gray-200">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
            <MessageCircle className="text-white" size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Tidio Live Chat</h3>
            <p className="text-sm text-gray-600">Widget de chat en direct pour le site vitrine</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="tidio_enabled"
              checked={settings.tidio_enabled}
              onChange={(e) => setSettings({ ...settings, tidio_enabled: e.target.checked })}
              className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
            />
            <label htmlFor="tidio_enabled" className="text-sm font-medium text-gray-700">
              Activer Tidio sur le site vitrine
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Clé publique Tidio
            </label>
            <div className="relative">
              <input
                type={showTidioKey ? 'text' : 'password'}
                value={settings.tidio_public_key}
                onChange={(e) => setSettings({ ...settings, tidio_public_key: e.target.value })}
                placeholder="Entrez votre clé publique Tidio"
                className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={() => setShowTidioKey(!showTidioKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showTidioKey ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Trouvez votre clé publique dans les paramètres de votre compte Tidio
            </p>
          </div>
        </div>
      </div>

      {/* Axeptio Cookie Consent */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-gray-200">
          <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center">
            <Shield className="text-white" size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Axeptio</h3>
            <p className="text-sm text-gray-600">Gestion du consentement des cookies (RGPD)</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="axeptio_enabled"
              checked={settings.axeptio_enabled}
              onChange={(e) => setSettings({ ...settings, axeptio_enabled: e.target.checked })}
              className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
            />
            <label htmlFor="axeptio_enabled" className="text-sm font-medium text-gray-700">
              Activer Axeptio sur le site vitrine
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Client ID Axeptio
            </label>
            <div className="relative">
              <input
                type={showAxeptioId ? 'text' : 'password'}
                value={settings.axeptio_client_id}
                onChange={(e) => setSettings({ ...settings, axeptio_client_id: e.target.value })}
                placeholder="Entrez votre Client ID Axeptio"
                className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={() => setShowAxeptioId(!showAxeptioId)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showAxeptioId ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Format: 5f8e7d6c4b3a2f1e0d9c8b7a
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Version des cookies
            </label>
            <input
              type="text"
              value={settings.axeptio_cookies_version}
              onChange={(e) => setSettings({ ...settings, axeptio_cookies_version: e.target.value })}
              placeholder="Ex: lengo360-fr-EU"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">
              Nom de la configuration des cookies dans Axeptio
            </p>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <h4 className="font-semibold text-blue-900 mb-2">Information importante</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Ces widgets sont uniquement affichés sur le site vitrine (pages publiques)</li>
          <li>• Ils ne s'affichent PAS dans l'application pour éviter les conflits</li>
          <li>• Les widgets sont chargés de manière asynchrone pour ne pas ralentir le site</li>
          <li>• N'oubliez pas de sauvegarder vos modifications</li>
        </ul>
      </div>
    </div>
  );
}
