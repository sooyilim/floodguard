import React from "react";
import { WebView } from "react-native-webview";

export default function ARMeasurement() {
  return (
    <WebView
      originWhitelist={["*"]}
      source={require("../screens/humanScaleBar.html")}
      style={{ flex: 1 }}
    />
  );
}
