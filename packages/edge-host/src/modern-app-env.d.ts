/// <reference types='@modern-js/app-tools/types' />

declare module 'edge_pulse_producer/EdgePulseApp' {
  import type { BridgeProvider } from '@modern-js/runtime/mf';
  const provider: BridgeProvider<{
    hostColo?: string;
    country?: string;
    transport?: string;
  }>;
  export default provider;
}
