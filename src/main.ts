import { ObservatoryEngine } from '@/scene/observatory-engine';
import { ConsoleController } from '@/ui/console-controller';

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
