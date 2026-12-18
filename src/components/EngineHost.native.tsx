import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { hostLost, hostReady, receive, type HostMessage } from '../lib/engine/native/bridge';
import { STOCKFISH_PAGE_HTML } from '../lib/engine/native/stockfishPage.generated';

// Hermes can't run WebAssembly, so on iPhone Stockfish lives in this hidden
// WebView: one Web Worker per engine, each on its own thread. Mounted once in
// the root layout; engines anywhere in the app reach it through the bridge.

/** Gives the page a real origin so its blob: worker and .wasm URLs load. */
const BASE_URL = 'https://engine.blunderbuster.invalid/';

export function EngineHost() {
  const webView = useRef<ComponentRef<typeof WebView>>(null);
  // Bumped to remount the WebView after its process dies.
  const [generation, setGeneration] = useState(0);

  const restart = () => {
    hostLost();
    setGeneration((g) => g + 1);
  };

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        key={generation}
        ref={webView}
        source={{ html: STOCKFISH_PAGE_HTML, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        javaScriptEnabled
        webviewDebuggingEnabled={__DEV__}
        onMessage={(event: WebViewMessageEvent) => {
          const result = receive(event.nativeEvent.data);
          if (result === 'ready') {
            hostReady((message: HostMessage) => {
              webView.current?.injectJavaScript(`window.__engine(${JSON.stringify(message)});true;`);
            });
          } else if (result && __DEV__) {
            console.warn('Stockfish page failed to start:', result.fatal);
          }
        }}
        // iOS reclaims WebView processes under memory pressure; start over.
        onContentProcessDidTerminate={restart}
        onRenderProcessGone={restart}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Off screen but still laid out, so iOS keeps the page running.
  hidden: { position: 'absolute', width: 1, height: 1, left: -10, top: -10, opacity: 0 },
});
