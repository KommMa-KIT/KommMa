/**
 * FullscreenPanel.tsx
 *
 * Wraps arbitrary content and adds a fullscreen toggle in the top-right corner.
 * The content is rendered once, through a portal into a detached host element.
 * Toggling fullscreen only moves that host element in the DOM, between an inline
 * slot and a fixed overlay attached to the body. React therefore never remounts
 * the content (camera, layout and chart state survive), and the overlay does not
 * depend on the position of any ancestor, so it always fills the viewport.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2 } from 'lucide-react';

interface FullscreenPanelProps {
  children: (isFullscreen: boolean) => ReactNode;
}

const FullscreenPanel = ({ children }: FullscreenPanelProps) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  /** Detached element that holds the content and is moved between the two slots. */
  const [host] = useState(() => {
    const element = document.createElement('div');
    element.style.width  = '100%';
    element.style.height = '100%';
    return element;
  });

  const inlineSlotRef  = useRef<HTMLDivElement>(null);
  const overlaySlotRef = useRef<HTMLDivElement>(null);

  /** Moves the host into the slot that matches the current mode. */
  useLayoutEffect(() => {
    const slot = isFullscreen ? overlaySlotRef.current : inlineSlotRef.current;
    slot?.appendChild(host);
  }, [isFullscreen, host]);

  /** Removes the host when the panel unmounts. */
  useEffect(() => () => host.remove(), [host]);

  /** While fullscreen: close on Escape and lock the page scroll behind the overlay. */
  useEffect(() => {
    if (!isFullscreen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFullscreen(false);
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleButton = (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        setIsFullscreen((current) => !current);
      }}
      className="absolute top-2 right-2 z-10 p-1.5 rounded-md bg-white/90 border border-gray-200 text-gray-600 shadow-sm hover:bg-gray-100 hover:text-gray-900"
      aria-label={isFullscreen ? 'Vollbild schließen' : 'Vollbild öffnen'}
      title={isFullscreen ? 'Vollbild schließen' : 'Vollbild'}
    >
      {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
    </button>
  );

  return (
    <>
      {/* The content itself: rendered once, displayed wherever the host currently sits */}
      {createPortal(children(isFullscreen), host)}

      {isFullscreen ? (
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/60 p-4 sm:p-8"
            onClick={(event) => {
              if (event.target === event.currentTarget) setIsFullscreen(false);
            }}
          >
            <div className="relative w-full h-full bg-white rounded-lg overflow-hidden">
              <div ref={overlaySlotRef} className="w-full h-full" />
              {toggleButton}
            </div>
          </div>,
          document.body,
        )
      ) : (
        <div className="relative">
          <div ref={inlineSlotRef} />
          {toggleButton}
        </div>
      )}
    </>
  );
};

export default FullscreenPanel;