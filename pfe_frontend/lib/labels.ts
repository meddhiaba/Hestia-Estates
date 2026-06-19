import type {
  AppointmentStatus,
  PropertyGouvernorate,
  PropertyStatus,
  PropertyTransactionType,
  PropertyType,
} from "@/lib/models";

export const propertyTypeLabel: Record<PropertyType, string> = {
  APARTMENT: "Apartment",
  HOUSE: "House",
  VILLA: "Villa",
  LAND: "Land",
  COMMERCIAL: "Commercial",
};

export const transactionTypeLabel: Record<PropertyTransactionType, string> = {
  SALE: "Sale",
  RENT: "Rent",
};

export const propertyStatusLabel: Record<PropertyStatus, string> = {
  AVAILABLE: "Available",
  UNDER_OFFER: "Under offer",
  SOLD: "Sold",
  RENTED: "Rented",
};

export const appointmentStatusLabel: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

export const gouvernorateLabel: Record<PropertyGouvernorate, string> = {
  ARIANA: "Ariana",
  BEJA: "Beja",
  BEN_AROUS: "Ben Arous",
  BIZERTE: "Bizerte",
  GABES: "Gabes",
  GAFSA: "Gafsa",
  JENDOUBA: "Jendouba",
  KAIROUAN: "Kairouan",
  KASSERINE: "Kasserine",
  KEBILI: "Kebili",
  KEF: "Le Kef",
  MAHDIA: "Mahdia",
  MANOUBA: "Manouba",
  MEDENINE: "Medenine",
  MONASTIR: "Monastir",
  NABEUL: "Nabeul",
  SFAX: "Sfax",
  SIDI_BOUZID: "Sidi Bouzid",
  SILIANA: "Siliana",
  SOUSSE: "Sousse",
  TATAOUINE: "Tataouine",
  TOZEUR: "Tozeur",
  TUNIS: "Tunis",
  ZAGHOUAN: "Zaghouan",
};
