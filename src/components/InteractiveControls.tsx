import React from 'react';

interface ExtraBedStepperProps {
  value: number;
  onChange: (val: number) => void;
}

export const ExtraBedStepper: React.FC<ExtraBedStepperProps> = ({ value, onChange }) => {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      border: '1.5px solid #CBD5E1',
      borderRadius: '8px',
      overflow: 'hidden',
      backgroundColor: '#FFFFFF',
      width: '100%',
      maxWidth: '220px'
    }}>
      <button
        type="button"
        aria-label="Decrease extra beds"
        onClick={() => onChange(Math.max(0, value - 1))}
        style={{
          width: '40px',
          height: '38px',
          border: 'none',
          backgroundColor: '#F1F5F9',
          color: '#0F172A',
          fontWeight: 800,
          fontSize: '1.1rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        −
      </button>
      <input
        type="number"
        min={0}
        placeholder="0"
        value={value === 0 ? '' : value}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') {
            onChange(0);
            return;
          }
          onChange(Math.max(0, Math.floor(Number(raw) || 0)));
        }}
        style={{
          flex: 1,
          minWidth: '48px',
          height: '38px',
          border: 'none',
          outline: 'none',
          textAlign: 'center',
          fontWeight: 800,
          fontSize: '0.95rem',
          color: '#0F172A',
          backgroundColor: '#FFFFFF'
        }}
      />
      <button
        type="button"
        aria-label="Increase extra beds"
        onClick={() => onChange(value + 1)}
        style={{
          width: '40px',
          height: '38px',
          border: 'none',
          backgroundColor: '#EFF6FF',
          color: '#2563EB',
          fontWeight: 800,
          fontSize: '1.1rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        +
      </button>
    </div>
  );
};

interface PhysicalToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}

export const PhysicalToggleSwitch: React.FC<PhysicalToggleSwitchProps> = ({
  checked,
  onChange,
  label = 'Received Physical'
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        padding: '5px 12px 5px 6px',
        borderRadius: '9999px',
        border: `1.5px solid ${checked ? '#16A34A' : '#CBD5E1'}`,
        backgroundColor: checked ? '#F0FDF4' : '#FFFFFF',
        cursor: 'pointer',
        transition: 'all 0.2s ease'
      }}
    >
      <span style={{
        width: '38px',
        height: '22px',
        borderRadius: '9999px',
        backgroundColor: checked ? '#16A34A' : '#CBD5E1',
        position: 'relative',
        display: 'inline-block',
        transition: 'background-color 0.2s ease',
        flexShrink: 0
      }}>
        <span style={{
          width: '18px',
          height: '18px',
          borderRadius: '50%',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
          position: 'absolute',
          top: '2px',
          left: checked ? '18px' : '2px',
          transition: 'left 0.2s ease'
        }} />
      </span>
      <span style={{
        fontSize: '0.76rem',
        fontWeight: 800,
        color: checked ? '#15803D' : '#475569',
        whiteSpace: 'nowrap'
      }}>
        {checked ? `✓ ${label}` : label}
      </span>
    </button>
  );
};
