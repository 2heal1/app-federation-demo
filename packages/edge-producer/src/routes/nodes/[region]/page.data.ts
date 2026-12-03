import type { LoaderFunctionArgs } from '@modern-js/runtime/router';
import { type EdgePopNode, findEdgeNode } from '../../../edge-data';

export interface EdgeNodeDetailData {
  node: EdgePopNode;
  servedFrom: 'edge-service-ssr' | 'client-loader';
  timestamp: string;
}

export const loader = ({ params }: LoaderFunctionArgs): EdgeNodeDetailData => {
  const region = params.region || 'HKG';
  return {
    node: findEdgeNode(region),
    servedFrom: 'edge-service-ssr',
    timestamp: new Date().toISOString(),
  };
};
