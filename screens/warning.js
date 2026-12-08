import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  LayoutAnimation,
  Platform,
  UIManager,
  RefreshControl,
} from "react-native";
import axios from "axios";

if (Platform.OS === "android") {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

const CATEGORY_LABELS = {
  thunderstorm: "Thunderstorm",
  heavy_rain: "Continuous Heavy Rain",
  strong_wind_and_rough_sea: "Strong Wind & Rough Sea",
  tropical_cyclone: "Tropical Cyclone",
  earthquake_and_tsunami: "Earthquake / Tsunami",
};

const WeatherAlertsScreen = () => {
  const [warnings, setWarnings] = useState({});
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchWarnings = async () => {
    try {
      const response = await axios.get("https://api.data.gov.my/weather/warning");
      const results = response.data.results || [];

      const grouped = {};
      for (const item of results) {
        const category = item.warning_category;
        if (!grouped[category]) grouped[category] = [];
        grouped[category].push(item);
      }

      setWarnings(grouped);
    } catch (err) {
      console.error("Failed to fetch warnings:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchWarnings();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWarnings();
  };

  const toggleExpand = (category) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={{ marginTop: 10 }}>Loading warnings...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* <Text style={styles.title}>Malaysia Weather Warnings</Text> */}

      {Object.keys(CATEGORY_LABELS).map((categoryKey) => {
        const data = warnings[categoryKey] || [];
        const isOpen = expanded[categoryKey];

        return (
          <View key={categoryKey} style={styles.section}>
            <TouchableOpacity onPress={() => toggleExpand(categoryKey)} style={styles.header}>
              <Text style={styles.headerTitle}>{CATEGORY_LABELS[categoryKey]}</Text>
              <Text style={styles.headerIcon}>{isOpen ? "−" : "+"}</Text>
            </TouchableOpacity>

            {isOpen && data.length === 0 && (
              <Text style={styles.noWarning}>No active warnings</Text>
            )}

            {isOpen &&
              data.map((item, idx) => (
                <View key={idx} style={styles.card}>
                  <Text style={styles.cardTitle}>{item.warning_issue?.title_en || "Warning"}</Text>
                  <Text style={styles.cardTime}>
                    {`From: ${new Date(item.valid_from).toLocaleString()}`}
                    {"\n"}
                    {`To:   ${new Date(item.valid_to).toLocaleString()}`}
                  </Text>
                  <Text style={styles.cardText}>{item.text_en}</Text>
                  <Text style={styles.cardInstruction}>
                    ⚠️ {item.instruction_en || "Stay alert and safe."}
                  </Text>
                </View>
              ))}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 16,
    backgroundColor: "#f9fafb",
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 80,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    color: "#1e3a8a",
    marginBottom: 20,
  },
  section: {
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#e0f2fe",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#0369a1",
  },
  headerIcon: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#0369a1",
  },
  noWarning: {
    padding: 10,
    textAlign: "center",
    color: "#6b7280",
  },
  card: {
    backgroundColor: "#fffbea",
    borderRadius: 10,
    padding: 14,
    marginTop: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#facc15",
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#b45309",
    marginBottom: 4,
  },
  cardTime: {
    fontSize: 13,
    color: "#6b7280",
    marginBottom: 4,
  },
  cardText: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 6,
  },
  cardInstruction: {
    fontSize: 14,
    fontStyle: "italic",
    color: "#dc2626",
  },
});

export default WeatherAlertsScreen;
