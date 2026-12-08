"use client";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Linking,
} from "react-native";
import { useSelector } from "react-redux";
import ScreenWrapper from "../components/ScreenWrapper";
import { Dropdown } from "react-native-element-dropdown";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme/theme";
import { setDoc, getDoc, doc } from "firebase/firestore";
import { auth, db } from "../config/firebase";
import BackButton from "../components/backButton";
import * as Location from "expo-location";

const DetailsForm = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userLoading } = useSelector((state) => state.user);
  const [formData, setFormData] = useState({
    floodZone: "No",
    mobility: "Independent",
    buildingMaterial: "Reinforced",
    storeys: "1",
    currentLocation: null,
    healthConditions: [],
    medicalAssistance: "No",
    medicalCondition: "",
  }); //存放多个不同字段的表单信息 每个字段都有一个key对应一个value
  const [contacts, setContacts] = useState([]);
  const [priorityScore, setPriorityScore] = useState(0);
  const [priorityLevel, setPriorityLevel] = useState("");
  const mobilityOptions = [
    { label: "Independent", value: "Independent" },
    { label: "Needs Assistance", value: "Needs Assistance" },
    { label: "Bedridden", value: "Bedridden" },
  ];
  const buildingMaterialOptions = [
    { label: "Reinforced (Concrete)", value: "Reinforced" },
    { label: "Unreinforced (Weak brick)", value: "Unreinforced" },
    { label: "Mix-material (Wood + Brick)", value: "Mix-material" },
    { label: "Wood", value: "Wood" },
  ];
  const storeyOptions = [
    { label: "1 storey", value: "1" },
    { label: "2 storeys", value: "2" },
    { label: "3 storeys", value: "3" },
    { label: "More than 3 storeys", value: "4+" },
  ];

  useEffect(() => {
    loadFirebaseData();
  }, []);
  const loadFirebaseData = async () => {
    const user = auth.currentUser;
    if (user) {
      const docSnap = await getDoc(doc(db, "users", user.uid));
      if (docSnap.exists()) {
        const userData = docSnap.data();
        setFormData({
          floodZone: userData.floodZone || "No",
          mobility: userData.mobility || "Independent",
          buildingMaterial: userData.buildingMaterial || "Reinforced",
          storeys: userData.storeys || "1",
          currentLocation: userData.currentLocation || null,
          healthConditions: Array.isArray(userData.healthConditions)
            ? userData.healthConditions
            : [],
          medicalAssistance: userData.medicalAssistance || "No",
          medicalCondition: userData.medicalCondition || "",
        });
        setContacts(userData.contacts || []);
      }
    }
  };

  // Function to calculate priority score using centralized service
  const calculatePriority = async () => {
    try {
      // Get user data from Firebase to access age
      const user = auth.currentUser;
      if (!user) return 0;

      const docSnap = await getDoc(doc(db, "users", user.uid));
      if (!docSnap.exists()) return 0;

      const userData = docSnap.data();

      // Calculate age from DOB if available
      let userAge = null;
      if (userData.dob) {
        const dobDate = new Date(userData.dob);
        const today = new Date();
        userAge = today.getFullYear() - dobDate.getFullYear();
      }

      // Create profile object with current form data + age
      const userProfile = {
        ...formData,
        age: userAge,
      };

      console.log(
        "📊 CALCULATING PRIORITY in DetailsForm with profile:",
        userProfile
      );

      // Use centralized calculation service
      const { UserPriorityService } = require("../services/userPriorityService");
      const score = UserPriorityService.calculateUserPriority(userProfile);

      return score;
    } catch (error) {
      console.error("Error calculating priority in DetailsForm:", error);
      return 0;
    }
  };

  // Update priority whenever form data changes
  useEffect(() => {
    const updatePriority = async () => {
      const score = await calculatePriority();
      setPriorityScore(score.score); //score = normalizedScore
      setPriorityLevel(score.level);
    };
    updatePriority();
  }, [formData]);

  //HANDLE CHANGE
  // Update flood zone selection
  const handleFloodZoneChange = (value) => {
    setFormData((prev) => ({ ...prev, floodZone: value }));
  };

  const handleMobilityChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Update medical assistance selection
  const handleMedicalAssistanceChange = (value) => {
    setFormData((prev) => ({ ...prev, medicalAssistance: value }));
  };

  // Function to handle checkbox-like selection for health conditions
  const handleHealthConditionChange = (condition) => {
    setFormData((prev) => ({
      ...prev,
      healthConditions: prev.healthConditions.includes(condition)
        ? prev.healthConditions.filter((c) => c !== condition) // Remove if exists
        : [...prev.healthConditions, condition], // Add if not exists
    }));
  };

  const handleInputChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  // Navigate to EmergencyContact screen
  const navigateToEmergencyContact = () => {
    navigation.navigate("EmergencyContact", { addContact });
  };

  // Add new emergency contact to the list
  const addContact = (contact) => {
    setContacts((prevContacts) => [...prevContacts, contact]);
  };

  // Get current location function
  const getCurrentLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Please enable location access to set your current location."
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      setFormData((prev) => ({
        ...prev,
        currentLocation: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        },
      }));

      Alert.alert("Success", "Location updated successfully!");
    } catch (error) {
      console.error("Error getting location:", error);
      Alert.alert("Error", "Failed to get current location.");
    }
  };

  const handleSubmit = async () => {
    if (!validateInputs()) {
      return;
    }
    try {
      const user = auth.currentUser;
      if (user) {
        await setDoc(
          doc(db, "users", user.uid),
          {
            ...formData,
            priorityScore: priorityScore,
            priorityLevel: priorityLevel,
            contacts: contacts,
          },
          { merge: true }
        );

        Alert.alert("Success", "Details saved successfully!", [
          {
            text: "OK",
            onPress: () => {
              // Call the onReturn callback if it exists
              if (route.params?.onReturn) {
                route.params.onReturn();
              }
              navigation.goBack();
            },
          },
        ]);
      }
    } catch (error) {
      console.error("Error saving data:", error);
      Alert.alert("Error", "Failed to update details.");
    }
  };

  //**EMERGENCY CONTACTS**
  const validateInputs = () => {
    // Validate emergency contacts
    if (contacts.length === 0) {
      Alert.alert(
        "Validation Error",
        "Please add at least one emergency contact."
      );
      return false;
    }

    return true;
  };
  const handleCallContact = (phoneNumber) => {
    const phoneUrl = `tel:${phoneNumber}`;
    Linking.canOpenURL(phoneUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(phoneUrl);
        } else {
          Alert.alert("Error", "Phone calls are not supported on this device");
        }
      })
      .catch((err) => {
        console.error("Error opening phone:", err);
        Alert.alert("Error", "Could not make the call");
      });
  };
  const handleDeleteContact = (index) => {
    Alert.alert(
      "Delete Contact",
      "Are you sure you want to delete this emergency contact?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            const newContacts = [...contacts];
            newContacts.splice(index, 1);
            setContacts(newContacts);
          },
        },
      ]
    );
  };

  const renderContactItem = ({ item, index }) => (
    <View style={styles.contactItem}>
      <View style={styles.contactInfo}>
        <Text style={styles.contactRelationship}>{item.relationship}</Text>
        <Text style={styles.contactName}>{item.emergencyContactName}</Text>
        <Text style={styles.contactPhone}>{item.phone}</Text>
      </View>
      <View style={styles.contactActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleCallContact(item.phone)}
        >
          <Ionicons name="call" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleDeleteContact(index)}
        >
          <Ionicons name="trash" size={24} color={theme.colors.rose} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <ScreenWrapper>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <BackButton onPress={() => navigation.goBack()} />
            <Text style={styles.heading}>Details</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Emergency Contacts</Text>
            <FlatList
              data={contacts}
              renderItem={renderContactItem}
              keyExtractor={(item, index) => index.toString()}
              scrollEnabled={false}
            />
            <TouchableOpacity
              style={styles.addContactButton}
              onPress={navigateToEmergencyContact}
            >
              <Ionicons
                name="add-circle"
                size={24}
                color={theme.colors.primary}
              />
              <Text style={styles.addContactText}>Add Emergency Contact</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location & Mobility</Text>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Are you in a flood-prone zone?</Text>
              <View style={styles.radioGroup}>
                {["Yes", "No"].map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.radioButton,
                      formData.floodZone === option &&
                        styles.radioButtonSelected,
                    ]}
                    onPress={() => handleFloodZoneChange(option)}
                  >
                    <Text
                      style={[
                        styles.radioButtonText,
                        formData.floodZone === option &&
                          styles.radioButtonTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Mobility Status</Text>
              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.dropdownPlaceholder}
                selectedTextStyle={styles.dropdownSelectedText}
                data={mobilityOptions}
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder="Select mobility status"
                value={formData.mobility}
                onChange={(item) =>
                  handleMobilityChange("mobility", item.value)
                }
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Building Information</Text>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Building Material</Text>
              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.dropdownPlaceholder}
                selectedTextStyle={styles.dropdownSelectedText}
                data={buildingMaterialOptions}
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder="Select building material"
                value={formData.buildingMaterial}
                onChange={(item) =>
                  handleMobilityChange("buildingMaterial", item.value)
                }
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Number of Storeys</Text>
              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.dropdownPlaceholder}
                selectedTextStyle={styles.dropdownSelectedText}
                data={storeyOptions}
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder="Select number of storeys"
                value={formData.storeys}
                onChange={(item) => handleMobilityChange("storeys", item.value)}
              />
            </View>

            <TouchableOpacity
              style={styles.locationButton}
              onPress={getCurrentLocation}
            >
              <Ionicons
                name="location"
                size={24}
                color={theme.colors.primary}
              />
              <Text style={styles.locationButtonText}>
                {formData.currentLocation
                  ? `Location: ${formData.currentLocation.latitude.toFixed(
                      4
                    )}, ${formData.currentLocation.longitude.toFixed(4)}`
                  : "Get Current Location"}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Health Information</Text>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Health Conditions</Text>
              <View style={styles.healthConditionsGrid}>
                {[
                  "Heart Disease",
                  "Respiratory Issues",
                  "Chronic Illness",
                  "Pregnancy",
                  "Infant",
                  "Other",
                ].map((condition) => (
                  <TouchableOpacity
                    key={condition}
                    style={[
                      styles.healthConditionButton,
                      formData.healthConditions.includes(condition) &&
                        styles.healthConditionSelected,
                    ]}
                    onPress={() => handleHealthConditionChange(condition)}
                  >
                    <Text
                      style={[
                        styles.healthConditionText,
                        formData.healthConditions.includes(condition) &&
                          styles.healthConditionTextSelected,
                      ]}
                    >
                      {condition}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>
                Do you require medical assistance?
              </Text>
              <View style={styles.radioGroup}>
                {["Yes", "No"].map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.radioButton,
                      formData.medicalAssistance === option &&
                        styles.radioButtonSelected,
                    ]}
                    onPress={() => handleMedicalAssistanceChange(option)}
                  >
                    <Text
                      style={[
                        styles.radioButtonText,
                        formData.medicalAssistance === option &&
                          styles.radioButtonTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {formData.medicalAssistance === "Yes" && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  Please specify your medical condition
                </Text>
                <TextInput
                  style={styles.textInput}
                  value={formData.medicalCondition}
                  onChangeText={(value) =>
                    handleInputChange("medicalCondition", value)
                  }
                  placeholder="Enter your medical condition"
                  multiline
                />
              </View>
            )}
          </View>

          {priorityScore > 0 && (
            <View style={styles.priorityContainer}>
              <Text style={styles.priorityText}>
                Priority Level: {priorityLevel}
              </Text>
              <Text style={styles.priorityScore}>
                Score: {priorityScore.toFixed(1)}%
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
            <Text style={styles.submitButtonText}>Save Details</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    color: theme.colors.text,
    marginLeft: 12,
  },
  section: {
    marginBottom: 24,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 16,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    marginBottom: 8,
  },
  contactInfo: {
    flex: 1,
  },
  contactRelationship: {
    fontSize: 12,
    color: theme.colors.darkGray,
    marginBottom: 4,
  },
  contactName: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.dark,
    marginBottom: 4,
  },
  contactPhone: {
    fontSize: 14,
    color: theme.colors.blue,
  },
  noContactsText: {
    fontSize: 14,
    color: theme.colors.gray,
  },
  contactActions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    padding: 8,
  },
  addContactButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    padding: 16,

    marginTop: 8,
  },
  addContactText: {
    color: theme.colors.blue,
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.dark,
    marginBottom: 8,
  },
  radioGroup: {
    flexDirection: "row",
    gap: 12,
  },
  radioButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.gray,
    backgroundColor: "#fff",
  },
  radioButtonSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  radioButtonText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  radioButtonTextSelected: {
    color: "#fff",
  },
  dropdown: {
    height: 48,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: theme.colors.gray,
  },
  dropdownSelectedText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  healthConditionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  healthConditionButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.gray,
    backgroundColor: "#fff",
    marginBottom: 8,
  },
  healthConditionSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  healthConditionText: {
    fontSize: 12,
    color: theme.colors.text,
  },
  healthConditionTextSelected: {
    color: "#fff",
  },
  textInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: theme.colors.text,
    backgroundColor: "#fff",
    minHeight: 80,
    textAlignVertical: "top",
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 24,
    marginBottom: 32,
    shadowColor: theme.colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  priorityContainer: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  priorityText: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 8,
  },
  priorityScore: {
    fontSize: 16,
    fontWeight: "500",
    color: theme.colors.primary,
    marginBottom: 4,
  },
  priorityDescription: {
    fontSize: 14,
    color: theme.colors.darkGray,
    fontStyle: "italic",
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  locationButtonText: {
    marginLeft: 12,
    fontSize: 14,
    color: theme.colors.text,
    flex: 1,
  },
});

export default DetailsForm;
