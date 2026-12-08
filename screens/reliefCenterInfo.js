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
import { getDocs, collection, query, where } from "firebase/firestore";
import { db } from "../config/firebase";
import { getDatabase, ref, get } from "firebase/database";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const ReliefCenterInfo = () => {
  const [centers, setCenters] = useState([]);
  const [occupiedMap, setOccupiedMap] = useState({});
  const [stateOpen, setStateOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [stateItems, setStateItems] = useState([]);
  const [districtItems, setDistrictItems] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCenter, setSelectedCenter] = useState(null);

  useEffect(() => {
    const loadCenters = async () => {
      const q = query(
        collection(db, "users"),
        where("role", "==", "Relief Center")
      );
      const snapshot = await getDocs(q);
      const centersArr = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        centersArr.push({
          ...data,
          id: doc.id,
          state: data.state || "",
          district: data.district || "",
        });
      });
      setCenters(centersArr);

      // Fetch occupied for each center from Realtime Database
      const dbRT = getDatabase();
      const promises = centersArr.map(async (center) => {
        const occupiedRef = ref(dbRT, `reliefCenters/${center.id}/occupied`);
        const snap = await get(occupiedRef);
        return { id: center.id, occupied: snap.exists() ? snap.val() : 0 };
      });
      const results = await Promise.all(promises);
      const occMap = {};
      results.forEach(({ id, occupied }) => {
        occMap[id] = occupied;
      });
      setOccupiedMap(occMap);

      const states = [...new Set(centersArr.map((c) => c.state))];
      setStateItems(states.map((s) => ({ label: s, value: s })));
    };
    loadCenters();
  }, []);

  useEffect(() => {
    if (selectedState) {
      const filtered = centers.filter((c) => c.state === selectedState);
      const districts = [...new Set(filtered.map((c) => c.district))];
      setDistrictItems(districts.map((d) => ({ label: d, value: d })));
    } else {
      setDistrictItems([]);
    }
    setSelectedDistrict("");
  }, [selectedState, centers]);

  const filteredCenters = centers.filter(
    (c) =>
      (!selectedState || c.state === selectedState) &&
      (!selectedDistrict || c.district === selectedDistrict)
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
        data={filteredCenters}
        keyExtractor={(item, idx) => item.id || idx.toString()}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>
              {item.centerName || item.username || item.name}
            </Text>
            <Text>Status: {item.status}</Text>
            <Text>
              Capacity: {occupiedMap[item.id] ?? 0}/{item.capacity}
            </Text>
            <Text>State: {item.state}</Text>
            <Text>District: {item.district}</Text>
            <View style={{ flexDirection: "row" }}>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => {
                  if (item.phone) {
                    Linking.openURL(`tel:${item.phone}`);
                  }
                }}
              >
                <MaterialCommunityIcons name="phone" size={18} color="#fff" />
                {/* <Text style={{ color: "#fff", marginLeft: 6 }}>Call</Text> */}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.detailBtn}
                onPress={() => {
                  setSelectedCenter(item);
                  setModalVisible(true);
                }}
              >
                <Text style={{ color: "#fff" }}>View Details</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ marginTop: 24 }}>No relief centers found.</Text>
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
            {selectedCenter && (
              <>
                <Text style={styles.name}>
                  {selectedCenter.centerName ||
                    selectedCenter.username ||
                    selectedCenter.name}
                </Text>
                <Text>Status: {selectedCenter.status}</Text>
                <Text>
                  Capacity: {occupiedMap[selectedCenter.id] ?? 0} /{" "}
                  {selectedCenter.capacity}
                </Text>
                <Text>Contact: {selectedCenter.phone}</Text>
                <Text>Email: {selectedCenter.email}</Text>
                <Text>State: {selectedCenter.state}</Text>
                <Text>District: {selectedCenter.district}</Text>
                <Text>Risk Level: {selectedCenter.riskLevel}</Text>
                <Text>Risk Score: {selectedCenter.riskScore}</Text>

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
};

export default ReliefCenterInfo;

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
    marginRight: 10,
    backgroundColor: "#4caf50",
    borderRadius: 6,
    padding: 8,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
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
