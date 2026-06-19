export type AgentStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export type PropertyStatus = "AVAILABLE" | "UNDER_OFFER" | "SOLD" | "RENTED";
export type PropertyOfferType = "ACTIVE" | "SUSPENDED";
export type PropertyTransactionType = "SALE" | "RENT";
export type PropertyType = "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | "COMMERCIAL";
export type PropertyGouvernorate =| "ARIANA"| "BEJA"| "BEN_AROUS"| "BIZERTE"| "GABES"| "GAFSA"| "JENDOUBA"| "KAIROUAN"| "KASSERINE"| "KEBILI"| "KEF"| "MAHDIA"| "MANOUBA"| "MEDENINE"| "MONASTIR"| "NABEUL"| "SFAX"| "SIDI_BOUZID"| "SILIANA"| "SOUSSE"| "TATAOUINE"| "TOZEUR"| "TUNIS"| "ZAGHOUAN";

export type AgentSummary = {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string | null;
  google_calendar_id?: string | null;
  status?: AgentStatus;
  working_days?: number[];
  working_hours_start?: string | null;
  working_hours_end?: string | null;
  timezone?: string | null;
  deleted_at?: string | null;
  _count?: { properties: number; appointments: number };
};

export type Property = {
  id: string;
  title: string;
  description?: string | null;
  offer_type: PropertyOfferType;
  transaction_type: PropertyTransactionType;
  type: PropertyType;
  price: string | number;
  address?: string | null;
  location_coords?: { lat: number; lng: number } | null;
  media_items?: PropertyMedia[];
  features?: Record<string, unknown> | null;
  status: PropertyStatus;
  gouvernorats?: PropertyGouvernorate | null;
  bathrooms?: number | null;
  number_floors?: number | null;
  surface?: string | number | null;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  agent_id?: string;
  agent?: Pick<AgentSummary, "id" | "first_name" | "last_name" | "email" | "phone" | "google_calendar_id">;
  telegram_visit_link?: string;
  has_questionnaire: boolean,
  questionnaire?: Questionnaire | null | undefined;
};

export type Questionnaire={
    id: string;
    max_questions: number;
    questions: Question[];
}

export type Question = {
  id: string;
  text: string;
  type: QuestionType; 
  is_required: boolean;
  order_index: number;
  options: { id: string; text: string; order_index: number }[];
};

export type QuestionType = "TEXT" | "TEXTAREA" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE";


export type Client = {
  id: string;
  telegram_id?: string | null;
  first_name: string;
  last_name: string;
  phone?: string | null;
  email?: string | null;
  profile_photo_url?: string | null;
  created_at: string;
};

export type AppointmentStatus = "SCHEDULED" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

/*
old appointment model
export type Appointment = {
  id: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  agent_id: string;
  client_id: string;
  property_id: string;
  created_at: string;
  updated_at?: string;
  notes?: string | null;
  agent?: Pick<AgentSummary, "id" | "first_name" | "last_name" | "email" | "phone">;
  property?: Pick<Property, "id" | "title" | "address" | "price" | "status">;
};
*/

export type Appointment = {
  id: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  agent_id: string;
  client_id: string;
  property_id: string;
  created_at: string;
  updated_at?: string;
  notes?: string | null;
  client_note?: string | null;
  agent_note?: string | null;
  agent?: {
    id: string;
    first_name: string;
    last_name: string;
  };
  client?: {
    id: string;
    first_name: string;
    last_name: string;
  };
  property?: {
    id: string;
    title: string;
    questionnaire?: { id: string } | null;
  };
  questionnaire_id?: string | null;
  questionnaire_submission_id?: string | null;
};

export type MessageSenderType = "CLIENT" | "BOT";

export type Message = {
  id: string;
  sender_type: MessageSenderType;
  content: string;
  is_read: boolean;
  created_at: string;
  conversation_id: string;
};

export type Conversation = {
  id: string;
  client_id: string;
  last_interaction_at: string;
  workflow_state?: unknown;
  context?: unknown;
  client?: Pick<Client, "id" | "first_name" | "last_name" | "telegram_id">;
  messages?: Message[];
  _count?: { messages: number };
};

export type ClientDashboardStats = {
  favorites_count: number;
  appointments_count: number;
  appointment_properties_count: number;
  recommendations_count: number;
};

export type ClientDashboardData = {
  profile: Client;
  stats: ClientDashboardStats;
  favorites: Property[];
  appointments: Appointment[];
  appointment_properties: Property[];
  recommended_properties: Property[];
};


export type PropertyMediaKind = "IMAGE_2D" | "IMAGE_360" | "FLOOR_PLAN" | "IMAGE_3D" | "VIDEO";

export type PropertyMedia = {
  id: string;
  storage_key?: string;
  url: string;
  kind: PropertyMediaKind;
  area?: string | null;
  room_label?: string | null;
  sort_order?: number;
  is_cover?: boolean;
};


// export type AgentStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

// export type PropertyStatus = "AVAILABLE" | "UNDER_OFFER" | "SOLD" | "RENTED";
// export type PropertyOfferType = "ACTIVE" | "SUSPENDED";
// export type PropertyTransactionType = "SALE" | "RENT";
// export type PropertyType = "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | "COMMERCIAL";
// export type PropertyGouvernorate =| "ARIANA"| "BEJA"| "BEN_AROUS"| "BIZERTE"| "GABES"| "GAFSA"| "JENDOUBA"| "KAIROUAN"| "KASSERINE"| "KEBILI"| "KEF"| "MAHDIA"| "MANOUBA"| "MEDENINE"| "MONASTIR"| "NABEUL"| "SFAX"| "SIDI_BOUZID"| "SILIANA"| "SOUSSE"| "TATAOUINE"| "TOZEUR"| "TUNIS"| "ZAGHOUAN";

// export type AgentSummary = {
//   id: string;
//   first_name: string;
//   last_name: string;
//   email?: string;
//   phone?: string | null;
//   google_calendar_id?: string | null;
//   status?: AgentStatus;
//   working_days?: number[];
//   working_hours_start?: string | null;
//   working_hours_end?: string | null;
//   timezone?: string | null;
//   deleted_at?: string | null;
//   _count?: { properties: number; appointments: number };
// };

// export type Property = {
//   id: string;
//   title: string;
//   description?: string | null;
//   offer_type: PropertyOfferType;
//   transaction_type: PropertyTransactionType;
//   type: PropertyType;
//   price: string | number;
//   address?: string | null;
//   location_coords?: { lat: number; lng: number } | null;
//   media?: unknown;
//   features?: Record<string, unknown> | null;
//   status: PropertyStatus;
//   gouvernorats?: PropertyGouvernorate | null;
//   bathrooms?: number | null;
//   number_floors?: number | null;
//   surface?: string | number | null;
//   created_at?: string;
//   updated_at?: string;
//   agent_id?: string;
//   agent?: Pick<AgentSummary, "id" | "first_name" | "last_name" | "email" | "phone" | "google_calendar_id">;
//   telegram_visit_link?: string;
// };

// export type Client = {
//   id: string;
//   telegram_id?: string | null;
//   first_name: string;
//   last_name: string;
//   phone?: string | null;
//   email?: string | null;
//   created_at: string;
// };

// export type AppointmentStatus = "SCHEDULED" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

// /*
// old appointment model
// export type Appointment = {
//   id: string;
//   start_time: string;
//   end_time: string;
//   status: AppointmentStatus;
//   agent_id: string;
//   client_id: string;
//   property_id: string;
//   created_at: string;
//   updated_at?: string;
//   notes?: string | null;
//   agent?: Pick<AgentSummary, "id" | "first_name" | "last_name" | "email" | "phone">;
//   property?: Pick<Property, "id" | "title" | "address" | "price" | "status">;
// };
// */

// export type Appointment = {
//   id: string;
//   start_time: string;
//   end_time: string;
//   status: AppointmentStatus;
//   agent_id: string;
//   client_id: string;
//   property_id: string;
//   created_at: string;
//   updated_at?: string;
//   notes?: string | null;
//   agent?: {
//     id: string;
//     first_name: string;
//     last_name: string;
//   };
//   client?: {
//     id: string;
//     first_name: string;
//     last_name: string;
//   };
//   property?: {
//     id: string;
//     title: string;
//   };
// };

// export type MessageSenderType = "CLIENT" | "BOT";

// export type Message = {
//   id: string;
//   sender_type: MessageSenderType;
//   content: string;
//   is_read: boolean;
//   created_at: string;
//   conversation_id: string;
// };

// export type Conversation = {
//   id: string;
//   client_id: string;
//   last_interaction_at: string;
//   workflow_state?: unknown;
//   context?: unknown;
//   client?: Pick<Client, "id" | "first_name" | "last_name" | "telegram_id">;
//   messages?: Message[];
//   _count?: { messages: number };
// };
