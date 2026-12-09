import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import '@fontsource/geist-sans/400.css';
import '@fontsource/geist-sans/500.css';
import '@fontsource/geist-sans/600.css';
import 'katex/dist/katex.min.css';
import './styles/main.css';

import { ObservatoryEngine } from '@/scene/ObservatoryEngine';
import { ConsoleController } from '@/ui/ConsoleController';

function bootstrap(): void {
  const webglHost = document.getElementById('webgl-host');
  const hitOptical = document.getElementById('hit-optical');
  const hitGeometry = document.getElementById('hit-geometry');

  if (!webglHost || !hitOptical || !hitGeometry) {
    throw new Error('Missing required observatory DOM containers in index.html.');
  }

  let controller: ConsoleController | null = null;

  const engine = new ObservatoryEngine(webglHost, hitOptical, hitGeometry, {
    onFrame: (snapshot) => controller?.onFrame(snapshot),
    onParamsExternalChange: (params) => controller?.onParamsExternalChange(params),
  });

  controller = new ConsoleController(engine);
  engine.start();

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      engine.dispose();
    });
  }
}

bootstrap();
