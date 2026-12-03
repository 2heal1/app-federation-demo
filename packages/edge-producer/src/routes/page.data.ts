import type { LoaderFunctionArgs } from '@modern-js/runtime/router';
import { EDGE_NODES, type EdgePopNode } from '../edge-data';

export interface EdgeOverviewData {
  renderedAt: string;
  renderSource: 'edge-service-ssr' | 'client-loader';
  activeColo: string;
  transport: string;
  nodes: EdgePopNode[];
}

export const loader = ({ request }: LoaderFunctionArgs): EdgeOverviewData => {
  const activeColo = (
    request.headers.get('x-edge-host-colo') || 'EDGE'
  ).toUpperCase();
  const transport = request.headers.get('x-edge-transport') || 'service-binding';
  return {
    renderedAt: new Date().toISOString(),
    renderSource: 'edge-service-ssr',
    activeColo,
    transport,
    nodes: EDGE_NODES,
  };
};
