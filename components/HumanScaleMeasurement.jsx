import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Keyboard,
  ScrollView,
} from "react-native";
import DropDownPicker from "react-native-dropdown-picker";

const positions = [
  { label: "Knee", value: 0.25 },
  { label: "Waist", value: 0.45 },
  { label: "Chest", value: 0.65 },
  { label: "Head", value: 1 },
];

export default function HumanScaleMeasurement({ onComplete, onCancel }) {
  const [height, setHeight] = useState(170);
  const [position, setPosition] = useState(0.25);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("");
  const [waterPx, setWaterPx] = useState(0);
  const [inputError, setInputError] = useState("");
  const [score, setScore] = useState(null);

  const humanHeightPx = 400;

  // 计算水深并映射分数
  const handleMeasure = () => {
    Keyboard.dismiss();
    if (!height || isNaN(height) || height < 100 || height > 220) {
      setInputError("Please enter a valid height (100–220 cm)");
      setResult("");
      setWaterPx(0);
      return;
    }
    setInputError("");
    const waterHeight = height * position;
    const waterDepthM = waterHeight / 100;
    const ratio = humanHeightPx / height;
    const waterPxVal = waterHeight * ratio;
    setWaterPx(waterPxVal);

    let status = "";
    if (position <= 0.25) {
      status = "Normal - Low Risk";
    } else if (position <= 0.45) {
      status = "Alert - Medium Risk";
    } else if (position <= 0.65) {
      status = "Critical - High Risk!";
    } else {
      status = "Danger! Life-threatening water level!";
    }

    // 匹配你的水位分数
    let calculatedScore = 5;
    if (waterDepthM < 0.5) calculatedScore = 5;
    else if (waterDepthM < 1.0) calculatedScore = 10;
    else if (waterDepthM < 3.0) calculatedScore = 12;
    else calculatedScore = 15;

    setScore(calculatedScore);
    setResult(
      `Estimated water depth: ${Math.round(
        waterHeight
      )} cm (${waterDepthM.toFixed(
        2
      )} m)\n${status}\nRisk Score: ${calculatedScore}`
    );
  };

  return (
    <View style={styles.wrapper}>
      {/* 右上角关闭按钮 */}
      <TouchableOpacity style={styles.closeIcon} onPress={onCancel}>
        <Text style={{ fontSize: 22, color: "#333" }}>×</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Flood Water Level Measurement</Text>
      <Text style={styles.subtitle}>
        Enter your height and select where the water reaches on your body.
      </Text>

      <View style={styles.inputRow}>
        <Text style={styles.label}>Your Height (cm):</Text>
        <TextInput
          style={[styles.input, inputError ? styles.inputError : null]}
          keyboardType="numeric"
          value={String(height)}
          onChangeText={(v) => setHeight(Number(v))}
          maxLength={3}
          placeholder="e.g. 170"
        />
      </View>
      {inputError ? <Text style={styles.errorText}>{inputError}</Text> : null}

      <View style={styles.inputRow}>
        <Text style={styles.label}>Water reaches:</Text>
        <View style={{ flex: 1, zIndex: 10 }}>
          <DropDownPicker
            open={open}
            value={position}
            items={positions}
            setOpen={setOpen}
            setValue={setPosition}
            setItems={() => {}}
            containerStyle={{ height: 40 }}
            style={{ backgroundColor: "#fff" }}
            dropDownContainerStyle={{ backgroundColor: "#eee" }}
            placeholder="Select position"
            textStyle={{ fontSize: 16 }}
            listItemLabelStyle={{ fontSize: 16 }}
          />
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.button,
          (!height || isNaN(height) || height < 100 || height > 220) &&
            styles.buttonDisabled,
        ]}
        onPress={handleMeasure}
        disabled={!height || isNaN(height) || height < 100 || height > 220}
      >
        <Text style={styles.buttonText}>Measure Water Level</Text>
      </TouchableOpacity>

      {/* 优化：测量结果显示在人体刻度条下方 */}
      {result ? (
        <View style={styles.resultBox}>
          <Text style={styles.result}>{result}</Text>
          <TouchableOpacity
            style={[styles.button, { marginTop: 10 }]}
            onPress={() => {
              if (score !== null && onComplete) onComplete(score);
            }}
          >
            <Text style={styles.buttonText}>Confirm</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={styles.container}>
        <View style={styles.human}>
          <View style={[styles.water, { height: waterPx }]} />
        </View>
      </View>

      {/* 底部关闭按钮 */}
      <TouchableOpacity
        style={[styles.button, { backgroundColor: "#ccc", marginTop: 10 }]}
        onPress={onCancel}
      >
        <Text style={[styles.buttonText, { color: "#333" }]}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#f0f8ff",
    padding: 20,
    position: "relative",
  },
  closeIcon: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 99,
    padding: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#005577",
    textAlign: "center",
    marginBottom: 6,
    marginTop: 10,
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 12,
    fontSize: 14,
    color: "#444",
  },
  inputRow: { flexDirection: "row", alignItems: "center", marginVertical: 8 },
  label: { fontSize: 16, marginRight: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    padding: 6,
    width: 80,
    backgroundColor: "#fff",
    textAlign: "center",
  },
  inputError: {
    borderColor: "red",
  },
  errorText: {
    color: "red",
    fontSize: 14,
    marginTop: 4,
    textAlign: "center",
  },
  button: {
    backgroundColor: "#005577",
    padding: 12,
    borderRadius: 8,
    marginVertical: 14,
    alignSelf: "center",
    minWidth: 180,
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: "#ccc",
  },
  buttonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  container: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    marginTop: 20,
  },
  human: {
    width: 100,
    height: 400,
    backgroundColor: "#eee",
    borderColor: "#333",
    borderWidth: 2,
    borderRadius: 20,
    position: "relative",
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  water: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,100,255,0.6)",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  resultBox: {
    marginTop: 18,
    marginBottom: 8,
    padding: 12,
    backgroundColor: "#e6f7ff",
    borderRadius: 10,
    alignItems: "center",
    minHeight: 60,
  },
  result: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#005577",
    textAlign: "center",
    whiteSpace: "pre-line",
  },
});
