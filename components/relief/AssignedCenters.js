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

const getOccupancyPercentage = (capacity) => {
  const [current, total] = capacity.split("/").map((num) => parseInt(num));
  return (current / total) * 100;
};

// const getTransportIcon = (type) => {
//   switch (type) {
//     case 'bus': return 'bus';
//     case 'boat': return 'ship-wheel';
//     case 'helicopter': return 'helicopter';
//     default: return 'car';
//   }
// };

export default function AssignedCenters({ centers, onGetDirections }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Assigned Relief Centers</Text>
      {centers.map((center) => (
        <View key={center.id} style={styles.centerCard}>
            {/* {center.emergencyAlert && (
              <View style={styles.alertBanner}>
              <MaterialCommunityIcons name="alert" size={20} color="#ef4444" />
              <Text style={styles.alertText}>{center.emergencyAlert}</Text>
              </View>
              )} */}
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
                {/* <View style={styles.occupancyBarContainer}>
                  <View 
                    style={[
                      styles.occupancyBar, 
                      { width: `${getOccupancyPercentage(center.capacity)}%` }
                    ]} 
                  />
                </View> */}

            {/* Weather Info */}
            {/* {center.weatherCondition && (
              <View style={styles.detailItem}>
                <MaterialCommunityIcons name="weather-pouring" size={20} color="#6b7280" />
                <Text style={styles.detailText}>
                  Current: {center.weatherCondition} ({center.floodLevel || 'Normal'})
                </Text>
              </View>
            )} */}

            {/* Supplies details */}
            {/* <View style={styles.detailItem}>
              <MaterialCommunityIcons name="package-variant" size={20} color="#6b7280" />
              <Text style={styles.detailText}>Supplies: {center.supplies}</Text>
            </View> */}

            {/* Transport Options */}
            {/* {center.transport && (
              <View style={styles.transportContainer}>
                <Text style={styles.transportTitle}>Available Transport:</Text>
                <View style={styles.transportList}>
                  {center.transport.map((option) => (
                    <View key={option.type} style={styles.transportItem}>
                      <MaterialCommunityIcons 
                        name={getTransportIcon(option.type)} 
                        size={16} 
                        color="#6b7280" 
                      />
                      <Text style={styles.transportText}>{option.info}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )} */}

            

            {/* {center.facilities && (
              <View style={styles.facilitiesContainer}>
                <Text style={styles.facilitiesTitle}>Available Facilities:</Text>
                <View style={styles.facilitiesList}>
                  {center.facilities.map((facility) => (
                    <View key={facility} style={styles.facilityTag}>
                      <Text style={styles.facilityText}>{facility}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {center.requirements && (
              <View style={styles.requirementsContainer}>
                <Text style={styles.requirementsTitle}>Urgent Requirements:</Text>
                {center.requirements.map((req) => (
                  <Text key={req} style={styles.requirementItem}>• {req}</Text>
                ))}
              </View>
            )} */}
         

          {/* <Text style={styles.updateTime}>Last updated: {center.lastUpdated}</Text> */}

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.directionsButton}
              onPress={() => onGetDirections(center.address)}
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

          {/* Quick Actions */}
          {/* <View style={styles.quickActions}>
              <TouchableOpacity style={styles.actionButton}>
                <MaterialCommunityIcons name="share" size={20} color="#6366f1" />
                <Text style={styles.actionText}>Share</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton}>
                <MaterialCommunityIcons name="bookmark-outline" size={20} color="#6366f1" />
                <Text style={styles.actionText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton}>
                <MaterialCommunityIcons name="information" size={20} color="#6366f1" />
                <Text style={styles.actionText}>More Info</Text>
              </TouchableOpacity>
            </View> */}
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
    marginBottom: 16,
  },
  centerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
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
  cardDetails: {
    gap: 8,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: "#4b5563",
  },
  facilitiesContainer: {
    marginTop: 12,
  },
  facilitiesTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  facilitiesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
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
  requirementsContainer: {
    marginTop: 12,
  },
  requirementsTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  requirementItem: {
    fontSize: 12,
    color: "#ef4444",
    marginBottom: 4,
  },
  updateTime: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 12,
    fontStyle: "italic",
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
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fee2e2",
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
    gap: 8,
  },
  alertText: {
    color: "#ef4444",
    fontSize: 14,
    fontWeight: "500",
  },
  occupancyContainer: {
    flex: 1,
  },
  occupancyBarContainer: {
    height: 4,
    backgroundColor: "#e5e7eb",
    borderRadius: 2,
    marginTop: 4,
  },
  occupancyBar: {
    height: "100%",
    backgroundColor: "#6366f1",
    borderRadius: 2,
  },
  transportContainer: {
    marginTop: 12,
  },
  transportTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    color: "#4b5563",
  },
  transportList: {
    gap: 8,
  },
  transportItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f3f4f6",
    padding: 8,
    borderRadius: 8,
  },
  transportText: {
    fontSize: 12,
    color: "#4b5563",
  },
  quickActions: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  actionButton: {
    alignItems: "center",
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    color: "#6366f1",
    fontWeight: "500",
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
});
