import { useState, useEffect, useRef } from 'react';
import { User, Save, ArrowLeft, CreditCard, FileText, Coins, Lock, QrCode, Download, Wallet, Shield } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { isMainSite, getAppUrl, isDevelopment } from '../utils/navigation';
import MySubscriptionManager from '../components/settings/MySubscriptionManager';
import MyInvoices from './MyInvoices';
import AITokensManager from '../components/network/AITokensManager';
import ChangePasswordModal from '../components/auth/ChangePasswordModal';
import VirtualBusinessCard from '../components/profile/VirtualBusinessCard';
import SecuritySettings from '../components/settings/SecuritySettings';
import { generateQRCode } from '../utils/qrcode';
import html2canvas from 'html2canvas';
import { useBusinessCardsEnabled } from '../hooks/useBusinessCardsEnabled';

export default function Profile() {
  useEffect(() => {
    if (isMainSite() && !isDevelopment()) {
      window.location.href = getAppUrl('/profile');
      return;
    }
  }, []);
  const { user } = useAuth();
  const { enabled: businessCardsEnabled } = useBusinessCardsEnabled();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'subscription' | 'invoices' | 'tokens' | 'business-card' | 'security'>('profile');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [downloadingQR, setDownloadingQR] = useState(false);
  const [companyData, setCompanyData] = useState({
    name: '',
    website: '',
    phone: '',
    address: '',
    country: '',
    logo_url: '',
    slogan: ''
  });
  const [profileData, setProfileData] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    role: 'user',
    role_display: 'Utilisateur',
    job_title: '',
    employee_number: '',
    facebook_url: '',
    linkedin_url: '',
    whatsapp_number: '',
    twitter_url: '',
    instagram_url: '',
    telegram_url: ''
  });
  const qrCodeRef = useRef<HTMLDivElement>(null);

  const canAccessFinancialTabs = () => {
    // Seuls les vrais administrateurs de l'entreprise peuvent voir l'abonnement et les factures
    const allowedRoles = ['super_admin', 'admin', 'dg'];
    return allowedRoles.includes(profileData.role);
  };

  // Fonction pour formater les postes
  const formatPosition = (position: string): string => {
    const positionLabels: { [key: string]: string } = {
      'dg': 'Directeur Général (DG)',
      'rh': 'Responsable RH',
      'manager': 'Manager',
      'chef_equipe': 'Chef d\'équipe',
      'comptable': 'Comptable',
      'commercial': 'Commercial',
      'assistant': 'Assistant(e)',
      'technicien': 'Technicien(ne)',
      'operateur': 'Opérateur/Opératrice',
      'chauffeur': 'Chauffeur',
      'gardien': 'Gardien/Vigile',
      'receptionniste': 'Réceptionniste',
      'secretaire': 'Secrétaire',
      'vendeur': 'Vendeur/Vendeuse',
      'caissier': 'Caissier/Caissière',
      'magasinier': 'Magasinier',
      'livreur': 'Livreur',
      'autres': 'Autres'
    };

    return positionLabels[position] || position;
  };

  useEffect(() => {
    fetchProfile();
  }, [user]);

  useEffect(() => {
    generateQRCodeImage();
  }, [profileData, companyData, user]);

  const fetchProfile = async () => {
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('*, company_id')
      .eq('id', user.id)
      .single();

    if (profile) {
      if (profile.company_id) {
        const { data: company } = await supabase
          .from('companies')
          .select('name, website, phone, address, country, logo_url, slogan')
          .eq('id', profile.company_id)
          .single();

        if (company) {
          setCompanyName(company.name || '');
          setCompanyData({
            name: company.name || '',
            website: company.website || '',
            phone: company.phone || '',
            address: company.address || '',
            country: company.country || '',
            logo_url: company.logo_url || '',
            slogan: company.slogan || ''
          });
        }
      }

      let roleDisplay = 'Utilisateur';

      const roleMap: { [key: string]: string } = {
        'super_admin': 'Super Administrateur',
        'dg': 'Directeur Général',
        'admin': 'Administrateur',
        'manager': 'Manager',
        'user': 'Utilisateur',
        'df': 'Directeur Financier',
        'dc': 'Directeur Commercial',
        'rh': 'Responsable RH',
        'dj': 'Directeur Juridique',
        'comptable': 'Comptable',
        'commercial': 'Commercial',
        'employe': 'Employé'
      };

      roleDisplay = roleMap[profile.role] || profile.role || 'Utilisateur';

      let jobTitle = '';
      let employeeCode = '';
      if (profile.employee_id) {
        const { data: employee } = await supabase
          .from('employees')
          .select('position, employee_number')
          .eq('id', profile.employee_id)
          .single();

        if (employee) {
          jobTitle = formatPosition(employee.position || '');
          employeeCode = employee.employee_number || '';
        }
      }

      setProfileData({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        phone: profile.phone || '',
        role: profile.role || 'user',
        role_display: roleDisplay,
        job_title: jobTitle,
        employee_number: employeeCode,
        facebook_url: profile.facebook_url || '',
        linkedin_url: profile.linkedin_url || '',
        whatsapp_number: profile.whatsapp_number || '',
        twitter_url: profile.twitter_url || '',
        instagram_url: profile.instagram_url || '',
        telegram_url: profile.telegram_url || ''
      });

      // Debug log pour vérifier le rôle
    }
  };

  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProfileData(prev => ({ ...prev, [name]: value }));
  };

  const generateVCard = () => {
    let vcard = `BEGIN:VCARD
VERSION:3.0
FN:${profileData.first_name} ${profileData.last_name}
N:${profileData.last_name};${profileData.first_name};;;
EMAIL:${user?.email || ''}
ORG:${companyData.name}`;

    if (profileData.job_title) {
      vcard += `\nTITLE:${profileData.job_title}`;
    }

    if (profileData.phone) {
      vcard += `\nTEL;TYPE=CELL:${profileData.phone}`;
    }

    if (companyData.phone) {
      vcard += `\nTEL;TYPE=WORK:${companyData.phone}`;
    }

    if (companyData.address && companyData.country) {
      vcard += `\nADR;TYPE=WORK:;;${companyData.address};;;${companyData.country}`;
    }

    if (companyData.website) {
      vcard += `\nURL;TYPE=WORK:${companyData.website}`;
    }

    if (profileData.facebook_url) {
      vcard += `\nURL;type=Facebook:${profileData.facebook_url}`;
    }

    if (profileData.linkedin_url) {
      vcard += `\nURL;type=LinkedIn:${profileData.linkedin_url}`;
    }

    if (profileData.whatsapp_number) {
      vcard += `\nTEL;type=WhatsApp:${profileData.whatsapp_number}`;
    }

    if (profileData.twitter_url) {
      vcard += `\nURL;type=Twitter:${profileData.twitter_url}`;
    }

    if (profileData.instagram_url) {
      vcard += `\nURL;type=Instagram:${profileData.instagram_url}`;
    }

    if (profileData.telegram_url) {
      vcard += `\nURL;type=Telegram:${profileData.telegram_url}`;
    }

    vcard += `\nEND:VCARD`;
    return vcard;
  };

  const generateQRCodeImage = async () => {
    if (!user || !profileData.first_name || !profileData.last_name) return;

    try {
      const vcard = generateVCard();
      const qrDataUrl = await generateQRCode(vcard);
      setQrCodeUrl(qrDataUrl);
    } catch (error) {
      console.error('Erreur lors de la génération du QR Code:', error);
    }
  };

  const downloadQRCode = async () => {
    if (!qrCodeUrl || !qrCodeRef.current) {
      alert('QR Code non disponible. Veuillez réessayer.');
      return;
    }

    setDownloadingQR(true);

    try {
      // Capture avec scale augmenté pour meilleure qualité
      const canvas = await html2canvas(qrCodeRef.current, {
        backgroundColor: '#ffffff',
        scale: 4, // Augmenté de 2 à 4 pour meilleure qualité
        logging: false,
        useCORS: true,
        allowTaint: true,
        width: qrCodeRef.current.offsetWidth,
        height: qrCodeRef.current.offsetHeight
      });

      // Créer un nouveau canvas de 1200x1200px pour haute qualité
      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = 1200;
      finalCanvas.height = 1200;
      const ctx = finalCanvas.getContext('2d');

      if (ctx) {
        // Remplir le fond en blanc
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1200, 1200);

        // Dessiner l'image capturée au centre du canvas 1200x1200
        const aspectRatio = canvas.width / canvas.height;
        let drawWidth = 1200;
        let drawHeight = 1200;
        let offsetX = 0;
        let offsetY = 0;

        if (aspectRatio > 1) {
          drawHeight = 1200 / aspectRatio;
          offsetY = (1200 - drawHeight) / 2;
        } else if (aspectRatio < 1) {
          drawWidth = 1200 * aspectRatio;
          offsetX = (1200 - drawWidth) / 2;
        }

        ctx.drawImage(canvas, offsetX, offsetY, drawWidth, drawHeight);
      }

      finalCanvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `qr-code-${profileData.first_name}-${profileData.last_name}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
        setDownloadingQR(false);
      }, 'image/png', 1.0);
    } catch (error) {
      setDownloadingQR(false);
      alert('Erreur lors du téléchargement du QR Code');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          first_name: profileData.first_name,
          last_name: profileData.last_name,
          phone: profileData.phone,
          facebook_url: profileData.facebook_url,
          linkedin_url: profileData.linkedin_url,
          whatsapp_number: profileData.whatsapp_number,
          twitter_url: profileData.twitter_url,
          instagram_url: profileData.instagram_url,
          telegram_url: profileData.telegram_url
        })
        .eq('id', user?.id);

      if (profileError) throw profileError;

      alert('Profil mis à jour avec succès !');
      await fetchProfile();
    } catch (error: any) {
      const errorMessage = error?.message || error?.error_description || 'Erreur inconnue';
      alert(`Erreur lors de la mise à jour du profil: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <a href="/dashboard" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors font-medium">
            <ArrowLeft size={20} />
            Retour au tableau de bord
          </a>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <User className="text-white" size={24} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Mon Profil</h1>
                <p className="text-sm text-gray-600">Gérez vos informations personnelles et abonnement</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="border-b border-gray-200">
              <div className="flex">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'profile'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <User size={18} />
                    Informations personnelles
                  </div>
                </button>
                {canAccessFinancialTabs() && (
                  <>
                    <button
                      onClick={() => setActiveTab('subscription')}
                      className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === 'subscription'
                          ? 'border-blue-500 text-blue-600'
                          : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CreditCard size={18} />
                        Mon Abonnement
                      </div>
                    </button>
                    <button
                      onClick={() => setActiveTab('invoices')}
                      className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === 'invoices'
                          ? 'border-blue-500 text-blue-600'
                          : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <FileText size={18} />
                        Mes Factures LENGO360
                      </div>
                    </button>
                    <button
                      onClick={() => setActiveTab('tokens')}
                      className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === 'tokens'
                          ? 'border-blue-500 text-blue-600'
                          : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Coins size={18} />
                        Tokens AI
                      </div>
                    </button>
                  </>
                )}
                {businessCardsEnabled && (
                  <button
                    onClick={() => setActiveTab('business-card')}
                    className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'business-card'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Wallet size={18} />
                      Carte de visite
                    </div>
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('security')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'security'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Shield size={18} />
                    Sécurité
                  </div>
                </button>
              </div>
            </div>

            <div className="p-6">
              {activeTab === 'profile' && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid lg:grid-cols-2 gap-6">
                    <div className="bg-gradient-to-br from-blue-50 to-white rounded-xl border border-blue-100 p-6 shadow-sm">
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-blue-500 rounded-xl flex items-center justify-center shadow-sm">
                          <User className="text-white" size={24} />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">Informations personnelles</h3>
                          <p className="text-sm text-gray-600">Vos données de profil utilisateur</p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Prénom <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              name="first_name"
                              value={profileData.first_name}
                              onChange={handleProfileChange}
                              required
                              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                              placeholder="Votre prénom"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Nom <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              name="last_name"
                              value={profileData.last_name}
                              onChange={handleProfileChange}
                              required
                              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                              placeholder="Votre nom"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Téléphone
                          </label>
                          <input
                            type="tel"
                            name="phone"
                            value={profileData.phone}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="+224 620 00 00 00"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Email
                          </label>
                          <input
                            type="email"
                            value={user?.email || ''}
                            disabled
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
                          />
                          <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1">
                            <span className="w-1 h-1 bg-gray-400 rounded-full"></span>
                            L'email ne peut pas être modifié
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Rôle
                          </label>
                          <input
                            type="text"
                            value={profileData.role_display}
                            disabled
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
                          />
                        </div>

                        {profileData.employee_number && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Matricule
                            </label>
                            <input
                              type="text"
                              value={profileData.employee_number}
                              disabled
                              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed font-mono"
                            />
                          </div>
                        )}

                        {profileData.job_title && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Poste
                            </label>
                            <input
                              type="text"
                              value={profileData.job_title}
                              disabled
                              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Facebook
                          </label>
                          <input
                            type="url"
                            name="facebook_url"
                            value={profileData.facebook_url}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="https://facebook.com/votre-profil"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            LinkedIn
                          </label>
                          <input
                            type="url"
                            name="linkedin_url"
                            value={profileData.linkedin_url}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="https://linkedin.com/in/votre-profil"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            WhatsApp
                          </label>
                          <input
                            type="tel"
                            name="whatsapp_number"
                            value={profileData.whatsapp_number}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="+224622123456"
                          />
                          <p className="mt-1 text-xs text-gray-500">Format international avec indicatif pays (ex: +224622123456)</p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            X (Twitter)
                          </label>
                          <input
                            type="url"
                            name="twitter_url"
                            value={profileData.twitter_url}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="https://x.com/votre-profil"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Instagram
                          </label>
                          <input
                            type="url"
                            name="instagram_url"
                            value={profileData.instagram_url}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="https://instagram.com/votre-profil"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Telegram
                          </label>
                          <input
                            type="url"
                            name="telegram_url"
                            value={profileData.telegram_url}
                            onChange={handleProfileChange}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            placeholder="https://t.me/votre-profil"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-gradient-to-br from-red-50 to-white rounded-xl border border-red-100 p-6 shadow-sm">
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-red-500 rounded-xl flex items-center justify-center shadow-sm">
                          <Lock className="text-white" size={24} />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">Sécurité</h3>
                          <p className="text-sm text-gray-600">Gérez votre mot de passe et sécurité</p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="bg-white rounded-lg p-4 border border-red-200">
                          <h4 className="font-semibold text-gray-900 mb-2">Mot de passe</h4>
                          <p className="text-sm text-gray-600 mb-4">
                            Votre mot de passe est crypté et sécurisé. Changez-le régulièrement pour une meilleure protection.
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowChangePassword(true)}
                            className="w-full px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold flex items-center justify-center gap-2 shadow-sm"
                          >
                            <Lock size={20} />
                            Changer mon mot de passe
                          </button>
                        </div>

                        <div className="bg-white rounded-lg p-4 border border-red-200">
                          <h4 className="font-semibold text-gray-900 mb-2">Conseils de sécurité</h4>
                          <ul className="text-sm text-gray-600 space-y-2">
                            <li className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 bg-red-500 rounded-full mt-2"></span>
                              <span>Utilisez un mot de passe unique et complexe</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 bg-red-500 rounded-full mt-2"></span>
                              <span>Ne partagez jamais vos identifiants</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 bg-red-500 rounded-full mt-2"></span>
                              <span>Déconnectez-vous après chaque session</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 bg-red-500 rounded-full mt-2"></span>
                              <span>Vérifiez régulièrement votre activité</span>
                            </li>
                          </ul>
                        </div>

                        <div className="bg-gradient-to-br from-blue-50 via-white to-blue-50 rounded-xl p-6 border border-blue-200 shadow-lg">
                          <div className="text-center mb-6">
                            <div className="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl mb-3 shadow-lg">
                              <QrCode size={28} className="text-white" />
                            </div>
                            <h4 className="text-xl font-bold text-gray-900 mb-1">
                              QR Code Professionnel
                            </h4>
                            <p className="text-sm text-gray-600">
                              Partagez vos informations professionnelles facilement
                            </p>
                          </div>

                          <div className="flex flex-col items-center gap-4">
                            {/* Design moderne du QR Code avec cadre bleu - Taille réduite pour affichage */}
                            <div ref={qrCodeRef} className="bg-gradient-to-br from-blue-400 to-blue-500 p-5 rounded-3xl shadow-2xl" style={{ width: '280px' }}>
                              {/* Cadre blanc intérieur */}
                              <div className="bg-white p-4 rounded-2xl">
                                {/* QR Code avec icône au centre */}
                                <div className="relative flex items-center justify-center">
                                  {qrCodeUrl ? (
                                    <>
                                      <img
                                        src={qrCodeUrl}
                                        alt="QR Code professionnel"
                                        className="w-48 h-48 rounded-xl"
                                      />
                                      {/* Cercle bleu au centre avec icône User */}
                                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <div className="bg-gradient-to-br from-blue-400 to-blue-500 rounded-full p-4 shadow-2xl border-4 border-white">
                                          <User size={32} className="text-white" strokeWidth={2.5} />
                                        </div>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="w-48 h-48 rounded-xl bg-gray-100 flex items-center justify-center">
                                      <div className="w-6 h-6 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Flèche pointant vers le bas */}
                              <div className="flex justify-center -mb-3 mt-1.5">
                                <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[14px] border-t-white"></div>
                              </div>

                              {/* Bandeau avec texte personnalisé */}
                              <div className="bg-gradient-to-br from-blue-400 to-blue-500 rounded-2xl py-4 px-5 mt-3">
                                <p className="text-white text-center font-bold text-lg tracking-wide uppercase" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
                                  {profileData.first_name && profileData.last_name
                                    ? `${profileData.first_name} ${profileData.last_name}`
                                    : 'MON QR CODE'}
                                </p>
                                <p className="text-white text-center text-xs mt-1.5 opacity-90">
                                  {companyData.name || 'Contact Professionnel'}
                                </p>
                              </div>
                            </div>

                            <div className="w-full">
                              <button
                                type="button"
                                onClick={downloadQRCode}
                                disabled={!qrCodeUrl || downloadingQR}
                                className="w-full px-6 py-3.5 text-white rounded-xl transition-all duration-200 font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                                style={{
                                  background: downloadingQR || !qrCodeUrl ? '#94a3b8' : 'linear-gradient(to right, #2362B0, #1a4d8f)',
                                  cursor: downloadingQR || !qrCodeUrl ? 'not-allowed' : 'pointer'
                                }}
                                onMouseEnter={(e) => {
                                  if (!downloadingQR && qrCodeUrl) {
                                    e.currentTarget.style.background = 'linear-gradient(to right, #1a4d8f, #153d73)';
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!downloadingQR && qrCodeUrl) {
                                    e.currentTarget.style.background = 'linear-gradient(to right, #2362B0, #1a4d8f)';
                                  }
                                }}
                              >
                                {downloadingQR ? (
                                  <>
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    Génération en cours...
                                  </>
                                ) : (
                                  <>
                                    <Download size={20} />
                                    Télécharger le QR Code
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-6 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Save size={20} />
                          Enregistrer les modifications
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'subscription' && canAccessFinancialTabs() && (
                <div>
                  <MySubscriptionManager />
                </div>
              )}

              {activeTab === 'invoices' && canAccessFinancialTabs() && (
                <div>
                  <MyInvoices />
                </div>
              )}

              {activeTab === 'tokens' && canAccessFinancialTabs() && (
                <div>
                  <AITokensManager onBack={() => setActiveTab('profile')} />
                </div>
              )}

              {activeTab === 'business-card' && businessCardsEnabled && (
                <div>
                  <VirtualBusinessCard />
                </div>
              )}

              {activeTab === 'security' && (
                <div>
                  <SecuritySettings />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showChangePassword && (
        <ChangePasswordModal
          onClose={() => setShowChangePassword(false)}
          onSuccess={() => {
            setShowChangePassword(false);
            alert('Mot de passe changé avec succès !');
          }}
        />
      )}
    </div>
  );
}
