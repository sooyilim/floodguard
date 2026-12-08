import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Linking,
  Alert,
  TextInput,
} from "react-native";
import { theme } from "../theme/theme";
import { Dropdown } from "react-native-element-dropdown";
import axios from "axios";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { hp } from "../helpers/common";
import { Platform } from "react-native";

//This app needs to fetch emergency contact data from server/database
//API_URL defines where this server is located
// const isDevelopment = __DEV__;
// const API_URL = (() => {
//   const serverIP = "192.168.1.15";
//   // const serverIP = "192.168.1.28";

//   if (Platform.OS === "android") {
//     return isDevelopment ? "http://10.0.2.2:3000" : `http://${serverIP}:3000`;
//   } else if (Platform.OS === "ios") {
//     return isDevelopment ? "http://127.0.0.1:3000" : `http://${serverIP}:3000`;
//   }
//   return `http://${serverIP}:3000`;
// })();
const isDevelopment = __DEV__;
const serverIP = "10.10.0.169";

const API_URL = isDevelopment
  ? `http://${serverIP}:3002` // always use Mac IP when testing on physical device
  : `http://${serverIP}:3002`;

// Update axios instance with better error handling
const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 100000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

// Add interceptor for better error handling
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    console.log("API Error:", {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });
    return Promise.reject(error);
  }
);

const tabs = [
  { name: "Medical Services", icon: "ambulance" },
  { name: "Disaster Responses", icon: "car-emergency" },
  { name: "Infrastructure Services", icon: "alert-rhombus" },
];

export default function Emergency() {
  const [states, setStates] = useState([]);
  const [selectedState, setSelectedState] = useState(null);
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [activeTab, setActiveTab] = useState("Medical Services");
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    axiosInstance
      .get("/states")
      .then((response) => {
        console.log("Available states:", response.data);
        const stateOptions = response.data.map((state) => ({
          label: state.stateName,
          value: state.id,
        }));
        setStates(stateOptions);
      })
      .catch((error) => {
        console.error("Error details:", {
          message: error.message,
          config: error.config,
          response: error.response,
        });
        setStates([]);
      });
  }, []);

  useEffect(() => {
    setLoading(true);
    setContacts([]);
    const tabName = activeTab.toLowerCase().replace(/\s+/g, "-");
    if (!selectedState) {
      // Fetch all contacts when no state or city is selected
      axiosInstance
        .get(`/contacts?category=${tabName}`)
        .then((response) => {
          setContacts(response.data || []);
        })
        .catch((error) => console.error("Error fetching all contacts:", error))
        .finally(() => setLoading(false));
    } else if (selectedState && !selectedCity) {
      axiosInstance
        .get(`/states/${selectedState}/contacts?category=${tabName}`)
        .then((response) => {
          setContacts(response.data || []);
        })
        .catch((error) => {
          console.error("Error fetching state contacts:", error);
        })
        .finally(() => setLoading(false));
    } else if (selectedState && selectedCity) {
      // Fetch contacts for specific state and city
      axios
        .get(
          `${API_URL}/states/${selectedState}/cities/${selectedCity}/contacts?category=${tabName}`
        )
        .then((response) => {
          console.log("Fetched contacts:", response.data);
          setContacts(response.data || []);
        })
        .catch((error) => console.error("Error fetching contacts:", error))
        .finally(() => setLoading(false));
    }
  }, [selectedState, selectedCity, activeTab]);

  // Fetch Cities when State changes
  const handleStateChange = async (value) => {
    console.log(`State selected: ${value}`); // Debug log
    setSelectedState(value);
    setSelectedCity(null); // Reset city selection
    setCities([]); // Clear previous city list
    setContacts([]); // Clear contacts when changing state

    try {
      const response = await axios.get(`${API_URL}/states/${value}/cities`);
      if (response.data.length > 0) {
        setCities(
          response.data.map((city) => ({
            label: city.cityName,
            value: city.cityName,
          }))
        );
      }
    } catch (error) {
      console.error("Error fetching cities:", error);
    }
  };

  const handleCityChange = (value) => {
    setSelectedCity(value);
    setContacts([]); // Clear contacts, let useEffect handle the fetch
  };

  const handlePhonePress = async (phoneNumber) => {
    // Remove any non-numeric characters from the phone number
    const cleanNumber = phoneNumber.replace(/[^\d]/g, "");
    const phoneUrl = `tel:${cleanNumber}`;

    try {
      // Check if the device can handle phone calls
      const canOpen = await Linking.canOpenURL(phoneUrl);

      if (canOpen) {
        await Linking.openURL(phoneUrl);
      } else {
        Alert.alert("Cannot Make Call", "Your device cannot make phone calls", [
          { text: "OK" },
        ]);
      }
    } catch (error) {
      Alert.alert("Error", "Failed to make phone call", [{ text: "OK" }]);
    }
  };

  // Filter contacts based on search query
  const filteredContacts = contacts.filter((contact) =>
    contact.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <View style={styles.dropdownContainer}>
        <Text style={styles.label}>State</Text>
        <Dropdown
          style={styles.dropdown}
          data={states}
          labelField="label"
          valueField="value"
          value={selectedState}
          onChange={(item) => handleStateChange(item.value)} // Reset city selection
        />

        {selectedState && cities.length > 0 && (
          <>
            <Text style={styles.label}>City</Text>
            <Dropdown
              style={styles.dropdown}
              data={cities}
              labelField="label"
              valueField="value"
              value={selectedCity}
              onChange={(item) => handleCityChange(item.value)}
            />
          </>
        )}
      </View>

      {/* Type of emergency contact line */}
      <ScrollView
        horizontal
        style={styles.horizontalScrollView}
        contentContainerStyle={styles.tabContentContainer}
      >
        <View style={styles.container1}>
          {tabs.map(({ name, icon }, index) => {
            const isActive = activeTab === name;
            return (
              <View
                key={index}
                style={[
                  styles.tabWrapper,
                  isActive && { borderBottomColor: "#6366f1" },
                ]}
              >
                <TouchableOpacity
                  // key={index}
                  onPress={() => setActiveTab(name)}
                >
                  <View style={styles.tab}>
                    <MaterialCommunityIcons
                      style={styles.icon}
                      name={icon}
                      color={isActive ? "#6366f1" : " #6b7280"}
                      size={16}
                    />
                    <Text> </Text>
                    <Text
                      style={[styles.tabText, isActive && { color: "#6366f1" }]}
                    >
                      {name}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <MaterialCommunityIcons
          name="magnify"
          size={20}
          color="#6b7280"
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search contacts..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#6b7280"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery("")}
            style={styles.clearButton}
          >
            <MaterialCommunityIcons
              name="close-circle"
              size={20}
              color="#6b7280"
            />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.contactsContainer}>
        {/* Emergency Contacts */}
        {loading ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : (
          <FlatList
            data={filteredContacts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.contactCard}>
                <Text style={styles.contactName}>{item.name}</Text>
                <TouchableOpacity
                  onPress={() => handlePhonePress(item.phone)}
                  style={styles.phoneButton}
                >
                  <MaterialCommunityIcons
                    name="phone"
                    size={20}
                    color="#6366f1"
                    style={styles.phoneIcon}
                  />
                  <Text style={styles.phoneNumber}>{item.phone}</Text>
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                {searchQuery
                  ? "No contacts found matching your search"
                  : "No contacts found"}
              </Text>
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.colors.text,
    fontSize: hp(3),
    fontWeight: theme.fonts.bold,
  },
  container: {
    padding: 16,
    backgroundColor: theme.colors.lightGray,
    flex: 1,
  },
  container1: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  section: {
    margin: -14,
    marginTop: 1,
    backgroundColor: "#fff",
    flex: 1,
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 16,
  },
  subheading: {
    fontSize: 15,
    color: theme.colors.darkGray,
    marginBottom: 10,
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  dropdown: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
    padding: 10,
    marginTop: 5,
  },
  priorityContainer: {
    marginTop: 20,
    padding: 10,
    backgroundColor: "#f8f9fa",
    borderRadius: 5,
  },
  contactCard: {
    backgroundColor: "white",
    padding: 15,
    marginVertical: 5,
    marginHorizontal: 10,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  contactName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 8,
  },
  phoneButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
  },
  phoneIcon: {
    marginRight: 8,
  },
  phoneNumber: {
    fontSize: 14,
    color: "#6366f1",
    fontWeight: "500",
  },
  loadingText: {
    textAlign: "center",
    fontSize: 18,
    color: theme.colors.primary,
  },
  horizontalScrollView: {
    maxHeight: 50,
    marginTop: 10,
    // backgroundColor: theme.colors.green,
  },
  tabWrapper: {
    borderColor: "#e5e7eb",
    borderBottomWidth: 2,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6b7280",
    marginLeft: 3,
  },
  icon: {
    marginLeft: 6,
  },
  dropdownContainer: {
    marginBottom: 10,
  },
  tabContentContainer: {
    flexGrow: 1,
  },
  contactsContainer: {
    flex: 1, // Ensures FlatList takes remaining space without overlapping
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 20,
    fontSize: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 10,
    marginVertical: 10,
    marginHorizontal: 10,
    paddingHorizontal: 12,
    height: 44,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    color: "#1f2937",
  },
  searchIcon: {
    marginRight: 4,
  },
  clearButton: {
    padding: 4,
  },
});
