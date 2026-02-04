import React, { useState, useEffect } from 'react';
import { Link, Copy, QrCode, BarChart3, ExternalLink, Eye, EyeOff, Info, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface ProspectLink {
  id: string;
  unique_code: string;
  custom_slug: string | null;
  is_active: boolean;
  link_type: string;
  total_visits: number;
  total_conversions: number;
  landing_page_config: {
    title: string;
    description: string;
    show_products: boolean;
    show_services: boolean;
    fields: string[];
  } | null;
  qr_code_url: string | null;
  created_at: string;
}

export default function ProspectLinkGenerator() {
  const { user, currentCompany } = useAuth();
  const companyId = currentCompany;
  const [loading, setLoading] = useState(true);
  const [links, setLinks] = useState<ProspectLink[]>([]);
  const [salesRepId, setSalesRepId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [customSlug, setCustomSlug] = useState('');
  const [creating, setCreating] = useState(false);
  const [linkType, setLinkType] = useState<'simple' | 'form' | 'field'>('field');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    if (user?.id && companyId) {
      checkAdminStatus();
      loadSalesRepId();
    }
  }, [user, companyId]);

  useEffect(() => {
    // Si super admin et modal ouverte, forcer le type "field" (pas de lien public)
    if (isSuperAdmin && showModal && linkType === 'simple') {
      setLinkType('field');
    }
  }, [isSuperAdmin, showModal]);

  useEffect(() => {
    if (salesRepId) {
      loadLinks();
    }
  }, [salesRepId]);

  const checkAdminStatus = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_superadmin, is_admin, role_id, roles(name)')
        .eq('id', user?.id)
        .maybeSingle();

      if (profile?.is_superadmin ||
          profile?.roles?.name === 'Super Administrateur' ||
          profile?.roles?.name === 'super_admin' ||
          profile?.roles?.name === 'Directeur général' ||
          profile?.roles?.name === 'Directeur Général') {
        setIsSuperAdmin(true);
      }
    } catch (error) {
      console.error('Erreur vérification admin:', error);
    }
  };

  const loadSalesRepId = async () => {
    try {
      const { data: employee, error: empError } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user?.id)
        .eq('company_id', companyId)
        .maybeSingle();

      if (empError) {
        console.error('Erreur employee:', empError);
        setLoading(false);
        return;
      }

      if (!employee) {
        console.log('Aucun employé trouvé pour cet utilisateur');
        setLoading(false);
        return;
      }

      const { data: salesRep, error: repError } = await supabase
        .from('sales_representatives')
        .select('id')
        .eq('employee_id', employee.id)
        .eq('company_id', companyId)
        .eq('active', true)
        .maybeSingle();

      if (repError) {
        console.error('Erreur sales rep:', repError);
        setLoading(false);
        return;
      }

      if (salesRep) {
        console.log('Commercial trouvé:', salesRep.id);
        setSalesRepId(salesRep.id);
      } else {
        console.log('Cet employé n\'est pas enregistré comme commercial actif');
        setLoading(false);
      }
    } catch (error) {
      console.error('Erreur lors de la recherche du profil commercial:', error);
      setLoading(false);
    }
  };

  const loadLinks = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sales_tracking_links')
        .select('*')
        .eq('sales_rep_id', salesRepId)
        .eq('company_id', companyId)
        .in('link_type', ['public', 'commercial'])
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erreur chargement liens:', error);
        throw error;
      }

      console.log('Liens chargés:', data?.length || 0);
      setLinks(data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des liens:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateUniqueCode = async (): Promise<string> => {
    const code = Math.random().toString(36).substring(2, 10);
    const { data } = await supabase
      .from('sales_tracking_links')
      .select('id')
      .eq('unique_code', code)
      .maybeSingle();

    if (data) return generateUniqueCode();
    return code;
  };

  const createLink = async () => {
    if (!salesRepId || !companyId) return;

    try {
      setCreating(true);
      const uniqueCode = await generateUniqueCode();

      const linkData: any = {
        sales_rep_id: salesRepId,
        company_id: companyId,
        custom_slug: (linkType === 'simple' || linkType === 'field') ? (customSlug || null) : null,
        unique_code: uniqueCode,
        is_active: true,
        link_type: linkType === 'simple' ? 'public' : 'commercial'
      };

      if (linkType === 'simple') {
        linkData.landing_page_config = {
          title: 'Contactez-moi',
          description: 'Remplissez ce formulaire et je vous contacterai dans les plus brefs délais.',
          show_products: false,
          show_services: false,
          fields: ['name', 'email', 'phone', 'company', 'message']
        };
      }

      const { error } = await supabase
        .from('sales_tracking_links')
        .insert([linkData]);

      if (error) throw error;

      alert('Lien créé avec succès !');
      setShowModal(false);
      setCustomSlug('');
      setLinkType('simple');
      loadLinks();
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur lors de la création du lien');
    } finally {
      setCreating(false);
    }
  };

  const toggleLinkStatus = async (linkId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('sales_tracking_links')
        .update({ is_active: !currentStatus })
        .eq('id', linkId);

      if (error) throw error;
      loadLinks();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const deleteLink = async (linkId: string) => {
    if (!confirm('Supprimer ce lien définitivement ?')) return;

    try {
      const { error } = await supabase
        .from('sales_tracking_links')
        .delete()
        .eq('id', linkId);

      if (error) {
        console.error('Erreur suppression:', error);
        alert(`Erreur lors de la suppression: ${error.message}`);
        throw error;
      }

      alert('Lien supprimé avec succès !');
      loadLinks();
    } catch (error) {
      console.error('Erreur complète:', error);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Lien copié dans le presse-papier !');
  };

  const downloadQRCode = (qrCodeUrl: string, code: string) => {
    const link = document.createElement('a');
    link.href = qrCodeUrl;
    link.download = `qr-code-${code}.png`;
    link.click();
  };

  const getLinkUrl = (link: ProspectLink) => {
    const slug = link.custom_slug || link.unique_code;
    if (link.link_type === 'commercial') {
      return `${window.location.origin}/field-form/${link.id}`;
    }
    if (link.link_type === 'field') {
      return `${window.location.origin}/saisie-prospect/${slug}`;
    }
    return `${window.location.origin}/prospect/${slug}`;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!salesRepId) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Link className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Profil Commercial Non Actif</h2>
          <p className="text-gray-600 mb-6">
            Vous n'avez pas de profil commercial actif. Contactez votre responsable (Super Admin ou Chef du département Commercial) pour activer votre profil commercial.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              Une fois votre profil activé par un responsable, vous pourrez accéder aux liens de prospection créés pour vous.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Mes Liens de Prospection</h2>
          <p className="text-gray-600 mt-1">Créez et partagez vos liens personnalisés</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center"
        >
          <Plus className="w-4 h-4 mr-1" />
          Nouveau lien
        </button>
      </div>

      {/* Bannière informative */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 flex items-start space-x-3">
        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-800">
          <p className="font-medium mb-1">Comment utiliser vos liens ?</p>
          <ul className="list-disc list-inside space-y-1 text-blue-700">
            <li>Copiez le lien et partagez-le via email, WhatsApp, SMS, LinkedIn, etc.</li>
            <li>Téléchargez le QR code pour l'imprimer sur vos cartes de visite, flyers, etc.</li>
            <li>Suivez en temps réel le nombre de visites et de conversions</li>
            <li>Les prospects qui remplissent le formulaire vous sont automatiquement attribués</li>
          </ul>
        </div>
      </div>

      {/* Liste des liens */}
      {links.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg shadow">
          <Link className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun lien créé</h3>
          <p className="text-gray-500 mb-4">
            Créez votre premier lien de prospection pour commencer à collecter des prospects.
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 inline-flex items-center"
          >
            <Plus className="w-5 h-5 mr-2" />
            Créer mon premier lien
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {links
            .filter(link => !isSuperAdmin || link.link_type !== 'public')
            .map((link) => (
            <div key={link.id} className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-lg text-gray-900">
                      {link.link_type === 'commercial'
                        ? 'Formulaire de Prospection Complet'
                        : link.link_type === 'field'
                        ? 'Saisie Rapide Terrain'
                        : link.landing_page_config?.title || 'Formulaire Simple'}
                    </h3>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      link.link_type === 'commercial'
                        ? 'bg-purple-100 text-purple-800'
                        : link.link_type === 'field'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {link.link_type === 'commercial' ? 'Complet' : link.link_type === 'field' ? 'Terrain' : 'Simple'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    {link.link_type === 'commercial'
                      ? 'Formulaire détaillé pour qualifier les prospects'
                      : link.link_type === 'field'
                      ? 'Saisie rapide lors de vos déplacements'
                      : link.landing_page_config?.description || 'Formulaire de contact rapide'}
                  </p>
                </div>
                <div className="ml-4">
                  {link.is_active ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <Eye className="w-3 h-3 mr-1" />
                      Actif
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      <EyeOff className="w-3 h-3 mr-1" />
                      Inactif
                    </span>
                  )}
                </div>
              </div>

              {/* Statistiques */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-blue-50 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-600">Visites</span>
                    <BarChart3 className="w-4 h-4 text-blue-600" />
                  </div>
                  <p className="text-2xl font-bold text-blue-600">{link.total_visits}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-600">Conversions</span>
                    <BarChart3 className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-2xl font-bold text-green-600">{link.total_conversions}</p>
                </div>
              </div>

              {/* Taux de conversion */}
              {link.total_visits > 0 && (
                <div className="mb-4 bg-purple-50 rounded-lg p-3">
                  <span className="text-sm text-gray-600">Taux de conversion</span>
                  <p className="text-xl font-bold text-purple-600">
                    {((link.total_conversions / link.total_visits) * 100).toFixed(1)}%
                  </p>
                </div>
              )}

              {/* URL */}
              <div className="mb-4">
                <label className="text-xs text-gray-500 mb-1 block">Lien de prospection</label>
                <div className="flex items-center space-x-2 bg-gray-50 rounded-lg p-2 border border-gray-200">
                  <input
                    type="text"
                    value={getLinkUrl(link)}
                    readOnly
                    className="flex-1 bg-transparent text-sm text-gray-700 outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(getLinkUrl(link))}
                    className="p-1.5 hover:bg-gray-200 rounded transition-colors"
                    title="Copier le lien"
                  >
                    <Copy className="w-4 h-4 text-gray-600" />
                  </button>
                  <a
                    href={getLinkUrl(link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 hover:bg-gray-200 rounded transition-colors"
                    title="Ouvrir dans un nouvel onglet"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-600" />
                  </a>
                </div>
              </div>

              {/* QR Code */}
              {link.qr_code_url && (
                <div className="border-t pt-4">
                  <div className="text-center">
                    <img
                      src={link.qr_code_url}
                      alt="QR Code"
                      className="w-32 h-32 mx-auto mb-2 border border-gray-200 rounded"
                    />
                    <button
                      onClick={() => downloadQRCode(link.qr_code_url!, link.unique_code)}
                      className="text-sm text-blue-600 hover:underline flex items-center space-x-1 mx-auto"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Télécharger le QR Code</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Date de création */}
              <div className="mt-4 pt-4 border-t text-xs text-gray-500 text-center">
                Créé le {new Date(link.created_at).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric'
                })}
              </div>

              {/* Actions */}
              <div className="mt-4 flex space-x-2">
                <button
                  onClick={() => toggleLinkStatus(link.id, link.is_active)}
                  className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium ${
                    link.is_active
                      ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                >
                  {link.is_active ? 'Désactiver' : 'Activer'}
                </button>
                <button
                  onClick={() => deleteLink(link.id)}
                  className="px-3 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg"
                  title="Supprimer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de création */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="px-6 py-4 bg-blue-600 text-white rounded-t-lg">
              <h3 className="text-lg font-semibold">Créer un lien de prospection</h3>
              <p className="text-sm opacity-90 mt-1">Choisissez le type de formulaire</p>
            </div>
            <div className="p-6">
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Type de formulaire
                </label>
                <div className="space-y-3">
                  {!isSuperAdmin && (
                    <label className="flex items-start p-4 border-2 border-gray-200 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                      <input
                        type="radio"
                        name="linkType"
                        value="simple"
                        checked={linkType === 'simple'}
                        onChange={(e) => setLinkType(e.target.value as 'simple' | 'form' | 'field')}
                        className="mt-1 text-blue-600"
                      />
                      <div className="ml-3">
                        <span className="font-medium text-gray-900">Formulaire simple</span>
                        <p className="text-sm text-gray-600 mt-1">
                          Formulaire basique avec nom, email, téléphone et message
                        </p>
                      </div>
                    </label>
                  )}

                  <label className="flex items-start p-4 border-2 border-gray-200 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                    <input
                      type="radio"
                      name="linkType"
                      value="field"
                      checked={linkType === 'field'}
                      onChange={(e) => setLinkType(e.target.value as 'simple' | 'form' | 'field')}
                      className="mt-1 text-blue-600"
                    />
                    <div className="ml-3">
                      <span className="font-medium text-gray-900">Saisie rapide terrain</span>
                      <p className="text-sm text-gray-600 mt-1">
                        Pour saisir rapidement vos prospects lors de vos déplacements commerciaux
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start p-4 border-2 border-gray-200 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                    <input
                      type="radio"
                      name="linkType"
                      value="form"
                      checked={linkType === 'form'}
                      onChange={(e) => setLinkType(e.target.value as 'simple' | 'form' | 'field')}
                      className="mt-1 text-blue-600"
                    />
                    <div className="ml-3">
                      <span className="font-medium text-gray-900">Formulaire complet de prospection</span>
                      <p className="text-sm text-gray-600 mt-1">
                        Formulaire détaillé pour qualifier les prospects (activité, besoins, budget, etc.)
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {(linkType === 'simple' || linkType === 'field') && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Slug personnalisé (optionnel)
                  </label>
                  <input
                    type="text"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    placeholder="mon-prenom-nom"
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Votre lien: {linkType === 'field' ? '/saisie-prospect/' : '/prospect/'}{customSlug || 'code-auto'}
                  </p>
                </div>
              )}

              <div className="flex space-x-3">
                <button
                  onClick={() => {
                    setShowModal(false);
                    setCustomSlug('');
                    setLinkType('simple');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  onClick={createLink}
                  disabled={creating}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? 'Création...' : 'Créer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
