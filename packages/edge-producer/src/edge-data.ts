export interface EdgePopNode {
  colo: string;
  city: string;
  region: string;
  tempC: number;
  condition: string;
  isolateColdMs: number;
  ndjsonRenderMs: number;
  activeStreams: number;
  tier: 'Tier-1 Edge' | 'Core PoP';
}

export const EDGE_NODES: EdgePopNode[] = [
  {
    colo: 'HKG',
    city: 'Hong Kong',
    region: 'APAC East',
    tempC: 24,
    condition: 'Clear Breeze',
    isolateColdMs: 1.4,
    ndjsonRenderMs: 1.8,
    activeStreams: 1842,
    tier: 'Tier-1 Edge',
  },
  {
    colo: 'SIN',
    city: 'Singapore',
    region: 'APAC South',
    tempC: 29,
    condition: 'Warm Humid',
    isolateColdMs: 1.6,
    ndjsonRenderMs: 2.1,
    activeStreams: 1520,
    tier: 'Tier-1 Edge',
  },
  {
    colo: 'NRT',
    city: 'Tokyo',
    region: 'APAC North',
    tempC: 15,
    condition: 'Crisp Clear',
    isolateColdMs: 1.3,
    ndjsonRenderMs: 1.7,
    activeStreams: 2110,
    tier: 'Tier-1 Edge',
  },
  {
    colo: 'SJC',
    city: 'San Jose',
    region: 'US West',
    tempC: 17,
    condition: 'Coastal Sun',
    isolateColdMs: 1.2,
    ndjsonRenderMs: 1.5,
    activeStreams: 2680,
    tier: 'Core PoP',
  },
  {
    colo: 'LHR',
    city: 'London',
    region: 'Europe West',
    tempC: 11,
    condition: 'Partly Cloudy',
    isolateColdMs: 1.5,
    ndjsonRenderMs: 1.9,
    activeStreams: 1940,
    tier: 'Core PoP',
  },
  {
    colo: 'FRA',
    city: 'Frankfurt',
    region: 'Europe Central',
    tempC: 9,
    condition: 'Cool Overcast',
    isolateColdMs: 1.4,
    ndjsonRenderMs: 1.8,
    activeStreams: 2295,
    tier: 'Core PoP',
  },
];

export function findEdgeNode(colo: string): EdgePopNode {
  const upper = colo.toUpperCase();
  return (
    EDGE_NODES.find(node => node.colo === upper) || {
      colo: upper || 'EDGE',
      city: upper === 'LOCAL' ? 'Local Wrangler' : `${upper} Edge PoP`,
      region: 'Nearest Cloudflare PoP',
      tempC: 21,
      condition: 'Optimal',
      isolateColdMs: 1.2,
      ndjsonRenderMs: 1.6,
      activeStreams: 1420,
      tier: 'Tier-1 Edge',
    }
  );
}
