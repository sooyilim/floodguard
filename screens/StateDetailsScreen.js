import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ref, get, onValue, off } from "firebase/database";
import { database } from "../config/firebase";
import { ReliefCenterService } from "../services/reliefCenterService";
import { calculateDistance } from "../helpers/common";
import { theme } from "../theme/theme";

export default function StateDetailsScreen({ route }) {
  const { state } = route.params;
  const mapRef = React.useRef(null);
  const [firebaseReliefCenters, setFirebaseReliefCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [floodAreaDetails, setFloodAreaDetails] = useState({});

  // Extract state name from the passed state object
  const stateName = state.name || state.state;

  useEffect(() => {
    const centersRef = ref(database, "reliefCenters");
    const handleValue = (snapshot) => {
      const data = snapshot.val() || {};
      // Convert object to array
      const centersArray = Object.values(data);
      setFirebaseReliefCenters(centersArray);
    };
    onValue(centersRef, handleValue);

    // Cleanup listener on unmount
    return () => off(centersRef, "value", handleValue);
  }, []);

  // Load Firebase relief centers and flood area details on component mount
  useEffect(() => {
    loadFirebaseReliefCenters();
    loadFloodAreaDetails();
  }, []);

  const loadFirebaseReliefCenters = async () => {
    try {
      setLoading(true);
      console.log("🏥 Starting to load relief center data...");
      const result = await ReliefCenterService.getReliefCenters();
      if (result.success) {
        console.log(
          "✅ Relief center data loaded successfully:",
          result.data.length,
          "centers"
        );
        console.log(
          "📍 Relief center details:",
          result.data.map((center) => ({
            name: center.centerName,
            lat: center.latitude, // ✅ Fixed: directly access latitude
            lng: center.longitude, // ✅ Fixed: directly access longitude
            hasCoordinates: !!(center.latitude && center.longitude),
          }))
        );
        setFirebaseReliefCenters(result.data);
      } else {
        console.error("❌ Relief center loading failed:", result.error);
      }
    } catch (error) {
      console.error("❌ Relief center loading exception:", error);
    } finally {
      setLoading(false);
    }
  };

  // 🆕 Load flood area details completely based on Firebase database
  const loadFloodAreaDetails = async () => {
    try {
      const details = {};
      console.log(`🔍 Loading flood areas for state: ${stateName}`);

      // Get all flood data for this state from Firebase
      const stateFloodRef = ref(database, `floodsByLocation/${stateName}`);
      const stateSnapshot = await get(stateFloodRef);

      if (stateSnapshot.exists()) {
        const stateFloodData = stateSnapshot.val();
        console.log(
          `📊 Found districts in ${stateName}:`,
          Object.keys(stateFloodData)
        );

        // Iterate through all districts and localities
        Object.entries(stateFloodData).forEach(([district, localities]) => {
          if (typeof localities === "object") {
            console.log(
              `🏘️ Processing district: ${district}, localities:`,
              Object.keys(localities)
            );

            Object.entries(localities).forEach(([locality, floodData]) => {
              if (typeof floodData === "object") {
                // 🎯 Only include moderate to critical severity areas
                const riskLevel = floodData.severity?.toLowerCase();
                const isQualifiedRisk = [
                  "moderate",
                  "high",
                  "very high",
                  "critical",
                ].includes(riskLevel);

                const hasActiveReports = floodData.approvedReports > 0;
                const isOngoing = floodData.floodDuration?.isOngoing;

                console.log(`📍 ${locality}, ${district}:`, {
                  riskLevel,
                  isQualifiedRisk,
                  hasActiveReports,
                  isOngoing,
                  approvedReports: floodData.approvedReports,
                  totalSupports: floodData.totalSupports,
                  lastActivity: floodData.lastFloodActivity,
                  coordinate: floodData.coordinate,
                  latitude: floodData.latitude,
                  longitude: floodData.longitude,
                  location: floodData.location,
                });

                // 🆕 Only include qualified high-risk areas
                if (isQualifiedRisk && hasActiveReports && isOngoing) {
                  console.log(
                    `✅ Including qualified flood area: ${locality}, ${district}`
                  );

                  // 🆕 Try multiple coordinate field formats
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

                  console.log(`📍 Final coordinates:`, coordinate);

                  details[`${locality}-${district}`] = {
                    locality,
                    district,
                    ...floodData,
                    // 🆕 Use processed coordinates
                    coordinate: coordinate,
                    isFromDatabase: true,
                  };
                } else {
                  console.log(
                    `❌ Excluding area: ${locality}, ${district} - Risk: ${riskLevel}, Active: ${hasActiveReports}, Ongoing: ${isOngoing}`
                  );
                }
              }
            });
          }
        });
      }

      console.log(
        `Final qualified flood areas for ${stateName}:`,
        Object.keys(details).length,
        "areas"
      );
      console.log("Qualified areas:", Object.keys(details));
      console.log("Full details:", details);

      setFloodAreaDetails(details);
    } catch (error) {
      console.error("Error loading flood area details:", error);
    }
  };

  // Function to get all relief centers (only from Firebase database)
  const getAllReliefCenters = () => {
    const allCenters = [];

    console.log(
      "🔄 Processing relief center data, total:",
      firebaseReliefCenters.length
    );

    // Only add Firebase relief centers
    firebaseReliefCenters.forEach((center, index) => {
      console.log(`🏥 Processing relief center ${index + 1}:`, {
        name: center.centerName || center.name,
        latitude: center.latitude,
        longitude: center.longitude,
        hasValidCoords: !!(center.latitude && center.longitude),
      });

      if (center.latitude && center.longitude) {
        const processedCenter = {
          name: center.centerName || center.name,
          capacity: center.capacity || "Not specified",
          currentOccupancy: center.occupied || 0,
          address: center.address || "Address not available",
          contact: center.phone || center.contact || center.contactNumber || "Contact not available",
          coordinate: {
            latitude: parseFloat(center.latitude),
            longitude: parseFloat(center.longitude),
          },
          district: center.district || "Various",
          state: center.state || stateName, 
          status: center.status || "Active", 
          type: "Relief Center",
          source: "firebase",
          email: center.email,
        };
        allCenters.push(processedCenter);
        console.log(
          "✅ Added relief center:",
          processedCenter.name,
          processedCenter.coordinate
        );
      } else {
        console.log(
          "❌ Skipped relief center without coordinates:",
          center.centerName || center.name
        );
      }
    });

    console.log("📊 Final processed relief centers total:", allCenters.length);
    return allCenters;
  };

  // 🆕 Modified to relief centers within 20km range
  const getReliefCentersByFloodArea = () => {
    const allCenters = getAllReliefCenters();
    const result = {};

    console.log("🌊 Starting to match relief centers for flood areas...");
    console.log("📍 Available relief centers count:", allCenters.length);
    console.log("🏘️ Flood areas count:", Object.keys(floodAreaDetails).length);

    // Iterate through each flood area
    Object.entries(floodAreaDetails).forEach(([areaKey, area]) => {
      console.log(`\n🔍 Processing flood area: ${areaKey}`);
      console.log("📍 Area coordinates:", area.coordinate);

      let nearbyCenters = [];

      // 🆕 Only find nearby relief centers when area has coordinates (20km range)
      if (
        area.coordinate &&
        area.coordinate.latitude &&
        area.coordinate.longitude
      ) {
        console.log(
          "✅ Area has valid coordinates, starting distance calculation..."
        );

        allCenters.forEach((center, centerIndex) => {
          const distance = calculateDistance(
            area.coordinate.latitude,
            area.coordinate.longitude,
            center.coordinate.latitude,
            center.coordinate.longitude
          );

          console.log(`📏 ${center.name} distance: ${distance.toFixed(1)}km`);

          if (distance <= 20) {
            console.log(`✅ ${center.name} within 20km range`);
            nearbyCenters.push({
              ...center,
              distance: distance.toFixed(1),
            });
          } else {
            console.log(`❌ ${center.name} exceeds 20km range`);
          }
        });

        // Sort by distance
        nearbyCenters.sort(
          (a, b) => parseFloat(a.distance) - parseFloat(b.distance)
        );
        console.log(
          `📊 ${areaKey} found ${nearbyCenters.length} relief centers within 20km`
        );
      } else {
        console.log(
          "❌ Area has no valid coordinates, skipping relief center matching"
        );
      }

      // Include all qualified areas
      result[areaKey] = {
        area: area,
        centers: nearbyCenters,
      };
    });

    console.log("🎯 Final results summary:");
    Object.entries(result).forEach(([areaKey, data]) => {
      console.log(`${areaKey}: ${data.centers.length} relief centers`);
    });

    // 🆕 Sort flood areas by severity level (very high -> high -> moderate)
    const getSeverityPriority = (severity) => {
      const level = severity?.toLowerCase();
      switch (level) {
        case "very high":
          return 1;
        case "high":
          return 2;
        case "moderate":
          return 3;
        case "low":
          return 4;
        case "critical":
          return 0; // Highest priority if it exists
        default:
          return 5; // Lowest priority for unknown severity
      }
    };

    // Convert to array, sort by severity, then convert back to object
    const sortedEntries = Object.entries(result).sort(([, a], [, b]) => {
      const priorityA = getSeverityPriority(a.area.severity);
      const priorityB = getSeverityPriority(b.area.severity);
      
      // Primary sort: by severity priority
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      
      // Secondary sort: by number of reports (descending)
      const reportsA = a.area.approvedReports || 0;
      const reportsB = b.area.approvedReports || 0;
      return reportsB - reportsA;
    });

    // Convert back to object while maintaining order
    const sortedResult = {};
    sortedEntries.forEach(([key, value]) => {
      sortedResult[key] = value;
    });

    return sortedResult;
  };

  // 🆕 Get risk color (not dependent on stateCoordinates)
  const getRiskColor = (severity) => {
    const riskLevel = severity?.toLowerCase();
    switch (riskLevel) {
      case "critical":
        return "#dc2626"; // Red
      case "very high":
      case "high":
        return "#ea580c"; // Orange
      case "moderate":
        return "#d97706"; // Yellow
      case "low":
        return "#16a34a"; // Green
      default:
        return "#6b7280"; // Gray
    }
  };

  // 🆕 Map zoom functionality
  const zoomToLocation = (coordinate) => {
    if (mapRef.current && coordinate) {
      mapRef.current.animateToRegion({
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      });
    }
  };

  // 新增函数：统计当前州的 active relief centers 数量
  const getActiveReliefCentersCount = () => {
    const filtered = firebaseReliefCenters.filter(
      (center) =>
        center.status?.toLowerCase() === "active" &&
        (center.state?.toLowerCase() === stateName.toLowerCase() ||
          (center.address &&
            center.address.toLowerCase().includes(stateName.toLowerCase())))
    );
    console.log(
      "Active centers for",
      stateName,
      ":",
      filtered.map((c) => c.name)
    );
    return filtered.length;
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Loading flood data...</Text>
        </View>
      </View>
    );
  }

  const allReliefCenters = getAllReliefCenters();
  const floodAreas = Object.values(floodAreaDetails);

  const initialCoordinate =
    floodAreas.length > 0 && floodAreas[0].coordinate
      ? floodAreas[0].coordinate
      : { latitude: 4.2105, longitude: 101.9758 }; 

  return (
    <ScrollView style={styles.container}>
      {/* Map Section */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{
            latitude: initialCoordinate.latitude,
            longitude: initialCoordinate.longitude,
            latitudeDelta: 0.5, 
            longitudeDelta: 0.5,
          }}
        >
          {/* Display flood areas */}
          {floodAreas.map(
            (area, index) =>
              area.coordinate && (
                <Marker
                  key={`flood-${index}`}
                  coordinate={area.coordinate}
                  title={`${area.locality}, ${area.district}`}
                  description={`${area.severity.toUpperCase()} RISK - ${area.approvedReports} reports`}
                  pinColor={"red"}
                />
              )
          )}

          {/* Display all relief centers */}
          {allReliefCenters.map(
            (center, index) =>
              center.coordinate && (
                <Marker
                  key={`center-${index}`}
                  coordinate={center.coordinate}
                  title={center.name}
                  description={`${center.type} - Capacity: ${center.currentOccupancy}/${center.capacity}`}
                  pinColor={"green"}
                />
              )
          )}
        </MapView>
      </View>

      <View style={styles.detailsContainer}>
        {/* State Header */}
        <View style={styles.stateHeader}>
          <Text style={styles.stateTitle}>{stateName} Flood Area Details</Text>
          <View
            style={[
              styles.alertBadge,
              { backgroundColor: getRiskColor(state.highestRisk) },
            ]}
          >
            <Text style={styles.alertText}>
              {state.highestRisk?.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Summary Stats */}
        <View style={styles.summaryContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{floodAreas.length}</Text>
            <Text style={styles.statLabel}>Affected Areas</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {getActiveReliefCentersCount()}
            </Text>
            <Text style={styles.statLabel}>Total Relief Centers</Text>
          </View>
          {/* <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {floodAreas.reduce(
                (sum, area) => sum + (area.approvedReports || 0),
                0
              )}
            </Text>
            <Text style={styles.statLabel}>Total Reports</Text>
          </View> */}
        </View>

        {/* 🆕 Flood area details */}
        {/* <Text style={styles.sectionTitle}>
          Affected Areas & Relief Centers (Within 20km)
        </Text> */}

        {Object.keys(floodAreaDetails).length === 0 ? (
          <View style={styles.noDataContainer}>
            <Text style={styles.noDataText}>
              Currently {stateName} state has no qualified high-risk flood areas
            </Text>
            <Text style={styles.noDataSubText}>
              (Display criteria: moderate-critical severity + active reports +
              ongoing)
            </Text>
          </View>
        ) : (
          Object.entries(getReliefCentersByFloodArea()).map(
            ([areaKey, data]) => (
              <View key={areaKey} style={styles.floodAreaCard}>
                {/* Flood area information */}
                <View style={styles.areaHeader}>
                  <View style={styles.areaInfo}>
                    <Text style={styles.areaTitle}>
                      {data.area.locality}, {data.area.district}
                    </Text>
                    <View
                      style={[
                        styles.riskBadge,
                        { backgroundColor: getRiskColor(data.area.severity) },
                      ]}
                    >
                      <Text style={styles.riskText}>
                        {data.area.severity?.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 🆕 Last activity time */}
                {data.area.lastFloodActivity && (
                  <View style={styles.lastActivityContainer}>
                    <Text style={styles.lastActivityText}>
                      {data.area.approvedReports || 0} Active Reports
                    </Text>

                    {/* <MaterialCommunityIcons
                      name="clock-outline"
                      size={16}
                      color="#6b7280"
                    /> */}

                    <Text style={styles.lastActivityText}>
                      Last Activity:{" "}
                      {new Date(data.area.lastFloodActivity).toLocaleString(
                        "en-US"
                      )}
                    </Text>
                  </View>
                )}
                {/* Map view button */}
                {data.area.coordinate && (
                  <TouchableOpacity
                    style={styles.viewOnMapButton}
                    onPress={() => zoomToLocation(data.area.coordinate)}
                  >
                    <MaterialCommunityIcons
                      name="map-marker"
                      size={16}
                      color="#6366f1"
                    />
                    <Text style={styles.viewOnMapText}>
                      View Flood Area on Map
                    </Text>
                  </TouchableOpacity>
                )}
                {/* 🆕 Detailed statistics */}
                {/* <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>
                      {data.area.approvedReports || 0}
                    </Text>
                    <Text style={styles.statLabel}>Active Reports</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>
                      {data.area.totalSupports || 0}
                    </Text>
                    <Text style={styles.statLabel}>Support Count</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>
                      {data.area.TotalResponses || 0}
                    </Text>
                    <Text style={styles.statLabel}>Total Responses</Text>
                  </View>
                </View> */}

                {/* 🆕 Relief centers within 20km */}
                <View style={styles.reliefCentersSection}>
                  <Text style={styles.subSectionTitle}>
                    Nearby Relief Centers (Within 20km) ({data.centers.length})
                  </Text>

                  {data.centers.length === 0 ? (
                    <Text style={styles.noCentersText}>
                      No relief centers found within 20km
                    </Text>
                  ) : (
                    data.centers.map((center, index) => (
                      <TouchableOpacity
                        key={index}
                        style={styles.centerCard}
                        onPress={() =>
                          center.coordinate && zoomToLocation(center.coordinate)
                        }
                      >
                        <View style={styles.centerHeader}>
                          <Text style={styles.centerName}>{center.name}</Text>
                          <Text style={styles.centerDistance}>
                            {center.distance}km
                          </Text>
                        </View>

                        {/* <Text style={styles.centerAddress}>
                          {center.address}
                        </Text> */}

                        {/* Enhanced Center Stats */}
                        <View style={styles.centerStats}>
                          {/* Capacity Row */}
                          <View
                          // style={[
                          //   styles.statusBadge,
                          //   {
                          //     backgroundColor:
                          //       center.status === "Active"
                          //         ? "#00C26F"
                          //         : "#00C26F",
                          //   },
                          // ]}
                          >
                            <Text style={styles.centerCapacity}>
                              Status:
                              {center.status || "Active"}
                            </Text>
                          </View>

                          <View style={styles.statRow}>
                            <Text style={styles.centerCapacity}>
                              Capacity: {center.currentOccupancy}/
                              {center.capacity}
                            </Text>
                          </View>

                          {/* Phone Row */}
                          <View style={styles.statRow}>
                            <Text style={styles.centerCapacity}>Contact: 
                              {center.contact ||
                                center.phone ||
                                "Not available"}
                            </Text>
                          </View>

                          {/* Email Row */}
                          {center.email && (
                            <View style={styles.statRow}>
                              <Text style={styles.centerEmail}>
                                ✉️ {center.email}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Action Buttons Row */}
                        <View style={styles.actionButtonsRow}>
                          {/* Call Button */}
                          <TouchableOpacity
                            style={styles.callButton}
                            onPress={() => {
                              const phoneNumber =
                                center.contact || center.phone;
                              if (phoneNumber) {
                                const url = `tel:${phoneNumber.replace(
                                  /[^0-9+]/g,
                                  ""
                                )}`;
                                Linking.canOpenURL(url).then((supported) => {
                                  if (supported) {
                                    Linking.openURL(url);
                                  } else {
                                    alert(
                                      "Phone calls are not supported on this device"
                                    );
                                  }
                                });
                              } else {
                                alert("Phone number not available");
                              }
                            }}
                          >
                            <MaterialCommunityIcons
                              name="phone"
                              size={16}
                              color="#ffffff"
                            />
                          </TouchableOpacity>

                          {/* Navigation Button - Minimized */}
                          <TouchableOpacity
                            style={styles.navigationButtonMini}
                            onPress={() => {
                              if (center.coordinate) {
                                const { latitude, longitude } =
                                  center.coordinate;
                                const url =
                                  Platform.OS === "ios"
                                    ? `maps://app?daddr=${latitude},${longitude}`
                                    : `google.navigation:q=${latitude},${longitude}`;

                                Linking.canOpenURL(url).then((supported) => {
                                  if (supported) {
                                    Linking.openURL(url);
                                  } else {
                                    // Fallback to web maps
                                    const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
                                    Linking.openURL(webUrl);
                                  }
                                });
                              }
                            }}
                          >
                            <MaterialCommunityIcons
                              name="directions"
                              size={16}
                              color="#ffffff"
                            />
                            <Text style={styles.navigationTextMini}>
                              Get Directions
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </View>
            )
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  statusContainer: {
    marginBottom: 8,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  capacityIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
  },
  contactInfo: {
    marginTop: 4,
  },
  centerEmail: {
    fontSize: 14,
    color: "#0000FF",
    fontWeight: "500",
    marginTop: 2,
  },
  navigationButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3b82f6",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
  },
  navigationText: {
    color: "white",
    fontWeight: "600",
    marginLeft: 6,
    fontSize: 14,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6b7280",
    fontWeight: "500",
  },

  mapContainer: {
    height: 300,
    margin: 16,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  map: {
    flex: 1,
  },

  detailsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },

  stateHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stateTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1f2937",
    flex: 1,
  },
  alertBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  alertText: {
    color: "white",
    fontWeight: "600",
    fontSize: 12,
  },

  summaryContainer: {
    flexDirection: "row",
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#6b7280",
    fontWeight: "500",
    textAlign: "center",
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 16,
    marginTop: 8,
  },

  noDataContainer: {
    backgroundColor: "white",
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  noDataText: {
    fontSize: 16,
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 8,
  },
  noDataSubText: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
  },

  floodAreaCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  areaHeader: {
    marginBottom: 16,
  },
  areaInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  areaTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    flex: 1,
    marginRight: 12,
  },
  riskBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  riskText: {
    color: "white",
    fontWeight: "600",
    fontSize: 11,
  },

  statsGrid: {
    flexDirection: "row",
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    backgroundColor: "#f9fafb",
    marginHorizontal: 4,
    borderRadius: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 4,
  },

  lastActivityContainer: {
    flexDirection: "column",
    // alignItems: "center",
    marginBottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
  },
  lastActivityText: {
    fontSize: 14,
    color: "#6b7280",
    marginLeft: 8,
  },

  viewOnMapButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f0f0ff",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#6366f1",
  },
  viewOnMapText: {
    color: "#6366f1",
    fontWeight: "600",
    marginLeft: 8,
    fontSize: 14,
  },

  reliefCentersSection: {
    marginTop: 8,
  },
  subSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
  },
  noCentersText: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
    paddingVertical: 16,
    fontStyle: "italic",
  },

  centerCard: {
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    // borderLeftWidth: 4,
    // borderLeftColor: "#3b82f6",
  },
  centerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  centerName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    flex: 1,
  },
  centerDistance: {
    fontSize: 14,
    fontWeight: "600",
    color: "#3b82f6",
    backgroundColor: "#dbeafe",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  centerAddress: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 8,
  },
  centerStats: {
    flexDirection: "column",
    justifyContent: "flex-start",
  },
  centerCapacity: {
    marginTop: 5,
    fontSize: 14,
    color: "#4b5563",
  },
  centerContact: {
    fontSize: 14,
    color: "#0000FF",
    fontWeight: "500",
  },
  actionButtonsRow: {
    flexDirection: "row",
    marginTop: 8,
    gap: 8,
  },
  callButton: {
    backgroundColor: "#10b981",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 40,
  },
  navigationButtonMini: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3b82f6",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
  },
  navigationTextMini: {
    color: "white",
    fontWeight: "600",
    marginLeft: 4,
    fontSize: 12,
  },
});
