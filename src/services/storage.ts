import { SEED_ROOMS, SEED_MAHAL, SEED_STOCK_ITEMS } from '../data/seedData';
import type { Room, MahalConfig, Booking, Customer, Payment, Expense, AuditLog, Notification, StockItem } from '../types';

const KEYS = {
  ROOMS: 'sv_rooms',
  MAHAL: 'sv_mahal',
  BOOKINGS: 'sv_bookings',
  CUSTOMERS: 'sv_customers',
  PAYMENTS: 'sv_payments',
  EXPENSES: 'sv_expenses',
  LOGS: 'sv_audit_logs',
  NOTIFICATIONS: 'sv_notifications',
  STOCK_ITEMS: 'sv_stock_items'
};

const ROOMS_CATALOG_VERSION = 'v3_2026_11_29_exact18';

export const storageService = {
  initialize() {
    if (!localStorage.getItem(KEYS.ROOMS) || localStorage.getItem('sv_rooms_version') !== ROOMS_CATALOG_VERSION) {
      localStorage.setItem(KEYS.ROOMS, JSON.stringify(SEED_ROOMS));
      localStorage.setItem('sv_rooms_version', ROOMS_CATALOG_VERSION);
    }
    if (!localStorage.getItem(KEYS.MAHAL)) {
      localStorage.setItem(KEYS.MAHAL, JSON.stringify(SEED_MAHAL));
    }
    if (!localStorage.getItem(KEYS.CUSTOMERS)) {
      localStorage.setItem(KEYS.CUSTOMERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.BOOKINGS)) {
      localStorage.setItem(KEYS.BOOKINGS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.PAYMENTS)) {
      localStorage.setItem(KEYS.PAYMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.EXPENSES)) {
      localStorage.setItem(KEYS.EXPENSES, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.LOGS)) {
      localStorage.setItem(KEYS.LOGS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.NOTIFICATIONS)) {
      localStorage.setItem(KEYS.NOTIFICATIONS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.STOCK_ITEMS)) {
      localStorage.setItem(KEYS.STOCK_ITEMS, JSON.stringify(SEED_STOCK_ITEMS));
    }
  },

  getData<T>(key: string): T {
    storageService.initialize();
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : ([] as unknown as T);
  },

  setData<T>(key: string, data: T): void {
    localStorage.setItem(key, JSON.stringify(data));
    try {
      const ch = new BroadcastChannel('sv_residency_sync');
      ch.postMessage({ key });
      ch.close();
    } catch { /* ignore */ }
  },

  getRooms(): Room[] {
    const rooms = storageService.getData<Room[]>(KEYS.ROOMS);
    let hasUpdates = false;
    const updated = rooms.map(r => {
      if (!r.images || r.images.length === 0) {
        const seed = SEED_ROOMS.find(s => s.id === r.id || s.type === r.type);
        if (seed && seed.images && seed.images.length > 0) {
          hasUpdates = true;
          return { ...r, images: seed.images };
        }
      }
      return r;
    });
    if (hasUpdates) {
      storageService.setData(KEYS.ROOMS, updated);
      return updated;
    }
    return rooms;
  },
  saveRooms(rooms: Room[]): void {
    storageService.setData(KEYS.ROOMS, rooms);
  },

  getMahal(): MahalConfig {
    return storageService.getData<MahalConfig>(KEYS.MAHAL);
  },
  saveMahal(mahal: MahalConfig): void {
    storageService.setData(KEYS.MAHAL, mahal);
  },

  getBookings(): Booking[] {
    return storageService.getData<Booking[]>(KEYS.BOOKINGS);
  },
  saveBookings(bookings: Booking[]): void {
    storageService.setData(KEYS.BOOKINGS, bookings);
  },

  getCustomers(): Customer[] {
    return storageService.getData<Customer[]>(KEYS.CUSTOMERS);
  },
  saveCustomers(customers: Customer[]): void {
    storageService.setData(KEYS.CUSTOMERS, customers);
  },

  getPayments(): Payment[] {
    return storageService.getData<Payment[]>(KEYS.PAYMENTS);
  },
  savePayments(payments: Payment[]): void {
    storageService.setData(KEYS.PAYMENTS, payments);
  },

  getExpenses(): Expense[] {
    return storageService.getData<Expense[]>(KEYS.EXPENSES);
  },
  saveExpenses(expenses: Expense[]): void {
    storageService.setData(KEYS.EXPENSES, expenses);
  },

  getLogs(): AuditLog[] {
    return storageService.getData<AuditLog[]>(KEYS.LOGS);
  },
  saveLogs(logs: AuditLog[]): void {
    storageService.setData(KEYS.LOGS, logs);
  },

  getNotifications(): Notification[] {
    return storageService.getData<Notification[]>(KEYS.NOTIFICATIONS);
  },
  saveNotifications(notifs: Notification[]): void {
    storageService.setData(KEYS.NOTIFICATIONS, notifs);
  },

  getStockItems(): StockItem[] {
    const items = storageService.getData<StockItem[]>(KEYS.STOCK_ITEMS);
    if (!Array.isArray(items) || items.length === 0) {
      return SEED_STOCK_ITEMS;
    }
    return items;
  },
  saveStockItems(items: StockItem[]): void {
    storageService.setData(KEYS.STOCK_ITEMS, items);
  },

  exportData(): string {
    const data = {
      rooms: storageService.getRooms(),
      mahal: storageService.getMahal(),
      bookings: storageService.getBookings(),
      customers: storageService.getCustomers(),
      payments: storageService.getPayments(),
      expenses: storageService.getExpenses(),
      logs: storageService.getLogs(),
      notifications: storageService.getNotifications(),
      stockItems: storageService.getStockItems()
    };
    return JSON.stringify(data, null, 2);
  },

  importData(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (
        data &&
        Array.isArray(data.rooms) &&
        data.mahal &&
        Array.isArray(data.bookings) &&
        Array.isArray(data.customers) &&
        Array.isArray(data.payments) &&
        Array.isArray(data.expenses)
      ) {
        storageService.saveRooms(data.rooms);
        storageService.saveMahal(data.mahal);
        storageService.saveBookings(data.bookings);
        storageService.saveCustomers(data.customers);
        storageService.savePayments(data.payments);
        storageService.saveExpenses(data.expenses);
        storageService.saveLogs(data.logs || []);
        storageService.saveNotifications(data.notifications || []);
        if (Array.isArray(data.stockItems)) {
          storageService.saveStockItems(data.stockItems);
        }
        return true;
      }
      return false;
    } catch (e) {
      console.error('Import parsing error:', e);
      return false;
    }
  },

  resetData(): void {
    localStorage.removeItem(KEYS.ROOMS);
    localStorage.removeItem(KEYS.MAHAL);
    localStorage.removeItem(KEYS.BOOKINGS);
    localStorage.removeItem(KEYS.CUSTOMERS);
    localStorage.removeItem(KEYS.PAYMENTS);
    localStorage.removeItem(KEYS.EXPENSES);
    localStorage.removeItem(KEYS.LOGS);
    localStorage.removeItem(KEYS.NOTIFICATIONS);
    localStorage.removeItem(KEYS.STOCK_ITEMS);
    storageService.initialize();
  }
};
