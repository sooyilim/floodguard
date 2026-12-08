import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const getStatusColor = (status) => {
  switch (status) {
    case "Active":
      return "#22c55e";
    case "Near Full":
      return "#f59e0b";
    case "Full":
      return "#ef4444";
    default:
      return "#6b7280";
  }
};

export default function NearestCenters({ centers, onGetDirections }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Nearest Centers</Text>
      {centers.map((center) => (
        <View key={center.id} style={styles.centerCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.centerName}>{center.name}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(center.status) },
              ]}
            >
              <Text style={styles.statusText}>{center.status}</Text>
            </View>
          </View>

          <View style={styles.cardDetails}>
            <View style={styles.detailItem}>
              <MaterialCommunityIcons
                name="map-marker-distance"
                size={20}
                color="#6b7280"
              />
              <Text style={styles.detailText}>{center.distance}</Text>
            </View>

            <View style={styles.detailItem}>
              <MaterialCommunityIcons
                name="account-group"
                size={20}
                color="#6b7280"
              />
              <Text style={styles.detailText}>Capacity: {center.capacity}</Text>
            </View>

            {center.contactNumber && (
              <View style={styles.detailItem}>
                <MaterialCommunityIcons
                  name="phone"
                  size={20}
                  color="#6b7280"
                />
                <Text style={styles.detailText}>
                  Contact: {center.contactNumber}
                </Text>
              </View>
            )}

            <View style={styles.detailItem}>
              <MaterialCommunityIcons
                name="map-marker"
                size={20}
                color="#6b7280"
              />
              <Text style={styles.detailText}>{center.address}</Text>
            </View>
          </View>

          {/* infoRow sections */}
          {/* <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={16}
                color="#6b7280"
              />
              <Text style={styles.infoText}>
                Est. Time: {center.estimatedTime || "N/A"}
              </Text>
            </View>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons
                name="road-variant"
                size={16}
                color="#6b7280"
              />
              <Text style={styles.infoText}>
                Road: {center.roadCondition || "N/A"}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons
                name="water-alert"
                size={16}
                color="#6b7280"
              />
              <Text style={styles.infoText}>
                Flood Risk: {center.floodRisk || "N/A"}
              </Text>
            </View>
            <View style={styles.infoItem}>
              <MaterialCommunityIcons name="update" size={16} color="#6b7280" />
              <Text style={styles.infoText}>
                Updated: {center.lastUpdated || "N/A"}
              </Text>
            </View>
          </View>

          {center.facilities && (
            <View style={styles.facilitiesContainer}>
              {center.facilities.map((facility, index) => (
                <View key={index} style={styles.facilityTag}>
                  <Text style={styles.facilityText}>{facility}</Text>
                </View>
              ))}
            </View>
          )} */}
          {/* </View> */}

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.directionsButton}
              onPress={() => onGetDirections(center.address || center.name)}
            >
              <MaterialCommunityIcons
                name="directions"
                size={20}
                color="white"
              />
              <Text style={styles.buttonText}>Get Directions</Text>
            </TouchableOpacity>

            {center.contactNumber && (
              <TouchableOpacity
                style={styles.contactButton}
                onPress={() => Linking.openURL(`tel:${center.contactNumber}`)}
              >
                <MaterialCommunityIcons name="phone" size={20} color="white" />
                <Text style={styles.buttonText}>Contact</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  centerCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  centerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
  },
  distanceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  distanceText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  cardDetails: {
    gap: 12,
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  detailText: {
    fontSize: 15,
    color: "#4b5563",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: "white",
    fontSize: 12,
    fontWeight: "500",
  },
  additionalInfo: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 12,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoText: {
    fontSize: 12,
    color: "#6b7280",
  },
  facilitiesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  facilityTag: {
    backgroundColor: "#e5e7eb",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  facilityText: {
    fontSize: 12,
    color: "#4b5563",
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  directionsButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6366f1",
    padding: 10,
    borderRadius: 8,
    justifyContent: "center",
    gap: 8,
  },
  contactButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#22c55e",
    padding: 10,
    borderRadius: 8,
    justifyContent: "center",
    gap: 8,
  },
  buttonText: {
    color: "white",
    fontWeight: "500",
    fontSize: 14,
  },
});
