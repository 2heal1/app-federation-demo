import '@modern-js/runtime/registry/index';
import { createModernBridgeComponent } from '@modern-js/runtime/mf';
import { createRoot } from '@modern-js/runtime/react';

const ReviewsV2Root = createRoot({ route: '/v2' });

export default createModernBridgeComponent({
  rootComponent: ReviewsV2Root,
  isService: true,
});
