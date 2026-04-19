export interface InsulinStateLaw {
  state: string;
  stateName: string;
  hasEmergencyFillLaw: boolean;
  statute: string | null;
  maxDaysSupply: number | null;
  pharmacistAuthority: string;
  patientInstructions: string;
  effectiveDate: number | null;
  sourceUrl: string;
}

export interface ChemoProgram {
  manufacturer: string;
  programName: string;
  drugs: string[];
  phone: string;
  website: string;
  eligibilityBrief: string;
  bridgeSupply: boolean;
}

export interface OxygenProvider {
  provider: string;
  phone: string;
  website: string;
  serviceArea: string;
  emergencyRental: boolean;
}

export interface MentalHealthCrisisResources {
  lifeline988: { name: string; phone: string; text: string; website: string; hoursAvailable: string };
  veteransCrisisLine: { phone: string; textCode: string; website: string };
  trevorCrisisLine?: { name: string; phone: string; textCode: string; website: string; audience: string };
  samhsaNationalHelpline: { phone: string; website: string; languages: string };
}
