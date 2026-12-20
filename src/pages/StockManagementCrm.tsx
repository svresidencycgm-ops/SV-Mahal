import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import {
  Package,
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  Sparkles,
  Droplets,
  BedDouble,
  RotateCcw,
  X,
  Minus
} from 'lucide-react';
import type { StockCategory, StockItem } from '../types';

const CATEGORIES: StockCategory[] = [
  'Room Amenities',
  'Cleaning Supplies',
  'Linen & Room Products'
];

const UNIT_OPTIONS = ['pcs', 'bottles', 'liters', 'cans', 'sets', 'rolls', 'packs', 'Other'];

const EMOJI_CHOICES = [
  '🧼', '🧴', '🪮', '🪥', '🫧', '🧹',
  '🌸', '🚽', '🪟', '🗑️', '🛁', '🧻',
  '🛌', '🛏️', '🧣', '🧺', '🧽', '📦'
];

const inferStockEmoji = (name: string, category: StockCategory): string => {
  const n = name.toLowerCase();
  if (n.includes('soap')) return '🧼';
  if (n.includes('shampoo') || n.includes('conditioner') || n.includes('lotion')) return '🧴';
  if (n.includes('comb')) return '🪮';
  if (n.includes('dental') || n.includes('brush') || n.includes('paste')) return '🪥';
  if (n.includes('hand wash') || n.includes('handwash')) return '🫧';
  if (n.includes('floor') || n.includes('mop') || n.includes('broom')) return '🧹';
  if (n.includes('spray') || n.includes('freshener')) return '🌸';
  if (n.includes('toilet') || n.includes('bathroom')) return '🚽';
  if (n.includes('glass') || n.includes('mirror')) return '🪟';
  if (n.includes('bag') || n.includes('bin') || n.includes('dustbin')) return '🗑️';
  if (n.includes('bath towel')) return '🛁';
  if (n.includes('towel') || n.includes('tissue')) return '🧻';
  if (n.includes('pillow cover')) return '🧺';
  if (n.includes('pillow')) return '🛌';
  if (n.includes('bedsheet') || n.includes('sheet')) return '🛏️';
  if (n.includes('blanket') || n.includes('comforter')) return '🧣';
  if (n.includes('sponge') || n.includes('scrub')) return '🧽';
  if (category === 'Room Amenities') return '🧴';
  if (category === 'Cleaning Supplies') return '🧹';
  return '🛏️';
};

const CATEGORY_META: Record<
  StockCategory,
  { emoji: string; accent: string; bg: string; border: string; subtitle: string }
> = {
  'Room Amenities': {
    emoji: '🧴',
    accent: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    subtitle: 'Soap, Shampoo, Comb, Dental Kit'
  },
  'Cleaning Supplies': {
    emoji: '🧹',
    accent: '#047857',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    subtitle: 'Floor Cleaner, Room Spray, Disinfectant'
  },
  'Linen & Room Products': {
    emoji: '🛏️',
    accent: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
    subtitle: 'Towels, Pillows, Bedsheets, Blankets'
  }
};

export const StockManagementCrm: React.FC = () => {
  const {
    stockItems,
    addStockItem,
    updateStockItem,
    adjustStockQuantity,
    deleteStockItem,
    restoreDefaultStock
  } = useApp();

  const [activeFilter, setActiveFilter] = useState<'ALL' | 'LOW_STOCK' | StockCategory>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🧴');
  const [emojiManual, setEmojiManual] = useState(false);
  const [category, setCategory] = useState<StockCategory>('Room Amenities');
  const [quantity, setQuantity] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(10);
  const [unitSelect, setUnitSelect] = useState<string>('pcs');
  const [customUnit, setCustomUnit] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Summary metrics for Dashboard Cards
  const stats = useMemo(() => {
    const amenities = stockItems.filter(i => i.category === 'Room Amenities');
    const cleaning = stockItems.filter(i => i.category === 'Cleaning Supplies');
    const linen = stockItems.filter(i => i.category === 'Linen & Room Products');
    const lowStock = stockItems.filter(i => i.quantity <= i.minStock);

    return {
      totalSkus: stockItems.length,
      totalUnits: stockItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      amenitiesCount: amenities.length,
      amenitiesUnits: amenities.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      cleaningCount: cleaning.length,
      cleaningUnits: cleaning.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      linenCount: linen.length,
      linenUnits: linen.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      lowStockCount: lowStock.length
    };
  }, [stockItems]);

  const filteredItems = useMemo(() => {
    return stockItems.filter(item => {
      if (activeFilter === 'LOW_STOCK' && item.quantity > item.minStock) return false;
      if (
        activeFilter !== 'ALL' &&
        activeFilter !== 'LOW_STOCK' &&
        item.category !== activeFilter
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [stockItems, activeFilter, searchTerm]);

  const openAddModal = (presetCategory?: StockCategory) => {
    const initialCat =
      presetCategory ||
      (activeFilter !== 'ALL' && activeFilter !== 'LOW_STOCK' ? activeFilter : 'Room Amenities');
    setEditingItem(null);
    setName('');
    setCategory(initialCat);
    setEmoji(inferStockEmoji('', initialCat));
    setEmojiManual(false);
    setQuantity(10);
    setMinStock(5);
    setUnitSelect('pcs');
    setCustomUnit('');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: StockItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setEmoji(item.emoji || inferStockEmoji(item.name, item.category));
    setEmojiManual(Boolean(item.emoji));
    setQuantity(item.quantity);
    setMinStock(item.minStock);
    if (UNIT_OPTIONS.includes(item.unit) && item.unit !== 'Other') {
      setUnitSelect(item.unit);
      setCustomUnit('');
    } else {
      setUnitSelect('Other');
      setCustomUnit(item.unit);
    }
    setNotes(item.notes || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const finalUnit = unitSelect === 'Other' ? customUnit.trim() || 'units' : unitSelect;

    if (editingItem) {
      updateStockItem({
        ...editingItem,
        name: trimmedName,
        emoji,
        category,
        quantity: Math.max(0, Number(quantity) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit: finalUnit,
        notes: notes.trim()
      });
    } else {
      addStockItem({
        name: trimmedName,
        emoji,
        category,
        quantity: Math.max(0, Number(quantity) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit: finalUnit,
        notes: notes.trim()
      });
    }
    setIsModalOpen(false);
  };

  const handleDelete = (item: StockItem) => {
    if (window.confirm(`Delete "${item.name}" from stock inventory?`)) {
      deleteStockItem(item.id);
    }
  };

  const getStockStatus = (item: StockItem) => {
    if (item.quantity <= 0) {
      return {
        label: 'Out of Stock',
        color: '#DC2626',
        bg: '#FEF2F2',
        border: '#FECACA',
        barColor: '#DC2626'
      };
    }
    if (item.quantity <= item.minStock) {
      return {
        label: 'Low Stock',
        color: '#D97706',
        bg: '#FFFBEB',
        border: '#FDE68A',
        barColor: '#F59E0B'
      };
    }
    return {
      label: 'In Stock',
      color: '#059669',
      bg: '#ECFDF5',
      border: '#A7F3D0',
      barColor: '#10B981'
    };
  };

  return (
    <div
      className="animate-fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        width: '100%',
        maxWidth: '100%',
        fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif"
      }}
    >
      {/* 1. EXECUTIVE LIGHT HEADER (Matching DashboardOverview) */}
      <div
        className="crm-card-pad"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '24px 28px',
          border: '1px solid #E2E8F0',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
          minWidth: 0
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#EFF6FF',
                color: '#1D4ED8',
                padding: '3px 10px',
                borderRadius: '20px',
                fontSize: '0.72rem',
                fontWeight: 800,
                border: '1px solid #BFDBFE',
                letterSpacing: '0.04em'
              }}
            >
              HOUSEKEEPING & INVENTORY
            </span>
            <span style={{ fontSize: '0.75rem', color: '#CBD5E1', fontWeight: 600 }}>•</span>
            <span style={{ fontSize: '0.78rem', color: '#1E3A8A', fontWeight: 700 }}>
              Live Store & Room Supplies Control
            </span>
          </div>

          <h1 style={{ fontSize: '1.6rem', fontWeight: 850, color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>
            📦 Stock & Amenities Management
          </h1>
          <p style={{ fontSize: '0.84rem', color: '#475569', margin: '4px 0 0 0', fontWeight: 500 }}>
            Manage Room Amenities, Cleaning Supplies, and Linen & Room Products with live quantity tracking.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Restore default stock items catalog? This resets to the starter stock list.')) {
                restoreDefaultStock();
              }
            }}
            style={{
              padding: '10px 16px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              color: '#1E3A8A',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <RotateCcw size={15} />
            <span>Restore Defaults</span>
          </button>

          <button
            type="button"
            onClick={() => openAddModal()}
            style={{
              padding: '11px 20px',
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '10px',
              fontWeight: 800,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
            }}
          >
            <Plus size={16} />
            <span>Add Stock Item</span>
          </button>
        </div>
      </div>

      {/* 2. DASHBOARD KPI CARDS (Matching DashboardOverview Light Theme) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
          gap: '16px'
        }}
      >
        {/* Card 1: Total Stock (Royal Blue Surface like Dashboard Card 1) */}
        <button
          type="button"
          onClick={() => setActiveFilter('ALL')}
          style={{
            textAlign: 'left',
            background: 'linear-gradient(135deg, #0A2540 0%, #1E3A8A 100%)',
            color: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            border: activeFilter === 'ALL' ? '2px solid #2563EB' : '1px solid #1E3A8A',
            boxShadow: '0 6px 18px rgba(10, 37, 64, 0.18)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#BFDBFE' }}>
              All Stock Items
            </span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Package size={18} color="#FFFFFF" />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 850, color: '#FFFFFF', lineHeight: 1.1 }}>
            {stats.totalSkus} <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#CBD5E1' }}>Items</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#DBEAFE', marginTop: '8px', fontWeight: 600 }}>
            Total Quantity: <strong>{stats.totalUnits.toLocaleString('en-IN')}</strong> units
          </div>
        </button>

        {/* Card 2: Room Amenities */}
        <button
          type="button"
          onClick={() => setActiveFilter('Room Amenities')}
          style={{
            textAlign: 'left',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            border: activeFilter === 'Room Amenities' ? '2px solid #2563EB' : '1px solid #E2E8F0',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#1D4ED8' }}>
              🧴 Room Amenities
            </span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={18} color="#2563EB" />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 850, color: '#0F172A', lineHeight: 1.1 }}>
            {stats.amenitiesUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#64748B' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.77rem', color: '#475569', marginTop: '8px', fontWeight: 500 }}>
            {stats.amenitiesCount} items · Soap, Shampoo, Comb
          </div>
        </button>

        {/* Card 3: Cleaning Supplies */}
        <button
          type="button"
          onClick={() => setActiveFilter('Cleaning Supplies')}
          style={{
            textAlign: 'left',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            border: activeFilter === 'Cleaning Supplies' ? '2px solid #059669' : '1px solid #E2E8F0',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#047857' }}>
              🧹 Cleaning Stocks
            </span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Droplets size={18} color="#059669" />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 850, color: '#0F172A', lineHeight: 1.1 }}>
            {stats.cleaningUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#64748B' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.77rem', color: '#475569', marginTop: '8px', fontWeight: 500 }}>
            {stats.cleaningCount} items · Floor Cleaner, Spray
          </div>
        </button>

        {/* Card 4: Linen & Room Products */}
        <button
          type="button"
          onClick={() => setActiveFilter('Linen & Room Products')}
          style={{
            textAlign: 'left',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            border: activeFilter === 'Linen & Room Products' ? '2px solid #D97706' : '1px solid #E2E8F0',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#B45309' }}>
              🛏️ Linen & Products
            </span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#FFFBEB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BedDouble size={18} color="#D97706" />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 850, color: '#0F172A', lineHeight: 1.1 }}>
            {stats.linenUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#64748B' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.77rem', color: '#475569', marginTop: '8px', fontWeight: 500 }}>
            {stats.linenCount} items · Towel, Pillow, Bedsheet
          </div>
        </button>

        {/* Card 5: Low Stock Alerts */}
        <button
          type="button"
          onClick={() => setActiveFilter('LOW_STOCK')}
          style={{
            textAlign: 'left',
            backgroundColor: stats.lowStockCount > 0 ? '#FEF2F2' : '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            border:
              activeFilter === 'LOW_STOCK'
                ? '2px solid #DC2626'
                : stats.lowStockCount > 0
                  ? '1px solid #FECACA'
                  : '1px solid #E2E8F0',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: stats.lowStockCount > 0 ? '#DC2626' : '#64748B'
              }}
            >
              ⚠️ Low Stock Alerts
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: stats.lowStockCount > 0 ? '#FEE2E2' : '#F1F5F9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <AlertTriangle size={18} color={stats.lowStockCount > 0 ? '#DC2626' : '#64748B'} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 850, color: stats.lowStockCount > 0 ? '#B91C1C' : '#0F172A', lineHeight: 1.1 }}>
            {stats.lowStockCount} <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#64748B' }}>Alerts</span>
          </div>
          <div style={{ fontSize: '0.77rem', color: stats.lowStockCount > 0 ? '#991B1B' : '#475569', marginTop: '8px', fontWeight: 500 }}>
            {stats.lowStockCount > 0 ? 'Tap to view items needing refill' : 'All stock levels healthy'}
          </div>
        </button>
      </div>

      {/* 3. FILTER PILLS + SEARCH BAR */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '14px 18px',
          borderRadius: '14px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {(
            [
              { id: 'ALL', label: 'All Stock' },
              { id: 'Room Amenities', label: '🧴 Room Amenities' },
              { id: 'Cleaning Supplies', label: '🧹 Cleaning Supplies' },
              { id: 'Linen & Room Products', label: '🛏️ Linen & Room Products' },
              { id: 'LOW_STOCK', label: `⚠️ Low Stock (${stats.lowStockCount})` }
            ] as const
          ).map(pill => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setActiveFilter(pill.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '9999px',
                  border: active ? '1px solid #2563EB' : '1px solid #E2E8F0',
                  backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                  color: active ? '#1D4ED8' : '#475569',
                  fontSize: '0.8rem',
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer'
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 260px', maxWidth: '360px' }}>
          <Search
            size={16}
            color="#64748B"
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search soap, shampoo, towel, cleaner..."
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#F8FAFC',
              color: '#0F172A',
              fontSize: '0.84rem',
              outline: 'none'
            }}
          />
        </div>
      </div>

      {/* 4. STOCK ITEM CARDS GRID */}
      {filteredItems.length === 0 ? (
        <div
          style={{
            padding: '48px 20px',
            textAlign: 'center',
            borderRadius: '16px',
            backgroundColor: '#FFFFFF',
            border: '1px dashed #CBD5E1',
            color: '#64748B'
          }}
        >
          <Package size={36} color="#94A3B8" style={{ marginBottom: '10px' }} />
          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>No matching stock items found</div>
          <p style={{ fontSize: '0.84rem', margin: '6px 0 14px' }}>
            Try changing the category filter or add a new stock product.
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            style={{
              padding: '9px 18px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            + Add Stock Item
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px'
          }}
        >
          {filteredItems.map(item => {
            const meta = CATEGORY_META[item.category];
            const status = getStockStatus(item);
            const ratio =
              item.minStock > 0 ? Math.min(100, Math.round((item.quantity / (item.minStock * 3)) * 100)) : 100;

            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  padding: '18px',
                  borderRadius: '16px',
                  backgroundColor: '#FFFFFF',
                  border: item.quantity <= item.minStock ? '1.5px solid #FCA5A5' : '1px solid #E2E8F0',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)'
                }}
              >
                {/* Top Row: Category + Status */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: meta.accent,
                      backgroundColor: meta.bg,
                      border: `1px solid ${meta.border}`
                    }}
                  >
                    {meta.emoji} {item.category}
                  </span>

                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: status.color,
                      backgroundColor: status.bg,
                      border: `1px solid ${status.border}`
                    }}
                  >
                    {status.label}
                  </span>
                </div>

                {/* Item Title & Notes with Product Emoji */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '12px',
                      backgroundColor: meta.bg,
                      border: `1px solid ${meta.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.5rem',
                      flexShrink: 0
                    }}
                  >
                    {item.emoji || inferStockEmoji(item.name, item.category)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0F172A' }}>
                      {item.name}
                    </h3>
                    {item.notes && (
                      <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4 }}>
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Quantity Display & Progress */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>Available Quantity</span>
                    <span style={{ fontSize: '1.45rem', fontWeight: 900, color: status.color }}>
                      {item.quantity}{' '}
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>{item.unit}</span>
                    </span>
                  </div>

                  <div style={{ width: '100%', height: '6px', borderRadius: '9999px', backgroundColor: '#E2E8F0', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${ratio}%`,
                        height: '100%',
                        borderRadius: '9999px',
                        backgroundColor: status.barColor,
                        transition: 'width 0.25s ease'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.72rem', color: '#64748B', fontWeight: 500 }}>
                    <span>Min Alert: {item.minStock} {item.unit}</span>
                    <span>Updated by {item.updatedBy || 'Staff'}</span>
                  </div>
                </div>

                {/* Quick Quantity Adjusters + CRUD Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => adjustStockQuantity(item.id, -5)}
                      title="Decrease by 5"
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        backgroundColor: '#F8FAFC',
                        color: '#334155',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      -5
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustStockQuantity(item.id, -1)}
                      title="Decrease by 1"
                      style={{
                        padding: '6px 8px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        backgroundColor: '#F8FAFC',
                        color: '#334155',
                        display: 'inline-flex',
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustStockQuantity(item.id, 1)}
                      title="Increase by 1"
                      style={{
                        padding: '6px 8px',
                        borderRadius: '8px',
                        border: '1px solid #A7F3D0',
                        backgroundColor: '#ECFDF5',
                        color: '#059669',
                        display: 'inline-flex',
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustStockQuantity(item.id, 5)}
                      title="Increase by 5"
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        border: '1px solid #A7F3D0',
                        backgroundColor: '#ECFDF5',
                        color: '#059669',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      +5
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      title="Edit Item"
                      style={{
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #BFDBFE',
                        backgroundColor: '#EFF6FF',
                        color: '#1D4ED8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Edit3 size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      title="Delete Item"
                      style={{
                        padding: '7px 9px',
                        borderRadius: '8px',
                        border: '1px solid #FECACA',
                        backgroundColor: '#FEF2F2',
                        color: '#DC2626',
                        display: 'inline-flex',
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. PORTALED LIGHT-THEME ADD / EDIT MODAL */}
      {isModalOpen &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}
            onClick={() => setIsModalOpen(false)}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '500px',
                maxHeight: '92dvh',
                overflowY: 'auto',
                borderRadius: '20px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                boxShadow: '0 24px 60px rgba(15, 23, 42, 0.2)',
                padding: '24px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#2563EB' }}>
                    STOCK INVENTORY
                  </div>
                  <h3 style={{ margin: '2px 0 0', fontSize: '1.22rem', fontWeight: 800, color: '#0F172A' }}>
                    {editingItem ? 'Edit Stock Product' : 'Add New Stock Product'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    color: '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Live Interactive Preview Card */}
                {(() => {
                  const previewMeta = CATEGORY_META[category];
                  const previewStatus =
                    quantity <= 0
                      ? { label: 'Out of Stock', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' }
                      : quantity <= minStock
                        ? { label: 'Low Stock', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' }
                        : { label: 'In Stock', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' };
                  const previewUnit = unitSelect === 'Other' ? customUnit.trim() || 'units' : unitSelect;

                  return (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '14px',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '12px',
                            backgroundColor: previewMeta.bg,
                            border: `1px solid ${previewMeta.border}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.45rem',
                            flexShrink: 0
                          }}
                        >
                          {emoji}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {name.trim() || 'New Stock Product'}
                          </div>
                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: previewMeta.accent }}>
                            {previewMeta.emoji} {category}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '1.05rem', fontWeight: 900, color: previewStatus.color }}>
                          {quantity} <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#475569' }}>{previewUnit}</span>
                        </div>
                        <span
                          style={{
                            display: 'inline-block',
                            marginTop: '2px',
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: previewStatus.color,
                            backgroundColor: previewStatus.bg,
                            border: `1px solid ${previewStatus.border}`
                          }}
                        >
                          {previewStatus.label}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Product Name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => {
                      const val = e.target.value;
                      setName(val);
                      if (!emojiManual) {
                        setEmoji(inferStockEmoji(val, category));
                      }
                    }}
                    placeholder="e.g. Bath Soap, Floor Cleaner, Bath Towel"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: '0.88rem'
                    }}
                  />
                </div>

                {/* Interactive Emoji Picker */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Product Emoji
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {EMOJI_CHOICES.map(em => {
                      const selected = emoji === em;
                      return (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setEmoji(em);
                            setEmojiManual(true);
                          }}
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            border: selected ? '2px solid #2563EB' : '1px solid #E2E8F0',
                            backgroundColor: selected ? '#EFF6FF' : '#F8FAFC',
                            fontSize: '1.15rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transform: selected ? 'scale(1.06)' : 'scale(1)',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {em}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Category Selector Cards */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Stock Category *
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                    {CATEGORIES.map(cat => {
                      const catMeta = CATEGORY_META[cat];
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategory(cat);
                            if (!emojiManual) {
                              setEmoji(inferStockEmoji(name, cat));
                            }
                          }}
                          style={{
                            padding: '10px 8px',
                            borderRadius: '12px',
                            border: active ? `2px solid ${catMeta.accent}` : '1px solid #E2E8F0',
                            backgroundColor: active ? catMeta.bg : '#F8FAFC',
                            textAlign: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ fontSize: '1.2rem', marginBottom: '2px' }}>{catMeta.emoji}</div>
                          <div style={{ fontSize: '0.71rem', fontWeight: active ? 800 : 600, color: active ? catMeta.accent : '#334155', lineHeight: 1.2 }}>
                            {cat}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Quantity & Min Alert Steppers */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Current Quantity *
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => setQuantity(q => Math.max(0, q - 5))}
                        style={{ padding: '8px 7px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#334155', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuantity(q => Math.max(0, q - 1))}
                        style={{ padding: '8px 7px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#334155', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                      >
                        <Minus size={13} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        required
                        value={quantity}
                        onChange={e => setQuantity(Math.max(0, Number(e.target.value)))}
                        style={{
                          width: '100%',
                          textAlign: 'center',
                          padding: '8px 4px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#FFFFFF',
                          color: '#0F172A',
                          fontSize: '0.88rem',
                          fontWeight: 800
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity(q => q + 1)}
                        style={{ padding: '8px 7px', borderRadius: '8px', border: '1px solid #A7F3D0', backgroundColor: '#ECFDF5', color: '#059669', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                      >
                        <Plus size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuantity(q => q + 5)}
                        style={{ padding: '8px 7px', borderRadius: '8px', border: '1px solid #A7F3D0', backgroundColor: '#ECFDF5', color: '#059669', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        +5
                      </button>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Min Alert Level *
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => setMinStock(m => Math.max(0, m - 1))}
                        style={{ padding: '8px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#334155', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                      >
                        <Minus size={13} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        required
                        value={minStock}
                        onChange={e => setMinStock(Math.max(0, Number(e.target.value)))}
                        style={{
                          width: '100%',
                          textAlign: 'center',
                          padding: '8px 4px',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#FFFFFF',
                          color: '#0F172A',
                          fontSize: '0.88rem',
                          fontWeight: 800
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setMinStock(m => m + 1)}
                        style={{ padding: '8px 9px', borderRadius: '8px', border: '1px solid #BFDBFE', backgroundColor: '#EFF6FF', color: '#1D4ED8', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Unit Pill Chips */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Unit *
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {UNIT_OPTIONS.map(u => {
                      const active = unitSelect === u;
                      return (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnitSelect(u)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '9999px',
                            border: active ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                            backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                            color: active ? '#1D4ED8' : '#475569',
                            fontSize: '0.78rem',
                            fontWeight: active ? 700 : 600,
                            cursor: 'pointer'
                          }}
                        >
                          {u}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {unitSelect === 'Other' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#1D4ED8', marginBottom: '6px' }}>
                      Specify Custom Unit *
                    </label>
                    <input
                      type="text"
                      required
                      value={customUnit}
                      onChange={e => setCustomUnit(e.target.value)}
                      placeholder="e.g. boxes, kg, cartons"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid #93C5FD',
                        backgroundColor: '#EFF6FF',
                        color: '#0F172A',
                        fontSize: '0.88rem'
                      }}
                    />
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Notes / Brand Details
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Optional supplier, size, or usage notes..."
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: '0.84rem',
                      resize: 'vertical'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#FFFFFF',
                      color: '#475569',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: '10px 20px',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: '#2563EB',
                      color: '#FFFFFF',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
                    }}
                  >
                    {editingItem ? 'Save Changes' : 'Add Stock Item'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
