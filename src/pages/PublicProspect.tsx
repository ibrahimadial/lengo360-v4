import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Building2, MessageSquare, Send, CheckCircle, Briefcase, Star, ArrowLeft, Globe, MapPin, X, FileText } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface LinkData {
  id: string;
  sales_rep_id: string;
  company_id: string;
  landing_page_config: {
    title: string;
    description: string;
    show_products: boolean;
    show_services: boolean;
    fields: string[];
  };
  is_active: boolean;
}

interface SalesRepData {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar_url: string;
  bio: string;
  specialties: string[];
}

interface CompanyData {
  id: string;
  name: string;
  logo_url: string;
}

export default function PublicProspect() {
  const code = window.location.pathname.split('/prospect/')[1];

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showConditions, setShowConditions] = useState(false);
  const [acceptedConditions, setAcceptedConditions] = useState(false);
  const [linkData, setLinkData] = useState<LinkData | null>(null);
  const [salesRep, setSalesRep] = useState<SalesRepData | null>(null);
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [visitId, setVisitId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    message: ''
  });

  useEffect(() => {
    if (code) {
      loadLinkData();
      trackVisit();
    }
  }, [code]);

  const trackVisit = async () => {
    try {
      const { data: linkInfo } = await supabase
        .from('sales_tracking_links')
        .select('id')
        .or(`unique_code.eq.${code},custom_slug.eq.${code}`)
        .single();

      if (linkInfo) {
        await supabase
          .from('sales_tracking_links')
          .update({
            total_visits: supabase.raw('total_visits + 1')
          })
          .eq('id', linkInfo.id);
      }
    } catch (error) {
      console.error('Erreur tracking:', error);
    }
  };

  const loadLinkData = async () => {
    try {
      setLoading(true);

      const { data: link, error: linkError } = await supabase
        .from('sales_tracking_links')
        .select('*')
        .or(`unique_code.eq.${code},custom_slug.eq.${code}`)
        .eq('link_type', 'public')
        .single();

      if (linkError || !link) {
        window.location.href = '/';
        return;
      }

      if (!link.is_active) {
        alert('Ce lien n\'est plus actif');
        window.location.href = '/';
        return;
      }

      setLinkData(link);

      const { data: rep } = await supabase
        .from('sales_representatives')
        .select('*')
        .eq('id', link.sales_rep_id)
        .single();

      if (rep) {
        setSalesRep(rep);
      }

      const { data: comp } = await supabase
        .from('companies')
        .select('id, name, logo_url')
        .eq('id', link.company_id)
        .single();

      if (comp) {
        setCompany(comp);
      }
    } catch (error) {
      console.error('Erreur chargement:', error);
      window.location.href = '/';
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!acceptedConditions) {
      alert('Veuillez accepter les conditions d\'utilisation');
      return;
    }

    if (!linkData || !salesRep) return;

    try {
      setSubmitting(true);

      const nameParts = formData.name.split(' ');
      await supabase
        .from('customers')
        .insert([{
          company_id: linkData.company_id,
          first_name: nameParts[0],
          last_name: nameParts.slice(1).join(' ') || nameParts[0],
          email: formData.email,
          phone: formData.phone,
          company: formData.company,
          account_status: 'prospect',
          sales_rep: salesRep.id,
          notes: formData.message
        }]);

      await supabase
        .from('sales_tracking_links')
        .update({
          total_conversions: supabase.raw('total_conversions + 1')
        })
        .eq('id', linkData.id);

      setSuccess(true);
      setFormData({ name: '', email: '', phone: '', company: '', message: '' });
    } catch (error) {
      console.error('Erreur soumission:', error);
      alert('Erreur lors de l\'envoi');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-slate-800 mx-auto mb-4"></div>
          <p className="text-slate-700 text-lg font-medium">Chargement...</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-gray-100 p-10 text-center">
          <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-12 h-12 text-emerald-600" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 mb-3">Merci !</h2>
          <p className="text-slate-600 mb-8 text-lg leading-relaxed">
            Votre demande a été enregistrée avec succès. {salesRep?.name} vous contactera très prochainement.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="inline-flex items-center gap-2 px-6 py-3 bg-slate-800 text-white rounded-lg hover:bg-slate-900 font-medium transition-all transform hover:scale-105"
          >
            <ArrowLeft className="w-5 h-5" />
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 py-12 sm:py-16">
        <div className="grid lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Colonne de gauche - Info Commercial */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200/60 p-8 lg:sticky lg:top-8">
              {company?.logo_url && (
                <div className="mb-8 pb-6 border-b border-gray-100">
                  <img
                    src={company.logo_url}
                    alt={company.name}
                    className="h-12 object-contain"
                  />
                </div>
              )}

              <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-900 mb-3 leading-tight">
                  {linkData?.landing_page_config.title}
                </h1>
                <p className="text-slate-600 text-base leading-relaxed">
                  {linkData?.landing_page_config.description}
                </p>
              </div>

              {salesRep && (
                <div className="space-y-6">
                  <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
                    <div className="w-14 h-14 bg-slate-800 rounded-full flex items-center justify-center text-white text-xl font-semibold shadow-sm">
                      {salesRep.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-semibold text-base text-slate-900">{salesRep.name}</h3>
                      <p className="text-sm text-slate-500">Conseiller commercial</p>
                    </div>
                  </div>

                  {salesRep.bio && (
                    <div>
                      <h4 className="font-semibold text-slate-900 mb-2 text-sm">À propos</h4>
                      <p className="text-slate-600 text-sm leading-relaxed">{salesRep.bio}</p>
                    </div>
                  )}

                  {salesRep.specialties && salesRep.specialties.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-slate-900 mb-3 text-sm">Spécialités</h4>
                      <div className="flex flex-wrap gap-2">
                        {salesRep.specialties.map((specialty, index) => (
                          <span
                            key={index}
                            className="px-3 py-1.5 bg-slate-50 text-slate-700 rounded-md text-xs font-medium border border-slate-200"
                          >
                            {specialty}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3 pt-6 border-t border-gray-100">
                    {salesRep.email && (
                      <a
                        href={`mailto:${salesRep.email}`}
                        className="flex items-center gap-3 text-slate-600 hover:text-slate-900 transition-colors group"
                      >
                        <Mail className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        <span className="text-sm">{salesRep.email}</span>
                      </a>
                    )}
                    {salesRep.phone && (
                      <a
                        href={`tel:${salesRep.phone}`}
                        className="flex items-center gap-3 text-slate-600 hover:text-slate-900 transition-colors group"
                      >
                        <Phone className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        <span className="text-sm">{salesRep.phone}</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Colonne de droite - Formulaire */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200/60 overflow-hidden">
              {/* Header fixe */}
              <div className="sticky top-0 bg-white border-b border-gray-100 px-8 sm:px-10 py-6 z-10">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
                  Parlons de votre projet
                </h2>
                <p className="text-slate-600 leading-relaxed">
                  Remplissez ce formulaire et nous vous contacterons dans les plus brefs délais.
                </p>
              </div>

              {/* Formulaire scrollable */}
              <form onSubmit={handleSubmit} className="p-8 sm:p-10 pt-6 space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Nom et Email sur la même ligne */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                      <User className="w-4 h-4 text-slate-400" />
                      Nom complet *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-800 focus:border-transparent transition-all bg-white"
                      placeholder="Jean Dupont"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                      <Mail className="w-4 h-4 text-slate-400" />
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-800 focus:border-transparent transition-all bg-white"
                      placeholder="jean@exemple.com"
                    />
                  </div>

                  {/* Téléphone et Entreprise sur la même ligne */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                      <Phone className="w-4 h-4 text-slate-400" />
                      Téléphone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-800 focus:border-transparent transition-all bg-white"
                      placeholder="+224 XXX XX XX XX"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                      <Building2 className="w-4 h-4 text-slate-400" />
                      Entreprise
                    </label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-800 focus:border-transparent transition-all bg-white"
                      placeholder="Nom de votre entreprise"
                    />
                  </div>

                  {/* Message */}
                  <div className="md:col-span-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                      <MessageSquare className="w-4 h-4 text-slate-400" />
                      Message *
                    </label>
                    <textarea
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-800 focus:border-transparent transition-all resize-none bg-white"
                      placeholder="Décrivez-nous votre projet ou vos besoins..."
                    />
                  </div>
                </div>

                {/* Case de consentement */}
                <div className="flex items-start gap-3 pt-2">
                  <input
                    type="checkbox"
                    id="consent"
                    checked={acceptedConditions}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setShowConditions(true);
                      } else {
                        setAcceptedConditions(false);
                      }
                    }}
                    className="mt-1 w-4 h-4 text-slate-800 border-gray-300 rounded focus:ring-2 focus:ring-slate-800 cursor-pointer"
                  />
                  <label htmlFor="consent" className="text-sm text-slate-600 leading-relaxed cursor-pointer">
                    J'accepte les{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowConditions(true);
                      }}
                      className="text-slate-800 font-semibold hover:underline"
                    >
                      conditions d'utilisation
                    </button>
                    {' '}et consens au traitement de mes données personnelles *
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !acceptedConditions}
                  className="w-full flex items-center justify-center gap-3 px-8 py-3.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-base shadow-sm hover:shadow-md transition-all mt-4"
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      <span>Envoi en cours...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      <span>Envoyer ma demande</span>
                    </>
                  )}
                </button>

                <p className="text-center text-xs text-slate-500 leading-relaxed">
                  Vos informations sont sécurisées et ne seront utilisées que pour vous contacter
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Modal des conditions */}
      {showConditions && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            {/* Header du modal */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-slate-800" />
                <h3 className="text-xl font-bold text-slate-900">
                  Conditions d'utilisation
                </h3>
              </div>
              <button
                onClick={() => setShowConditions(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            {/* Contenu scrollable */}
            <div className="px-6 py-6 overflow-y-auto max-h-[calc(90vh-180px)] space-y-4">
              <div>
                <h4 className="font-semibold text-slate-900 mb-2">1. Collecte des données</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Les informations que vous fournissez via ce formulaire (nom, email, téléphone, entreprise et message)
                  sont collectées dans le but de traiter votre demande de contact et vous proposer nos services.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">2. Utilisation des données</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Vos données personnelles seront utilisées uniquement pour :
                </p>
                <ul className="list-disc list-inside text-slate-600 text-sm space-y-1 mt-2 ml-2">
                  <li>Vous contacter concernant votre demande</li>
                  <li>Vous envoyer des informations sur nos produits et services</li>
                  <li>Améliorer notre service client</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">3. Protection des données</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Nous nous engageons à protéger vos données personnelles. Elles sont stockées de manière sécurisée
                  et ne seront jamais vendues, louées ou partagées avec des tiers sans votre consentement explicite,
                  sauf obligation légale.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">4. Vos droits</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, de suppression et
                  de portabilité de vos données personnelles. Pour exercer ces droits, contactez-nous à l'adresse
                  email fournie par votre conseiller commercial.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">5. Conservation des données</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Vos données seront conservées pendant la durée nécessaire au traitement de votre demande et
                  conformément aux obligations légales en vigueur.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">6. Cookies</h4>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Ce formulaire peut utiliser des cookies techniques nécessaires à son bon fonctionnement.
                  Aucun cookie de tracking ou publicitaire n'est utilisé.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mt-6">
                <p className="text-slate-700 text-sm leading-relaxed">
                  En cochant la case de consentement, vous acceptez ces conditions et autorisez le traitement
                  de vos données personnelles dans le cadre décrit ci-dessus.
                </p>
              </div>
            </div>

            {/* Footer du modal */}
            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowConditions(false)}
                className="px-6 py-2.5 border border-gray-300 text-slate-700 rounded-lg hover:bg-gray-100 font-medium transition-colors"
              >
                Refuser
              </button>
              <button
                onClick={() => {
                  setAcceptedConditions(true);
                  setShowConditions(false);
                }}
                className="px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-semibold transition-colors shadow-sm"
              >
                Accepter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
