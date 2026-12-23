import { useImperativeHandle, useRef } from 'react';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';

import type { PoseCameraProps } from './PoseCamera.types';

type WebViewHandle = { injectJavaScript: (js: string) => void };
// Typen von react-native-webview passen noch nicht zu React 19; zur Laufzeit ist es dieselbe Komponente.
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

/** Kamerabild mit Körperlinien. Die Erkennung läuft in der Seite aus lib/pose/cameraPage.ts. */
export function PoseCamera({ html, onMessage, background, ref }: PoseCameraProps) {
  const web = useRef<WebViewHandle>(null);
  useImperativeHandle(ref, () => ({
    send: (c) => web.current?.injectJavaScript(`window.visionCmd && window.visionCmd(${JSON.stringify(c)}); true;`),
  }));
  return (
    <WebView
      ref={web}
      source={{ html, baseUrl: 'https://localhost/' }}
      originWhitelist={['*']}
      onMessage={(e) => onMessage(e.nativeEvent.data)}
      javaScriptEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      style={{ flex: 1, backgroundColor: background }}
    />
  );
}
