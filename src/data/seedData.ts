import type { Room, MahalConfig, Booking, Customer, Payment, Expense, AuditLog, Notification, StockItem } from '../types';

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

export const SEED_STOCK_ITEMS: StockItem[] = [
  // Room Amenities
  { id: 'stk-soap', name: 'Bath Soap', emoji: '🧼', category: 'Room Amenities', quantity: 120, minStock: 30, unit: 'pcs', notes: 'Guest welcome bath soap bars', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-shampoo', name: 'Herbal Shampoo', emoji: '🧴', category: 'Room Amenities', quantity: 95, minStock: 25, unit: 'bottles', notes: '30ml travel-size guest shampoo', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-comb', name: 'Pocket Comb', emoji: '🪮', category: 'Room Amenities', quantity: 80, minStock: 20, unit: 'pcs', notes: 'Individually wrapped guest combs', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-dental', name: 'Dental Kit (Brush & Paste)', emoji: '🪥', category: 'Room Amenities', quantity: 65, minStock: 20, unit: 'sets', notes: 'Sealed toothbrush & toothpaste kit', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-handwash', name: 'Liquid Hand Wash', emoji: '🫧', category: 'Room Amenities', quantity: 24, minStock: 8, unit: 'bottles', notes: 'Sink dispenser bottles & refills', updatedAt: new Date().toISOString(), updatedBy: 'System' },

  // Cleaning Supplies
  { id: 'stk-floor', name: 'Floor Cleaner', emoji: '🧹', category: 'Cleaning Supplies', quantity: 18, minStock: 5, unit: 'liters', notes: 'Pine / floral disinfectant floor liquid', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-spray', name: 'Room Freshener Spray', emoji: '🌸', category: 'Cleaning Supplies', quantity: 22, minStock: 6, unit: 'cans', notes: 'Lavender & jasmine room spray', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-toilet', name: 'Bathroom & Toilet Cleaner', emoji: '🚽', category: 'Cleaning Supplies', quantity: 14, minStock: 5, unit: 'liters', notes: 'Heavy-duty bathroom cleaner', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-glass', name: 'Glass & Mirror Cleaner', emoji: '🪟', category: 'Cleaning Supplies', quantity: 10, minStock: 4, unit: 'bottles', notes: 'Streak-free mirror spray', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-bags', name: 'Dustbin Garbage Bags', emoji: '🗑️', category: 'Cleaning Supplies', quantity: 40, minStock: 10, unit: 'rolls', notes: 'Biodegradable room bin liners', updatedAt: new Date().toISOString(), updatedBy: 'System' },

  // Linen & Room Products
  { id: 'stk-bath-towel', name: 'Bath Towel', emoji: '🛁', category: 'Linen & Room Products', quantity: 48, minStock: 15, unit: 'pcs', notes: 'White cotton bath towels', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-hand-towel', name: 'Hand Towel', emoji: '🧻', category: 'Linen & Room Products', quantity: 42, minStock: 15, unit: 'pcs', notes: 'Soft cotton hand towels', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-pillow', name: 'Soft Pillow', emoji: '🛌', category: 'Linen & Room Products', quantity: 36, minStock: 10, unit: 'pcs', notes: 'Microfiber sleeping pillows', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-bedsheet', name: 'Queen / King Bedsheet', emoji: '🛏️', category: 'Linen & Room Products', quantity: 32, minStock: 10, unit: 'sets', notes: 'Fitted sheet with matching covers', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-blanket', name: 'AC Blanket / Comforter', emoji: '🧣', category: 'Linen & Room Products', quantity: 24, minStock: 8, unit: 'pcs', notes: 'AC room comforters', updatedAt: new Date().toISOString(), updatedBy: 'System' },
  { id: 'stk-pillow-cover', name: 'Pillow Cover', emoji: '🧺', category: 'Linen & Room Products', quantity: 60, minStock: 20, unit: 'pcs', notes: 'Fresh spare pillow covers', updatedAt: new Date().toISOString(), updatedBy: 'System' }
];
