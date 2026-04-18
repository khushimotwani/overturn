// Insurer appeals department mailing + fax addresses.
// Sources: insurer member portals and denial letter back-of-EOB text.
// Always verify against the specific denial letter before filing — these are defaults.

export interface InsurerContact {
  name: string;
  mailName: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  fax?: string;
}

const CONTACTS: Record<string, InsurerContact> = {
  anthem: {
    name: "Anthem Blue Cross",
    mailName: "Anthem Appeals Department",
    address1: "P.O. Box 27401",
    city: "Richmond",
    state: "VA",
    zip: "23279",
    fax: "+18668921363",
  },
  uhc: {
    name: "UnitedHealthcare",
    mailName: "UnitedHealthcare Appeals Unit",
    address1: "P.O. Box 30432",
    city: "Salt Lake City",
    state: "UT",
    zip: "84130",
    fax: "+18015668900",
  },
  aetna: {
    name: "Aetna",
    mailName: "Aetna Member Appeals",
    address1: "P.O. Box 14463",
    city: "Lexington",
    state: "KY",
    zip: "40512",
    fax: "+18596250535",
  },
  cigna: {
    name: "Cigna",
    mailName: "Cigna Appeals Department",
    address1: "P.O. Box 188011",
    city: "Chattanooga",
    state: "TN",
    zip: "37422",
    fax: "+18008708445",
  },
  bcbs: {
    name: "Blue Cross Blue Shield",
    mailName: "BCBS Appeals Department",
    address1: "P.O. Box 660044",
    city: "Dallas",
    state: "TX",
    zip: "75266",
    fax: "+18886306884",
  },
  humana: {
    name: "Humana",
    mailName: "Humana Grievance and Appeals",
    address1: "P.O. Box 14165",
    city: "Lexington",
    state: "KY",
    zip: "40512",
    fax: "+18005525609",
  },
  kaiser: {
    name: "Kaiser Permanente",
    mailName: "Kaiser Permanente Member Services",
    address1: "P.O. Box 23170",
    city: "Oakland",
    state: "CA",
    zip: "94623",
    fax: "+15106250700",
  },
  molina: {
    name: "Molina Healthcare",
    mailName: "Molina Healthcare Appeals Department",
    address1: "P.O. Box 22816",
    city: "Long Beach",
    state: "CA",
    zip: "90801",
    fax: "+15624357120",
  },
};

export function lookupInsurer(insurer: string): InsurerContact {
  const normalized = insurer.toLowerCase();
  if (normalized.includes("anthem")) return CONTACTS.anthem!;
  if (normalized.includes("united")) return CONTACTS.uhc!;
  if (normalized.includes("aetna")) return CONTACTS.aetna!;
  if (normalized.includes("cigna")) return CONTACTS.cigna!;
  if (normalized.includes("blue") || normalized.includes("bcbs")) return CONTACTS.bcbs!;
  if (normalized.includes("humana")) return CONTACTS.humana!;
  if (normalized.includes("kaiser")) return CONTACTS.kaiser!;
  if (normalized.includes("molina")) return CONTACTS.molina!;

  // Fallback: generic P.O. box, unknown insurer — caller should override from denial letter
  return {
    name: insurer,
    mailName: `${insurer} Appeals Department`,
    address1: "P.O. Box Unknown",
    city: "Unknown",
    state: "XX",
    zip: "00000",
  };
}
