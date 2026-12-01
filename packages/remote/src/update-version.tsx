export function UpdateVersion() {
  const version = process.env.MF_LAB_VERSION || 'v1';
  const isV2 = version === 'v2';

  return (
    <small
      data-testid="update-version"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '2px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        marginTop: '4px',
        background: isV2 ? 'rgba(139, 92, 246, 0.22)' : 'rgba(14, 165, 233, 0.18)',
        border: isV2
          ? '1px solid rgba(167, 139, 250, 0.55)'
          : '1px solid rgba(56, 189, 248, 0.45)',
        color: isV2 ? '#f5f3ff' : '#e0f2fe',
      }}
    >
      {isV2 ? 'Release v2 · Next Canary' : 'Release v1 · Stable'}
    </small>
  );
}
