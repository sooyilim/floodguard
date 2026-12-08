import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
  SafeAreaView,
  TextInput,
} from "react-native";
import React, { useState, useEffect } from "react";
import { useNavigation } from "@react-navigation/native";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "../config/firebase";
import {
  doc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { useDispatch, useSelector } from "react-redux";
import { setUserLoading } from "../redux/slices/user";
import { Ionicons } from "@expo/vector-icons";
import Loading from "../components/loading";
import BackButton from "../components/backButton";
import DropDownPicker from "react-native-dropdown-picker";
import Input from "../components/Input";
import { FontAwesome5 } from "@expo/vector-icons";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

export default function SignUp() {
  const navigation = useNavigation();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { userLoading } = useSelector((state) => state.user);
  const [location, setLocation] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [errors, setErrors] = useState({});
  const dispatch = useDispatch();

  //DROPDOWN STATES
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("Resident");
  const [roles, setRoles] = useState([
    { label: "Resident", value: "Resident" },
    { label: "Relief Center", value: "Relief Center" },
    // { label: "Command Center", value: "Command Center" },
  ]);

  // useEffect(() => {
  //   const getLocation = async () => {
  //     let { status } = await Location.requestForegroundPermissionsAsync();
  //     if (status !== "granted") {
  //       setErrorMsg("Permission to access location was denied");
  //       return;
  //     }

  //     let location = await Location.getCurrentPositionAsync({
  //       accuracy: Location.Accuracy.High,
  //     });
  //     setLocation(location);
  //   };

  //   getLocation();
  // }, []);

  const validateInputs = () => {
    if (!username.trim()) {
      Alert.alert("Invalid Username", "Username is required.");
      return false;
    }
    if (!email.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return false;
    }
    if (password.length < 6) {
      Alert.alert("Weak Password", "Password should be at least 6 characters.");
      return false;
    }
    return true;
  };

  // HANDLE SUBMIT
  const handleSubmit = async () => {
    if (!validateInputs()) return;
    try {
      dispatch(setUserLoading(true));

      // Check if username already exists
      const usersRef = collection(db, "users");
      const usernameQuery = query(usersRef, where("username", "==", username));
      const usernameSnapshot = await getDocs(usernameQuery);

      if (!usernameSnapshot.empty) {
        dispatch(setUserLoading(false));
        return Alert.alert(
          "Error",
          "Username already exists. Please choose another username."
        );
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      // Save user data to Firestore
      const userData = {
        username,
        email,
        role,
        createdAt: new Date(),
      };

      // Only add priorityLevel for residents
      if (role === "Resident") {
        userData.priorityLevel = "Not Specified";
      }

      await setDoc(doc(db, "users", user.uid), userData);
      dispatch(setUserLoading(false));
      Alert.alert("Success", "Account created successfully!", [
        {
          text: "OK",
          onPress: () => {

              navigation.reset({
                index: 0,
                routes: [{ name: "Root" }], // 改为 'Root' 而不是 'Home'
              });
            
          },
        },
      ]);
    } catch (error) {
      dispatch(setUserLoading(false));
      let errorMessage = "Failed to create an account. ";

      // Handle specific Firebase errors
      switch (error.code) {
        case "auth/email-already-in-use":
          errorMessage += "Email is already in use.";
          break;
        case "auth/invalid-email":
          errorMessage += "Invalid email address.";
          break;
        case "auth/operation-not-allowed":
          errorMessage += "Email/password accounts are not enabled.";
          break;
        case "auth/weak-password":
          errorMessage += "Password is too weak.";
          break;
        default:
          errorMessage += "Please try again.";
      }

      Alert.alert("Error", errorMessage);
      console.error("Signup error:", error);
    }
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        enableAutomaticScroll={Platform.OS === "ios"}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollViewContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>Create Account</Text>
          <Text style={styles.headerSubtitle}>Sign up to get started</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.label}>Role</Text>
          <DropDownPicker
            open={open}
            value={role}
            items={roles}
            setOpen={setOpen}
            setValue={setRole}
            setItems={setRoles}
            style={styles.dropdown}
            dropDownContainerStyle={styles.dropdownContainer}
            textStyle={styles.dropdownText}
            listMode="SCROLLVIEW"
            scrollViewProps={{
              nestedScrollEnabled: true,
            }}
            zIndex={3000}
          />

          <View style={[styles.inputsContainer, { zIndex: open ? -1 : 1 }]}>
            <Input
              icon={
                <FontAwesome5
                  name="user-tie"
                  size={18}
                  color={theme.colors.primary}
                />
              }
              value={username}
              onChangeText={setUsername}
              placeholder="Enter your username"
              containerStyle={styles.inputContainer}
            />

            <Input
              icon={
                <FontAwesome5
                  name="envelope"
                  size={18}
                  color={theme.colors.primary}
                />
              }
              value={email}
              onChangeText={setEmail}
              placeholder="Enter your email"
              containerStyle={styles.inputContainer}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={styles.inputContainer}>
              <View style={styles.inputRow}>
                <FontAwesome5
                  name="user-lock"
                  size={18}
                  color={theme.colors.primary}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  style={styles.textInput}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showPassword ? "eye-off" : "eye"}
                    size={24}
                    color={theme.colors.primary}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {userLoading ? (
            <Loading />
          ) : (
            <TouchableOpacity
              style={styles.signUpButton}
              onPress={handleSubmit}
              activeOpacity={0.8}
            >
              <Text style={styles.signUpButtonText}>Sign Up</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.signInButton}
          >
            <Text style={styles.signInButtonText}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollViewContent: {
    flexGrow: 1,
    paddingBottom: hp(4),
  },
  header: {
    paddingHorizontal: wp(5),
    paddingTop: hp(2),
    paddingBottom: hp(4),
  },
  headerTitle: {
    fontSize: hp(3),
    fontWeight: "bold",
    color: theme.colors.primary,
    marginTop: hp(2),
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: hp(1.8),
    color: theme.colors.text,
    textAlign: "center",
    marginTop: hp(1),
  },
  formContainer: {
    paddingHorizontal: wp(5),
    paddingTop: hp(2),
  },
  label: {
    fontSize: hp(1.8),
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: hp(1),
  },
  dropdown: {
    backgroundColor: "#F5F6FA",
    borderColor: "#E8E8E8",
    borderRadius: 12,
    marginBottom: hp(3),
    zIndex: 1000,
  },
  dropdownContainer: {
    backgroundColor: "#fff",
    borderColor: "#E8E8E8",
    borderRadius: 12,
    zIndex: 1000,
  },
  dropdownText: {
    fontSize: hp(1.6),
    color: theme.colors.text,
  },
  inputsContainer: {
    gap: hp(2),
    marginBottom: hp(3),
    zIndex: 1,
  },
  inputContainer: {
    backgroundColor: "#F5F6FA",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  textInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: hp(1.8),
    color: theme.colors.text,
  },
  eyeIcon: {
    padding: 10,
  },
  signUpButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: hp(2),
    borderRadius: 12,
    shadowColor: theme.colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
    marginTop: hp(2),
  },
  signUpButtonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: hp(2),
    fontWeight: "bold",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: hp(4),
    paddingHorizontal: wp(5),
  },
  footerText: {
    color: theme.colors.text,
    fontSize: hp(1.6),
  },
  signInButton: {
    marginLeft: wp(2),
  },
  signInButtonText: {
    color: theme.colors.primary,
    fontSize: hp(1.6),
    fontWeight: "bold",
  },
});
