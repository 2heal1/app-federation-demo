import type { LoaderFunctionArgs } from '@modern-js/runtime/router';
import { findEdgeNode } from '../../../edge-data';
import type { EdgeNodeDetailData } from './page.data';

export const loader = ({ params }: LoaderFunctionArgs): EdgeNodeDetailData => ({
  node: findEdgeNode(params.region || 'HKG'),
  servedFrom: 'client-loader',
  timestamp: new Date().toISOString(),
});
