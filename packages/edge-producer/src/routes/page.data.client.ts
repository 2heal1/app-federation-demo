import { EDGE_NODES } from '../edge-data';
import type { EdgeOverviewData } from './page.data';

export const loader = (): EdgeOverviewData => ({
  renderedAt: new Date().toISOString(),
  renderSource: 'client-loader',
  activeColo: 'BROWSER',
  transport: 'csr-navigation',
  nodes: EDGE_NODES,
});
