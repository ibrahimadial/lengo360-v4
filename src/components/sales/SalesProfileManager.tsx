import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, MapPin, Award, Briefcase, Linkedin, MessageSquare, Save, Camera } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface SalesRepProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  phone_country_code: string;
  whatsapp: string;
  avatar_url: string;
  bio: string;
  territory: string;
  specialties: string[];
  default_commission_rate: number;
  linkedin_url: string;
  signature: string;
  employee_id: string;
}

export default function SalesProfileManager() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<SalesRepProfile | null>(null);
  const [specialtyInput, setSpecialtyInput] = useState('');

  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    try {
      setLoading(true);

      // Récupérer le profil du commercial via son employee_id
      const { data: employee, error: empError } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (empError) {
        console.error('Erreur employee:', empError);
        setLoading(false);
        return;
      }

      if (!employee) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('sales_representatives')
        .select('*')
        .eq('employee_id', employee.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Erreur chargement profil:', error);
      }

      if (data) {
        setProfile(data);
      }
    } catch (error) {
      console.error('Erreur chargement profil:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!profile) return;

    try {
      setSaving(true);

      const { error } = await supabase
        .from('sales_representatives')
        .update({
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          phone_country_code: profile.phone_country_code,
          whatsapp: profile.whatsapp,
          avatar_url: profile.avatar_url,
          bio: profile.bio,
          territory: profile.territory,
          specialties: profile.specialties,
          default_commission_rate: profile.default_commission_rate,
          linkedin_url: profile.linkedin_url,
          signature: profile.signature,
        })
        .eq('id', profile.id);

      if (error) throw error;

      alert('Profil mis à jour avec succès!');
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const addSpecialty = () => {
    if (specialtyInput.trim() && profile) {
      setProfile({
        ...profile,
        specialties: [...(profile.specialties || []), specialtyInput.trim()]
      });
      setSpecialtyInput('');
    }
  };

  const removeSpecialty = (index: number) => {
    if (profile) {
      setProfile({
        ...profile,
        specialties: profile.specialties.filter((_, i) => i !== index)
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Vous n'êtes pas enregistré comme commercial.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-md">
        <div className="p-6 border-b">
          <h2 className="text-2xl font-bold text-gray-900">Mon Profil Commercial</h2>
          <p className="text-gray-600 mt-1">Gérez vos informations professionnelles</p>
        </div>

        <div className="p-6 space-y-6">
          {/* Photo de profil */}
          <div className="flex items-center space-x-4">
            <div className="relative">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Avatar"
                  className="w-24 h-24 rounded-full object-cover"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center">
                  <User className="w-12 h-12 text-gray-400" />
                </div>
              )}
              <button className="absolute bottom-0 right-0 bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700">
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                URL de l'avatar
              </label>
              <input
                type="text"
                value={profile.avatar_url || ''}
                onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="https://..."
              />
            </div>
          </div>

          {/* Informations de base */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <User className="w-4 h-4 inline mr-1" />
                Nom complet
              </label>
              <input
                type="text"
                value={profile.name || ''}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Mail className="w-4 h-4 inline mr-1" />
                Email
              </label>
              <input
                type="email"
                value={profile.email || ''}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Phone className="w-4 h-4 inline mr-1" />
                Téléphone
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={profile.phone_country_code || '+224'}
                  onChange={(e) => setProfile({ ...profile, phone_country_code: e.target.value })}
                  className="w-20 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="+224"
                />
                <input
                  type="text"
                  value={profile.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <MessageSquare className="w-4 h-4 inline mr-1" />
                WhatsApp
              </label>
              <input
                type="text"
                value={profile.whatsapp || ''}
                onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="+224XXXXXXXXX"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <MapPin className="w-4 h-4 inline mr-1" />
                Territoire
              </label>
              <input
                type="text"
                value={profile.territory || ''}
                onChange={(e) => setProfile({ ...profile, territory: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: Conakry, Kindia"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Award className="w-4 h-4 inline mr-1" />
                Taux de commission (%)
              </label>
              <input
                type="number"
                value={profile.default_commission_rate || 10}
                onChange={(e) => setProfile({ ...profile, default_commission_rate: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                min="0"
                max="100"
                step="0.1"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Linkedin className="w-4 h-4 inline mr-1" />
                LinkedIn
              </label>
              <input
                type="text"
                value={profile.linkedin_url || ''}
                onChange={(e) => setProfile({ ...profile, linkedin_url: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="https://linkedin.com/in/..."
              />
            </div>
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Briefcase className="w-4 h-4 inline mr-1" />
              Biographie
            </label>
            <textarea
              value={profile.bio || ''}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              rows={4}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Présentez-vous et vos domaines d'expertise..."
            />
          </div>

          {/* Spécialités */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Spécialités
            </label>
            <div className="flex space-x-2 mb-2">
              <input
                type="text"
                value={specialtyInput}
                onChange={(e) => setSpecialtyInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addSpecialty()}
                className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: Produits technologiques"
              />
              <button
                onClick={addSpecialty}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Ajouter
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {profile.specialties?.map((specialty, index) => (
                <span
                  key={index}
                  className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center space-x-1"
                >
                  <span>{specialty}</span>
                  <button
                    onClick={() => removeSpecialty(index)}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Signature email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Signature email
            </label>
            <textarea
              value={profile.signature || ''}
              onChange={(e) => setProfile({ ...profile, signature: e.target.value })}
              rows={6}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              placeholder="Cordialement,&#10;[Votre nom]&#10;Commercial&#10;[Entreprise]&#10;Tél: [Téléphone]"
            />
          </div>

          {/* Bouton sauvegarder */}
          <div className="flex justify-end pt-4 border-t">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              <span>{saving ? 'Sauvegarde...' : 'Sauvegarder'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}