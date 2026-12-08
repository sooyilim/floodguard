import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { useSelector } from "react-redux";
import ScreenWrapper from "../components/ScreenWrapper";
import BackButton from "../components/backButton";
import { theme } from "../theme/theme";
import { Ionicons } from "@expo/vector-icons";

const relationshipOptions = [
  { label: "Parent", value: "parent" },
  { label: "Spouse", value: "spouse" },
  { label: "Sibling", value: "sibling" },
  { label: "Child", value: "child" },
  { label: "Relative", value: "relative" },
  { label: "Friend", value: "friend" },
  { label: "Colleague", value: "colleague" },
];

const EmergencyContact = ({ route, navigation }) => {
  const { addContact } = route.params;
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState(null);
  const { userLoading } = useSelector((state) => state.user);

  const validatePhoneNumber = (phone) => {
    if (!/^\d+$/.test(phone)) {
      Alert.alert("Invalid Phone", "Please enter only numeric values.");
      return false;
    }

    if (phone.length < 9 || phone.length > 10) {
      Alert.alert(
        "Invalid Phone",
        "Phone number should be 9 or 10 digits long."
      );
      return false;
    }

    const validPrefixes = [
      "10",
      "11",
      "12",
      "13",
      "14",
      "15",
      "16",
      "17",
      "18",
      "19",
    ];

    const prefix = phone.substring(0, 2);

    if (!validPrefixes.includes(prefix)) {
      Alert.alert("Invalid Phone", "Please enter a valid phone number.");
      return false;
    }

    return true;
  };

  //Handle phone number input and sanitize the text to only allow numbers
  const handlePhoneChange = (text) => {
    // Allow only numbers
    const sanitizedText = text.replace(/\D/g, ""); //remove non-numeric characters
    const prefix = sanitizedText.substring(0, 2); //get the 1st 2 digits
    const maxLength = prefix === "11" ? 10 : 9; //set max length based on the prefix

    setPhone(sanitizedText.slice(0, maxLength)); //set the phone number
  };

  //Validate all input fields before submitting
  const validateInputs = () => {
    if (!validatePhoneNumber(phone)) {
      return false;
    }
    return true;
  };

  const handleSaveContact = () => {
    if (!validateInputs()) {
      return;
    }
    if (!emergencyContactName || !phone || !relationship) {
      Alert.alert("Missing Information", "Please fill in all fields.");
      return;
    }

    const newContact = {
      emergencyContactName,
      phone,
      relationship,
    };

    addContact(newContact);
    navigation.goBack();
  };

  return (
    <ScreenWrapper>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <BackButton onPress={() => navigation.goBack()} />
            <Text style={styles.heading}>Add Emergency Contact</Text>
            <View style={styles.headerRight} />
          </View>

          <View style={styles.formCard}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Contact Name</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="person-outline"
                  size={20}
                  color={theme.colors.primary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter full name"
                  placeholderTextColor={theme.colors.gray}
                  value={emergencyContactName}
                  onChangeText={setEmergencyContactName}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Relationship</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="people-outline"
                  size={20}
                  color={theme.colors.primary}
                  style={styles.inputIcon}
                />
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.dropdownPlaceholder}
                  selectedTextStyle={styles.dropdownSelectedText}
                  data={relationshipOptions}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder="Select relationship"
                  value={relationship}
                  onChange={(item) => setRelationship(item.value)}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Phone Number</Text>
              <View style={styles.phoneInputContainer}>
                <Text style={styles.phonePrefix}>+60</Text>
                <TextInput
                  style={[styles.input, styles.phoneInput]}
                  keyboardType="numeric"
                  maxLength={10}
                  value={phone}
                  onChangeText={handlePhoneChange}
                  placeholder="Enter phone number"
                  placeholderTextColor={theme.colors.gray}
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.saveButton,
              userLoading && styles.saveButtonDisabled,
            ]}
            onPress={handleSaveContact}
            disabled={userLoading}
          >
            <Text style={styles.saveButtonText}>
              {userLoading ? "Saving..." : "Save Contact"}
            </Text>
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
    justifyContent: "space-between",
    marginBottom: 24,
    paddingTop: 8,
  },
  headerRight: {
    width: 40, // Same width as BackButton for balance
  },
  heading: {
    fontSize: 24,
    fontWeight: "600",
    color: theme.colors.text,
    flex: 1,
    textAlign: "center",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: theme.colors.darkGray,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.darkGray,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  inputIcon: {
    padding: 12,
  },
  input: {
    flex: 1,
    height: 48,
    fontSize: 16,
    color: theme.colors.text,
  },
  dropdown: {
    flex: 1,
    height: 48,
    paddingRight: 12,
  },
  dropdownPlaceholder: {
    fontSize: 16,
    color: theme.colors.gray,
  },
  dropdownSelectedText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  phoneInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  phonePrefix: {
    paddingHorizontal: 16,
    fontSize: 16,
    color: theme.colors.text,
    borderRightWidth: 1,
    borderRightColor: theme.colors.border,
  },
  phoneInput: {
    height: "100%",
    paddingHorizontal: 16,
    borderWidth: 0,
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  saveButtonDisabled: {
    backgroundColor: theme.colors.gray,
    shadowOpacity: 0,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
});

export default EmergencyContact;
