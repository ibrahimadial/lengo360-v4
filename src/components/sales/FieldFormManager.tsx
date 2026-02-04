import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  FileText,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Phone,
  Mail,
  MapPin,
  Building2,
  AlertCircle
} from 'lucide-react';

interface FormTemplate {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
}

interface FormSubmission {
  id: string;
  template_name: string;
  prospect_name: string;
  prospect_firstname: string;
  prospect_company: string;
  prospect_phone: string;
  prospect_email: string;
  status: string;
  priority_level: string;
  submitted_by: string;
  sales_rep_id: string;
  form_data: any;
  created_at: string;
}

export default function FieldFormManager() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'submissions' | 'templates'>('submissions');
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      const [templatesRes, submissionsRes] = await Promise.all([
        supabase
          .from('field_form_templates')
          .select('*')
          .eq('company_id', profile.company_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('field_form_submissions')
          .select('*')
          .eq('company_id', profile.company_id)
          .order('created_at', { ascending: false })
      ]);

      if (templatesRes.data) setTemplates(templatesRes.data);
      if (submissionsRes.data) setSubmissions(submissionsRes.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const createDefaultTemplate = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase.rpc('create_default_field_form_template', {
        p_company_id: profile.company_id,
        p_created_by: user?.id
      });

      if (error) throw error;

      alert('Formulaire standard créé avec succès !');
      loadData();
    } catch (error: any) {
      console.error('Erreur:', error);
      alert(`Erreur: ${error.message}`);
    }
  };

  const updateSubmissionStatus = async (submissionId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('field_form_submissions')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', submissionId);

      if (error) throw error;

      loadData();
      alert('Statut mis à jour !');
    } catch (error: any) {
      console.error('Erreur:', error);
      alert(`Erreur: ${error.message}`);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
      new: { label: 'Nouveau', color: 'bg-blue-100 text-blue-800', icon: Clock },
      contacted: { label: 'Contacté', color: 'bg-yellow-100 text-yellow-800', icon: Phone },
      qualified: { label: 'Qualifié', color: 'bg-purple-100 text-purple-800', icon: CheckCircle },
      converted: { label: 'Converti', color: 'bg-green-100 text-green-800', icon: CheckCircle },
      rejected: { label: 'Rejeté', color: 'bg-red-100 text-red-800', icon: XCircle }
    };

    const config = statusConfig[status] || statusConfig.new;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
        <Icon className="h-3 w-3" />
        {config.label}
      </span>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const priorityColors: Record<string, string> = {
      'Urgent': 'bg-red-100 text-red-800',
      'Important': 'bg-orange-100 text-orange-800',
      'À moyen terme': 'bg-blue-100 text-blue-800',
      'Simple curiosité': 'bg-gray-100 text-gray-800'
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${priorityColors[priority] || 'bg-gray-100 text-gray-800'}`}>
        {priority}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Formulaires de Prospection Terrain</h2>
        <div className="flex gap-2">
          {templates.length === 0 && (
            <button
              onClick={createDefaultTemplate}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Créer Formulaire Standard
            </button>
          )}
        </div>
      </div>

      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('submissions')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'submissions'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Fiches Prospects ({submissions.length})
            </div>
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'templates'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Modèles ({templates.length})
            </div>
          </button>
        </nav>
      </div>

      {activeTab === 'submissions' && (
        <div className="space-y-4">
          {submissions.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">Aucune fiche prospect pour le moment</p>
              <p className="text-sm text-gray-400 mt-2">
                Les commerciaux peuvent remplir des formulaires via l'application mobile
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {submissions.map((submission) => (
                <div
                  key={submission.id}
                  className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {submission.prospect_firstname} {submission.prospect_name}
                        </h3>
                        {getStatusBadge(submission.status)}
                        {submission.priority_level && getPriorityBadge(submission.priority_level)}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        {submission.prospect_company && (
                          <span className="flex items-center gap-1">
                            <Building2 className="h-4 w-4" />
                            {submission.prospect_company}
                          </span>
                        )}
                        {submission.prospect_phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-4 w-4" />
                            {submission.prospect_phone}
                          </span>
                        )}
                        {submission.prospect_email && (
                          <span className="flex items-center gap-1">
                            <Mail className="h-4 w-4" />
                            {submission.prospect_email}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedSubmission(submission)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <div className="text-sm text-gray-500">
                      {new Date(submission.created_at).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={submission.status}
                        onChange={(e) => updateSubmissionStatus(submission.id, e.target.value)}
                        className="text-sm border border-gray-300 rounded px-3 py-1"
                      >
                        <option value="new">Nouveau</option>
                        <option value="contacted">Contacté</option>
                        <option value="qualified">Qualifié</option>
                        <option value="converted">Converti</option>
                        <option value="rejected">Rejeté</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="space-y-4">
          {templates.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">Aucun modèle de formulaire</p>
              <button
                onClick={createDefaultTemplate}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Créer le formulaire standard
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className="bg-white border border-gray-200 rounded-lg p-6"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {template.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-4">
                        {template.description}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          template.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {template.is_active ? 'Actif' : 'Inactif'}
                        </span>
                        <span className="text-xs text-gray-500">
                          Créé le {new Date(template.created_at).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedSubmission && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">
                Détails du Prospect
              </h3>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="h-6 w-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Nom complet</label>
                  <p className="text-gray-900">
                    {selectedSubmission.prospect_firstname} {selectedSubmission.prospect_name}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Entreprise</label>
                  <p className="text-gray-900">{selectedSubmission.prospect_company || '-'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Téléphone</label>
                  <p className="text-gray-900">{selectedSubmission.prospect_phone || '-'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Email</label>
                  <p className="text-gray-900">{selectedSubmission.prospect_email || '-'}</p>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <h4 className="font-semibold text-gray-900 mb-4">Données complètes du formulaire</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                    {JSON.stringify(selectedSubmission.form_data, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
