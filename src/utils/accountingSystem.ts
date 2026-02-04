export interface AccountingSystemInfo {
  name: string;
  shortName: string;
  description: string;
  classes: string;
}

export interface TaxLabels {
  vat: string;
  vatLong: string;
  defaultVatRate: number;
  corporateTax: string;
  professionalTax: string;
  incomeTax: string;
}

export function getAccountingSystem(country: string): AccountingSystemInfo {
  if (country === 'Maroc') {
    return {
      name: 'Plan Comptable Général Marocain',
      shortName: 'PCGM',
      description: 'Système comptable conforme au référentiel marocain',
      classes: '8 classes de comptes'
    };
  }

  return {
    name: 'SYSCOHADA',
    shortName: 'SYSCOHADA',
    description: 'Système comptable conforme au référentiel OHADA',
    classes: '9 classes de comptes'
  };
}

export function getTaxLabels(country: string): TaxLabels {
  if (country === 'Maroc') {
    return {
      vat: 'TVA',
      vatLong: 'Taxe sur la Valeur Ajoutée',
      defaultVatRate: 20,
      corporateTax: 'IS - Impôt sur les Sociétés',
      professionalTax: 'Taxe Professionnelle',
      incomeTax: 'IR - Impôt sur le Revenu'
    };
  }

  // SYSCOHADA (Guinée, Sénégal, Côte d'Ivoire, etc.)
  return {
    vat: 'TVA',
    vatLong: 'Taxe sur la Valeur Ajoutée',
    defaultVatRate: 18,
    corporateTax: 'IS - Impôt sur les Sociétés',
    professionalTax: 'Taxe Professionnelle',
    incomeTax: 'IRPP - Impôt sur le Revenu des Personnes Physiques'
  };
}

/**
 * Mappe une catégorie de dépense à un compte comptable selon le système comptable
 * @param category - La catégorie de dépense
 * @param country - Le pays pour déterminer le système comptable
 * @returns Le code du compte comptable approprié
 */
export function getExpenseCategoryAccount(category: string, country: string): string {
  const isMoroccan = country === 'Maroc';

  // Mapping des catégories aux comptes comptables
  const categoryMapping: Record<string, { syscohada: string; moroccan: string }> = {
    // Notes de frais
    transport: { syscohada: '624', moroccan: '6131' }, // Transports / Locations
    meal: { syscohada: '625', moroccan: '6141' }, // Déplacements et missions / Rémunérations
    accommodation: { syscohada: '625', moroccan: '6131' }, // Déplacements et missions / Locations
    office_supplies: { syscohada: '604', moroccan: '612' }, // Fournitures / Achats consommés
    communication: { syscohada: '626', moroccan: '6136' }, // Télécommunications / Honoraires
    informatique: { syscohada: '626', moroccan: '6133' }, // Télécommunications / Entretien et réparations
    training: { syscohada: '633', moroccan: '6136' }, // Formation / Honoraires
    entertainment: { syscohada: '625', moroccan: '6136' }, // Missions / Honoraires

    // Dépenses quotidiennes
    fournitures: { syscohada: '604', moroccan: '612' }, // Fournitures / Achats consommés
    repas: { syscohada: '625', moroccan: '6141' }, // Déplacements et missions / Rémunérations
    maintenance: { syscohada: '605', moroccan: '6133' }, // Entretien / Entretien et réparations
    carburant: { syscohada: '605', moroccan: '612' }, // Entretien / Achats consommés
    parking: { syscohada: '624', moroccan: '6131' }, // Transports / Locations
    peage: { syscohada: '624', moroccan: '6131' }, // Transports / Locations
    hebergement: { syscohada: '625', moroccan: '6131' }, // Missions / Locations

    // Dépenses de plateforme
    plugin: { syscohada: '634', moroccan: '6136' }, // Redevances pour licences / Honoraires
    service: { syscohada: '628', moroccan: '6136' }, // Frais de conseil / Honoraires
    marketing: { syscohada: '623', moroccan: '6136' }, // Publicité / Honoraires
    infrastructure: { syscohada: '622', moroccan: '6131' }, // Locations / Locations

    autre: { syscohada: '628', moroccan: '618' } // Frais de conseil / Autres charges
  };

  const mapping = categoryMapping[category.toLowerCase()];
  if (!mapping) {
    // Par défaut, retourner un compte de charges diverses
    return isMoroccan ? '618' : '628';
  }

  return isMoroccan ? mapping.moroccan : mapping.syscohada;
}

/**
 * Obtient le libellé du compte comptable pour une catégorie
 * @param category - La catégorie de dépense
 * @param country - Le pays pour déterminer le système comptable
 * @returns Le libellé du compte comptable
 */
export function getExpenseCategoryAccountLabel(category: string, country: string): string {
  const isMoroccan = country === 'Maroc';

  const labelMapping: Record<string, { syscohada: string; moroccan: string }> = {
    transport: { syscohada: 'Transports de biens', moroccan: 'Locations et charges locatives' },
    meal: { syscohada: 'Frais de déplacements et missions', moroccan: 'Rémunérations du personnel' },
    accommodation: { syscohada: 'Frais de déplacements et missions', moroccan: 'Locations et charges locatives' },
    office_supplies: { syscohada: 'Fournitures de bureau', moroccan: 'Achats consommés de matières' },
    communication: { syscohada: 'Frais postaux et télécommunications', moroccan: 'Rémunérations d\'intermédiaires' },
    informatique: { syscohada: 'Frais postaux et télécommunications', moroccan: 'Entretien et réparations' },
    training: { syscohada: 'Frais de formation du personnel', moroccan: 'Rémunérations d\'intermédiaires' },
    entertainment: { syscohada: 'Frais de déplacements et missions', moroccan: 'Rémunérations d\'intermédiaires' },
    fournitures: { syscohada: 'Fournitures de bureau', moroccan: 'Achats consommés de matières' },
    repas: { syscohada: 'Frais de déplacements et missions', moroccan: 'Rémunérations du personnel' },
    maintenance: { syscohada: 'Entretien et réparations', moroccan: 'Entretien et réparations' },
    carburant: { syscohada: 'Entretien et réparations', moroccan: 'Achats consommés de matières' },
    parking: { syscohada: 'Transports de biens', moroccan: 'Locations et charges locatives' },
    peage: { syscohada: 'Transports de biens', moroccan: 'Locations et charges locatives' },
    hebergement: { syscohada: 'Frais de déplacements et missions', moroccan: 'Locations et charges locatives' },
    plugin: { syscohada: 'Redevances pour brevets, licences', moroccan: 'Rémunérations d\'intermédiaires' },
    service: { syscohada: 'Frais de conseil', moroccan: 'Rémunérations d\'intermédiaires' },
    marketing: { syscohada: 'Publicité, publications', moroccan: 'Rémunérations d\'intermédiaires' },
    infrastructure: { syscohada: 'Locations et charges locatives', moroccan: 'Locations et charges locatives' },
    autre: { syscohada: 'Frais de conseil', moroccan: 'Autres charges d\'exploitation' }
  };

  const mapping = labelMapping[category.toLowerCase()];
  if (!mapping) {
    return isMoroccan ? 'Autres charges d\'exploitation' : 'Frais de conseil';
  }

  return isMoroccan ? mapping.moroccan : mapping.syscohada;
}
