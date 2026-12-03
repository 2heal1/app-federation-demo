import type { ModuleFederationRuntimePlugin } from '@module-federation/enhanced/runtime';

export default function edgeManifestBindingPlugin(): ModuleFederationRuntimePlugin {
  return {
    name: 'edge-manifest-binding',
    fetch(url, options) {
      const fn = (globalThis as { __EDGE_MANIFEST_FETCH__?: typeof fetch })
        .__EDGE_MANIFEST_FETCH__;
      if (typeof fn === 'function') {
        return fn(url, options) as any;
      }
      return undefined as any;
    },
  };
}
