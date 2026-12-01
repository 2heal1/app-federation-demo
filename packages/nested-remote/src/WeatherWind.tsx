export default function WeatherWind() {
  const version = process.env.MF_LAB_VERSION || 'v1';
  const isV2 = version === 'v2';

  const readings = isV2
    ? [
        { label: 'Sustained', value: '18 km/h', note: 'NNW · 335°' },
        { label: 'Peak Gust', value: '29 km/h', note: 'Ridge sensor' },
        { label: 'Air Pressure', value: '1016 hPa', note: 'Rising steadily' },
      ]
    : [
        { label: 'Sustained', value: '14 km/h', note: 'NNW · 340°' },
        { label: 'Peak Gust', value: '22 km/h', note: 'Lakeside buoy' },
        { label: 'Air Pressure', value: '1013 hPa', note: 'Stable' },
      ];

  return (
    <div
      data-testid="nested-wind-telemetry"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '10px',
      }}
    >
      {readings.map(item => (
        <div
          key={item.label}
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: isV2 ? '#faf5ff' : '#f8fafc',
            border: isV2 ? '1px solid #d8b4fe' : '1px solid #e2e8f0',
          }}
        >
          <div style={{ fontSize: '11px', color: '#64748b' }}>{item.label}</div>
          <div
            style={{
              fontSize: '16px',
              fontWeight: 700,
              color: isV2 ? '#6d28d9' : '#0f172a',
              margin: '2px 0',
            }}
          >
            {item.value}
          </div>
          <div style={{ fontSize: '11px', color: '#475569' }}>{item.note}</div>
        </div>
      ))}
    </div>
  );
}
