import '@modern-js/runtime/registry/index';
import { createModernBridgeComponent } from '@modern-js/runtime/mf';
import { createRoot } from '@modern-js/runtime/react';

const ReviewsV1Root = createRoot({ route: '/v1' });

export default createModernBridgeComponent({
  rootComponent: ReviewsV1Root,
  isService: true,
});
