import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Linking,
} from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getDocs, collection, query, where } from "firebase/firestore";
import { db } from "../config/firebase";
import * as Location from "expo-location";
import ScreenWrapper from "../components/ScreenWrapper";

export default function ResidentInfo() {
  const [residents, setResidents] = useState([]);
  const [stateOpen, setStateOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [stateItems, setStateItems] = useState([]);
  const [districtItems, setDistrictItems] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedResident, setSelectedResident] = useState(null);

  useEffect(() => {
    const loadResidents = async () => {
      const q = query(collection(db, "users"), where("role", "==", "Resident"));
      const snapshot = await getDocs(q);
      const users = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        let state = "",
          district = "";
        if (
          (data.location?.latitude && data.location?.longitude) ||
          (data.currentLocation?.latitude && data.currentLocation?.longitude)
        ) {
          try {
            const addressArr = await Location.reverseGeocodeAsync({
              latitude:
                data.location?.latitude || data.currentLocation?.latitude,
              longitude:
                data.location?.longitude || data.currentLocation?.longitude,
            });
            if (addressArr && addressArr.length > 0) {
              state = addressArr[0].region || "";
              district = addressArr[0].subregion || "";
            }
          } catch (err) {}
        }
        users.push({
          ...data,
          id: doc.id,
          state,
          district,
        });
      }
      setResidents(users);
      const states = [...new Set(users.map((r) => r.state))];
      setStateItems(states.map((s) => ({ label: s, value: s })));
    };
    loadResidents();
  }, []);

  useEffect(() => {
    if (selectedState) {
      const filtered = residents.filter((r) => r.state === selectedState);
      const districts = [...new Set(filtered.map((r) => r.district))];
      setDistrictItems(districts.map((d) => ({ label: d, value: d })));
    } else {
      setDistrictItems([]);
    }
    setSelectedDistrict("");
  }, [selectedState, residents]);

  const filteredResidents = residents.filter(
    (r) =>
      (!selectedState || r.state === selectedState) &&
      (!selectedDistrict || r.district === selectedDistrict)
  );

  return (
    <View style={styles.container}>
      <View style={{ zIndex: 1000 }}>
        <DropDownPicker
          open={stateOpen}
          value={selectedState}
          items={stateItems}
          setOpen={setStateOpen}
          setValue={setSelectedState}
          setItems={setStateItems}
          placeholder="Select State"
          style={styles.picker}
        />
      </View>
      {selectedState && (
        <View style={{ zIndex: 999, marginTop: 12 }}>
          <DropDownPicker
            open={districtOpen}
            value={selectedDistrict}
            items={districtItems}
            setOpen={setDistrictOpen}
            setValue={setSelectedDistrict}
            setItems={setDistrictItems}
            placeholder="Select District"
            style={styles.picker}
          />
        </View>
      )}
      <FlatList
        data={filteredResidents}
        keyExtractor={(item, idx) => item.id || idx.toString()}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.username || item.name}</Text>
            <Text>Age: {item.age}</Text>
            <Text>
              Status:{" "}
              {item.assignedCenter ? item.assignedCenter.status : "Safe"}
            </Text>
            <Text>
              Assigned Center:{" "}
              {item.assignedCenter ? item.assignedCenter.centerName : "-"}
            </Text>
            <View style={{ flexDirection: "row", marginTop: 8 }}>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => {
                  if (item.phone) {
                    Linking.openURL(`tel:${item.phone}`);
                  }
                }}
              >
                <MaterialCommunityIcons name="phone" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.detailBtn}
                onPress={() => {
                  setSelectedResident(item);
                  setModalVisible(true);
                }}
              >
                <Text style={{ color: "#fff" }}>View Details</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ marginTop: 24 }}>No residents found.</Text>
        }
        style={{ marginTop: 24 }}
      />
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            {selectedResident && (
              <>
                <Text style={styles.name}>
                  {selectedResident.username || selectedResident.name}
                </Text>
                <Text>Age: {selectedResident.age}</Text>
                <Text>Gender: {selectedResident.gender}</Text>
                <Text>Phone: {selectedResident.phone}</Text>
                <Text>Email: {selectedResident.email}</Text>
                <Text>State: {selectedResident.state}</Text>
                <Text>District: {selectedResident.district}</Text>
                <Text>Priority Level: {selectedResident.priorityLevel}</Text>
                <Text>Risk Level: {selectedResident.riskLevel}</Text>
                <Text>Risk Score: {selectedResident.riskScore}</Text>
                {selectedResident.assignedCenter ? (
                  <View style={{ marginTop: 8 }}>
                    <Text style={{ fontWeight: "bold" }}>Assigned Center:</Text>
                    <Text>
                      Center Name: {selectedResident.assignedCenter.centerName}
                    </Text>
                    <Text>
                      Assigned At: {selectedResident.assignedCenter.assignedAt}
                    </Text>
                    <Text>
                      Status: {selectedResident.assignedCenter.status}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ marginTop: 8, color: "#10b981" }}>
                    This resident is currently safe.
                  </Text>
                )}
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={{ color: "#6366f1" }}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 16 },
  picker: { marginBottom: 8 },
  card: {
    backgroundColor: "#f9f9f9",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  name: { fontWeight: "bold", fontSize: 16 },
  detailBtn: {
    marginTop: 8,
    backgroundColor: "#6366f1",
    borderRadius: 6,
    padding: 8,
    alignSelf: "flex-start",
  },
  callBtn: {
    marginTop: 8,

    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#4caf50",
    borderRadius: 6,
    padding: 8,
    marginRight: 8,
  },
  modalBg: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 24,
    width: "85%",
    maxHeight: "80%",
  },
  closeBtn: {
    marginTop: 16,
    alignSelf: "flex-end",
  },
});
