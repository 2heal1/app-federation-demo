import type { LoaderFunctionArgs } from '@modern-js/runtime/router';
import type { HostLayoutData } from './layout.data';

export const loader = ({ request }: LoaderFunctionArgs): HostLayoutData => {
  const url = new URL(request.url);
  return {
    hostColo: 'EDGE',
    country: 'CLIENT',
    transport: url.searchParams.get('transport') === 'http' ? 'http' : 'binding',
    renderMode: url.searchParams.get('csr') === 'true' ? 'csr' : 'ssr',
    renderedAt: new Date().toISOString(),
  };
};
