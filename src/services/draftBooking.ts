export interface BookingDraft {
  id: string;
  customerPhone: string;
  customerName: string;
  customerEmail: string;
  step: number;
  serviceType: 'room' | 'mahal';
  checkIn: string;
  checkOut: string;
  eventDate: string;
  roomType: 'Standard' | 'Deluxe' | 'Luxury Suite';
  roomCount: number;
  guestCount: number;
  extraBeds: number;
  extraBedPrice: number;
  mahalPackage: string;
  mahalEventType: string;
  mahalDecor: boolean;
  mahalCatering: boolean;
  custAddress: string;
  custDocType: string;
  custDocNum: string;
  custSpecial: string;
  companyName: string;
  companyGst: string;
  discount: number;
  advancePaid: number;
  updatedAt: string;
}

const DRAFTS_KEY = 'sv_booking_drafts';

const readAllDrafts = (): BookingDraft[] => {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeAllDrafts = (drafts: BookingDraft[]): void => {
  localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
};

export const saveBookingDraft = (draft: BookingDraft): void => {
  const all = readAllDrafts();
  const idx = all.findIndex((d) => d.id === draft.id);
  if (idx >= 0) {
    all[idx] = draft;
  } else {
    all.unshift(draft);
  }
  writeAllDrafts(all.slice(0, 20));
};

export const getBookingDraftsForPhone = (phone: string): BookingDraft[] => {
  const clean = phone.replace(/\D/g, '');
  if (!clean) return [];
  return readAllDrafts().filter(
    (d) => d.customerPhone && d.customerPhone.replace(/\D/g, '') === clean
  );
};

export const getBookingDraftById = (id: string): BookingDraft | null => {
  return readAllDrafts().find((d) => d.id === id) || null;
};

export const removeBookingDraft = (id: string): void => {
  const filtered = readAllDrafts().filter((d) => d.id !== id);
  writeAllDrafts(filtered);
};
