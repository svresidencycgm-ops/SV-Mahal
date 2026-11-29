import type { Room, MahalConfig, Booking, Customer, Payment, Expense, AuditLog, Notification } from '../types';

export const SEED_ROOMS: Room[] = [
  // 2nd Floor - 9 rooms (201-209)
  // Deluxe Rooms (₹1,800): 201-208
  ...['201', '202', '203', '204', '205', '206', '207', '208'].map((num) => ({
    id: `room-${num}`,
    number: num,
    type: 'Deluxe' as const,
    floor: '2nd Floor',
    capacity: 2,
    bedType: 'King Bed',
    price: 1800,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Intercom', 'Hot Water', 'Wardrobe'],
    status: 'Available' as const,
    description: 'An elegant air-conditioned deluxe room featuring a spacious king bed, modern interiors, LED TV, and attached washroom.',
    images: ['/images/property/room-302-suite.jpg', '/images/property/room-deluxe-1.jpg', '/images/property/scenic-corridor.jpg', '/images/property/elevator-lobby.jpg']
  })),
  // Standard Room (₹1,500): 209
  {
    id: 'room-209',
    number: '209',
    type: 'Standard',
    floor: '2nd Floor',
    capacity: 2,
    bedType: 'Queen Bed',
    price: 1500,
    amenities: ['Free Wi-Fi', 'TV', 'Intercom', 'Attached Bathroom'],
    status: 'Available',
    description: 'A comfortable standard room ideal for budget travelers and families, featuring essential amenities and a cozy queen bed.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/scenic-corridor.jpg', '/images/property/elevator-lobby.jpg', '/images/property/reception-desk.jpg']
  },

  // 3rd Floor - 9 rooms (301-309)
  // Deluxe Rooms (₹1,800): 301-307
  ...['301', '302', '303', '304', '305', '306', '307'].map((num) => ({
    id: `room-${num}`,
    number: num,
    type: 'Deluxe' as const,
    floor: '3rd Floor',
    capacity: 2,
    bedType: 'King Bed',
    price: 1800,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Intercom', 'Hot Water', 'Wardrobe'],
    status: 'Available' as const,
    description: 'An elegant air-conditioned deluxe room on the sunlit 3rd floor featuring a spacious king bed, modern interiors, and LED TV.',
    images: ['/images/property/room-302-suite.jpg', '/images/property/room-deluxe-1.jpg', '/images/property/scenic-corridor.jpg', '/images/property/elevator-lobby.jpg']
  })),
  // Standard Room (₹1,500): 308
  {
    id: 'room-308',
    number: '308',
    type: 'Standard',
    floor: '3rd Floor',
    capacity: 2,
    bedType: 'Queen Bed',
    price: 1500,
    amenities: ['Free Wi-Fi', 'TV', 'Intercom', 'Attached Bathroom'],
    status: 'Available',
    description: 'A comfortable standard room on the 3rd floor ideal for transit stays and yatris, featuring clean linens and attached bathroom.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/scenic-corridor.jpg', '/images/property/elevator-lobby.jpg', '/images/property/reception-desk.jpg']
  },
  // Luxury Suite Room (₹2,500): 309
  {
    id: 'room-309',
    number: '309',
    type: 'Luxury Suite',
    floor: '3rd Floor',
    capacity: 3,
    bedType: 'King + Lounge Bed',
    price: 2500,
    amenities: ['Split AC', 'Free Wi-Fi', 'Smart LED TV', 'Mini Fridge', 'Dressing Vanity', 'Wardrobe', 'Scenic Corridor View', 'Hot Water'],
    status: 'Available',
    description: 'Our signature Luxury Suite offering expansive king bedding, dark-wood wardrobe and vanity, split air conditioning, and scenic hillside corridor access.',
    images: ['/images/property/room-deluxe-1.jpg', '/images/property/room-302-suite.jpg', '/images/property/scenic-corridor.jpg', '/images/property/elevator-lobby.jpg']
  },

  // Mahal Guest Rooms (6 rooms: M101-M106)
  {
    id: 'room-m101',
    number: 'M101',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  },
  {
    id: 'room-m102',
    number: 'M102',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  },
  {
    id: 'room-m103',
    number: 'M103',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  },
  {
    id: 'room-m104',
    number: 'M104',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  },
  {
    id: 'room-m105',
    number: 'M105',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  },
  {
    id: 'room-m106',
    number: 'M106',
    type: 'Mahal Room',
    floor: 'Mahal',
    capacity: 2,
    bedType: 'Double Bed',
    price: 2000,
    amenities: ['Free Wi-Fi', 'AC', 'TV', 'Attached Bathroom', 'Intercom'],
    status: 'Available',
    description: 'Cozy guest room located in the SV Mahal banquet wing, perfect for wedding guests and close relatives.',
    images: ['/images/property/room-comfort-2.jpg', '/images/property/courtyard-parking.jpg', '/images/property/campus-panoramic.jpg']
  }
];

export const SEED_MAHAL: MahalConfig = {
  id: 'mahal-sv',
  name: 'SV Mahal Banquet Hall',
  capacity: 1000,
  diningCapacity: 350,
  price: 120000,
  packages: [
    {
      name: 'Basic',
      price: 100000,
      description: 'Banquet Hall rental only. Cleaning and basic setup included. Ideal for conferences and self-managed ceremonies.',
      amenities: ['AC Hall Access', 'Standard Chairs (1000)', 'Basic Stage Lighting', 'Two Green Rooms', 'Generator Backup']
    },
    {
      name: 'Standard',
      price: 150000,
      description: 'Hall rental with basic stage floral decoration, premium chair covers, red carpet welcome, and background audio setup.',
      amenities: ['AC Hall Access', 'Premium Seat Covers', 'Standard Floral Stage Decoration', 'Two Green Rooms', 'Sound System', 'Red Carpet Entry', 'Generator Backup']
    },
    {
      name: 'Premium',
      price: 220000,
      description: 'All-inclusive premium experience featuring luxury theme floral decoration, background LED screen, welcoming setup, and buffet equipment.',
      amenities: ['AC Hall Access', 'Luxury Sofa Seating on Stage', 'Premium Theme Stage Floral Decor', 'Two Green Rooms', 'Stage Backdrop LED Screen (16x9)', 'Professional Audio Setup', 'Buffet Food Warming Tables', 'Welcome Desk Service', 'Generator Backup']
    }
  ],
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Birthday', 'Corporate Event', 'Conference', 'Other Functions'],
  amenities: [
    'Fully Air-Conditioned Hall',
    '1000+ Seating Capacity',
    '350-Seat Dining Hall',
    'Spacious Parking (100+ vehicles)',
    'Grand Stage with LED Support',
    'Two Air-Conditioned Green Rooms',
    'High-Capacity Generator Backup',
    'In-house Decor and AV Support'
  ]
};

export const SEED_CUSTOMERS: Customer[] = [];

export const SEED_BOOKINGS: Booking[] = [];

export const SEED_PAYMENTS: Payment[] = [];

export const SEED_EXPENSES: Expense[] = [];

export const SEED_LOGS: AuditLog[] = [];

export const SEED_NOTIFICATIONS: Notification[] = [];
