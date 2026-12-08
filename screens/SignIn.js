import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  SafeAreaView,
  Platform,
} from "react-native";
import React, { useState } from "react";
import { useNavigation } from "@react-navigation/native";
import BackButton from "../components/backButton";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth, db } from "../config/firebase";
import Loading from "../components/loading";
import { useDispatch, useSelector } from "react-redux";
import { setUser, setUserLoading, setUserRole } from "../redux/slices/user";import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import Input from "../components/Input";
import { FontAwesome5 } from "@expo/vector-icons";
import { hp, wp } from "../helpers/common";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme/theme";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

export default function SignIn() {
  const [userInput, setUserInput] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { userLoading } = useSelector((state) => state.user);
  const navigation = useNavigation();
  const dispatch = useDispatch();

  //Validation
  const handleSignIn = async () => {
    if (!userInput || !password) {
      return Alert.alert("Error", "Please fill in all required fields!");
    }

    dispatch(setUserLoading(true));

    try {

      //username/email handling
      let loginEmail = userInput;

      //query firestore to find email associated with username
      if (!loginEmail.includes("@")) {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("username", "==", userInput));
        const querySnapshot = await getDocs(q);
    
        if (!querySnapshot.empty) {
          loginEmail = querySnapshot.docs[0].data().email;
        } else {
          throw new Error("Username not found! Please check your Email and Password!");
        }
      }

      //Firebase Authentication
      const userCredential = await signInWithEmailAndPassword(auth, loginEmail, password);
      
      // Fetch user data using UID after successful authentication
      const userDocRef = doc(db, "users", userCredential.user.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (!userDocSnap.exists()) {
        throw new Error("User data not found!");
      }

      // Store only serializable user data
      const userData = {
        uid: userCredential.user.uid,
        email: userCredential.user.email,
        emailVerified: userCredential.user.emailVerified,
      };

      dispatch(setUser(userData));
      dispatch(setUserRole(userDocSnap.data().role));
      dispatch(setUserLoading(false));

      navigation.reset({
        index: 0,
        routes: [{ name: "Root" }],
      });

    } catch (error) {
      dispatch(setUserLoading(false));
      let errorMessage = "Something went wrong!";

      if (error.code === "auth/invalid-credential") {
        errorMessage = "Invalid email or password! Please try again.";
      } else if (error.code === "auth/user-not-found") {
        errorMessage = "No user found with this email!";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Incorrect password!";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Invalid email format!";
      } else if (error.message) {
        errorMessage = error.message;
      }
      Alert.alert("Error", errorMessage);
    }
  };

  const changePassword = async () => {
    if (!userInput) {
      return Alert.alert("Error", "Please enter your email to reset password.");
    }
  
    try {
      // First check if it's a username
      let resetEmail = userInput;
      if (!resetEmail.includes("@")) {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("username", "==", userInput));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          resetEmail = querySnapshot.docs[0].data().email;
        } else {
          throw new Error("Username not found!");
        }
      }
  
      // Verify email exists before sending reset link
      const usersRef = collection(db, "users");
      const q = query(usersRef, where("email", "==", resetEmail));
      const querySnapshot = await getDocs(q);
  
      if (querySnapshot.empty) {
        throw new Error("No account found with this email address.");
      }
  
      await sendPasswordResetEmail(auth, resetEmail);
      Alert.alert(
        "Password Reset",
        "A password reset link has been sent to your email."
      );
    } catch (error) {
      let errorMessage = "Something went wrong!";
  
      if (error.code === "auth/user-not-found") {
        errorMessage = "No user found with this email!";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Invalid email format!";
      } else if (error.code === "auth/invalid-credential") {
        errorMessage = "Invalid email or password! Please try again.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      Alert.alert("Error", errorMessage);
    }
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
          <Text style={styles.headerTitle}>Welcome Back</Text>
          <Text style={styles.headerSubtitle}>Sign in to continue</Text>
        </View>

        <View style={styles.formContainer}>
          <View style={styles.inputsContainer}>
            <Input
              icon={
                <FontAwesome5
                  name="envelope"
                  size={18}
                  color={theme.colors.primary}
                />
              }
              value={userInput}
              onChangeText={setUserInput}
              placeholder="Enter your username or email"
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

          <TouchableOpacity
            onPress={changePassword}
            style={styles.forgotPasswordButton}
          >
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </TouchableOpacity>

          {userLoading ? (
            <Loading />
          ) : (
            <TouchableOpacity
              style={styles.signInButton}
              onPress={handleSignIn}
              activeOpacity={0.8}
            >
              <Text style={styles.signInButtonText}>Sign In</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account?</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate("SignUp")}
            style={styles.signUpButton}
          >
            <Text style={styles.signUpButtonText}>Sign up</Text>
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
    marginTop: hp(6),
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
    paddingTop: hp(10),
  },
  inputsContainer: {
    gap: hp(2),
    marginBottom: hp(3),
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
  forgotPasswordButton: {
    alignSelf: "flex-end",
    marginBottom: hp(3),
  },
  forgotPasswordText: {
    color: theme.colors.primary,
    fontSize: hp(1.6),
    fontWeight: "600",
  },
  signInButton: {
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
  },
  signInButtonText: {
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
  signUpButton: {
    marginLeft: wp(2),
  },
  signUpButtonText: {
    color: theme.colors.primary,
    fontSize: hp(1.6),
    fontWeight: "bold",
  },
});
