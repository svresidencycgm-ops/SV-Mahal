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

const CATEGORY_META: Record<
  StockCategory,
  { emoji: string; accent: string; bg: string; border: string; subtitle: string }
> = {
  'Room Amenities': {
    emoji: '🧴',
    accent: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.3)',
    subtitle: 'Soap, Shampoo, Comb, Dental Kit...'
  },
  'Cleaning Supplies': {
    emoji: '🧹',
    accent: '#34D399',
    bg: 'rgba(52, 211, 153, 0.12)',
    border: 'rgba(52, 211, 153, 0.3)',
    subtitle: 'Floor Cleaner, Room Spray, Disinfectant...'
  },
  'Linen & Room Products': {
    emoji: '🛏️',
    accent: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.12)',
    border: 'rgba(251, 191, 36, 0.3)',
    subtitle: 'Towels, Pillows, Bedsheets, Blankets...'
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
    setEditingItem(null);
    setName('');
    setCategory(presetCategory || (activeFilter !== 'ALL' && activeFilter !== 'LOW_STOCK' ? activeFilter : 'Room Amenities'));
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
    const finalUnit = unitSelect === 'Other' ? (customUnit.trim() || 'units') : unitSelect;

    if (editingItem) {
      updateStockItem({
        ...editingItem,
        name: trimmedName,
        category,
        quantity: Math.max(0, Number(quantity) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit: finalUnit,
        notes: notes.trim()
      });
    } else {
      addStockItem({
        name: trimmedName,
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
      return { label: 'Out of Stock', color: '#F87171', bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.35)' };
    }
    if (item.quantity <= item.minStock) {
      return { label: 'Low Stock', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.35)' };
    }
    return { label: 'In Stock', color: '#34D399', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.32)' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '100%' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px',
          padding: '20px 22px',
          borderRadius: '18px',
          background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(30, 41, 59, 0.85))',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.25)'
        }}
      >
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#FBBF24', marginBottom: '4px' }}>
            HOUSEKEEPING & ROOM INVENTORY
          </div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#F8FAFC' }}>
            📦 Stock & Amenities Management
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#94A3B8' }}>
            Track Room Amenities, Cleaning Supplies, and Linen & Room Products with live quantities.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Restore default stock items catalog? This resets to the starter stock list.')) {
                restoreDefaultStock();
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              color: '#CBD5E1',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={15} />
            Restore Defaults
          </button>

          <button
            type="button"
            onClick={() => openAddModal()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #D97706, #F59E0B)',
              color: '#0F172A',
              fontSize: '0.86rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 6px 18px rgba(245, 158, 11, 0.3)'
            }}
          >
            <Plus size={16} />
            Add Stock Item
          </button>
        </div>
      </div>

      {/* Dashboard Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '14px'
        }}
      >
        {/* Card 1: Total Stock */}
        <button
          type="button"
          onClick={() => setActiveFilter('ALL')}
          style={{
            textAlign: 'left',
            padding: '18px',
            borderRadius: '16px',
            border: activeFilter === 'ALL' ? '1.5px solid #D97706' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeFilter === 'ALL' ? 'rgba(217, 119, 6, 0.14)' : 'rgba(15, 23, 42, 0.78)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94A3B8' }}>
              All Stock Items
            </span>
            <Package size={18} color="#FBBF24" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#F8FAFC', lineHeight: 1.1 }}>
            {stats.totalSkus} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Items</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#CBD5E1', marginTop: '6px' }}>
            Total Quantity: <strong>{stats.totalUnits.toLocaleString('en-IN')}</strong> units
          </div>
        </button>

        {/* Card 2: Room Amenities */}
        <button
          type="button"
          onClick={() => setActiveFilter('Room Amenities')}
          style={{
            textAlign: 'left',
            padding: '18px',
            borderRadius: '16px',
            border: activeFilter === 'Room Amenities' ? '1.5px solid #38BDF8' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeFilter === 'Room Amenities' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.78)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#38BDF8' }}>
              🧴 Room Amenities
            </span>
            <Sparkles size={18} color="#38BDF8" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#F8FAFC', lineHeight: 1.1 }}>
            {stats.amenitiesUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginTop: '6px' }}>
            {stats.amenitiesCount} items · Soap, Shampoo, Comb
          </div>
        </button>

        {/* Card 3: Cleaning Supplies */}
        <button
          type="button"
          onClick={() => setActiveFilter('Cleaning Supplies')}
          style={{
            textAlign: 'left',
            padding: '18px',
            borderRadius: '16px',
            border: activeFilter === 'Cleaning Supplies' ? '1.5px solid #34D399' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeFilter === 'Cleaning Supplies' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(15, 23, 42, 0.78)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#34D399' }}>
              🧹 Cleaning Stocks
            </span>
            <Droplets size={18} color="#34D399" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#F8FAFC', lineHeight: 1.1 }}>
            {stats.cleaningUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginTop: '6px' }}>
            {stats.cleaningCount} items · Floor Cleaner, Spray
          </div>
        </button>

        {/* Card 4: Linen & Room Products */}
        <button
          type="button"
          onClick={() => setActiveFilter('Linen & Room Products')}
          style={{
            textAlign: 'left',
            padding: '18px',
            borderRadius: '16px',
            border: activeFilter === 'Linen & Room Products' ? '1.5px solid #FBBF24' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeFilter === 'Linen & Room Products' ? 'rgba(251, 191, 36, 0.14)' : 'rgba(15, 23, 42, 0.78)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#FBBF24' }}>
              🛏️ Linen & Products
            </span>
            <BedDouble size={18} color="#FBBF24" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#F8FAFC', lineHeight: 1.1 }}>
            {stats.linenUnits.toLocaleString('en-IN')} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Qty</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginTop: '6px' }}>
            {stats.linenCount} items · Towel, Pillow, Bedsheet
          </div>
        </button>

        {/* Card 5: Low Stock Alerts */}
        <button
          type="button"
          onClick={() => setActiveFilter('LOW_STOCK')}
          style={{
            textAlign: 'left',
            padding: '18px',
            borderRadius: '16px',
            border:
              activeFilter === 'LOW_STOCK'
                ? '1.5px solid #F87171'
                : stats.lowStockCount > 0
                  ? '1px solid rgba(248, 113, 113, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
            background:
              activeFilter === 'LOW_STOCK'
                ? 'rgba(239, 68, 68, 0.16)'
                : stats.lowStockCount > 0
                  ? 'rgba(239, 68, 68, 0.08)'
                  : 'rgba(15, 23, 42, 0.78)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.lowStockCount > 0 ? '#F87171' : '#94A3B8' }}>
              ⚠️ Low Stock Alerts
            </span>
            <AlertTriangle size={18} color={stats.lowStockCount > 0 ? '#F87171' : '#64748B'} />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: stats.lowStockCount > 0 ? '#FCA5A5' : '#F8FAFC', lineHeight: 1.1 }}>
            {stats.lowStockCount} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Alerts</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginTop: '6px' }}>
            {stats.lowStockCount > 0 ? 'Tap to view items needing refill' : 'All stock levels healthy'}
          </div>
        </button>
      </div>

      {/* Filter Pills + Search Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '14px 16px',
          borderRadius: '14px',
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          border: '1px solid rgba(255, 255, 255, 0.08)'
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
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  border: active ? '1px solid #F59E0B' : '1px solid rgba(148, 163, 184, 0.2)',
                  backgroundColor: active ? 'rgba(245, 158, 11, 0.2)' : 'rgba(30, 41, 59, 0.7)',
                  color: active ? '#FDE68A' : '#CBD5E1',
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
            color="#94A3B8"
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
              border: '1px solid rgba(148, 163, 184, 0.25)',
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              color: '#F8FAFC',
              fontSize: '0.84rem',
              outline: 'none'
            }}
          />
        </div>
      </div>

      {/* Stock Item Cards Grid */}
      {filteredItems.length === 0 ? (
        <div
          style={{
            padding: '48px 20px',
            textAlign: 'center',
            borderRadius: '16px',
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            border: '1px dashed rgba(148, 163, 184, 0.25)',
            color: '#94A3B8'
          }}
        >
          <Package size={36} color="#64748B" style={{ marginBottom: '10px' }} />
          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#E2E8F0' }}>No matching stock items found</div>
          <p style={{ fontSize: '0.84rem', margin: '6px 0 14px' }}>
            Try changing the category filter or add a new stock product.
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            style={{
              padding: '9px 16px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#F59E0B',
              color: '#0F172A',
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
            gap: '14px'
          }}
        >
          {filteredItems.map(item => {
            const meta = CATEGORY_META[item.category];
            const status = getStockStatus(item);
            const ratio = item.minStock > 0 ? Math.min(100, Math.round((item.quantity / (item.minStock * 3)) * 100)) : 100;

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
                  backgroundColor: 'rgba(15, 23, 42, 0.85)',
                  border: item.quantity <= item.minStock
                    ? '1px solid rgba(248, 113, 113, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.2)'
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

                {/* Item Title & Notes */}
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#F8FAFC' }}>
                    {item.name}
                  </h3>
                  {item.notes && (
                    <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.4 }}>
                      {item.notes}
                    </p>
                  )}
                </div>

                {/* Prominent Quantity Display & Progress */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(30, 41, 59, 0.65)',
                    border: '1px solid rgba(255, 255, 255, 0.06)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94A3B8' }}>Available Quantity</span>
                    <span style={{ fontSize: '1.45rem', fontWeight: 900, color: status.color }}>
                      {item.quantity}{' '}
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#CBD5E1' }}>{item.unit}</span>
                    </span>
                  </div>

                  <div style={{ width: '100%', height: '6px', borderRadius: '9999px', backgroundColor: 'rgba(15, 23, 42, 0.85)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${ratio}%`,
                        height: '100%',
                        borderRadius: '9999px',
                        backgroundColor: status.color,
                        transition: 'width 0.25s ease'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.72rem', color: '#64748B' }}>
                    <span>Min Alert: {item.minStock} {item.unit}</span>
                    <span>By {item.updatedBy || 'Staff'}</span>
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
                        border: '1px solid rgba(148, 163, 184, 0.22)',
                        backgroundColor: 'rgba(30, 41, 59, 0.85)',
                        color: '#E2E8F0',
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
                        border: '1px solid rgba(148, 163, 184, 0.22)',
                        backgroundColor: 'rgba(30, 41, 59, 0.85)',
                        color: '#E2E8F0',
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
                        border: '1px solid rgba(52, 211, 153, 0.3)',
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        color: '#34D399',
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
                        border: '1px solid rgba(52, 211, 153, 0.3)',
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        color: '#34D399',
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
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        backgroundColor: 'rgba(56, 189, 248, 0.12)',
                        color: '#38BDF8',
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
                        border: '1px solid rgba(248, 113, 113, 0.3)',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        color: '#F87171',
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

      {/* Portaled Add / Edit Modal */}
      {isModalOpen &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(2, 6, 23, 0.78)',
              backdropFilter: 'blur(8px)',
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
                backgroundColor: '#0F172A',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
                padding: '22px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#FBBF24' }}>
                    STOCK INVENTORY CRUD
                  </div>
                  <h3 style={{ margin: '2px 0 0', fontSize: '1.2rem', fontWeight: 800, color: '#F8FAFC' }}>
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
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    backgroundColor: 'rgba(30, 41, 59, 0.8)',
                    color: '#CBD5E1',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Bath Soap, Floor Cleaner, Bath Towel"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: 'rgba(30, 41, 59, 0.8)',
                      color: '#F8FAFC',
                      fontSize: '0.88rem'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                    Stock Category *
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as StockCategory)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: 'rgba(30, 41, 59, 0.8)',
                      color: '#F8FAFC',
                      fontSize: '0.88rem'
                    }}
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].emoji} {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                      Current Quantity *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={quantity}
                      onChange={e => setQuantity(Math.max(0, Number(e.target.value)))}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.25)',
                        backgroundColor: 'rgba(30, 41, 59, 0.8)',
                        color: '#F8FAFC',
                        fontSize: '0.88rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                      Min Alert Level *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={minStock}
                      onChange={e => setMinStock(Math.max(0, Number(e.target.value)))}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.25)',
                        backgroundColor: 'rgba(30, 41, 59, 0.8)',
                        color: '#F8FAFC',
                        fontSize: '0.88rem'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                    Unit *
                  </label>
                  <select
                    value={unitSelect}
                    onChange={e => setUnitSelect(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: 'rgba(30, 41, 59, 0.8)',
                      color: '#F8FAFC',
                      fontSize: '0.88rem'
                    }}
                  >
                    {UNIT_OPTIONS.map(u => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                {unitSelect === 'Other' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#FBBF24', marginBottom: '6px' }}>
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
                        border: '1px solid rgba(251, 191, 36, 0.45)',
                        backgroundColor: 'rgba(30, 41, 59, 0.85)',
                        color: '#F8FAFC',
                        fontSize: '0.88rem'
                      }}
                    />
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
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
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: 'rgba(30, 41, 59, 0.8)',
                      color: '#F8FAFC',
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
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: 'transparent',
                      color: '#CBD5E1',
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
                      background: 'linear-gradient(135deg, #D97706, #F59E0B)',
                      color: '#0F172A',
                      fontWeight: 800,
                      cursor: 'pointer'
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
