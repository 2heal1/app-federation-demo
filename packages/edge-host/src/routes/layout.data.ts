import type { LoaderFunctionArgs } from '@modern-js/runtime/router';

export interface HostLayoutData {
  hostColo: string;
  country: string;
  transport: 'binding' | 'http';
  renderMode: 'ssr' | 'csr';
  renderedAt: string;
}

export const loader = ({ request }: LoaderFunctionArgs): HostLayoutData => {
  const url = new URL(request.url);
  const transport =
    url.searchParams.get('transport') === 'http' ||
    request.headers.get('x-edge-transport') === 'http'
      ? 'http'
      : 'binding';
  const renderMode = url.searchParams.get('csr') === 'true' ? 'csr' : 'ssr';
  return {
    hostColo: (request.headers.get('x-edge-host-colo') || 'EDGE').toUpperCase(),
    country: (request.headers.get('x-edge-country') || 'XX').toUpperCase(),
    transport,
    renderMode,
    renderedAt: new Date().toISOString(),
  };
};
