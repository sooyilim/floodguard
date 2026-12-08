import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  StyleSheet,
  Platform,
} from "react-native";
import React, { useState, useEffect } from "react";
import ScreenWrapper from "../components/ScreenWrapper";
import { useNavigation, useRoute } from "@react-navigation/native";
import { auth, db } from "../config/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useDispatch, useSelector } from "react-redux";
import { setUserLoading } from "../redux/slices/user";
import DateTimePicker from "@react-native-community/datetimepicker";
import { FontAwesome } from "@expo/vector-icons";
import BackButton from "../components/backButton";
import Avatar from "../components/Avatar";
import { hp } from "../helpers/common";
import { theme } from "../theme/theme";
import { useFocusEffect } from "@react-navigation/native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { ref, set } from "firebase/database";
import { database } from "../config/firebase";
import axios from "axios";
import * as Location from "expo-location"; // 在顶部导入

export default function Profile() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [dob, setDob] = useState(null);
  const [age, setAge] = useState(null);
  const [priority, setPriority] = useState("");
  const [gender, setGender] = useState("");
  const [phone, setPhone] = useState("");
  const [priorityLevel, setPriorityLevel] = useState("");
  const [userRole, setUserRole] = useState("Resident");
  const [centerName, setCenterName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [capacity, setCapacity] = useState("");
  const [status, setStatus] = useState("Active");

  const [isEditing, setIsEditing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const { userLoading } = useSelector((state) => state.user);
  const route = useRoute();
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const user = auth.currentUser; //会在code run到这里的时候去拿一次当前用户

  useEffect(() => {
    //只run一次 页面第一次加载 初始化数据
    const currentUser = auth.currentUser; //获取当前登录用户
    if (currentUser) {
      fetchUserData(currentUser.uid); // Firebase Authentication 的uid
      //fetchUserData：Fetch additional user data from Firestore DB “users” 拿extra资料
    }
  }, []);

  useFocusEffect(
    //每当从别的页面navigate回来的时候会refresh 确保是最新的数据 比如说user换username -> refresh
    React.useCallback(() => {
      const currentUser = auth.currentUser;
      if (currentUser) {
        fetchUserData(currentUser.uid);
      }
    }, [])
  );

  //Fetch user details from Firestore and set it in the state
  const fetchUserData = async (userId) => {
    try {
      const userDoc = await getDoc(doc(db, "users", userId)); //get user data from Firestore
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserRole(data.role || "Resident");
        if (data.role === "Relief Center") {
          setCenterName(data.centerName || "");
          setLatitude(data.latitude || "");
          setLongitude(data.longitude || "");
          setCapacity(data.capacity || "");
          setStatus(data.status || "Active");
        }
        setUsername(data.username || "User");
        setEmail(data.email || "");
        setDob(data.dob || null);
        setGender(data.gender || "Not Specified");
        setPhone(data.phone || "");
        // setMedicalConditions(data.medicalConditions || "");
        if (data.dob) calculateAge(data.dob);
        setPriorityLevel(data.priorityLevel || "Please Update");
      }
    } catch (e) {
      console.error("Error fetching user data: ", e);
    }
  };

  //**AGE** Handle Date of Birth Picker Change 给user选择日期
  const onChangeDob = (event, selectedDate) => {
    if (selectedDate) {
      const dobString = selectedDate.toISOString().split("T")[0];
      setDob(dobString); //set the dob in state
      calculateAge(dobString); //recalculate age
    }
    setShowDatePicker(false);
  };
  const calculateAge = (dobString) => {
    const dobDate = new Date(dobString); // Convert string to Date object
    const today = new Date();
    let ageCalc = today.getFullYear() - dobDate.getFullYear();

    // Check if birthday has occurred this year
    const monthDiff = today.getMonth() - dobDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < dobDate.getDate())
    ) {
      ageCalc--; // If birthday hasn't occurred yet this year, subtract 1
    }

    setAge(ageCalc);
  };

  //当age改变的时候 if age不是null/undefined 就 trigger calculateAndUpdatePriority（）
  useEffect(() => {
    if (age !== null && age !== undefined) {
      console.log("Age changed to:", age, "- Recalculating priority...");
      calculateAndUpdatePriority();
    }
  }, [age]);

  //**PRIORITY LEVEL** If passed from DetailsForm, update the priorityLevel
  useEffect(() => {
    if (route.params?.priorityLevel) {
      setPriorityLevel(route.params.priorityLevel);
    }
  }, [route.params?.priorityLevel]);

  //**PHONE**Handle phone number input and sanitize the text to only allow numbers
  const handlePhoneChange = (text) => {
    // Allow only numbers
    const sanitizedText = text.replace(/\D/g, ""); //remove non-numeric characters
    const prefix = sanitizedText.substring(0, 2); //get the 1st 2 digits
    const maxLength = prefix === "11" ? 10 : 9; //set max length based on the prefix

    setPhone(sanitizedText.slice(0, maxLength)); //set the phone number
  };
  //Validate the phone number (checks if numeric and length is valid)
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

  const validateInputs = () => {
    if (!validatePhoneNumber(phone)) {
      return false;
    }
    return true;
  };

  // Handle saving user profile changes
  // const handleSubmit = async () => {
  //   if (!validateInputs()) {
  //     return;
  //   }
  //   if (!email) {
  //     Alert.alert("Error", "Email cannot be empty!");
  //     return;
  //   }
  //   try {
  //     dispatch(setUserLoading(true));

  //     const user = auth.currentUser;
  //     if (user) {
  //       // Save to Firestore
  //       await setDoc(
  //         doc(db, "users", user.uid),
  //         {
  //           username,
  //           dob,
  //           age,
  //           gender,
  //           phone,
  //           priority,
  //         },
  //         { merge: true } //merge the new data without overwriting the existing data因为不是每次编辑都会编辑全部东西 比如我只编辑phone number
  //       );

  //       Alert.alert("Success", "Profile updated successfully!");
  //       setIsEditing(false); // Exit edit mode

  //       // Recalculate priority after profile update
  //       setTimeout(() => {
  //         calculateAndUpdatePriority();
  //       }, 300);
  //     }
  //   } catch (e) {
  //     Alert.alert("Error", e.message);
  //   } finally {
  //     dispatch(setUserLoading(false));
  //   }
  // };
  // Handle saving user profile changes
  const handleSubmit = async () => {
    if (!validateInputs()) {
      return;
    }
    if (!email) {
      Alert.alert("Error", "Email cannot be empty!");
      return;
    }
    try {
      dispatch(setUserLoading(true));

      const user = auth.currentUser;
      if (user) {
        const userData = {
          username,
          phone,
        };

        if (userRole === "Resident") {
          userData.dob = dob;
          userData.age = age;
          userData.gender = gender;
          // userData.priority = priority;
        } else if (userRole === "Relief Center") {
          userData.centerName = centerName;
          userData.latitude = latitude;
          userData.longitude = longitude;
          userData.capacity = capacity;
          userData.status = status || "Active";
          userData.lastStatusUpdate = new Date().toISOString();

          // Geocoding: 获取行政区信息
          const locationDetails = await getLocationDetails(latitude, longitude);
          userData.state = locationDetails.state;
          userData.district = locationDetails.district;
          userData.locality = locationDetails.locality;
        }

        await setDoc(doc(db, "users", user.uid), userData, { merge: true });

        // Relief Center: 同步更新到 Realtime Database
        if (userRole === "Relief Center") {
          const locationDetails = await getLocationDetails(latitude, longitude);
          const reliefCenterRef = ref(database, `reliefCenters/${user.uid}`);
          await set(reliefCenterRef, {
            id: user.uid,
            name: centerName,
            latitude: latitude ? Number(latitude) : null,
            longitude: longitude ? Number(longitude) : null,
            capacity: capacity ? Number(capacity) : 0,
            occupied: 0,
            contactNumber: phone,
            contact: email,
            status: status || "Active",
            lastStatusUpdate: new Date().toISOString(),
            state: locationDetails.state,
            district: locationDetails.district,
            locality: locationDetails.locality,
          });
        }

        Alert.alert("Success", "Profile updated successfully!");
        setIsEditing(false);

        if (userRole === "Resident") {
          setTimeout(() => {
            calculateAndUpdatePriority();
          }, 300);
        }
      }
    } catch (e) {
      Alert.alert("Error", e.message);
    } finally {
      dispatch(setUserLoading(false));
    }
  };

  // Geocoding function: 用经纬度获取行政区信息（用 Expo Location）
  const getLocationDetails = async (latitude, longitude) => {
    try {
      const addressArr = await Location.reverseGeocodeAsync({
        latitude: Number(latitude),
        longitude: Number(longitude),
      });
      const address = addressArr[0] || {};
      return {
        state: address.region || "",
        district: address.subregion || "",
        locality: address.city || address.district || "",
      };
    } catch (error) {
      console.error("Geocoding error:", error);
      return {
        state: "",
        district: "",
        locality: "",
      };
    }
  };

  // Function to calculate priority score based on user details using centralized service
  const calculatePriority = async () => {
    try {
      // Get the latest user data from Firebase
      const user = auth.currentUser;
      if (!user) return 0;

      const userDoc = await getDoc(doc(db, "users", user.uid)); //要这个id的user的资料
      if (!userDoc.exists()) return 0;

      const userData = userDoc.data(); //获取user的所有uploaded资料

      const userProfile = {
        ...userData, //把firestore里的数据复制进来
        age: age, //再用当前state中的age 覆盖原本的age
      };

      // Use centralized calculation service
      const {
        UserPriorityService,
      } = require("../services/userPriorityService");
      const score = UserPriorityService.calculatePriorityScore(userProfile);

      return score;
    } catch (error) {
      console.error("Error calculating priority in Profile:", error);
      return 0;
    }
  };
  const determinePriorityLevel = (score) => {
    if (score >= 81) return "Very High";
    if (score >= 61) return "High";
    if (score >= 41) return "Moderate";
    if (score >= 21) return "Low";
    return "Very Low";
  };

  // Function to calculate and update priority
  const calculateAndUpdatePriority = async () => {
    const score = await calculatePriority(); //const score = FloodRiskService.calculatePriorityScore(userProfile);         return score;
    const level = determinePriorityLevel(score);
    console.log("Calculated priority - Score:", score, "Level:", level);

    setPriorityLevel(level);

    // Save the updated priority to Firebase
    const user = auth.currentUser;
    if (user && userRole === "Resident") {
      try {
        await setDoc(
          doc(db, "users", user.uid),
          {
            priorityScore: score,
            priorityLevel: level,
          },
          { merge: true }
        );
        console.log("Priority saved to Firebase:", level);
      } catch (error) {
        console.error("Error updating priority:", error);
      }
    }
  };

  // Modify the navigation to DetailsForm
  const handleNavigateToDetails = () => {
    navigation.navigate("DetailsForm", {
      onReturn: () => {
        // This will be called when returning from DetailsForm
        const currentUser = auth.currentUser;
        if (currentUser) {
          fetchUserData(currentUser.uid);
          // Recalculate priority after updating details
          setTimeout(() => calculateAndUpdatePriority(), 200);
        }
      },
    });
  };

  return (
    <ScreenWrapper>
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        enableAutomaticScroll={Platform.OS === "ios"}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        extraScrollHeight={20}
        keyboardOpeningTime={250}
      >
        <View style={styles.container}>
          {/* Profile Header */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <BackButton onPress={() => navigation.goBack()} />
              <Text style={styles.headerTitle}>Profile</Text>
            </View>
            <View style={styles.avatarContainer}>
              <Avatar
                uri={user?.image}
                size={hp(12)}
                rounded={theme.radius.xxl * 1.4}
              />
              <TouchableOpacity
                style={styles.editIcon}
                onPress={() => {
                  if (isEditing) {
                    handleSubmit();
                  }
                  setIsEditing(!isEditing);
                }}
              >
                <FontAwesome
                  name={isEditing ? "check" : "pencil"}
                  size={20}
                  color={
                    isEditing ? theme.colors.primary : theme.colors.primary
                  }
                />
              </TouchableOpacity>
            </View>
            <Text style={styles.profileName}>{username || "User Profile"}</Text>
            <Text style={styles.profileEmail}>{email}</Text>
          </View>

          {/* Profile Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Basic Information</Text>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                editable={isEditing}
                style={[styles.input, !isEditing && styles.inputDisabled]}
                placeholder="Enter username"
              />
            </View>

            {userRole === "Resident" ? (
              // Resident specific fields
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Date of Birth</Text>
                  <TouchableOpacity
                    onPress={() => isEditing && setShowDatePicker(true)}
                    style={[styles.input, !isEditing && styles.inputDisabled]}
                  >
                    <Text style={styles.inputText}>
                      {dob ? new Date(dob).toLocaleDateString() : "Select Date"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {showDatePicker && isEditing && (
                  <DateTimePicker
                    value={dob ? new Date(dob) : new Date()}
                    mode="date"
                    display="spinner"
                    onChange={onChangeDob}
                  />
                )}

                {age !== null && (
                  <View style={styles.infoRow}>
                    <View style={styles.infoCard}>
                      <Text style={styles.infoLabel}>Age</Text>
                      <Text style={styles.infoValue}>{age} years</Text>
                    </View>
                    <View style={styles.infoCard}>
                      <Text style={styles.infoLabel}>Priority Level</Text>
                      <Text
                        style={[
                          styles.infoValue,
                          styles.priorityText,
                          priorityLevel === "Very High" &&
                            styles.veryHighPriority,
                          priorityLevel === "High" && styles.highPriority,
                          priorityLevel === "Moderate" &&
                            styles.moderatePriority,
                          priorityLevel === "Low" && styles.lowPriority,
                          priorityLevel === "Very Low" &&
                            styles.veryLowPriority,
                        ]}
                      >
                        {priorityLevel}
                      </Text>
                    </View>
                  </View>
                )}

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Gender</Text>
                  {isEditing ? (
                    <View style={styles.genderButtons}>
                      <TouchableOpacity
                        onPress={() => setGender("Male")}
                        style={[
                          styles.genderButton,
                          gender === "Male" && styles.genderButtonSelected,
                          gender === "Male" && {
                            backgroundColor: theme.colors.lightBlue,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.genderButtonText,
                            gender === "Male" &&
                              styles.genderButtonTextSelected,
                          ]}
                        >
                          Male
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setGender("Female")}
                        style={[
                          styles.genderButton,
                          gender === "Female" && styles.genderButtonSelected,
                          gender === "Female" && {
                            backgroundColor: theme.colors.pink,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.genderButtonText,
                            gender === "Female" &&
                              styles.genderButtonTextSelected,
                          ]}
                        >
                          Female
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={[styles.input, styles.inputDisabled]}>
                      <Text style={styles.inputText}>
                        {gender || "Not provided"}
                      </Text>
                    </View>
                  )}
                </View>
              </>
            ) : userRole === "Relief Center" ? (
              // Relief Center specific fields
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Center Status</Text>
                  <View style={styles.statusContainer}>
                    {["Active", "Closed"].map(
                      (statusOption) => (
                        <TouchableOpacity
                          key={statusOption}
                          style={[
                            styles.statusButton,
                            status === statusOption &&
                              styles.statusButtonSelected,
                            !isEditing && status !== statusOption && styles.statusButtonDisabled, // Only disable non-selected buttons
                          ]}
                          onPress={() => isEditing && setStatus(statusOption)} // Only allow press when editing
                          disabled={!isEditing} // Disable touch when not editing
                        >
                          <Text
                            style={[
                              styles.statusButtonText,
                              status === statusOption &&
                                styles.statusButtonTextSelected,
                              !isEditing && status !== statusOption && styles.statusButtonTextDisabled, // Only gray out non-selected text
                            ]}
                          >
                            {statusOption}
                          </Text>
                        </TouchableOpacity>
                      )
                    )}
                  </View>
                  <Text style={styles.label}>Center Name</Text>
                  <TextInput
                    value={centerName}
                    onChangeText={setCenterName}
                    editable={isEditing}
                    style={[styles.input, !isEditing && styles.inputDisabled]}
                    placeholder="Enter center name"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Latitude</Text>
                  <TextInput
                    value={latitude}
                    onChangeText={setLatitude}
                    editable={isEditing}
                    keyboardType="numeric"
                    style={[styles.input, !isEditing && styles.inputDisabled]}
                    placeholder="Enter latitude"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Longitude</Text>
                  <TextInput
                    value={longitude}
                    onChangeText={setLongitude}
                    editable={isEditing}
                    keyboardType="numeric"
                    style={[styles.input, !isEditing && styles.inputDisabled]}
                    placeholder="Enter longitude"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Capacity</Text>
                  <TextInput
                    value={capacity}
                    onChangeText={setCapacity}
                    editable={isEditing}
                    keyboardType="numeric"
                    style={[styles.input, !isEditing && styles.inputDisabled]}
                    placeholder="Enter capacity"
                  />
                </View>
              </>
            ) : null}

            <View style={styles.formGroup}>
              <Text style={styles.label}>Phone Number</Text>
              <View
                style={[
                  styles.phoneInputContainer,
                  isEditing && {
                    borderColor: theme.colors.primary,
                    borderWidth: 1.5,
                  },
                ]}
              >
                <Text style={styles.phonePrefix}>+60</Text>
                {isEditing ? (
                  <TextInput
                    style={[styles.phoneInput, styles.inputText]}
                    keyboardType="numeric"
                    maxLength={10}
                    value={phone}
                    onChangeText={handlePhoneChange}
                    placeholder="Enter phone number"
                  />
                ) : (
                  <Text style={styles.inputText}> {phone}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Emergency Assessment Section - Only for Residents */}
          {userRole === "Resident" && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Priority Assessment</Text>
              <TouchableOpacity
                style={styles.detailsButton}
                onPress={handleNavigateToDetails}
              >
                <View style={styles.detailsContent}>
                  <View>
                    <Text style={styles.detailsButtonText}>
                      Update Priority Assessment Details
                    </Text>
                    <Text style={styles.detailsButtonSubtext}>
                      {priorityLevel
                        ? `Current Priority: ${priorityLevel}`
                        : "Set your assessment details"}
                    </Text>
                  </View>
                  <FontAwesome
                    name="chevron-right"
                    size={16}
                    color={theme.colors.primary}
                  />
                </View>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
    width: "100%",
  },
  headerTop: {
    position: "absolute",
    left: 0,
    top: 0,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.text,
  },
  avatarContainer: {
    marginTop: 40, // Increased to make room for back button
    alignItems: "center",
  },
  editIcon: {
    position: "absolute",
    bottom: 0,
    right: -16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.dark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  profileName: {
    fontSize: 24,
    fontWeight: "bold",
    color: theme.colors.text,
    marginTop: 12,
  },
  profileEmail: {
    fontSize: 14,
    color: theme.colors.darkGray,
    marginTop: 4,
  },
  section: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: theme.colors.darkGray,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.dark,
    marginBottom: 10,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.darkGray,
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: theme.colors.dark,
    backgroundColor: "#fff",
    justifyContent: "center",
  },
  inputDisabled: {
    backgroundColor: "#F8F9FA",
    borderColor: theme.colors.gray,
  },
  inputText: {
    fontSize: 16,
    color: theme.colors.dark,
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  infoCard: {
    flex: 1,
    padding: 12,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: theme.colors.darkGray,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.text,
  },
  priorityText: {
    fontWeight: "700",
  },
  veryHighPriority: {
    color: "#DC2626", // Red - most urgent
    fontWeight: "bold",
  },
  highPriority: {
    color: "#F59E0B", // Orange - high priority
    fontWeight: "600",
  },
  moderatePriority: {
    color: "#F59E0B", // Orange - moderate priority
  },
  mediumPriority: {
    color: theme.colors.orange,
  },
  lowPriority: {
    color: "#16A34A", // Green - low priority
  },
  veryLowPriority: {
    color: "#6B7280", // Gray - very low priority
  },
  genderButtons: {
    flexDirection: "row",
    gap: 12,
  },
  genderButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F8F9FA",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.gray,
  },
  genderButtonSelected: {
    borderWidth: 0,
    borderWidth: 1,
    borderColor: theme.colors.gray,
    borderRadius: 12,
  },
  genderButtonText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  genderButtonTextSelected: {
    color: "#fff",
    fontWeight: "600",
  },
  phoneInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.gray,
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
    flex: 1,
    height: "100%",
    paddingHorizontal: 6,
  },
  detailsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
  },
  detailsButtonText: {
    fontSize: 16,
    color: theme.colors.primary,
    fontWeight: "500",
  },
  detailsContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  detailsButtonSubtext: {
    fontSize: 12,
    color: theme.colors.darkGray,
    marginTop: 4,
  },
  statusContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 13,
  },
  statusButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  statusButtonSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  statusButtonText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  statusButtonTextSelected: {
    color: "white",
    fontWeight: "600",
  },  statusButtonDisabled: {
    backgroundColor: "#F8F9FA",
    borderColor: "#E5E7EB",
    opacity: 0.6,
  },
  statusButtonTextDisabled: {
    color: "#9CA3AF",
  },
});
