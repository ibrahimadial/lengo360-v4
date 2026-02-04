import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Save, RefreshCw, Link2, Eye, EyeOff, TestTube, Check, X, Loader } from 'lucide-react';

interface TinyURLSettings {
  tinyurl_enabled: boolean;
  tinyurl_api_token: string;
  tinyurl_domain: string;
  tinyurl_auto_shorten_sms: boolean;
}

export default function TinyURLSettingsManager() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; shortUrl?: string } | null>(null);
  const [showApiToken, setShowApiToken] = useState(false);
  const [testUrl, setTestUrl] = useState('https://lengo360.com/exemple-de-page-tres-longue');
  const [settings, setSettings] = useState<TinyURLSettings>({
    tinyurl_enabled: false,
    tinyurl_api_token: '',
    tinyurl_domain: '',
    tinyurl_auto_shorten_sms: true,
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('tinyurl_enabled, tinyurl_api_token, tinyurl_domain, tinyurl_auto_shorten_sms')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          tinyurl_enabled: data.tinyurl_enabled || false,
          tinyurl_api_token: data.tinyurl_api_token || '',
          tinyurl_domain: data.tinyurl_domain || '',
          tinyurl_auto_shorten_sms: data.tinyurl_auto_shorten_sms !== false,
        });
      }
    } catch (error) {
      console.error('Error loading TinyURL settings:', error);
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
          tinyurl_enabled: settings.tinyurl_enabled,
          tinyurl_api_token: settings.tinyurl_api_token,
          tinyurl_domain: settings.tinyurl_domain,
          tinyurl_auto_shorten_sms: settings.tinyurl_auto_shorten_sms,
        })
        .eq('id', (await supabase.from('platform_settings').select('id').single()).data?.id);

      if (error) throw error;

      alert('Paramètres TinyURL sauvegardés avec succès');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Erreur lors de la sauvegarde des paramètres');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!settings.tinyurl_api_token) {
      setTestResult({ success: false, message: 'Veuillez entrer un token API' });
      return;
    }

    if (!testUrl) {
      setTestResult({ success: false, message: 'Veuillez entrer une URL à tester' });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/shorten-url`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            url: testUrl,
            api_token: settings.tinyurl_api_token,
            domain: settings.tinyurl_domain || undefined,
          }),
        }
      );

      let result;
      try {
        result = await response.json();
      } catch (jsonError) {
        setTestResult({
          success: false,
          message: `Erreur de réponse du serveur (Status ${response.status}). Vérifiez que la fonction Edge est déployée.`,
        });
        setTesting(false);
        return;
      }

      if (result.success) {
        setTestResult({
          success: true,
          message: 'Connexion réussie ! URL raccourcie avec succès.',
          shortUrl: result.shortUrl,
        });
      } else {
        setTestResult({
          success: false,
          message: result.error || `Erreur lors du test (Status ${response.status})`,
        });
      }
    } catch (error) {
      console.error('Test connection error:', error);
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : 'Erreur réseau ou de connexion au serveur',
      });
    } finally {
      setTesting(false);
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
          <h2 className="text-2xl font-bold text-gray-900">TinyURL - Raccourcisseur d'URLs</h2>
          <p className="text-gray-600 mt-1">Raccourcissez automatiquement les URLs dans les SMS</p>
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

      {/* Informations importantes */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Link2 className="text-white" size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">À propos de TinyURL</h3>
            <p className="text-gray-700 mb-3">
              TinyURL permet de raccourcir les URLs longues en URLs courtes, parfait pour les SMS qui ont une limite de caractères.
            </p>
            <ul className="text-sm text-gray-700 space-y-2">
              <li className="flex items-start gap-2">
                <Check size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
                <span>Raccourcissement automatique des URLs dans tous les SMS envoyés</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
                <span>Économisez des caractères dans vos SMS (moins cher)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
                <span>Domaine personnalisé optionnel pour votre marque</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
                <span>Statistiques de clics et suivi des liens (via TinyURL)</span>
              </li>
            </ul>
            <div className="mt-4 pt-4 border-t border-blue-200">
              <p className="text-sm text-gray-700 font-medium mb-1">Comment obtenir une clé API TinyURL ?</p>
              <ol className="text-sm text-gray-600 space-y-1 ml-4 list-decimal">
                <li>Créez un compte sur <a href="https://tinyurl.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">tinyurl.com</a></li>
                <li>Allez dans les paramètres de votre compte</li>
                <li>Générez une clé API dans la section "API"</li>
                <li>Copiez la clé et collez-la ci-dessous</li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* Configuration */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
        <h3 className="text-lg font-bold text-gray-900">Configuration</h3>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="tinyurl_enabled"
            checked={settings.tinyurl_enabled}
            onChange={(e) => setSettings({ ...settings, tinyurl_enabled: e.target.checked })}
            className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
          />
          <label htmlFor="tinyurl_enabled" className="text-sm font-medium text-gray-700">
            Activer TinyURL sur la plateforme
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Token API TinyURL *
          </label>
          <div className="relative">
            <input
              type={showApiToken ? 'text' : 'password'}
              value={settings.tinyurl_api_token}
              onChange={(e) => setSettings({ ...settings, tinyurl_api_token: e.target.value })}
              placeholder="Entrez votre token API TinyURL"
              className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="button"
              onClick={() => setShowApiToken(!showApiToken)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showApiToken ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Votre token API TinyURL (requis pour utiliser le service)
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Domaine personnalisé (optionnel)
          </label>
          <input
            type="text"
            value={settings.tinyurl_domain}
            onChange={(e) => setSettings({ ...settings, tinyurl_domain: e.target.value })}
            placeholder="Ex: lengo.link"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <p className="text-xs text-gray-500 mt-1">
            Si vous avez configuré un domaine personnalisé dans TinyURL (plan payant)
          </p>
        </div>

        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
          <input
            type="checkbox"
            id="tinyurl_auto_shorten_sms"
            checked={settings.tinyurl_auto_shorten_sms}
            onChange={(e) => setSettings({ ...settings, tinyurl_auto_shorten_sms: e.target.checked })}
            className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
          />
          <label htmlFor="tinyurl_auto_shorten_sms" className="text-sm font-medium text-gray-700">
            Raccourcir automatiquement les URLs dans les SMS
          </label>
        </div>
      </div>

      {/* Test de connexion */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <h3 className="text-lg font-bold text-gray-900">Test de connexion</h3>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            URL à tester
          </label>
          <input
            type="text"
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="https://exemple.com/page-avec-url-longue"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <button
          onClick={handleTestConnection}
          disabled={testing || !settings.tinyurl_api_token}
          className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {testing ? (
            <>
              <Loader size={20} className="animate-spin" />
              <span>Test en cours...</span>
            </>
          ) : (
            <>
              <TestTube size={20} />
              <span>Tester la connexion</span>
            </>
          )}
        </button>

        {testResult && (
          <div className={`p-4 rounded-lg border ${
            testResult.success
              ? 'bg-green-50 border-green-200'
              : 'bg-red-50 border-red-200'
          }`}>
            <div className="flex items-start gap-3">
              {testResult.success ? (
                <Check size={20} className="text-green-600 flex-shrink-0 mt-0.5" />
              ) : (
                <X size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className={`font-medium ${testResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {testResult.message}
                </p>
                {testResult.shortUrl && (
                  <div className="mt-2">
                    <p className="text-sm text-green-700 mb-1">URL raccourcie :</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 bg-white border border-green-300 rounded text-sm text-gray-800">
                        {testResult.shortUrl}
                      </code>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(testResult.shortUrl!);
                          alert('URL copiée dans le presse-papier');
                        }}
                        className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
                      >
                        Copier
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
        <h4 className="font-semibold text-yellow-900 mb-2">Notes importantes</h4>
        <ul className="text-sm text-yellow-800 space-y-1">
          <li>• Le raccourcissement d'URL se fait uniquement pour les SMS, pas pour les emails</li>
          <li>• Les URLs de moins de 30 caractères ne sont pas raccourcies</li>
          <li>• Le service utilise l'API officielle de TinyURL</li>
          <li>• N'oubliez pas de sauvegarder vos modifications</li>
        </ul>
      </div>
    </div>
  );
}
