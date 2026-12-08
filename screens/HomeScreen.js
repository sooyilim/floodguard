import { LogBox } from "react-native";
import axios from "axios";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Animated,
  FlatList,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
  Image,
  ScrollView,
  Modal,
} from "react-native";
import React, { useState, useRef, useEffect } from "react";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import MapView, { Marker, Callout, Circle } from "react-native-maps";
import * as Location from "expo-location";
import { Picker } from "@react-native-picker/picker";
import * as Notifications from "expo-notifications";
import { ReliefCenterService } from "../services/reliefCenterService";
import { getLocalitySeverityLevel } from "../services/floodSeverityService";
import { auth, database } from "../config/firebase";
import { ref, onValue, get } from "firebase/database"; // 已有
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../config/firebase";

// Ignore the specific warnings
LogBox.ignoreLogs([
  "Warning: TNodeChildrenRenderer: Support for defaultProps will be removed from function components",
  "Warning: MemoizedTNodeRenderer: Support for defaultProps will be removed from memo components",
  "Warning: TRenderEngineProvider: Support for defaultProps will be removed from function components",
]);

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
};

export const HomeScreen = () => {
  const navigation = useNavigation();
  const [userAddress, setUserAddress] = useState(null);
  const [locationSubscription, setLocationSubscription] = useState(null);
  const [location, setLocation] = useState(null);
  const [nearestDistrict, setNearestDistrict] = useState(null);
  const [nearestState, setNearestState] = useState(null);
  const locationCallback = useRef(null);
  const mapRef = useRef(null);

  const [refreshing, setRefreshing] = useState(false);
  const [expandedCard, setExpandedCard] = useState(null);
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [selectedLocation, setSelectedLocation] = useState("");

  const [alertStates, setAlertStates] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [notifiedAreas, setNotifiedAreas] = useState(new Set());
  const [inFloodZone, setInFloodZone] = useState(null);
  const lastNotificationTime = useRef({});

  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [userRiskData, setUserRiskData] = useState(null);
  const [isCalculatingRisk, setIsCalculatingRisk] = useState(false);

  const [assignedReliefCenter, setAssignedReliefCenter] = useState(null);
  const [nearbyReliefCenters, setNearbyReliefCenters] = useState([]);

  const [floodAreas, setFloodAreas] = useState([]);
  const [allReliefCenters, setAllReliefCenters] = useState([]);
  const [loadingFloodData, setLoadingFloodData] = useState(true);

  const [mapFilter, setMapFilter] = useState("all"); // 'all', 'flood', 'relief'

  const user = auth.currentUser;

  const [userRole, setUserRole] = useState(null);

  const [showRiskDetails, setShowRiskDetails] = useState(false);

  /******************************
   * 3. 数据获取与处理
   ******************************/

  useEffect(() => {
    setupFloodDataListener();
  }, []);

  useEffect(() => {
    // loadAllFloodAreas();
    loadAllReliefCenters();
  }, []);

  useEffect(() => {
    if (user) {
      getDoc(doc(db, "users", user.uid)).then((docSnap) => {
        if (docSnap.exists()) {
          setUserRole(docSnap.data().role);
        }
      });
    }
  }, [user]);

  /**
   * 设置Firebase洪水数据监听器
   */
  const setupFloodDataListener = async () => {
    try {
      const floodRef = ref(database, "floodsByLocation");
      onValue(floodRef, async (snapshot) => {
        if (!snapshot.exists()) {
          setAlertStates([]);
          setFloodAreas([]);
          setLoadingAlerts(false);
          return;
        }
        const floodData = snapshot.val();

        // 1. 更新警报状态
        const processedAlerts = await processFloodDataToAlerts(floodData);
        setAlertStates(processedAlerts);

        // 2. 同时更新洪水区域数据
        await updateFloodAreasFromData(floodData);

        setLoadingAlerts(false);
      });
    } catch (error) {
      setLoadingAlerts(false);
    }
  };

  /**
   * 从洪水数据更新 floodAreas
   */
  const updateFloodAreasFromData = async (floodData) => {
    try {
      const floodAreasData = [];

      // 处理洪水数据，提取符合条件的洪水区域
      Object.entries(floodData).forEach(([state, districts]) => {
        if (typeof districts === "object") {
          Object.entries(districts).forEach(([district, localities]) => {
            if (typeof localities === "object") {
              Object.entries(localities).forEach(([locality, floodData]) => {
                if (typeof floodData === "object") {
                  // 只包含 moderate 到 critical 严重程度的区域
                  const riskLevel = floodData.severity?.toLowerCase();
                  const isQualifiedRisk = [
                    "moderate",
                    "high",
                    "very high",
                    "critical",
                  ].includes(riskLevel);

                  const hasActiveReports = floodData.approvedReports > 0;
                  const isOngoing = floodData.floodDuration?.isOngoing;

                  if (isQualifiedRisk && hasActiveReports && isOngoing) {
                    // 尝试多种坐标字段格式
                    let coordinate = null;

                    if (
                      floodData.coordinate &&
                      floodData.coordinate.latitude &&
                      floodData.coordinate.longitude
                    ) {
                      coordinate = floodData.coordinate;
                    } else if (floodData.latitude && floodData.longitude) {
                      coordinate = {
                        latitude: parseFloat(floodData.latitude),
                        longitude: parseFloat(floodData.longitude),
                      };
                    } else if (
                      floodData.location &&
                      floodData.location.latitude &&
                      floodData.location.longitude
                    ) {
                      coordinate = {
                        latitude: parseFloat(floodData.location.latitude),
                        longitude: parseFloat(floodData.location.longitude),
                      };
                    }

                    if (coordinate) {
                      floodAreasData.push({
                        locality,
                        district,
                        state,
                        ...floodData,
                        coordinate,
                        severity: floodData.severity || "unknown",
                        approvedReports: floodData.approvedReports || 0,
                      });
                    }
                  }
                }
              });
            }
          });
        }
      });

      // 按严重程度优先级排序
      const getSeverityPriority = (severity) => {
        const level = severity?.toLowerCase();
        switch (level) {
          case "critical":
            return 0;
          case "very high":
            return 1;
          case "high":
            return 2;
          case "moderate":
            return 3;
          case "low":
            return 4;
          default:
            return 5;
        }
      };

      floodAreasData.sort((a, b) => {
        const priorityA = getSeverityPriority(a.severity);
        const priorityB = getSeverityPriority(b.severity);

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }

        return (b.approvedReports || 0) - (a.approvedReports || 0);
      });

      // 更新 floodAreas 状态
      setFloodAreas(floodAreasData);

      // 如果有用户位置，立即检查是否在洪水区域内
      if (location && location.latitude && location.longitude) {
        checkUserInFloodZone(location, floodAreasData);
      }
    } catch (error) {
      console.error("Error updating flood areas from data:", error);
    }
  };

  /**
   * 处理洪水数据转换为警报格式
   */
  const processFloodDataToAlerts = async (floodData) => {
    const stateAlerts = {};
    let totalHighRiskAreas = 0;

    // 1️⃣ 先获取所有救援中心数据
    const reliefCentersRef = ref(database, "reliefCenters");
    const reliefCentersSnap = await get(reliefCentersRef);
    const reliefCentersData = reliefCentersSnap.exists()
      ? reliefCentersSnap.val()
      : {};

    // 2️⃣ 处理洪水数据
    Object.entries(floodData).forEach(([state, districts]) => {
      if (typeof districts !== "object") return;

      Object.entries(districts).forEach(([district, localities]) => {
        if (typeof localities !== "object") return;

        Object.entries(localities).forEach(([locality, data]) => {
          if (typeof data !== "object") return;

          const riskLevel = data.severity?.toLowerCase();
          const isHighRisk = [
            "moderate",
            "high",
            "very high",
            "critical",
          ].includes(riskLevel);
          const hasActiveReports = data.approvedReports > 0;
          const isOngoing = data.floodDuration?.isOngoing;

          if (isHighRisk && hasActiveReports && isOngoing) {
            totalHighRiskAreas++;

            if (!stateAlerts[state]) {
              stateAlerts[state] = {
                state: state,
                alertLevel: "Moderate",
                highestRisk: riskLevel,
                affectedAreas: [],
                evacuationCenters: 0,
                totalReports: 0,
                totalSupport: 0,
                lastUpdated: "Unknown",
              };
            }

            const currentHighest = stateAlerts[state].highestRisk;
            if (getRiskPriority(riskLevel) > getRiskPriority(currentHighest)) {
              stateAlerts[state].highestRisk = riskLevel;
              stateAlerts[state].alertLevel = mapRiskToAlert(riskLevel);
            }

            stateAlerts[state].affectedAreas.push(`${locality} (${district})`);
            stateAlerts[state].totalReports += data.approvedReports || 0;
            stateAlerts[state].totalSupport += data.totalSupports || 0;

            const lastActivity = data.floodDuration?.lastActivity;
            if (lastActivity) {
              const activityTime = new Date(lastActivity);
              const timeDiff = Date.now() - activityTime.getTime();
              const hoursAgo = Math.floor(timeDiff / (1000 * 60 * 60));
              if (hoursAgo < 24) {
                stateAlerts[state].lastUpdated = `${hoursAgo} hours ago`;
              } else {
                const daysAgo = Math.floor(hoursAgo / 24);
                stateAlerts[state].lastUpdated = `${daysAgo} days ago`;
              }
            }
          }
        });
      });
    });

    // 3️⃣ 统计每个州的救援中心数量
    Object.values(stateAlerts).forEach((alert) => {
      const stateName = alert.state;
      let count = 0;
      Object.values(reliefCentersData).forEach((center) => {
        // 只统计 status === "Active" 且 state 匹配的救援中心
        if (
          center.status === "Active" &&
          (center.state === stateName ||
            (center.address && center.address.includes(stateName)))
        ) {
          count++;
        }
      });
      alert.evacuationCenters = count;
    });

    // 转换为数组并过滤无效项目
    const alertsArray = Object.values(stateAlerts)
      .filter(
        (alert) =>
          alert &&
          alert.state &&
          alert.affectedAreas &&
          alert.affectedAreas.length > 0
      )
      .map((alert) => ({
        ...alert,
        name: alert.state,
        affectedAreas: alert.affectedAreas.slice(0, 5),
        evacuationCenters: alert.evacuationCenters,
        totalReports: alert.totalReports || 0,
        totalSupport: alert.totalSupport || 0,
        lastUpdated: alert.lastUpdated || "Unknown",
      }))
      .sort((a, b) => {
        const priorityA = getRiskPriority(a.highestRisk);
        const priorityB = getRiskPriority(b.highestRisk);
        if (priorityA !== priorityB) return priorityB - priorityA;
        return b.totalReports - a.totalReports;
      });

    return alertsArray;
  };

  /**
   * 获取风险优先级（用于排序）
   */
  const getRiskPriority = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case "critical":
        return 5;
      case "very high":
        return 4;
      case "high":
        return 3;
      case "moderate":
        return 2;
      case "low":
        return 1;
      default:
        return 0;
    }
  };

  /**
   * 风险等级映射为警报等级
   */
  const mapRiskToAlert = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case "critical":
      case "very high":
        return "Critical";
      case "high":
        return "High";
      case "moderate":
        return "Moderate";
      default:
        return "Low";
    }
  };

  /**
   * Load all qualified flood areas from Firebase
   */
  const loadAllFloodAreas = async () => {
    try {
      setLoadingFloodData(true);
      const floodAreasData = [];

      // Get all flood data from Firebase
      const floodRef = ref(database, "floodsByLocation");
      const snapshot = await get(floodRef);

      if (snapshot.exists()) {
        const allFloodData = snapshot.val();

        // Iterate through all states
        Object.entries(allFloodData).forEach(([state, districts]) => {
          if (typeof districts === "object") {
            // Iterate through all districts
            Object.entries(districts).forEach(([district, localities]) => {
              if (typeof localities === "object") {
                // Iterate through all localities
                Object.entries(localities).forEach(([locality, floodData]) => {
                  if (typeof floodData === "object") {
                    // Only include moderate to critical severity areas
                    const riskLevel = floodData.severity?.toLowerCase();
                    const isQualifiedRisk = [
                      "moderate",
                      "high",
                      "very high",
                      "critical",
                    ].includes(riskLevel);

                    const hasActiveReports = floodData.approvedReports > 0;
                    const isOngoing = floodData.floodDuration?.isOngoing;

                    if (isQualifiedRisk && hasActiveReports && isOngoing) {
                      // Try multiple coordinate field formats
                      let coordinate = null;

                      if (
                        floodData.coordinate &&
                        floodData.coordinate.latitude &&
                        floodData.coordinate.longitude
                      ) {
                        coordinate = floodData.coordinate;
                      } else if (floodData.latitude && floodData.longitude) {
                        coordinate = {
                          latitude: parseFloat(floodData.latitude),
                          longitude: parseFloat(floodData.longitude),
                        };
                      } else if (
                        floodData.location &&
                        floodData.location.latitude &&
                        floodData.location.longitude
                      ) {
                        coordinate = {
                          latitude: parseFloat(floodData.location.latitude),
                          longitude: parseFloat(floodData.location.longitude),
                        };
                      }

                      if (coordinate) {
                        floodAreasData.push({
                          locality,
                          district,
                          state,
                          ...floodData,
                          coordinate,
                          severity: floodData.severity || "unknown",
                          approvedReports: floodData.approvedReports || 0,
                        });
                      }
                    }
                  }
                });
              }
            });
          }
        });
      }

      // Sort flood areas by severity priority
      const getSeverityPriority = (severity) => {
        const level = severity?.toLowerCase();
        switch (level) {
          case "critical":
            return 0;
          case "very high":
            return 1;
          case "high":
            return 2;
          case "moderate":
            return 3;
          case "low":
            return 4;
          default:
            return 5;
        }
      };

      floodAreasData.sort((a, b) => {
        const priorityA = getSeverityPriority(a.severity);
        const priorityB = getSeverityPriority(b.severity);

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }

        return (b.approvedReports || 0) - (a.approvedReports || 0);
      });

      setFloodAreas(floodAreasData);
    } catch (error) {
      console.error("Error loading flood areas:", error);
    } finally {
      setLoadingFloodData(false);
    }
  };

  /**
   * Load all relief centers from Firebase
   */
  const loadAllReliefCenters = async () => {
    try {
      const result = await ReliefCenterService.getReliefCenters();
      if (result.success) {
        const processedCenters = result.data
          .filter((center) => center.latitude && center.longitude)
          .map((center) => ({
            name: center.centerName || center.name,
            capacity: center.capacity || "Not specified",
            currentOccupancy: center.occupied || 0,
            address: center.address || "Address not available",
            contact:
              center.phone ||
              center.contact ||
              center.contactNumber ||
              "Contact not available",
            coordinate: {
              latitude: parseFloat(center.latitude),
              longitude: parseFloat(center.longitude),
            },
            district: center.district || "Various",
            state: center.state || "Unknown",
            status: center.status || "Active",
            type: "Relief Center",
            email: center.email,
          }));

        setAllReliefCenters(processedCenters);
      }
    } catch (error) {
      console.error("Error loading relief centers:", error);
    }
  };

  /******************************
   * 4. 位置追踪与安全
   ******************************/

  // 设置位置追踪
  useEffect(() => {
    let locationSub = null;

    const setupLocation = async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Location Access Required",
            "To see your location on the flood map, please enable location access in your device settings.",
            [
              {
                text: "Open Settings",
                onPress: () => {
                  if (Platform.OS === "ios") {
                    Linking.openURL("app-settings:");
                  } else {
                    Linking.openSettings();
                  }
                },
              },
              {
                text: "Continue without location",
                style: "cancel",
              },
            ]
          );
          setLocation(null);
          return;
        }

        locationCallback.current = async (newLocation) => {
          const coords = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
          };

          setLocation(coords);

          // ✅ 使用真实洪水数据检测用户是否在洪水区域
          await checkUserInFloodZone(coords, floodAreas);

          // Get address in background
          try {
            const address = await Location.reverseGeocodeAsync(coords);
            if (address[0]) {
              setUserAddress(address[0]);
            }
          } catch (error) {
            console.log("Error getting address:", error);
          }
        };

        // 启动位置监听
        locationSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 300000, // 5 minutes
            distanceInterval: 100, // 100 meters
          },
          locationCallback.current
        );

        setLocationSubscription(locationSub);
      } catch (error) {
        console.error("Error setting up location tracking:", error);
        Alert.alert(
          "Location Error",
          "Unable to track your location. The map will show flood areas without your location."
        );
      }
    };

    setupLocation();

    return () => {
      if (locationSub) {
        locationSub.remove();
      }
    };
  }, [alertStates]);

  useEffect(() => {
    if (
      location &&
      location.latitude &&
      location.longitude &&
      floodAreas.length > 0
    ) {
      checkUserInFloodZone(location, floodAreas);
    }
  }, [floodAreas, location]);

  const checkUserInFloodZone = async (coords, floodAreasData = floodAreas) => {
    try {
      // 使用实时的洪水区域数据而不是静态的stateCoordinates
      for (const floodArea of floodAreasData) {
        if (floodArea.coordinate) {
          const distance = calculateDistance(
            coords.latitude,
            coords.longitude,
            floodArea.coordinate.latitude,
            floodArea.coordinate.longitude
          );

          // 如果用户在5公里范围内
          if (distance <= 5) {
            setInFloodZone({
              district: floodArea.district,
              locality: floodArea.locality,
              state: floodArea.state,
              distance: distance,
              riskLevel: floodArea.severity,
            });

            // 发送通知
            const notificationKey = `${floodArea.state}-${floodArea.district}-${floodArea.locality}`;
            const now = Date.now();
            const lastTime = lastNotificationTime.current[notificationKey] || 0;

            if (
              !notifiedAreas.has(notificationKey) &&
              now - lastTime > 120000
            ) {
              setNotifiedAreas((prev) => new Set(prev).add(notificationKey));
              lastNotificationTime.current[notificationKey] = now;

              await Notifications.scheduleNotificationAsync({
                content: {
                  title: "⚠️ High Risk Flood Zone Alert!",
                  body: `You are ${distance.toFixed(2)}km from a ${floodArea.severity} risk flood zone in ${floodArea.locality}, ${floodArea.district}, ${floodArea.state}. Please stay alert and monitor conditions.`,
                  data: {
                    state: floodArea.state,
                    district: floodArea.district,
                    locality: floodArea.locality,
                    riskLevel: floodArea.severity,
                  },
                },
                trigger: null,
              });
            }

            return;
          }
        }
      }

      setInFloodZone(null);
    } catch (error) {
      console.error("Error checking flood zone:", error);
    }
  };

  useEffect(() => {
    async function setupNotifications() {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please enable notifications to receive flood alerts."
        );
        return;
      }

      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
    }
    setupNotifications();
  }, []);

  /******************************
   * 5. 天气数据与风险评估
   ******************************/

  // 获取天气数据
  useEffect(() => {
    if (!location) return;

    const fetchWeather = async () => {
      try {
        const WEATHER_API_KEY = process.env.EXPO_PUBLIC_WEATHER_API_KEY;
        const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${location.latitude},${location.longitude}&days=3`;
        const response = await axios.get(url);
        setWeather({
          ...response.data.current,
          icon: `https:${response.data.current.condition.icon}`,
          conditionText: response.data.current.condition.text,
          name: response.data.location.name,
          region: response.data.location.region,
          datetime: response.data.location.localtime,
          temperature: {
            value: response.data.current.temp_c,
            unit: "°C",
          },
          feelslike: response.data.current.feelslike_c,
          humidity: response.data.current.humidity,
          wind: response.data.current.wind_kph,
          cloud: response.data.current.cloud,
          uv: response.data.current.uv,
        });
        setForecast(response.data.forecast.forecastday); // Save forecast array
      } catch (error) {
        console.log(
          "Weather API error:",
          error.response?.data || error.message
        );
      }
    };
    fetchWeather();

    // 计算用户风险和检查救援中心分配
    if (user) {
      calculateUserRisk();
      // checkReliefCenterAssignment();
    }
  }, [location, user]);

  /**
   * 计算用户风险等级
   */
  const calculateUserRisk = async () => {
    if (!user || !location) return;

    // Only calculate risk for residents
    if (userRole !== "Resident") return;

    setIsCalculatingRisk(true);

    try {
      // 1️⃣ 获取用户 priorityLevel (normalized score)
      const docSnap = await getDoc(doc(db, "users", user.uid));
      const userData = docSnap.exists() ? docSnap.data() : {};
      const priorityScoreNormalized = Number(userData.priorityScore) || 0;

      // 2️⃣ 使用实时的洪水区域数据计算 exposure
      let exposureScore = 0;
      let matchedFloodArea = null;

      // 使用 floodAreas 而不是 alertStates + stateCoordinates
      for (const floodArea of floodAreas) {
        if (floodArea.coordinate) {
          // 计算距离
          const distance = calculateDistance(
            location.latitude,
            location.longitude,
            floodArea.coordinate.latitude,
            floodArea.coordinate.longitude
          );

          if (distance <= 3) {
            matchedFloodArea = {
              state: floodArea.state,
              district: floodArea.district,
              locality: floodArea.locality,
              coordinate: floodArea.coordinate
            };
            if (distance < 0.5) exposureScore = 10;
            else if (distance < 1) exposureScore = 7;
            else exposureScore = 5;
            break;
          }
        }
      }

      // 3️⃣ 归一化 Exposure
      const exposureNormalized = Math.round((exposureScore / 10) * 100);

      // 4️⃣ 获取 FloodSeverity_Normalized
      let floodSeverityNormalized = 0;
      if (matchedFloodArea) {
        const floodLocRef = ref(
          database,
          `floodsByLocation/${matchedFloodArea.state}/${matchedFloodArea.district}/${matchedFloodArea.locality}`
        );
        const floodLocSnap = await get(floodLocRef);
        const floodLocData = floodLocSnap.val() || {};
        floodSeverityNormalized = Number(floodLocData.severityScore) || 0;
      }

      // 5️⃣ 计算 Risk Score
      const riskScore =
        0.3 * priorityScoreNormalized +
        0.4 * floodSeverityNormalized +
        0.3 * exposureNormalized;

      console.log("Risk Score Calculation:", {
        priorityScoreNormalized,
        floodSeverityNormalized,
        exposureNormalized,
        riskScore,
      });

      // 6️⃣ 风险等级
      let riskLevel = "Very Low";
      if (riskScore >= 81) riskLevel = "Very High";
      else if (riskScore >= 61) riskLevel = "High";
      else if (riskScore >= 41) riskLevel = "Moderate";
      else if (riskScore >= 21) riskLevel = "Low";

      if (userRole === "Resident"){
        // 计算完 riskScore 和 riskLevel 后，保存到 Firestore
        await updateDoc(doc(db, "users", user.uid), {
          riskScore: Math.round(riskScore),
          riskLevel,
          priorityScoreNormalized,
          floodSeverityNormalized,
          exposureNormalized,
        });
      }

      setUserRiskData({
        riskScore: Math.round(riskScore),
        riskLevel,
        priorityScoreNormalized,
        floodSeverityNormalized,
        exposureNormalized,
        details: {
          matchedFloodArea,
          exposureScore,
        },
      });
    } catch (error) {
      console.error("Error calculating user risk:", error);
    } finally {
      setIsCalculatingRisk(false);
    }
  };

  /******************************
   * 6. 用户交互处理
   ******************************/

  const onRefresh = React.useCallback(() => {
    console.log("🔄 User triggered refresh - reloading flood data");
    setRefreshing(true);

    setupFloodDataListener();

    setTimeout(() => {
      setRefreshing(false);
    }, 2000);
  }, []);

  const handleCurrentLocation = async () => {
    try {
      if (!location) {
        Alert.alert(
          "Location not available",
          "Please enable location services"
        );
        return;
      }

      if (mapRef.current) {
        mapRef.current.animateToRegion(
          {
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          },
          1000
        );
      }

      console.log("📍 Moved map to current location:", location);
    } catch (error) {
      console.error("Error moving to current location:", error);
      Alert.alert(
        "Error",
        "Unable to move to your current location. Please try again."
      );
    }
  };

  /**
   * Get current location
   */
  const getCurrentLocation = async () => {
    try {
      if (!location) {
        Alert.alert(
          "Location not available",
          "Please enable location services"
        );
        return;
      }

      if (mapRef.current) {
        mapRef.current.animateToRegion(
          {
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          },
          1000
        );
      }
    } catch (error) {
      console.error("Error getting current location:", error);
    }
  };

  const renderAlertItem = ({ item, index }) => {
    if (
      !item ||
      !item.state ||
      !item.affectedAreas ||
      item.affectedAreas.length === 0
    ) {
      console.warn("Invalid alert item:", item);
      return null;
    }

    return (
      <TouchableOpacity
        onPress={() => {
          if (item && item.state && item.affectedAreas) {
            navigation.navigate("StateDetails", { state: item });
          } else {
            console.error("Cannot navigate: invalid item data", item);
          }
        }}
        activeOpacity={0.7}
      >
        <Animated.View
          style={[
            styles.alertCard,
            {
              transform: [
                {
                  scale: expandedCard === index ? 1.02 : 1,
                },
              ],
            },
          ]}
        >
          <View style={styles.alertCardHeader}>
            <Text style={styles.stateName}>{item.state}</Text>
            <View
              style={[
                styles.alertBadge,
                {
                  backgroundColor: getAlertColor(item.highestRisk),
                },
              ]}
            >
              <Text style={styles.alertLevel}>
                {item.highestRisk.toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.alertDetails}>
            <View style={styles.detailItem}>
              {/* <MaterialCommunityIcons
                name="home-group"
                size={20}
                color="#6366f1"
              /> */}
              <Text style={styles.detailText}>
                {item.evacuationCenters} Relief Centers Active
              </Text>
            </View>
            <View style={styles.detailItem}>
              {/* <MaterialCommunityIcons
                name="file-document"
                size={20}
                color="#6366f1"
              /> */}
              <Text style={styles.detailText}>
                {item.totalReports} Active Reports
              </Text>
            </View>
            <View style={styles.detailItem}>
              {/* <MaterialCommunityIcons name="heart" size={20} color="#6366f1" /> */}
              <Text style={styles.detailText}>
                {item.totalSupport} Community Support
              </Text>
            </View>
          </View>

          <View style={styles.affectedAreas}>
            <Text style={styles.areasTitle}>High-Risk Areas:</Text>
            <Text style={styles.areasText}>
              {item.affectedAreas.join(", ")}
              {item.affectedAreas.length >= 5 && "..."}
            </Text>
          </View>

          <View style={styles.lastUpdated}>
            <Text style={styles.lastUpdatedText}>
              Last activity: {item.lastUpdated}
            </Text>
          </View>
        </Animated.View>
      </TouchableOpacity>
    );
  };
  /**
   * 获取警报等级对应颜色
   */
  const getAlertColor = (highestRisk) => {
    switch (highestRisk) {
      case "critical":
        return "#dc2626"; // red-600
      case "very high":
        return "#ea580c"; // orange-600
      case "high":
        return "#f59e0b"; // amber-600
      case "moderate":
        return "#ca8a04"; // yellow-600
      default:
        return "#6b7280"; // gray-500
    }
  };

  /**
   * 获取风险等级对应颜色
   */
  const getRiskColor = (riskLevel) => {
    switch (riskLevel?.toLowerCase()) {
      case "critical":
        return "#dc2626"; // red
      case "very high":
        return "#ea580c"; // orange
      case "high":
        return "#f59e0b"; // amber
      case "moderate":
        return "#eab308"; // yellow
      case "low":
        return "#4da84aff"; // green-500
      default:
        return "#6b7280"; // gray
    }
  };

  // 主渲染函数
  return (
    <AnimatedFlatList
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      ListHeaderComponent={() => (
        <>
          {/* Horizontal Scrollable Stats */}
          <Text style={styles.statsTitle}>Flood Monitoring Stats</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.statsScroll}
          >
            {userRole === "Command Center" && (
              <TouchableOpacity
                onPress={() => navigation.navigate("FloodSummary")}
                activeOpacity={0.8}
              >
                <View style={styles.statCardRisk}>
                  <Text style={[styles.statRiskMain, { color: "#134fa3ff" }]}>
                    Flood{"\n"}Summary
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            {userRole === "Command Center" && (
              <TouchableOpacity
                onPress={() => navigation.navigate("ResidentInfo")}
                activeOpacity={0.8}
              >
                <View style={styles.statCardRisk}>
                  <Text style={[styles.statRiskMain, { color: "#134fa3ff" }]}>
                    Resident{"\n"}Information
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            {userRole === "Command Center" && (
              <TouchableOpacity
                onPress={() => navigation.navigate("ReliefCenterInfo")}
                activeOpacity={0.8}
              >
                <View style={styles.statCardRisk}>
                  <Text style={[styles.statRiskMain, { color: "#134fa3ff" }]}>
                    Relief{"\n"}Information
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Risk Level Card */}
            {userRiskData && userRole === "Resident" && (
              <View
                style={[
                  styles.statCardRisk,
                  {
                    backgroundColor: "#fff", // 保持白色背景
                    borderWidth: 2,
                    borderColor: "#ffffffff",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 8,
                    elevation: 2,
                  },
                ]}
              >
                {/* <MaterialCommunityIcons
                  name="shield-alert"
                  size={44}
                  color={getRiskColor(userRiskData.riskLevel)}
                  style={{ marginBottom: 8 }}
                /> */}
                <Text
                  style={[
                    styles.statRiskMain,
                    { color: getRiskColor(userRiskData.riskLevel) },
                  ]}
                >
                  {userRiskData.riskLevel}
                  {"\n"}Risk
                </Text>
                <View
                  style={{
                    backgroundColor: "rgba(0,0,0,0.04)",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    marginTop: 8,
                  }}
                >
                  <Text
                    style={[
                      styles.statRiskScore,
                      { color: getRiskColor(userRiskData.riskLevel) },
                    ]}
                  >
                    Score: {userRiskData.riskScore}
                  </Text>
                </View>

                {/* Risk Details Button */}
                <TouchableOpacity onPress={() => setShowRiskDetails(true)}>
                  <Text
                    style={{
                      color: "#2563eb",
                      marginTop: 8,
                      fontWeight: "500",
                    }}
                  >
                    How is my risk calculated?
                  </Text>
                </TouchableOpacity>

                {/* Risk Details Modal */}
                <Modal
                  visible={showRiskDetails}
                  animationType="slide"
                  transparent={true}
                >
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: "rgba(0,0,0,0.2)",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 16,
                        padding: 24,
                        width: "85%",
                        shadowColor: "#000",
                        shadowOpacity: 0.08,
                        shadowRadius: 8,
                        elevation: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 20,
                          fontWeight: "bold",
                          marginBottom: 12,
                        }}
                      >
                        Risk Score Calculation
                      </Text>
                      {/* 说明用途 */}
                      <Text style={{ marginBottom: 12, color: "#64748b" }}>
                        This score helps you understand your current flood risk
                        based on your location, priority, and nearby flood
                        severity. A higher score means higher risk. Please stay
                        alert if your score is high.
                      </Text>
                      <Text style={{ marginBottom: 12, color: "#64748b" }}>
                        Risk Score = (0.3*Priority) + (0.4*Flood Severity) +
                        (0.3* Exposure)
                      </Text>
                      <Text style={{ marginBottom: 8 }}>
                        <Text style={{ fontWeight: "bold" }}>
                          Priority Score:
                        </Text>{" "}
                        {userRiskData?.priorityScoreNormalized.toFixed(2)}
                      </Text>
                      <Text style={{ marginBottom: 8 }}>
                        <Text style={{ fontWeight: "bold" }}>
                          Flood Severity:
                        </Text>{" "}
                        {userRiskData?.floodSeverityNormalized.toFixed(2)}
                      </Text>
                      <Text style={{ marginBottom: 8 }}>
                        <Text style={{ fontWeight: "bold" }}>Exposure:</Text>{" "}
                        {userRiskData?.exposureNormalized}
                      </Text>
                      <Text style={{ marginBottom: 8 }}>
                        <Text style={{ fontWeight: "bold" }}>Risk Score:</Text>{" "}
                        {userRiskData?.riskScore}
                      </Text>
                      <Text style={{ marginBottom: 8 }}>
                        <Text style={{ fontWeight: "bold" }}>Risk Level:</Text>{" "}
                        {userRiskData?.riskLevel}
                      </Text>
                      <Text style={{ marginBottom: 12, color: "#64748b" }}>
                        Risk Score Levels:
                        {"\n"}0-20: Very Low
                        {"\n"}21-40: Low
                        {"\n"}41-60: Moderate
                        {"\n"}61-80: High
                        {"\n"}81-100: Very High
                      </Text>
                      <TouchableOpacity
                        style={{
                          backgroundColor: "#2563eb",
                          borderRadius: 8,
                          padding: 10,
                          alignSelf: "center",
                          marginTop: 8,
                        }}
                        onPress={() => setShowRiskDetails(false)}
                      >
                        <Text style={{ color: "#fff", fontWeight: "bold" }}>
                          Close
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Modal>
              </View>
            )}
            <TouchableOpacity
              onPress={() =>
                navigation.navigate("Weather", { location: location })
              }
              activeOpacity={0.7}
            >
              {/* Weather Card */}
              {weather && (
                <View style={styles.statCardWeather}>
                  <View style={styles.iconAndTemp}>
                    <Text style={styles.statWeatherMain}>
                      <Text style={styles.statWeatherLabel}>
                        {" "}
                        Weather{"\n"}
                      </Text>
                      {weather.temperature.value}
                      {weather.temperature.unit}
                    </Text>
                    <Image
                      source={{ uri: weather?.icon }}
                      style={styles.statWeatherIcon}
                    />
                  </View>

                  <View style={styles.locationAndDescription}>
                    <Text style={styles.statWeatherMain}>
                      {weather.conditionText}
                    </Text>
                    <Text style={styles.location}>
                      {weather.name}, {weather.region}
                    </Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {/* Flood Reporting 卡片始终显示 */}
            <TouchableOpacity
              onPress={() => {
                if (!user) {
                  Alert.alert(
                    "Sign In Required",
                    "Please sign in to create a flood report",
                    [{ text: "OK", style: "default" }]
                  );
                } else {
                  navigation.navigate("NewPost");
                }
              }}
              activeOpacity={0.8}
            >
              <View style={styles.statCardRisk}>
                <Text style={[styles.statRiskMain, { color: "#134fa3ff" }]}>
                  Flood{"\n"}Reporting
                </Text>
              </View>
            </TouchableOpacity>

            {/* Warning Card */}
            <TouchableOpacity
              onPress={() => navigation.navigate("Warning")}
              activeOpacity={0.8}
            >
              <View style={styles.warningCard}>
                <View style={styles.warningCardTop}>
                  <View>
                    <Text style={styles.warningTitle}>Weather Warnings</Text>
                  </View>
                </View>
                <Text style={styles.warningSubtitle}>
                  Tap to view active alerts
                </Text>
              </View>
            </TouchableOpacity>

            {/* Relief Center Assignment Card */}
            {/* {assignedReliefCenter && (
              <TouchableOpacity
                onPress={() => navigation.navigate("ReliefCenter")}
                activeOpacity={0.8}
              >
                <View style={styles.statCardRelief}>
                  <MaterialCommunityIcons
                    name="hospital-building"
                    size={36}
                    color="#10b981"
                  />
                  <Text style={styles.statReliefMain}>
                    Relief Center{"\n"}Assigned
                  </Text>
                  <Text style={styles.statReliefName}>
                    {assignedReliefCenter.name}
                  </Text>
                </View>
              </TouchableOpacity>
            )} */}
          </ScrollView>

          {inFloodZone && (
            <View style={styles.floodZoneAlert}>
              <MaterialCommunityIcons
                name="alert-octagon"
                size={24}
                color="#fff"
              />
              <Text style={styles.floodZoneText}>
                You are near a {inFloodZone.riskLevel} risk flood zone! (
                {inFloodZone.distance.toFixed(2)}km from {inFloodZone.locality},{" "}
                {inFloodZone.district}, {inFloodZone.state})
              </Text>
            </View>
          )}

          <Text style={styles.alertTitle}>
            <MaterialCommunityIcons
              name="alert-octagon"
              size={30}
              color="#ef4444"
            />
            <Text> </Text>
            Active Flood Risk Areas
            {loadingAlerts && (
              <ActivityIndicator
                size="small"
                color="#ef4444"
                style={{ marginLeft: 8 }}
              />
            )}
          </Text>

          {!loadingAlerts && alertStates.length > 0 && (
            <Text style={styles.dataSourceText}>
              Based on {alertStates.length} states with active moderate to
              high-risk flood reports
            </Text>
          )}
        </>
      )}
      data={alertStates.filter((item) => item && item.state)}
      renderItem={renderAlertItem}
      keyExtractor={(item, index) => item?.state || `alert-${index}`}
      ListEmptyComponent={() => (
        <View style={styles.emptyContainer}>
          {loadingAlerts ? (
            <>
              <ActivityIndicator size="large" color="#6366f1" />
              <Text style={styles.emptyText}>Loading flood risk data...</Text>
            </>
          ) : (
            <>
              <MaterialCommunityIcons
                name="check-circle"
                size={60}
                color="#10b981"
              />
              <Text style={styles.emptyText}>No High-Risk Areas</Text>
              <Text style={styles.emptySubText}>
                All monitored areas are currently at low risk levels
              </Text>
            </>
          )}
        </View>
      )}
      ListFooterComponent={() => (
        <>
          <View style={styles.mapContainer}>
            <Text style={styles.mapTitle}>Flood Risk Map</Text>
            <View style={styles.mapControls}>
              {/* First row: Current Location button and Filter buttons */}
              <View style={styles.topControlsRow}>
                <TouchableOpacity
                  style={styles.currentLocationBtn}
                  onPress={getCurrentLocation}
                >
                  <MaterialCommunityIcons
                    name="crosshairs-gps"
                    size={20}
                    color="#6366f1"
                  />
                  <Text style={styles.btnText}>Current Location</Text>
                </TouchableOpacity>

                <View style={styles.filterContainer}>
                  <TouchableOpacity
                    style={[
                      styles.filterBtn,
                      mapFilter === "all" && styles.filterBtnActive,
                    ]}
                    onPress={() => setMapFilter("all")}
                  >
                    <Text
                      style={[
                        styles.filterBtnText,
                        mapFilter === "all" && styles.filterBtnTextActive,
                      ]}
                    >
                      All
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.filterBtn,
                      mapFilter === "flood" && styles.filterBtnActive,
                    ]}
                    onPress={() => setMapFilter("flood")}
                  >
                    <Text
                      style={[
                        styles.filterBtnText,
                        mapFilter === "flood" && styles.filterBtnTextActive,
                      ]}
                    >
                      Flood Areas
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.filterBtn,
                      mapFilter === "relief" && styles.filterBtnActive,
                    ]}
                    onPress={() => setMapFilter("relief")}
                  >
                    <Text
                      style={[
                        styles.filterBtnText,
                        mapFilter === "relief" && styles.filterBtnTextActive,
                      ]}
                    >
                      Relief Centers
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={{
                latitude: location?.latitude || 4.2105,
                longitude: location?.longitude || 101.9758,
                latitudeDelta: 0.5,
                longitudeDelta: 0.5,
              }}
            >
              {/* Display current location - always show */}
              {location && (
                <Marker
                  coordinate={{
                    latitude: location.latitude,
                    longitude: location.longitude,
                  }}
                  title="Your Location"
                  description="Current position"
                  pinColor="blue"
                />
              )}

              {/* Display flood areas - only when filter allows */}
              {(mapFilter === "all" || mapFilter === "flood") &&
                floodAreas.map(
                  (area, index) =>
                    area.coordinate && (
                      <Marker
                        key={`flood-${index}`}
                        coordinate={area.coordinate}
                        title={`${area.locality}, ${area.district}`}
                        description={`${area.severity.toUpperCase()} RISK - ${
                          area.approvedReports
                        } reports`}
                        pinColor={"red"}
                      >
                        <Callout>
                          <View style={styles.calloutContainer}>
                            <Text style={styles.calloutTitle}>
                              {area.locality}, {area.district}
                            </Text>
                            <Text style={styles.calloutText}>
                              Risk Level: {area.severity.toUpperCase()}
                            </Text>
                            <Text style={styles.calloutText}>
                              Reports: {area.approvedReports}
                            </Text>
                            <Text style={styles.calloutText}>
                              State: {area.state}
                            </Text>
                          </View>
                        </Callout>
                      </Marker>
                    )
                )}

              {/* Display relief centers - only when filter allows */}
              {(mapFilter === "all" || mapFilter === "relief") &&
                allReliefCenters.map(
                  (center, index) =>
                    center.coordinate && (
                      <Marker
                        key={`center-${index}`}
                        coordinate={center.coordinate}
                        title={center.name}
                        description={`${center.type} - Capacity: ${center.currentOccupancy}/${center.capacity}`}
                        pinColor={"green"}
                      >
                        <Callout>
                          <View style={styles.calloutContainer}>
                            <Text style={styles.calloutTitle}>
                              {center.name}
                            </Text>
                            <Text style={styles.calloutText}>
                              Capacity: {center.currentOccupancy}/
                              {center.capacity}
                            </Text>
                            <Text style={styles.calloutText}>
                              District: {center.district}
                            </Text>
                            <Text style={styles.calloutText}>
                              State: {center.state}
                            </Text>
                            <Text style={styles.calloutText}>
                              Status: {center.status}
                            </Text>
                          </View>
                        </Callout>
                      </Marker>
                    )
                )}

              {(mapFilter === "all" || mapFilter === "flood") &&
                floodAreas.map((area, index) =>
                  area.coordinate ? (
                    <Circle
                      key={`flood-circle-${index}`}
                      center={area.coordinate}
                      radius={3000} // 3km 
                      strokeColor="#ef4444"
                      fillColor="rgba(239,68,68,0.2)" 
                    />
                  ) : null
                )}

              {location && (
                <Circle
                  center={location}
                  radius={5000} // 5km
                  strokeColor="#2563eb"
                  fillColor="rgba(37,99,235,0.1)" 
                />
              )}
            </MapView>
          </View>
        </>
      )}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true }
      )}
      scrollEventThrottle={16}
    />
  );
};

/******************************
 * 8. 样式定义
 ******************************/

// 样式表
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "white",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  alertTitle: {
    fontSize: 30,
    fontWeight: "600",
    color: "#1f2937",
    marginLeft: 8,
    flex: 1,
    marginTop: 20,
  },
  updateTime: {
    fontSize: 12,
    color: "#6b7280",
  },
  alertCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    margin: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: -8,
  },
  alertCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  stateName: {
    fontSize: 24,
    fontWeight: "600",
    color: "#1f2937",
  },
  alertBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  alertLevel: {
    color: "white",
    fontWeight: "500",
  },
  alertDetails: {
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  detailText: {
    // marginLeft: 8,
    color: "#4b5563",
    fontSize: 16,
  },
  affectedAreas: {
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 12,
  },
  areasTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 4,
  },
  areasText: {
    color: "#4b5563",
    fontSize: 16,
  },
  mapContainer: {
    margin: 16,
    backgroundColor: "white",
    borderRadius: 12,
    overflow: "hidden",
    height: 500, // Increased height for better visibility
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginTop: 30,
  },
  mapTitle: {
    fontSize: 25,
    fontWeight: "600",
    color: "#1f2937",
    padding: 16,
    backgroundColor: "white",
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  instructionsCard: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  instructionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  instructionsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    flex: 1,
    marginLeft: 8,
  },
  instructionsText: {
    color: "#4b5563",
    lineHeight: 24,
    fontSize: 16,
    marginTop: 12,
    paddingLeft: 12,
  },
  calloutContainer: {
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    width: 200,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  calloutTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 4,
  },
  calloutText: {
    fontSize: 14,
    color: "#4b5563",
    lineHeight: 20,
  },
  mapControls: {
    flexDirection: "column",
    padding: 8,
    backgroundColor: "white",
  },
  topControlsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    flexWrap: "wrap",
  },
  currentLocationBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    padding: 8,
    borderRadius: 8,
    marginRight: 8,
  },
  btnText: {
    marginLeft: 4,
    color: "#6366f1",
    fontWeight: "500",
  },
  pickerContainer: {
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
    height: 40,
    justifyContent: "center",
    overflow: "hidden",
    marginTop: 0,
  },
  picker: {
    width: "100%",
    height: 40,
    backgroundColor: "#f3f4f6",
    color: "#1f2937",
  },
  filterContainer: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
    padding: 2,
    flex: 1,
    justifyContent: "center",
  },
  filterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 1,
  },
  filterBtnActive: {
    backgroundColor: "#6366f1",
  },
  filterBtnText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#6b7280",
  },
  filterBtnTextActive: {
    color: "white",
  },
  floodZoneAlert: {
    backgroundColor: "#ef4444",
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  floodZoneText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
    flex: 1,
  },
  weatherContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    margin: 16,
    padding: 16,
    flexDirection: "column",
    alignItems: "flex-start",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  weatherModernCard: {
    backgroundColor: "#f9fafb",
    borderRadius: 18,
    margin: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  weatherTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  weatherIconModern: {
    width: 64,
    height: 64,
    marginRight: 18,
  },
  weatherTempBlock: {
    flexDirection: "column",
    alignItems: "flex-start",
  },
  weatherTempText: {
    fontSize: 38,
    fontWeight: "bold",
    color: "#6366f1",
    marginBottom: -6,
  },
  weatherUnitText: {
    fontSize: 18,
    color: "#6366f1",
    marginBottom: 2,
  },
  weatherConditionText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 2,
  },
  weatherFeelsLike: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 2,
  },
  weatherInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 8,
  },
  weatherInfoItem: {
    alignItems: "center",
    flex: 1,
  },
  weatherInfoLabel: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 2,
  },
  weatherInfoValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
    marginTop: 2,
  },
  weatherLastUpdated: {
    fontSize: 12,
    color: "#9ca3af",
    marginTop: 8,
    width: "100%",
    textAlign: "right",
  },
  weatherTimeText: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "right",
    marginTop: 8,
  },
  forecastContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    margin: 16,
    padding: 16,
    marginTop: -8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  forecastTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  forecastRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  forecastItem: {
    alignItems: "center",
    flex: 1,
  },
  forecastDate: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 4,
  },
  forecastIcon: {
    width: 40,
    height: 40,
    marginBottom: 4,
  },
  forecastTemp: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#6366f1",
    marginBottom: 2,
  },
  forecastCondition: {
    fontSize: 13,
    color: "#334155",
    textAlign: "center",
  },
  statsTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1f2937",
    marginLeft: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  statsScroll: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  statCardWeather: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    width: 210,
    height: 210,
    marginTop: 15,
    marginLeft: 16,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  iconAndTemp: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 10,
    marginLeft: 15,
    marginTop: 5,
  },
  locationAndDescription: {
    alignSelf: "flex-start",
    paddingHorizontal: 25,
    marginTop: 15,
    paddingBottom: 16,
  },
  location: {
    fontSize: 16,
    fontWeight: "600",
    color: "#64748b",
  },
  statWeatherIcon: {
    width: 80,
    height: 80,
    marginBottom: 10,
    marginRight: 10,
  },
  statWeatherMain: {
    fontSize: 25,
    fontWeight: "700",
    color: "#0284c7",
    marginBottom: 4,
  },

  statWeatherLabel: {
    fontSize: 15,
    color: "#64748b",
  },
  statCardRisk: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    width: 210,
    height: 210,
    marginTop: 15,
    marginLeft: 16,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  statRiskMain: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 8,
    marginBottom: 4,
    textAlign: "center",
    letterSpacing: 1,
  },
  statRiskLabel: {
    fontSize: 16,
    color: "#64748b",
  },
  statRiskScore: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "600",
    textAlign: "center",
  },
  statCardRelief: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    width: 210,
    height: 210,
    marginTop: 15,
    marginLeft: 16,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  statReliefMain: {
    fontSize: 25,
    fontWeight: "800",
    color: "#10b981",
    marginTop: 8,
    marginBottom: 4,
    textAlign: "center",
  },
  statReliefName: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
  },
  warningCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    width: 210,
    height: 210,
    marginTop: 15,
    marginLeft: 16,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  warningCardTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },

  warningTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#dc2626", // red-600
    textAlign: "center",
  },

  warningSubtitle: {
    fontSize: 14,
    color: "#9ca3af", // gray-400
  },

  warningStatus: {
    fontSize: 13,
    fontStyle: "italic",
    color: "#b91c1c", // red-700
    marginTop: 4,
  },
  dataSourceText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    marginHorizontal: 16,
    marginBottom: 8,
    fontStyle: "italic",
  },
  lastUpdated: {
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 8,
    marginTop: 8,
  },
  lastUpdatedText: {
    fontSize: 12,
    color: "#9ca3af",
    fontStyle: "italic",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#374151",
    marginTop: 16,
    textAlign: "center",
  },
  emptySubText: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
});

export default HomeScreen;
