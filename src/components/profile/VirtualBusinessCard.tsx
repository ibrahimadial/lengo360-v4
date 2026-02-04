import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Download, QrCode, Mail, Phone, Globe, Briefcase } from 'lucide-react';

interface BusinessCardData {
  full_name: string;
  job_title: string;
  company_name: string;
  email: string;
  phone: string;
  website: string;
}

export default function VirtualBusinessCard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [cardData, setCardData] = useState<BusinessCardData | null>(null);

  useEffect(() => {
    loadCardData();
  }, [user]);

  const loadCardData = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name, job_title, company_id, phone')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data: company } = await supabase
        .from('companies')
        .select('name, website, phone, email')
        .eq('id', profile.company_id)
        .single();

      setCardData({
        full_name: `${profile.first_name} ${profile.last_name}`,
        job_title: profile.job_title || 'Employé',
        company_name: company?.name || '',
        email: user.email || company?.email || '',
        phone: profile.phone || company?.phone || '',
        website: company?.website || ''
      });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!cardData) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <p className="text-gray-500">Impossible de charger les données de la carte de visite</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Ma Carte de Visite Virtuelle</h2>
        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <Download size={20} />
          Télécharger
        </button>
      </div>

      <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl shadow-lg p-8 text-white">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold mb-2">{cardData.full_name}</h3>
            <p className="text-blue-200 mb-1">{cardData.job_title}</p>
            <p className="text-blue-100 text-sm">{cardData.company_name}</p>
          </div>
          <div className="w-24 h-24 bg-white rounded-lg flex items-center justify-center">
            <QrCode className="text-blue-600" size={64} />
          </div>
        </div>

        <div className="space-y-3 border-t border-blue-400 pt-6">
          {cardData.email && (
            <div className="flex items-center gap-3">
              <Mail size={18} className="text-blue-200" />
              <span className="text-sm">{cardData.email}</span>
            </div>
          )}
          {cardData.phone && (
            <div className="flex items-center gap-3">
              <Phone size={18} className="text-blue-200" />
              <span className="text-sm">{cardData.phone}</span>
            </div>
          )}
          {cardData.website && (
            <div className="flex items-center gap-3">
              <Globe size={18} className="text-blue-200" />
              <span className="text-sm">{cardData.website}</span>
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          Votre carte de visite virtuelle peut être partagée via QR code ou téléchargée au format digital.
        </p>
      </div>
    </div>
  );
}
