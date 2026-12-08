import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

export default function CameraWaterLevelModal({ visible, onClose }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [lineY, setLineY] = useState(300); // 水位线默认位置
  const [heightPercent, setHeightPercent] = useState(0);

  React.useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  // 拖动水位线
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, gestureState) => {
      const y = Math.max(80, Math.min(gestureState.moveY, 600));
      setLineY(y);
      setHeightPercent((((600 - y) / 600) * 100).toFixed(1)); // 600为屏幕高度
    },
  });

  if (!permission) {
    return (
      <View>
        <Text>Requesting camera permission...</Text>
      </View>
    );
  }
  if (!permission.granted) {
    return (
      <View>
        <Text>No access to camera</Text>
        <TouchableOpacity onPress={requestPermission}>
          <Text>Grant Camera Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="slide">
      <CameraView style={{ flex: 1 }}>
        <View style={styles.overlay}>
          {/* 水位线 */}
          <View
            {...panResponder.panHandlers}
            style={[styles.waterLine, { top: lineY }]}
          >
            <Text style={styles.lineText}>水位线 (拖动调整)</Text>
          </View>
          {/* 实时显示高度比例 */}
          <View style={styles.percentBox}>
            <Text style={styles.percentText}>
              水位线高度占屏幕: {heightPercent}%
            </Text>
          </View>
          {/* 关闭按钮 */}
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>关闭</Text>
          </TouchableOpacity>
        </View>
      </CameraView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "transparent" },
  waterLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "red",
    justifyContent: "center",
    alignItems: "center",
  },
  lineText: {
    position: "absolute",
    top: -25,
    color: "white",
    fontWeight: "bold",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  percentBox: {
    position: "absolute",
    top: 60,
    left: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: 8,
    borderRadius: 8,
  },
  percentText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  closeButton: {
    position: "absolute",
    bottom: 40,
    alignSelf: "center",
    backgroundColor: "black",
    padding: 12,
    borderRadius: 8,
  },
  closeText: { color: "white", fontSize: 16 },
});
