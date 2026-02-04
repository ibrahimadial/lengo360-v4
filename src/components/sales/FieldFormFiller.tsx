import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { FileText, CheckCircle, AlertCircle, Send } from 'lucide-react';

interface FormTemplate {
  id: string;
  name: string;
  description: string;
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

export default function FieldFormFiller() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<FormTemplate | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('field_form_templates')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data && data.length > 0) {
        setTemplates(data);
        selectTemplate(data[0]);
      }
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectTemplate = async (template: FormTemplate) => {
    try {
      setSelectedTemplate(template);
      setFormData({});
      setSuccess(false);

      const { data, error } = await supabase
        .from('field_form_fields')
        .select('*')
        .eq('template_id', template.id)
        .order('order_index', { ascending: true });

      if (error) throw error;
      setFields(data || []);
    } catch (error) {
      console.error('Erreur:', error);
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
    if (!selectedTemplate) return;

    try {
      setSubmitting(true);

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      const { data: salesRep } = await supabase
        .from('sales_representatives')
        .select('id')
        .eq('employee_id', (await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user?.id)
          .single()).data?.id)
        .single();

      const submission = {
        company_id: profile.company_id,
        template_id: selectedTemplate.id,
        template_name: selectedTemplate.name,
        submitted_by: user?.id,
        sales_rep_id: salesRep?.id || null,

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

      setSuccess(true);
      setFormData({});
      setTimeout(() => {
        setSuccess(false);
      }, 5000);

      alert('Fiche prospect enregistrée avec succès !');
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
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          />
        );

      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => handleInputChange(field.field_name, e.target.value)}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required={field.is_required}
          />
        );

      case 'radio':
        return (
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label key={option} className="flex items-center gap-2 cursor-pointer">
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
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label key={option} className="flex items-center gap-2 cursor-pointer">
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
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="text-center py-12 bg-gray-50 rounded-lg">
        <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">Aucun formulaire disponible</p>
        <p className="text-sm text-gray-400 mt-2">
          Contactez votre responsable pour créer un formulaire de prospection
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center gap-3 mb-6">
          <FileText className="h-8 w-8 text-blue-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Formulaire de Prospection Terrain
            </h2>
            <p className="text-gray-600">
              {selectedTemplate?.description}
            </p>
          </div>
        </div>

        {success && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <p className="text-green-800">
              Fiche prospect enregistrée avec succès ! Vous pouvez en remplir une autre.
            </p>
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); submitForm(); }} className="space-y-8">
          {Object.entries(groupedFields).map(([sectionName, sectionFields]) => (
            <div key={sectionName} className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                {sectionName}
              </h3>
              <div className="grid gap-4">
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
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Réinitialiser
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Enregistrement...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Enregistrer la fiche
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
