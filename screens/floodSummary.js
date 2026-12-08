import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  RefreshControl,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { BarChart, PieChart, LineChart } from "react-native-chart-kit";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ref, get } from "firebase/database";
import { database } from "../config/firebase";
import ScreenWrapper from "../components/ScreenWrapper";
import BackButton from "../components/backButton";
import { theme } from "../theme/theme";
import DropDownPicker from "react-native-dropdown-picker";

const { width: screenWidth } = Dimensions.get("window");

export default function FloodSummary() {
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [floodData, setFloodData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summaryStats, setSummaryStats] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [availableStates, setAvailableStates] = useState([]);
  const [availableDistricts, setAvailableDistricts] = useState([]);
  const [stateOpen, setStateOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [stateItems, setStateItems] = useState(
    availableStates.map((s) => ({ label: s, value: s }))
  );
  const [districtItems, setDistrictItems] = useState(
    availableDistricts.map((d) => ({ label: d, value: d }))
  );
  const [floodReportsData, setFloodReportsData] = useState(null);
  const [floodsByLocationData, setFloodsByLocationData] = useState(null);

  useEffect(() => {
    loadFloodData();
  }, []);

  useEffect(() => {
    if (selectedState) {
      loadDistrictsForState(selectedState);
    }
  }, [selectedState]);

  useEffect(() => {
    if (floodData) {
      calculateSummaryStats();
      prepareChartData();
    }
  }, [floodData, selectedState, selectedDistrict]);

  useEffect(() => {
    setStateItems(availableStates.map((s) => ({ label: s, value: s })));
  }, [availableStates]);

  useEffect(() => {
    setDistrictItems(availableDistricts.map((d) => ({ label: d, value: d })));
  }, [availableDistricts]);

  const loadFloodData = async () => {
    try {
      setLoading(true);
      // 读取 floodReports
      const floodReportsRef = ref(database, "floodReports");
      const floodReportsSnap = await get(floodReportsRef);
      if (floodReportsSnap.exists()) {
        setFloodReportsData(floodReportsSnap.val());
      }

      // 读取 floodsByLocation
      const floodsByLocationRef = ref(database, "floodsByLocation");
      const floodsByLocationSnap = await get(floodsByLocationRef);
      if (floodsByLocationSnap.exists()) {
        setFloodsByLocationData(floodsByLocationSnap.val());
        setFloodData(floodsByLocationSnap.val()); // 你原来的 floodData
        setAvailableStates(Object.keys(floodsByLocationSnap.val()));
      }
    } catch (error) {
      console.error("Error loading flood data:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadDistrictsForState = (state) => {
    if (floodData && floodData[state]) {
      setAvailableDistricts(Object.keys(floodData[state]));
      setSelectedDistrict(""); // Reset district selection
    }
  };

  const calculateSummaryStats = () => {
    if (!floodData) return;

    let stats = {
      totalFloodReports: 0,
      totalApprovedReports: 0,
      totalPendingReports: 0,
      totalRejectedReports: 0,
      averageSeverityScore: 0,
      averageCoverageScore: 0,
      averageWaterLevelScore: 0,
      totalResponseScore: 0,
      ongoingFloods: 0,
      severityDistribution: {
        low: 0,
        moderate: 0,
        high: 0,
        "very high": 0,
        critical: 0,
      },
      lastUpdated: null,
    };

    const processData = (data) => {
      Object.values(data).forEach((item) => {
        if (typeof item === "object" && item !== null) {
          if (item.approvedReports !== undefined) {
            // This is a locality with flood data
            stats.totalFloodReports += item.totalReports || 0;
            stats.totalApprovedReports += item.approvedReports || 0;
            stats.totalPendingReports += item.pendingReports || 0;
            stats.totalRejectedReports += item.rejectedReports || 0;
            stats.totalResponseScore += item.totalSupports || 0;

            if (item.floodDuration?.isOngoing) {
              stats.ongoingFloods++;
            }

            const severity = item.severity?.toLowerCase();
            if (stats.severityDistribution[severity] !== undefined) {
              stats.severityDistribution[severity]++;
            }

            if (item.floodDuration?.lastActivity) {
              const lastActivity = new Date(item.floodDuration.lastActivity);
              if (!stats.lastUpdated || lastActivity > stats.lastUpdated) {
                stats.lastUpdated = lastActivity;
              }
            }
          } else {
            // Recursively process nested objects (states/districts)
            processData(item);
          }
        }
      });
    };

    // Filter data based on selection
    let dataToProcess = floodData;
    if (selectedState) {
      dataToProcess = floodData[selectedState] || {};
      if (selectedDistrict) {
        dataToProcess = dataToProcess[selectedDistrict] || {};
      }
    }

    processData(dataToProcess);
    setSummaryStats(stats);
  };

  const prepareChartData = () => {
    if (!floodData) return;

    // Prepare data for state-wise flood count bar chart
    const stateFloodCounts = {};
    Object.keys(floodData).forEach((state) => {
      let count = 0;
      const processStateData = (data) => {
        Object.values(data).forEach((item) => {
          if (typeof item === "object" && item !== null) {
            if (
              item.approvedReports !== undefined &&
              item.floodDuration?.isOngoing
            ) {
              count++;
            } else {
              processStateData(item);
            }
          }
        });
      };
      processStateData(floodData[state]);
      stateFloodCounts[state] = count;
    });

    // 动态生成过去 7 天的趋势数据（只用 floodReportsData）
    const days = 7;
    const labels = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      labels.push(`${d.getMonth() + 1}/${d.getDate()}`); // MM/DD
    }
    const dailyCounts = Array(days).fill(0);

    if (floodReportsData) {
      Object.values(floodReportsData).forEach((report) => {
        if (report.approved === true && report.approvedAt) {
          const reportDate = new Date(report.approvedAt);
          for (let i = 0; i < days; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() - (days - 1 - i));
            if (
              reportDate.getFullYear() === d.getFullYear() &&
              reportDate.getMonth() === d.getMonth() &&
              reportDate.getDate() === d.getDate()
            ) {
              dailyCounts[i]++;
            }
          }
        }
      });
    }

    const chartData = {
      barChart: {
        labels: Object.keys(stateFloodCounts).slice(0, 6), // Limit to 6 states for readability
        datasets: [
          {
            data: Object.values(stateFloodCounts).slice(0, 6),
          },
        ],
      },
      pieChart: summaryStats
        ? [
            {
              name: "Approved",
              population: summaryStats.totalApprovedReports,
              color: "#FFB7B2", // 粉橙
              legendFontColor: "#7F7F7F",
              legendFontSize: 14,
            },
            {
              name: "Pending",
              population: summaryStats.totalPendingReports,
              color: "#B5EAD7", // 薄荷绿
              legendFontColor: "#7F7F7F",
              legendFontSize: 14,
            },
            {
              name: "Rejected",
              population: summaryStats.totalRejectedReports,
              color: "#C7CEEA", // 淡紫
              legendFontColor: "#7F7F7F",
              legendFontSize: 14,
            },
          ]
        : [],
      severityChart: summaryStats
        ? [
            {
              name: "Low",
              population: summaryStats.severityDistribution.low,
              color: "#FFDAC1", // 浅橙
              legendFontColor: "#7F7F7F",
              legendFontSize: 12,
            },
            {
              name: "Moderate",
              population: summaryStats.severityDistribution.moderate,
              color: "#E2F0CB", // 浅绿
              legendFontColor: "#7F7F7F",
              legendFontSize: 12,
            },
            {
              name: "High",
              population: summaryStats.severityDistribution.high,
              color: "#F3BFFB", // 淡粉紫
              legendFontColor: "#7F7F7F",
              legendFontSize: 12,
            },
            {
              name: "Very High",
              population: summaryStats.severityDistribution["very high"],
              color: "#B5B9F8", // 淡蓝紫
              legendFontColor: "#7F7F7F",
              legendFontSize: 12,
            },
            {
              name: "Critical",
              population: summaryStats.severityDistribution.critical,
              color: "#FFB7B2", // 粉橙
              legendFontColor: "#7F7F7F",
              legendFontSize: 12,
            },
          ]
        : [],
      lineChart: {
        labels,
        datasets: [{ data: dailyCounts }],
      },
    };

    setChartData(chartData);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFloodData();
    setRefreshing(false);
  };

  const StatCard = ({ title, value, icon, color = theme.colors.primary }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        {/* <MaterialCommunityIcons name={icon} size={24} color={color} /> */}
        <Text style={styles.statTitle}>{title}</Text>
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );

  // Create data array for FlatList
  const renderData = [
    { id: "filters", type: "filters" },
    { id: "stats", type: "stats" },
    { id: "charts", type: "charts" },
    { id: "lastUpdated", type: "lastUpdated" },
  ];

  const renderItem = ({ item }) => {
    switch (item.type) {
      case "filters":
        return (
          <View style={[styles.filtersContainer, { zIndex: 2000 }]}>
            <Text style={styles.sectionTitle}>Location Filters</Text>
            {/* State DropDownPicker */}
            <View style={{ zIndex: 1500 }}>
              <Text style={styles.pickerLabel}>State:</Text>
              <DropDownPicker
                open={stateOpen}
                value={selectedState}
                items={[{ label: "All States", value: "" }, ...stateItems]}
                setOpen={setStateOpen}
                setValue={setSelectedState}
                setItems={setStateItems}
                style={styles.picker}
                dropDownContainerStyle={{ zIndex: 1500 }}
                placeholder="Select State"
                zIndex={1500}
                zIndexInverse={1000}
              />
            </View>

            {/* District DropDownPicker，仅在选择了 State 后显示 */}
            {selectedState !== "" && (
              <View style={{ zIndex: 1400, marginTop: 16 }}>
                <Text style={styles.pickerLabel}>District:</Text>
                <DropDownPicker
                  open={districtOpen}
                  value={selectedDistrict}
                  items={[
                    { label: "All Districts", value: "" },
                    ...districtItems,
                  ]}
                  setOpen={setDistrictOpen}
                  setValue={setSelectedDistrict}
                  setItems={setDistrictItems}
                  style={styles.picker}
                  dropDownContainerStyle={{ zIndex: 1400 }}
                  placeholder="Select District"
                  zIndex={1400}
                  zIndexInverse={900}
                />
              </View>
            )}
          </View>
        );

      case "stats":
        return summaryStats ? (
          <View style={styles.statsContainer}>
            <Text style={styles.sectionTitle}>Summary Statistics</Text>
            <View style={styles.statsGrid}>
              <StatCard
                title="Total Flood Reports"
                value={summaryStats.totalFloodReports}
                icon="file-document-multiple"
                color="#2196F3"
              />
              <StatCard
                title="Approved Reports"
                value={summaryStats.totalApprovedReports}
                icon="check-circle"
                color="#4CAF50"
              />
              <StatCard
                title="Pending Reports"
                value={summaryStats.totalPendingReports}
                icon="clock"
                color="#FF9800"
              />
              <StatCard
                title="Rejected Reports"
                value={summaryStats.totalRejectedReports}
                icon="close-circle"
                color="#F44336"
              />
              <StatCard
                title="Ongoing Floods"
                value={summaryStats.ongoingFloods}
                icon="water"
                color="#E91E63"
              />
              <StatCard
                title="Total Support Responses"
                value={summaryStats.totalResponseScore}
                icon="hand-heart"
                color="#9C27B0"
              />
            </View>
          </View>
        ) : null;

      case "charts":
        return chartData ? (
          <View style={styles.chartsContainer}>
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Floods by State</Text>
              <View style={{ alignItems: "center" }}>
                <BarChart
                  data={chartData.barChart}
                  width={screenWidth - 64}
                  height={180}
                  chartConfig={{
                    backgroundColor: "#fff",
                    backgroundGradientFrom: "#fff",
                    backgroundGradientTo: "#fff",
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    style: { borderRadius: 12 },
                  }}
                  style={styles.chart}
                  fromZero
                  showValuesOnTopOfBars
                  yAxisInterval={1}
                  segments={Math.max(
                    2,
                    Math.max(...chartData.barChart.datasets[0].data)
                  )} // y轴分段数=最大值，至少2
                  yLabelsOffset={8}
                />
              </View>
              <View
                style={{
                  borderBottomWidth: 1,
                  borderColor: "#eee",
                  marginVertical: 12,
                }}
              />
            </View>

            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Report Status Distribution</Text>
              <View style={{ alignItems: "center" }}>
                <PieChart
                  data={chartData.pieChart}
                  width={screenWidth - 64}
                  height={180}
                  chartConfig={{
                    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  }}
                  accessor="population"
                  backgroundColor="transparent"
                  paddingLeft="15"
                  style={styles.chart}
                  hasLegend={true}
                  legendFontSize={14}
                />
              </View>
              <View
                style={{
                  borderBottomWidth: 1,
                  borderColor: "#eee",
                  marginVertical: 12,
                }}
              />
            </View>

            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Severity Level Distribution</Text>
              <View style={{ alignItems: "center" }}>
                <PieChart
                  data={chartData.severityChart}
                  width={screenWidth - 64}
                  height={180}
                  chartConfig={{
                    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  }}
                  accessor="population"
                  backgroundColor="transparent"
                  paddingLeft="15"
                  style={styles.chart}
                  hasLegend={true}
                  legendFontSize={14}
                />
              </View>
            </View>

            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>
                Flood Reports Trend (Last 7 Days)
              </Text>
              <LineChart
                data={chartData.lineChart}
                width={screenWidth - 64}
                height={180}
                chartConfig={{
                  backgroundColor: "#fff",
                  backgroundGradientFrom: "#fff",
                  backgroundGradientTo: "#fff",
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
                  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  style: { borderRadius: 12 },
                }}
                style={styles.chart}
                bezier
              />
            </View>
          </View>
        ) : null;

      case "lastUpdated":
        return summaryStats?.lastUpdated ? (
          <View style={styles.lastUpdatedContainer}>
            <Text style={styles.lastUpdatedText}>
              Last Updated: {summaryStats.lastUpdated.toLocaleString()}
            </Text>
          </View>
        ) : null;

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <ScreenWrapper>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading flood summary...</Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Flood Summary Dashboard</Text>
      </View>

      <FlatList
        data={renderData}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginLeft: 16,
    color: theme.colors.text,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: theme.colors.text,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 16,
    color: theme.colors.text,
  },
  filtersContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  pickerContainer: {
    marginBottom: 12,
    zIndex: 1000, // 添加这行
  },
  picker: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    zIndex: 1000, // 添加这行
  },
  // 添加新的样式
  dropdownContainer: {
    zIndex: 1000,
    elevation: 1000, // Android 需要
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
    color: theme.colors.text,
  },
  statsContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statCard: {
    width: "48%",
    backgroundColor: "#f9f9f9",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  statTitle: {
    fontSize: 12,
    color: theme.colors.darkGray,
    // marginLeft: 8,
    flex: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "bold",
  },
  chartsContainer: {
    marginBottom: 16,
  },
  chartCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 10,
    color: theme.colors.text,
    textAlign: "center",
  },
  chart: {
    borderRadius: 12,
  },
  lastUpdatedContainer: {
    backgroundColor: "#f0f0f0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    alignItems: "center",
  },
  lastUpdatedText: {
    fontSize: 12,
    color: theme.colors.darkGray,
  },
});
