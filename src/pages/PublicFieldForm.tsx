import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { FileText, CheckCircle, AlertCircle, Send, ArrowLeft } from 'lucide-react';

interface FormTemplate {
  id: string;
  name: string;
  description: string;
  company_id: string;
}

interface FormField {
  id: string;
  section_name: string;
  field_name: string;
  field_type: string;
  field_label: string;
  options: string[] | null;
  is_required: boolean;
  order_index: number;
}

interface SalesLink {
  id: string;
  sales_rep_id: string;
  company_id: string;
}

export default function PublicFieldForm() {
  const linkId = window.location.pathname.split('/field-form/')[1];
  const [template, setTemplate] = useState<FormTemplate | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [salesLink, setSalesLink] = useState<SalesLink | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadFormFromLink();
  }, [linkId]);

  const loadFormFromLink = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!linkId) {
        setError('Lien invalide');
        return;
      }

      const { data: linkData, error: linkError } = await supabase
        .from('sales_tracking_links')
        .select('id, sales_rep_id, company_id')
        .eq('id', linkId)
        .eq('is_active', true)
        .eq('link_type', 'commercial')
        .single();

      if (linkError || !linkData) {
        setError('Lien invalide ou expiré');
        return;
      }

      setSalesLink(linkData);

      const { data: templateData, error: templateError } = await supabase
        .from('field_form_templates')
        .select('*')
        .eq('company_id', linkData.company_id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (templateError || !templateData) {
        setError('Aucun formulaire disponible');
        return;
      }

      setTemplate(templateData);

      const { data: fieldsData, error: fieldsError } = await supabase
        .from('field_form_fields')
        .select('*')
        .eq('template_id', templateData.id)
        .order('order_index', { ascending: true });

      if (fieldsError) {
        setError('Erreur lors du chargement du formulaire');
        return;
      }

      setFields(fieldsData || []);

      await supabase
        .from('sales_tracking_links')
        .update({
          views_count: supabase.raw('views_count + 1')
        })
        .eq('id', linkId);

    } catch (error: any) {
      console.error('Erreur:', error);
      setError('Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (fieldName: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };

  const handleCheckboxChange = (fieldName: string, option: string, checked: boolean) => {
    const currentValues = formData[fieldName] || [];
    const newValues = checked
      ? [...currentValues, option]
      : currentValues.filter((v: string) => v !== option);

    handleInputChange(fieldName, newValues);
  };

  const validateForm = () => {
    for (const field of fields) {
      if (field.is_required && !formData[field.field_name]) {
        alert(`Le champ "${field.field_label}" est obligatoire`);
        return false;
      }
    }
    return true;
  };

  const submitForm = async () => {
    if (!validateForm()) return;
    if (!template || !salesLink) return;

    try {
      setSubmitting(true);

      const submission = {
        company_id: salesLink.company_id,
        template_id: template.id,
        template_name: template.name,
        submitted_by: null,
        sales_rep_id: salesLink.sales_rep_id,

        prospect_name: formData.nom || null,
        prospect_firstname: formData.prenom || null,
        prospect_role: formData.fonction || null,
        prospect_company: formData.entreprise || null,
        prospect_phone: formData.telephone || null,
        prospect_whatsapp: formData.telephone || null,
        prospect_email: formData.email || null,
        prospect_city: formData.ville || null,
        prospect_country: formData.pays || null,

        business_type: Array.isArray(formData.type_activite) ? formData.type_activite.join(', ') : formData.type_activite,
        business_sector: Array.isArray(formData.secteur) ? formData.secteur.join(', ') : formData.secteur,
        business_size: formData.taille || null,

        main_challenge: Array.isArray(formData.defi_principal) ? formData.defi_principal.join(', ') : formData.defi_principal,
        current_solution: Array.isArray(formData.gestion_actuelle) ? formData.gestion_actuelle.join(', ') : formData.gestion_actuelle,
        pain_points: formData.problemes || null,

        priority_level: formData.priorite || null,
        has_budget: formData.budget || null,
        decision_maker: formData.decideur || null,

        how_heard: formData.comment_entendu || null,
        desired_action: Array.isArray(formData.souhait) ? formData.souhait.join(', ') : formData.souhait,
        availability_date: formData.disponibilite_jour || null,
        availability_time: formData.disponibilite_heure || null,

        form_data: formData,
        status: 'new'
      };

      const { error } = await supabase
        .from('field_form_submissions')
        .insert([submission]);

      if (error) throw error;

      await supabase
        .from('sales_tracking_links')
        .update({
          conversions_count: supabase.raw('conversions_count + 1')
        })
        .eq('id', linkId);

      setSuccess(true);
      setFormData({});
    } catch (error: any) {
      console.error('Erreur:', error);
      alert(`Erreur lors de l'enregistrement: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field: FormField) => {
    const value = formData[field.field_name] || '';

    switch (field.field_type) {
      case 'text':
      case 'email':
      case 'phone':
        return (
          <input
            type={field.field_type}
            value={value}
            onChange={(e) => handleInputChange(field.field_name, e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          />
        );

      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => handleInputChange(field.field_name, e.target.value)}
            rows={4}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          />
        );

      case 'date':
      case 'datetime':
        return (
          <input
            type={field.field_type === 'datetime' ? 'datetime-local' : 'date'}
            value={value}
            onChange={(e) => handleInputChange(field.field_name, e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          />
        );

      case 'radio':
        return (
          <div className="space-y-3">
            {field.options?.map((option) => (
              <label key={option} className="flex items-center gap-3 cursor-pointer p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                <input
                  type="radio"
                  name={field.field_name}
                  value={option}
                  checked={value === option}
                  onChange={(e) => handleInputChange(field.field_name, e.target.value)}
                  className="text-blue-600 focus:ring-blue-500"
                  required={field.is_required}
                />
                <span className="text-gray-700">{option}</span>
              </label>
            ))}
          </div>
        );

      case 'checkbox':
        return (
          <div className="space-y-3">
            {field.options?.map((option) => (
              <label key={option} className="flex items-center gap-3 cursor-pointer p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={(value || []).includes(option)}
                  onChange={(e) => handleCheckboxChange(field.field_name, option, e.target.checked)}
                  className="text-blue-600 focus:ring-blue-500 rounded"
                />
                <span className="text-gray-700">{option}</span>
              </label>
            ))}
          </div>
        );

      case 'select':
        return (
          <select
            value={value}
            onChange={(e) => handleInputChange(field.field_name, e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          >
            <option value="">Sélectionner...</option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      default:
        return null;
    }
  };

  const groupedFields = fields.reduce((acc, field) => {
    if (!acc[field.section_name]) {
      acc[field.section_name] = [];
    }
    acc[field.section_name].push(field);
    return acc;
  }, {} as Record<string, FormField[]>);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement du formulaire...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8 text-center">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Erreur</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => window.location.href = '/'}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8 text-center">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Merci !</h2>
          <p className="text-gray-600 mb-6">
            Votre demande a été enregistrée avec succès. Notre équipe commerciale vous contactera très prochainement.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-8 text-white">
            <div className="flex items-center gap-4 mb-3">
              <FileText className="h-10 w-10" />
              <div>
                <h1 className="text-3xl font-bold">{template?.name}</h1>
                <p className="text-blue-100 mt-1">{template?.description}</p>
              </div>
            </div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); submitForm(); }} className="p-6 space-y-8">
            {Object.entries(groupedFields).map(([sectionName, sectionFields]) => (
              <div key={sectionName} className="space-y-6">
                <div className="bg-gray-50 px-4 py-3 rounded-lg border-l-4 border-blue-500">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {sectionName}
                  </h3>
                </div>
                <div className="grid gap-6">
                  {sectionFields.map((field) => (
                    <div key={field.id}>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {field.field_label}
                        {field.is_required && <span className="text-red-500 ml-1">*</span>}
                      </label>
                      {renderField(field)}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="flex justify-end gap-3 pt-6 border-t">
              <button
                type="button"
                onClick={() => {
                  if (confirm('Voulez-vous vraiment réinitialiser le formulaire ?')) {
                    setFormData({});
                  }
                }}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Réinitialiser
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50 font-medium"
              >
                {submitting ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Send className="h-5 w-5" />
                    Envoyer ma demande
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-6 text-center text-sm text-gray-600">
          <p>Vos informations sont sécurisées et ne seront utilisées que pour vous contacter.</p>
        </div>
      </div>
    </div>
  );
}
