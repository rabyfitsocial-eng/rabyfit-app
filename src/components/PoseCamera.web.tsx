import { useEffect, useImperativeHandle, useRef } from 'react';

import type { PoseCameraProps } from './PoseCamera.types';

/** Im Browser gibt es keine WebView. Dieselbe Seite läuft hier in einem iframe, zurzeit nur für das Beispiel. */
export function PoseCamera({ html, onMessage, background, ref }: PoseCameraProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  });
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data === 'string') handler.current(e.data);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  useImperativeHandle(ref, () => ({
    send: (c) => frame.current?.contentWindow?.postMessage({ vision: c }, '*'),
  }));
  return <iframe ref={frame} srcDoc={html} title="Vision" style={{ flex: 1, width: '100%', height: '100%', border: 0, background }} />;
}
