import type { LoaderFunctionArgs } from '@modern-js/runtime/router';

export interface ClassicHostLoaderData {
  productVersion: 'v1' | 'v2';
  reviewVersion: 'v1' | 'v2';
  delayMs: number;
  cacheEpoch: number;
  hostColo: string;
}

export async function loader({
  request,
}: LoaderFunctionArgs): Promise<ClassicHostLoaderData> {
  return {
    productVersion:
      request.headers.get('x-demo-product-version') === 'v2' ? 'v2' : 'v1',
    reviewVersion:
      request.headers.get('x-demo-review-version') === 'v2' ? 'v2' : 'v1',
    delayMs: Number(request.headers.get('x-demo-delay-ms') || '0') || 0,
    cacheEpoch: Number(request.headers.get('x-demo-cache-epoch') || '1') || 1,
    hostColo: request.headers.get('x-edge-host-colo') || 'EDGE',
  };
}
