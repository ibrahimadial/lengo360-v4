import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Building2, Send, CheckCircle, Briefcase, MapPin, Home, Sparkles, TrendingUp, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface LinkData {
  id: string;
  sales_rep_id: string;
  company_id: string;
  is_active: boolean;
  link_type: string;
}

interface SalesRepData {
  id: string;
  name: string;
  email: string;
}

export default function CommercialProspectInput() {
  const code = window.location.pathname.split('/saisie-prospect/')[1];

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [linkData, setLinkData] = useState<LinkData | null>(null);
  const [salesRep, setSalesRep] = useState<SalesRepData | null>(null);
  const [prospects, setProspects] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    position: '',
    address: '',
    city: '',
    notes: ''
  });

  useEffect(() => {
    if (code) {
      loadLinkData();
    }
  }, [code]);

  const loadLinkData = async () => {
    try {
      setLoading(true);

      const { data: link, error: linkError } = await supabase
        .from('sales_tracking_links')
        .select('*')
        .or(`unique_code.eq.${code},custom_slug.eq.${code}`)
        .maybeSingle();

      if (linkError) {
        console.error('Erreur chargement lien:', linkError);
      }

      if (!link) {
        alert('Lien invalide ou expiré. Veuillez vérifier le lien avec votre commercial.');
        window.location.href = '/';
        return;
      }

      if (link.link_type !== 'commercial') {
        alert('Ce lien n\'est pas un lien de saisie terrain.');
        window.location.href = '/';
        return;
      }

      if (!link.is_active) {
        alert('Ce lien n\'est plus actif. Veuillez contacter votre commercial.');
        window.location.href = '/';
        return;
      }

      setLinkData(link);

      const { data: rep } = await supabase
        .from('sales_representatives')
        .select('id, name, email')
        .eq('id', link.sales_rep_id)
        .single();

      if (rep) {
        setSalesRep(rep);
      }

      loadTodayProspects(link.company_id, link.sales_rep_id);
    } catch (error) {
      console.error('Erreur chargement:', error);
      window.location.href = '/';
    } finally {
      setLoading(false);
    }
  };

  const loadTodayProspects = async (companyId: string, salesRepId: string) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data } = await supabase
        .from('customers')
        .select('*')
        .eq('company_id', companyId)
        .eq('sales_rep', salesRepId)
        .eq('account_status', 'prospect')
        .gte('created_at', today.toISOString())
        .order('created_at', { ascending: false });

      setProspects(data || []);
    } catch (error) {
      console.error('Erreur chargement prospects:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!linkData || !salesRep) return;

    try {
      setSubmitting(true);

      const nameParts = formData.name.split(' ');
      const { data: customer, error: customerError } = await supabase
        .from('customers')
        .insert([{
          company_id: linkData.company_id,
          first_name: nameParts[0],
          last_name: nameParts.slice(1).join(' ') || nameParts[0],
          email: formData.email,
          phone: formData.phone,
          company: formData.company,
          position: formData.position,
          address: formData.address,
          city: formData.city,
          account_status: 'prospect',
          sales_rep: salesRep.id,
          notes: formData.notes
        }])
        .select()
        .single();

      if (customerError) throw customerError;

      await supabase
        .from('crm_interactions')
        .insert([{
          contact_id: null,
          company_id: linkData.company_id,
          interaction_type: 'rencontre',
          subject: 'Prospect saisi en déplacement',
          description: `Prospect: ${formData.name}\nEntreprise: ${formData.company}\nPoste: ${formData.position}\nLieu: ${formData.city}\n\nNotes:\n${formData.notes}`,
          created_by: salesRep.id
        }]);

      await supabase
        .from('sales_tracking_links')
        .update({
          total_conversions: supabase.raw('total_conversions + 1')
        })
        .eq('id', linkData.id);

      setSuccess(true);
      setFormData({
        name: '',
        email: '',
        phone: '',
        company: '',
        position: '',
        address: '',
        city: '',
        notes: ''
      });

      setTimeout(() => {
        setSuccess(false);
        loadTodayProspects(linkData.company_id, salesRep.id);
      }, 2000);
    } catch (error) {
      console.error('Erreur soumission:', error);
      alert('Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-blue-100 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-20 w-20 border-4 border-blue-200 border-t-[#2362B0] mx-auto mb-6"></div>
            <div className="absolute inset-0 rounded-full h-20 w-20 border-4 border-blue-100/40 mx-auto animate-pulse"></div>
          </div>
          <p className="text-slate-700 text-lg font-semibold">Chargement de votre espace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-blue-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header élégant */}
        <div className="mb-8">
          <div className="bg-white/90 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#2362B0] to-blue-600 px-8 py-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-white/20 backdrop-blur-lg rounded-2xl flex items-center justify-center shadow-lg border border-white/30">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">Saisie Terrain</h1>
                    <p className="text-blue-100 flex items-center gap-2">
                      <User className="w-4 h-4" />
                      <span className="font-medium">{salesRep?.name}</span>
                    </p>
                  </div>
                </div>
                <div className="bg-white/20 backdrop-blur-lg rounded-2xl px-8 py-5 border border-white/30 text-center min-w-[140px]">
                  <div className="text-sm text-blue-100 font-medium mb-1">Aujourd'hui</div>
                  <div className="text-5xl font-bold text-white mb-1">{prospects.length}</div>
                  <div className="text-xs text-blue-100 font-medium">prospect{prospects.length > 1 ? 's' : ''}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {success && (
          <div className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl p-5 flex items-center gap-4 shadow-lg animate-[pulse_1s_ease-in-out]">
            <div className="flex-shrink-0 w-12 h-12 bg-green-500 rounded-full flex items-center justify-center shadow-md">
              <CheckCircle className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="text-green-900 font-bold text-lg">Parfait !</div>
              <div className="text-green-700 text-sm">Le prospect a été enregistré avec succès</div>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="bg-white/90 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-blue-50 px-8 py-6 border-b border-slate-200">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#2362B0] to-blue-600 rounded-xl flex items-center justify-center shadow-md">
                    <User className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">Nouveau Prospect</h2>
                    <p className="text-sm text-slate-600 mt-0.5">Remplissez les informations ci-dessous</p>
                  </div>
                </div>
              </div>

              <div className="p-8">

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="group">
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                    <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                      <User className="w-3.5 h-3.5 text-[#2362B0]" />
                    </div>
                    Nom complet
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                    placeholder="Jean Dupont"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <Mail className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Email
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="jean@exemple.com"
                    />
                  </div>
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <Phone className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Téléphone
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="+224 XXX XX XX XX"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <Building2 className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Entreprise
                    </label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="Nom de l'entreprise"
                    />
                  </div>
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <Briefcase className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Poste
                    </label>
                    <input
                      type="text"
                      value={formData.position}
                      onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="Directeur, Gérant..."
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <MapPin className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Ville
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="Conakry"
                    />
                  </div>
                  <div className="group">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                      <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                        <Home className="w-3.5 h-3.5 text-[#2362B0]" />
                      </div>
                      Adresse
                    </label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all text-base placeholder:text-slate-400"
                      placeholder="Quartier, rue..."
                    />
                  </div>
                </div>

                <div className="group">
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2.5">
                    <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center group-focus-within:bg-blue-100 transition-colors">
                      <TrendingUp className="w-3.5 h-3.5 text-[#2362B0]" />
                    </div>
                    Notes / Remarques
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={4}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2362B0]/20 focus:border-[#2362B0] focus:bg-white transition-all resize-none text-base placeholder:text-slate-400"
                    placeholder="Intérêts, besoins identifiés, remarques..."
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-gradient-to-r from-[#2362B0] to-blue-600 text-white rounded-xl hover:from-[#1a4d8a] hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-lg shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-[1.01] active:scale-[0.99]"
                  >
                    {submitting ? (
                      <>
                        <div className="animate-spin rounded-full h-6 w-6 border-2 border-white border-t-transparent"></div>
                        <span>Enregistrement en cours...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>Enregistrer le prospect</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-white/90 backdrop-blur-xl border border-slate-200/60 rounded-3xl shadow-xl overflow-hidden sticky top-8">
              <div className="bg-gradient-to-r from-slate-50 to-blue-50 px-6 py-5 border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#2362B0] to-blue-600 rounded-xl flex items-center justify-center shadow-md">
                    <Clock className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Aujourd'hui</h3>
                    <p className="text-sm text-slate-600">{prospects.length} prospect{prospects.length > 1 ? 's' : ''}</p>
                  </div>
                </div>
              </div>

              <div className="p-6">

              {prospects.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <User className="w-10 h-10 text-blue-300" />
                  </div>
                  <p className="text-slate-500 text-sm font-medium">
                    Aucun prospect saisi aujourd'hui
                  </p>
                  <p className="text-slate-400 text-xs mt-1">
                    Commencez à enregistrer vos contacts
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100">
                  {prospects.map((prospect, index) => (
                    <div
                      key={prospect.id}
                      className="group p-4 bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl border border-slate-200 hover:border-[#2362B0] hover:shadow-md transition-all duration-200"
                    >
                      <div className="flex items-start justify-between mb-2.5">
                        <div className="font-semibold text-slate-900 group-hover:text-[#2362B0] transition-colors">
                          {prospect.first_name} {prospect.last_name}
                        </div>
                        <span className="px-2.5 py-1 bg-gradient-to-r from-[#2362B0] to-blue-600 text-white text-xs font-semibold rounded-lg shadow-sm">
                          #{prospects.length - index}
                        </span>
                      </div>
                      {prospect.company && (
                        <div className="text-sm text-slate-700 flex items-center gap-1.5 mb-1.5">
                          <div className="w-4 h-4 rounded bg-blue-100 flex items-center justify-center">
                            <Briefcase className="w-2.5 h-2.5 text-[#2362B0]" />
                          </div>
                          <span className="truncate">{prospect.company}</span>
                        </div>
                      )}
                      {prospect.phone && (
                        <div className="text-sm text-slate-700 flex items-center gap-1.5 mb-1.5">
                          <div className="w-4 h-4 rounded bg-blue-100 flex items-center justify-center">
                            <Phone className="w-2.5 h-2.5 text-[#2362B0]" />
                          </div>
                          <span>{prospect.phone}</span>
                        </div>
                      )}
                      {prospect.city && (
                        <div className="text-sm text-slate-700 flex items-center gap-1.5">
                          <div className="w-4 h-4 rounded bg-blue-100 flex items-center justify-center">
                            <MapPin className="w-2.5 h-2.5 text-[#2362B0]" />
                          </div>
                          <span>{prospect.city}</span>
                        </div>
                      )}
                      <div className="text-xs text-[#2362B0] font-semibold mt-2.5 pt-2.5 border-t border-slate-200 flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        {new Date(prospect.created_at).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
