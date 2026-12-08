// 1. import { View, Text, StatusBar, Platform } from "react-native";
// import React from "react";

// export default function ScreenWrapper({ children }) {
//   let statusBarHeight = StatusBar.currentHeight
//     ? StatusBar.currentHeight
//     : Platform.OS == "ios"
//     ? 30
//     : 0;
//   return <View style={{ paddingTop: statusBarHeight }}>{children}</View>;
// }
// 2. import { View, StatusBar, Platform, StyleSheet } from "react-native";
// import React from "react";

// export default function ScreenWrapper({ children }) {
//   let statusBarHeight = StatusBar.currentHeight ? StatusBar.currentHeight : Platform.OS === "ios" ? 50 : 0;

//   return (
//     <View style={[styles.container, { paddingTop: statusBarHeight }]}>
//       {children}
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },
// });

import { View, Text, StatusBar, Platform, StyleSheet } from "react-native";
import React from "react";

// Helper function to recursively wrap any string children in Text components
const wrapTextNodes = (children) => {
  if (typeof children === 'string') {
    return <Text>{children}</Text>;
  }

  if (Array.isArray(children)) {
    return children.map((child, index) => 
      <React.Fragment key={index}>{wrapTextNodes(child)}</React.Fragment>
    );
  }

  if (React.isValidElement(children)) {
    // If it already has children, recursively wrap those too
    if (children.props && children.props.children) {
      return React.cloneElement(
        children,
        { ...children.props },
        wrapTextNodes(children.props.children)
      );
    }
  }

  return children;
};

export default function ScreenWrapper({ children }) {
  let statusBarHeight = StatusBar.currentHeight
    ? StatusBar.currentHeight
    : Platform.OS === "ios"
    ? 50
    : 0;

  return (
    <View style={[styles.container, { paddingTop: statusBarHeight }]}>
      {wrapTextNodes(children)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
