import '@modern-js/runtime/registry/index';
import { createModernBridgeComponent } from '@modern-js/runtime/mf';
import { createRoot } from '@modern-js/runtime/react';

const EdgePulseRoot = createRoot({ route: '/' });

export default createModernBridgeComponent({
  rootComponent: EdgePulseRoot,
  isService: true,
});
