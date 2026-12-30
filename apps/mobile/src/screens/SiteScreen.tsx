import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, findNodeHandle, Linking, PixelRatio, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import MedicationAlarm from "../../modules/medication-alarm";
import { eventScript, READY_SCRIPT, readMessage, startScript, TODAY_SCRIPT, type AppEvent, type SiteMessage } from "../bridge";
import { API_URL, VERSION, WEB_URL } from "../config";
import { destinationOf, originOf } from "../navigation";
import { colors } from "../theme";
import { useAlarms } from "../use-alarms";
import { AlarmSettingsScreen } from "./AlarmSettingsScreen";
import { OfflineScreen } from "./OfflineScreen";
import { WaitingScreen } from "./WaitingScreen";

const WAIT_LIMIT_MS = 100_000;
const RELOAD_MS = 5_000;
const MAX_TEXT_ZOOM = 1.3;
const START_SCRIPT = startScript(VERSION);
const OFFLINE_ERRORS = [-2, -6];

type Phase = "waiting" | "open" | "offline" | "unavailable";

const textZoom = () => Math.round(Math.min(Math.max(PixelRatio.getFontScale(), 1), MAX_TEXT_ZOOM) * 100);

export function SiteScreen() {
  const { alarms, readiness, check } = useAlarms();
  const [phase, setPhase] = useState<Phase>("waiting");
  const [attempt, setAttempt] = useState(0);
  const [isPrepared, setIsPrepared] = useState(false);
  const [showsSettings, setShowsSettings] = useState(false);
  const webView = useRef<WebView>(null);
  const frame = useRef<View>(null);
  const canGoBack = useRef(false);
  const isReady = useRef(false);
  const hasNoNetwork = useRef(false);
  const reload = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const tellSite = useCallback((event: AppEvent) => webView.current?.injectJavaScript(eventScript(event)), []);

  const tellStatus = useCallback(() => {
    const { problems } = MedicationAlarm.getReadiness();
    tellSite({ type: "alarm-status", ready: problems.length === 0, problems });
  }, [tellSite]);

  const retry = useCallback(() => {
    clearTimeout(reload.current);
    isReady.current = false;
    canGoBack.current = false;
    hasNoNetwork.current = false;
    setIsPrepared(false);
    setPhase("waiting");
    setAttempt((count) => count + 1);
  }, []);

  useEffect(() => {
    if (phase !== "waiting") return;
    const timeout = setTimeout(() => {
      clearTimeout(reload.current);
      setPhase("unavailable");
    }, WAIT_LIMIT_MS);
    return () => clearTimeout(timeout);
  }, [phase, attempt]);

  useEffect(() => {
    if (phase !== "offline" && phase !== "unavailable") return;
    const online = MedicationAlarm.addListener("onOnline", retry);
    return () => online.remove();
  }, [phase, retry]);

  useEffect(() => {
    const delivered = MedicationAlarm.addListener("onDelivered", () => tellSite({ type: "doses-changed" }));
    return () => delivered.remove();
  }, [tellSite]);

  useEffect(() => {
    function openMedicines() {
      if (!MedicationAlarm.takeMedicinesRequest()) return;
      setShowsSettings(false);
      if (isReady.current) webView.current?.injectJavaScript(TODAY_SCRIPT);
    }
    openMedicines();
    const requested = MedicationAlarm.addListener("onMedicinesRequested", openMedicines);
    const active = AppState.addEventListener("change", (state) => state === "active" && openMedicines());
    return () => {
      requested.remove();
      active.remove();
    };
  }, []);

  useEffect(() => {
    if (phase !== "open") return;
    tellStatus();
    const active = AppState.addEventListener("change", (state) => state === "active" && tellStatus());
    return () => active.remove();
  }, [phase, readiness, tellStatus]);

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (showsSettings) {
        setShowsSettings(false);
        return true;
      }
      if (phase !== "open" || !canGoBack.current) return false;
      webView.current?.goBack();
      return true;
    });
    return () => back.remove();
  }, [phase, showsSettings]);

  useEffect(() => () => clearTimeout(reload.current), []);

  function prepare() {
    const tag = findNodeHandle(frame.current);
    const done = () => setIsPrepared(true);
    if (tag === null) return done();
    MedicationAlarm.prepareWebView(tag, START_SCRIPT, originOf(WEB_URL) ?? WEB_URL).then(done, done);
  }

  function openOutside(url: string) {
    if (destinationOf(url, WEB_URL) === "outside") Linking.openURL(url).catch(() => undefined);
  }

  function waitAndReload() {
    clearTimeout(reload.current);
    isReady.current = false;
    setPhase("waiting");
    reload.current = setTimeout(() => webView.current?.reload(), RELOAD_MS);
  }

  function handleLoadEnd() {
    if (hasNoNetwork.current) return;
    webView.current?.injectJavaScript(READY_SCRIPT);
    if (!isReady.current && phase === "waiting") waitAndReload();
  }

  function handleError(code: number) {
    if (!OFFLINE_ERRORS.includes(code)) return waitAndReload();
    clearTimeout(reload.current);
    isReady.current = false;
    hasNoNetwork.current = true;
    setPhase("offline");
  }

  function handleSession(message: Extract<SiteMessage, { type: "session" }>) {
    const { connected } = MedicationAlarm.getState();
    if (message.access === "device") {
      MedicationAlarm.connect(API_URL, message.token, message.personId);
      if (!connected && MedicationAlarm.getReadiness().problems.length > 0) setShowsSettings(true);
    } else if (connected) {
      MedicationAlarm.disconnect();
    }
    tellStatus();
  }

  function handleMessage({ nativeEvent }: WebViewMessageEvent) {
    const message = readMessage(nativeEvent.data, nativeEvent.url, WEB_URL);
    switch (message?.type) {
      case "page-ready":
        clearTimeout(reload.current);
        isReady.current = true;
        return setPhase("open");
      case "session":
        return handleSession(message);
      case "doses-changed":
        return MedicationAlarm.sync();
      case "open-alarm-settings":
        check();
        return setShowsSettings(true);
    }
  }

  const isCovered = phase !== "open" || showsSettings;

  return (
    <View style={styles.fill}>
      <View
        key={attempt}
        ref={frame}
        collapsable={false}
        style={styles.fill}
        importantForAccessibility={isCovered ? "no-hide-descendants" : "auto"}
        onLayout={isPrepared ? undefined : prepare}
      >
        <WebView
          ref={webView}
          style={styles.site}
          source={isPrepared ? { uri: WEB_URL } : undefined}
          originWhitelist={["*"]}
          injectedJavaScriptBeforeContentLoaded={START_SCRIPT}
          domStorageEnabled
          allowFileAccess={false}
          allowFileAccessFromFileURLs={false}
          allowUniversalAccessFromFileURLs={false}
          mixedContentMode="never"
          thirdPartyCookiesEnabled={false}
          saveFormDataDisabled
          geolocationEnabled={false}
          webviewDebuggingEnabled={__DEV__}
          setBuiltInZoomControls={false}
          overScrollMode="never"
          textZoom={textZoom()}
          onShouldStartLoadWithRequest={({ url }) => {
            if (destinationOf(url, WEB_URL) === "inside") return true;
            openOutside(url);
            return false;
          }}
          onOpenWindow={({ nativeEvent }) => openOutside(nativeEvent.targetUrl)}
          onNavigationStateChange={({ url, canGoBack: canReturn }) => {
            canGoBack.current = canReturn;
            if (url && destinationOf(url, WEB_URL) !== "inside") retry();
          }}
          onLoadEnd={isPrepared ? handleLoadEnd : undefined}
          onError={({ nativeEvent }) => handleError(nativeEvent.code)}
          onHttpError={({ nativeEvent }) => {
            if (nativeEvent.statusCode >= 500 || nativeEvent.statusCode === 429) waitAndReload();
          }}
          onRenderProcessGone={retry}
          onMessage={handleMessage}
        />
      </View>

      {phase === "waiting" && <WaitingScreen />}
      {(phase === "offline" || phase === "unavailable") && (
        <OfflineScreen isOffline={phase === "offline"} alarms={alarms} onRetry={retry} />
      )}
      {showsSettings && (
        <AlarmSettingsScreen
          alarms={alarms}
          readiness={readiness}
          onChecked={check}
          onClose={() => setShowsSettings(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  site: { flex: 1, backgroundColor: colors.background },
});
