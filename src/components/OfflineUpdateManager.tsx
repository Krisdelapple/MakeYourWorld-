import { useEffect } from 'react';
import { toast } from 'sonner';

const VERSION_KEY = 'myw-installed-site-version';

/** Registers offline support and announces published site updates. */
export function OfflineUpdateManager() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let registration: ServiceWorkerRegistration | undefined;
    let reloading = false;

    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    navigator.serviceWorker.register('/sw.js').then(async (result) => {
      registration = result;
      await registration.update().catch(() => undefined);

      const announceUpdate = async () => {
        try {
          const response = await fetch('/app-version.json', { cache: 'no-store' });
          if (!response.ok) return;
          const data = await response.json() as { version?: string; message?: string };
          if (!data.version) return;

          const previous = localStorage.getItem(VERSION_KEY);
          if (previous && previous !== data.version) {
            toast(data.message || 'O Make Your World foi atualizado.', {
              duration: Infinity,
              action: {
                label: 'Atualizar agora',
                onClick: () => window.location.reload(),
              },
            });
          }
          localStorage.setItem(VERSION_KEY, data.version);
        } catch {
          // Offline: keep using the cached version without showing an error.
        }
      };

      await announceUpdate();

      if (registration.waiting && navigator.serviceWorker.controller) {
        toast('Uma atualização está pronta para instalar.', {
          duration: Infinity,
          action: {
            label: 'Atualizar agora',
            onClick: () => registration?.waiting?.postMessage({ type: 'SKIP_WAITING' }),
          },
        });
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration?.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            toast('Uma atualização do Make Your World está pronta.', {
              duration: Infinity,
              action: {
                label: 'Atualizar agora',
                onClick: () => registration?.waiting?.postMessage({ type: 'SKIP_WAITING' }),
              },
            });
          }
        });
      });
    }).catch(() => {
      // Registration can fail in preview environments or when offline on first launch.
    });

    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  return null;
}
