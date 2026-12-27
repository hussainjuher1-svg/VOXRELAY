import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import './walkthrough-modal.css';

const VIDEO_SRC = '/videos/voxrelay-walkthrough.mp4';

let supportsDisplayTransition: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(typeof window !== 'undefined' && window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

export function WalkthroughModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const closingRef = useRef(false);
  const [videoError, setVideoError] = useState(false);

  const resetVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    try {
      video.currentTime = 0;
    } catch {
      // Ignore if media metadata has not loaded yet.
    }
  }, []);

  const requestClose = useCallback(async () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current) return;
    closingRef.current = true;
    resetVideo();

    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = typeof dialog.getAnimations === 'function' ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 450)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) {
        closingRef.current = false;
        return;
      }
      dialog.removeAttribute('data-closing');
    }

    dialog.close();
    closingRef.current = false;
  }, [resetVideo]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      closingRef.current = false;
      dialog.removeAttribute('data-closing');
      if (!dialog.open) {
        dialog.showModal();
      }
      const video = videoRef.current;
      if (video) {
        video.load();
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay may be blocked by browser policy; user can click Play.
          });
        }
      }
    } else if (dialog.open) {
      void requestClose();
    }
  }, [open, requestClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      void requestClose();
    };

    const handleNativeClose = () => {
      resetVideo();
      setVideoError(false);
      onClose();
    };

    // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari).
    const handleBackdropClick = (event: MouseEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        void requestClose();
      }
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleNativeClose);
    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleNativeClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose, requestClose, resetVideo]);

  return (
    <dialog
      ref={dialogRef}
      className="vr-wm-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="vr-wm-head">
        <div className="vr-wm-titles">
          <h2 id={titleId} className="vr-wm-heading">
            How VOXRELAY works
          </h2>
          <p className="vr-wm-sub">2:54 walkthrough</p>
        </div>
        <button
          type="button"
          className="vr-wm-close"
          onClick={() => void requestClose()}
          aria-label="Close walkthrough video"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="vr-wm-stage">
        <video
          ref={videoRef}
          className="vr-wm-video"
          src={VIDEO_SRC}
          controls
          playsInline
          preload="metadata"
          onLoadStart={() => setVideoError(false)}
          onError={() => setVideoError(true)}
        >
          <track kind="captions" label="English" />
        </video>
        {videoError ? (
          <div className="vr-wm-fallback" role="alert">
            <strong>Walkthrough video unavailable</strong>
            <p>
              The video file could not be loaded. Confirm it is placed at
              public/videos/voxrelay-walkthrough.mp4 and refresh this page.
            </p>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
