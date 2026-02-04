import { useState, useEffect } from 'react';
import {
  X, Building2, User, Mail, Phone, MapPin, ChevronLeft, ChevronRight,
  Store, TrendingUp, Users, CreditCard, MessageSquare, UserCheck,
  Calendar, FileText, Star, ThermometerSun, Zap, CheckCircle2
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface ProspectFormProps {
  prospect: any;
  onClose: () => void;
  onSave: () => void;
}

const ACTIVITY_TYPES = [
  'Commerce',
  'Service',
  'Restaurant / Bar',
  'Pharmacie',
  'Boutique en ligne',
  'Autre'
];

const PAYMENT_MODES = [
  'Cash',
  'Mobile Money',
  'Carte bancaire',
  'Mixte',
  'Aucun système clair'
];

const OBSERVED_PROBLEMS = [
  'Perte de temps',
  'Erreurs de calcul',
  'Manque de traçabilité',
  'Clients demandent d\'autres moyens de paiement',
  'Aucun problème exprimé'
];

const REACTIONS = [
  'Très intéressé',
  'Intéressé',
  'Neutre',
  'Peu intéressé',
  'Refus clair'
];

const NEXT_ACTIONS = [
  'Rappel',
  'Démonstration',
  'Envoi d\'offre',
  'Abandon'
];

export default function ProspectForm({ prospect, onClose, onSave }: ProspectFormProps) {
  const { user } = useAuth();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [salesReps, setSalesReps] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    // Section 1: Identification
    name: '',
    company_name: '',
    phone: '',
    phone_country_code: '+224',
    address: '',
    city: '',

    // Section 2: Profil de l'activité
    activity_type: '',
    activity_type_other: '',
    activity_level: '',
    customer_flow: '',

    // Section 3: Système actuel
    current_payment_mode: '',
    observed_problems: [] as string[],

    // Section 4: Intérêt du prospect
    presentation_reaction: '',
    prospect_key_phrase: '',

    // Section 5: Capacité & décision
    decision_maker_present: true,
    decision_maker_name: '',
    decision_maker_function: '',
    decision_maker_contact: '',
    payment_capacity: '',

    // Section 6: Prochaine action
    next_action: '',
    follow_up_date: '',
    follow_up_responsible: '',

    // Section 7: Commentaire libre
    agent_comment: '',

    // Section 8: Scoring
    interest_score: 3,
    urgency_score: 3,
    capacity_score: 3,

    // Données par défaut
    type: 'company',
    third_party_nature: 'prospect',
    status: 'prospect',
    country: 'Guinée',
    email: ''
  });

  useEffect(() => {
    fetchSalesReps();
    if (prospect) {
      setFormData({
        name: prospect.name || '',
        company_name: prospect.company_name || '',
        phone: prospect.phone || '',
        phone_country_code: prospect.phone_country_code || '+224',
        address: prospect.address || '',
        city: prospect.city || '',
        activity_type: prospect.activity_type || '',
        activity_type_other: '',
        activity_level: prospect.activity_level || '',
        customer_flow: prospect.customer_flow || '',
        current_payment_mode: prospect.current_payment_mode || '',
        observed_problems: prospect.observed_problems || [],
        presentation_reaction: prospect.presentation_reaction || '',
        prospect_key_phrase: prospect.prospect_key_phrase || '',
        decision_maker_present: prospect.decision_maker_present ?? true,
        decision_maker_name: prospect.decision_maker_name || '',
        decision_maker_function: prospect.decision_maker_function || '',
        decision_maker_contact: prospect.decision_maker_contact || '',
        payment_capacity: prospect.payment_capacity || '',
        next_action: prospect.next_action || '',
        follow_up_date: prospect.follow_up_date || '',
        follow_up_responsible: prospect.follow_up_responsible || '',
        agent_comment: prospect.agent_comment || '',
        interest_score: prospect.interest_score || 3,
        urgency_score: prospect.urgency_score || 3,
        capacity_score: prospect.capacity_score || 3,
        type: prospect.type || 'company',
        third_party_nature: 'prospect',
        status: 'prospect',
        country: prospect.country || 'Guinée',
        email: prospect.email || ''
      });
    }
  }, [prospect]);

  const fetchSalesReps = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (!profile?.company_id) return;

      const { data } = await supabase
        .from('sales_representatives')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('active', true)
        .order('name');

      if (data) setSalesReps(data);
    } catch (error) {
      console.error('Error fetching sales reps:', error);
    }
  };

  const calculateScore = () => {
    const total = formData.interest_score + formData.urgency_score + formData.capacity_score;
    let temperature = 'Froid';
    if (total >= 11) temperature = 'Chaud';
    else if (total >= 7) temperature = 'Tiède';
    return { total, temperature };
  };

  const toggleProblem = (problem: string) => {
    setFormData(prev => ({
      ...prev,
      observed_problems: prev.observed_problems.includes(problem)
        ? prev.observed_problems.filter(p => p !== problem)
        : [...prev.observed_problems, problem]
    }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (!profileData?.company_id) {
        throw new Error('Company ID not found');
      }

      const { total, temperature } = calculateScore();

      const prospectData = {
        ...formData,
        company_id: profileData.company_id,
        activity_type: formData.activity_type === 'Autre' ? formData.activity_type_other : formData.activity_type,
        total_score: total,
        lead_temperature: temperature,
        email: formData.email || `prospect_${Date.now()}@temporaire.com`
      };

      if (prospect) {
        const { error: updateError } = await supabase
          .from('customers')
          .update(prospectData)
          .eq('id', prospect.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('customers')
          .insert([prospectData]);

        if (insertError) throw insertError;
      }

      await onSave();
    } catch (err: any) {
      setError(err.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  const nextSlide = () => {
    if (currentSlide < 7) setCurrentSlide(currentSlide + 1);
  };

  const prevSlide = () => {
    if (currentSlide > 0) setCurrentSlide(currentSlide - 1);
  };

  const renderStars = (value: number, onChange: (val: number) => void) => (
    <div className="flex gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="transition-all duration-200 hover:scale-110"
        >
          <Star
            size={32}
            className={star <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}
          />
        </button>
      ))}
    </div>
  );

  const slides = [
    // Slide 1: Identification
    {
      title: 'Identification du prospect',
      icon: User,
      color: 'text-blue-600',
      content: (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Nom du prospect *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Ex: Jean Dupont"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Nom de l'activité / enseigne *
            </label>
            <input
              type="text"
              required
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Ex: Boutique Madina"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <Phone className="inline mr-1" size={16} />
              Téléphone (WhatsApp) *
            </label>
            <input
              type="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="+224 6 00 00 00 00"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <MapPin className="inline mr-1" size={16} />
              Localisation (quartier / ville) *
            </label>
            <input
              type="text"
              required
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Ex: Madina, Conakry"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Adresse complète
            </label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Rue, numéro"
            />
          </div>
        </div>
      )
    },

    // Slide 2: Profil de l'activité
    {
      title: 'Profil de l\'activité',
      icon: Store,
      color: 'text-green-600',
      content: (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Type d'activité *
            </label>
            <div className="grid grid-cols-2 gap-3">
              {ACTIVITY_TYPES.map((type) => (
                <label
                  key={type}
                  className={`flex items-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.activity_type === type
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="activity_type"
                    value={type}
                    checked={formData.activity_type === type}
                    onChange={(e) => setFormData({ ...formData, activity_type: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{type}</span>
                </label>
              ))}
            </div>
            {formData.activity_type === 'Autre' && (
              <input
                type="text"
                value={formData.activity_type_other}
                onChange={(e) => setFormData({ ...formData, activity_type_other: e.target.value })}
                className="mt-3 w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="Précisez le type d'activité"
              />
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Niveau d'activité estimé
            </label>
            <div className="grid grid-cols-3 gap-3">
              {['Faible', 'Moyen', 'Élevé'].map((level) => (
                <label
                  key={level}
                  className={`flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.activity_level === level
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="activity_level"
                    value={level}
                    checked={formData.activity_level === level}
                    onChange={(e) => setFormData({ ...formData, activity_level: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{level}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              <Users className="inline mr-1" size={16} />
              Flux clients observé
            </label>
            <div className="grid grid-cols-3 gap-3">
              {['Faible', 'Moyen', 'Élevé'].map((flow) => (
                <label
                  key={flow}
                  className={`flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.customer_flow === flow
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="customer_flow"
                    value={flow}
                    checked={formData.customer_flow === flow}
                    onChange={(e) => setFormData({ ...formData, customer_flow: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{flow}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )
    },

    // Slide 3: Système actuel
    {
      title: 'Système actuel',
      icon: CreditCard,
      color: 'text-purple-600',
      content: (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Mode d'encaissement principal
            </label>
            <div className="grid grid-cols-2 gap-3">
              {PAYMENT_MODES.map((mode) => (
                <label
                  key={mode}
                  className={`flex items-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.current_payment_mode === mode
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_mode"
                    value={mode}
                    checked={formData.current_payment_mode === mode}
                    onChange={(e) => setFormData({ ...formData, current_payment_mode: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{mode}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Problèmes visibles ou déclarés (plusieurs choix possibles)
            </label>
            <div className="space-y-2">
              {OBSERVED_PROBLEMS.map((problem) => (
                <label
                  key={problem}
                  className={`flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.observed_problems.includes(problem)
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.observed_problems.includes(problem)}
                    onChange={() => toggleProblem(problem)}
                    className="w-5 h-5 text-primary rounded"
                  />
                  <span className="text-sm font-medium">{problem}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )
    },

    // Slide 4: Intérêt du prospect
    {
      title: 'Intérêt du prospect',
      icon: MessageSquare,
      color: 'text-orange-600',
      content: (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Réaction à la présentation
            </label>
            <div className="space-y-2">
              {REACTIONS.map((reaction) => (
                <label
                  key={reaction}
                  className={`flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.presentation_reaction === reaction
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="reaction"
                    value={reaction}
                    checked={formData.presentation_reaction === reaction}
                    onChange={(e) => setFormData({ ...formData, presentation_reaction: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{reaction}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Mot clé du prospect (phrase exacte)
            </label>
            <p className="text-xs text-gray-500 mb-3">
              Ex: "Si ça m'évite les erreurs", "Les clients demandent la carte"
            </p>
            <textarea
              value={formData.prospect_key_phrase}
              onChange={(e) => setFormData({ ...formData, prospect_key_phrase: e.target.value })}
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              placeholder="Notez la phrase exacte du prospect..."
            />
          </div>
        </div>
      )
    },

    // Slide 5: Capacité & décision
    {
      title: 'Capacité & décision',
      icon: UserCheck,
      color: 'text-indigo-600',
      content: (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Décideur présent ?
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                  formData.decision_maker_present
                    ? 'border-primary bg-primary/5'
                    : 'border-gray-200 hover:border-primary/50'
                }`}
              >
                <input
                  type="radio"
                  name="decision_maker"
                  checked={formData.decision_maker_present}
                  onChange={() => setFormData({ ...formData, decision_maker_present: true })}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-sm font-medium">Oui</span>
              </label>
              <label
                className={`flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                  !formData.decision_maker_present
                    ? 'border-primary bg-primary/5'
                    : 'border-gray-200 hover:border-primary/50'
                }`}
              >
                <input
                  type="radio"
                  name="decision_maker"
                  checked={!formData.decision_maker_present}
                  onChange={() => setFormData({ ...formData, decision_maker_present: false })}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-sm font-medium">Non</span>
              </label>
            </div>
          </div>

          {!formData.decision_maker_present && (
            <div className="space-y-4 p-4 bg-gray-50 rounded-xl">
              <p className="text-sm font-semibold text-gray-700">Décideur à contacter :</p>
              <input
                type="text"
                value={formData.decision_maker_name}
                onChange={(e) => setFormData({ ...formData, decision_maker_name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="Nom du décideur"
              />
              <input
                type="text"
                value={formData.decision_maker_function}
                onChange={(e) => setFormData({ ...formData, decision_maker_function: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="Fonction"
              />
              <input
                type="tel"
                value={formData.decision_maker_contact}
                onChange={(e) => setFormData({ ...formData, decision_maker_contact: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="Contact"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Capacité de paiement estimée
            </label>
            <div className="grid grid-cols-3 gap-3">
              {['Faible', 'Moyenne', 'Bonne'].map((capacity) => (
                <label
                  key={capacity}
                  className={`flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.payment_capacity === capacity
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="capacity"
                    value={capacity}
                    checked={formData.payment_capacity === capacity}
                    onChange={(e) => setFormData({ ...formData, payment_capacity: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{capacity}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )
    },

    // Slide 6: Prochaine action
    {
      title: 'Prochaine action',
      icon: Calendar,
      color: 'text-pink-600',
      content: (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Action prévue
            </label>
            <div className="grid grid-cols-2 gap-3">
              {NEXT_ACTIONS.map((action) => (
                <label
                  key={action}
                  className={`flex items-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.next_action === action
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="next_action"
                    value={action}
                    checked={formData.next_action === action}
                    onChange={(e) => setFormData({ ...formData, next_action: e.target.value })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-sm font-medium">{action}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Date de suivi
            </label>
            <input
              type="date"
              value={formData.follow_up_date}
              onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Responsable du suivi
            </label>
            <select
              value={formData.follow_up_responsible}
              onChange={(e) => setFormData({ ...formData, follow_up_responsible: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">Sélectionner un commercial</option>
              {salesReps.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )
    },

    // Slide 7: Commentaire libre
    {
      title: 'Commentaire libre de l\'agent',
      icon: FileText,
      color: 'text-teal-600',
      content: (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Informations terrain, signaux faibles, opportunités cachées...
          </p>
          <textarea
            value={formData.agent_comment}
            onChange={(e) => setFormData({ ...formData, agent_comment: e.target.value })}
            rows={12}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
            placeholder="Notez toutes les observations importantes : ambiance du magasin, projets d'expansion, besoins spécifiques, objections, concurrents évoqués, etc."
          />
        </div>
      )
    },

    // Slide 8: Scoring
    {
      title: 'Scoring rapide',
      icon: Star,
      color: 'text-yellow-600',
      content: (
        <div className="space-y-8">
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-700 mb-6">
              Évaluez le potentiel de ce prospect
            </p>
          </div>

          <div className="space-y-6">
            <div className="p-4 bg-blue-50 rounded-xl">
              <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <ThermometerSun size={20} className="text-blue-600" />
                Intérêt
              </label>
              <div className="flex justify-center">
                {renderStars(formData.interest_score, (val) => setFormData({ ...formData, interest_score: val }))}
              </div>
            </div>

            <div className="p-4 bg-orange-50 rounded-xl">
              <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Zap size={20} className="text-orange-600" />
                Urgence
              </label>
              <div className="flex justify-center">
                {renderStars(formData.urgency_score, (val) => setFormData({ ...formData, urgency_score: val }))}
              </div>
            </div>

            <div className="p-4 bg-green-50 rounded-xl">
              <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <CheckCircle2 size={20} className="text-green-600" />
                Capacité
              </label>
              <div className="flex justify-center">
                {renderStars(formData.capacity_score, (val) => setFormData({ ...formData, capacity_score: val }))}
              </div>
            </div>
          </div>

          <div className="mt-8 p-6 bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border-2 border-primary/20">
            <div className="text-center">
              <p className="text-sm font-semibold text-gray-600 mb-2">Score total</p>
              <p className="text-5xl font-bold text-primary mb-4">
                {calculateScore().total}/15
              </p>
              <div className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-white font-bold text-lg ${
                calculateScore().temperature === 'Chaud' ? 'bg-red-500' :
                calculateScore().temperature === 'Tiède' ? 'bg-orange-500' :
                'bg-blue-500'
              }`}>
                {calculateScore().temperature === 'Chaud' && '🔥'}
                {calculateScore().temperature === 'Tiède' && '⚡'}
                {calculateScore().temperature === 'Froid' && '❄️'}
                <span>Lead {calculateScore().temperature}</span>
              </div>
            </div>
          </div>
        </div>
      )
    }
  ];

  const currentSlideData = slides[currentSlide];
  const Icon = currentSlideData.icon;

  return (
    <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-primary/5 to-primary/10">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl bg-white shadow-sm ${currentSlideData.color}`}>
            <Icon size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-dark">
              {prospect ? 'Modifier le Prospect' : 'Nouveau Prospect'}
            </h2>
            <p className="text-sm text-gray-600">Étape {currentSlide + 1} sur 8</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-white/80 rounded-lg transition-colors"
        >
          <X size={24} className="text-gray-600" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-gray-100">
        <div
          className="h-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-300"
          style={{ width: `${((currentSlide + 1) / 8) * 100}%` }}
        />
      </div>

      {/* Slide indicators */}
      <div className="flex justify-center gap-2 p-4 bg-gray-50">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`h-2 rounded-full transition-all duration-300 ${
              index === currentSlide
                ? 'w-8 bg-primary'
                : index < currentSlide
                ? 'w-2 bg-green-500'
                : 'w-2 bg-gray-300'
            }`}
          />
        ))}
      </div>

      {/* Content */}
      <div className="p-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="mb-6">
          <h3 className={`text-xl font-bold ${currentSlideData.color} mb-6`}>
            {currentSlideData.title}
          </h3>
          <div className="min-h-[400px]">
            {currentSlideData.content}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex gap-4 p-6 border-t border-gray-200 bg-gray-50">
        <button
          type="button"
          onClick={prevSlide}
          disabled={currentSlide === 0}
          className="flex items-center gap-2 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-100 transition-colors font-semibold disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={20} />
          Précédent
        </button>

        <div className="flex-1" />

        {currentSlide < 7 ? (
          <button
            type="button"
            onClick={nextSlide}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors font-semibold"
          >
            Suivant
            <ChevronRight size={20} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-green-600 to-green-500 text-white rounded-xl hover:from-green-700 hover:to-green-600 transition-all font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Enregistrement...' : 'Enregistrer le prospect'}
            <CheckCircle2 size={20} />
          </button>
        )}
      </div>
    </div>
  );
}
