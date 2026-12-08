import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ScrollView,
  Share,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../config/firebase";
import { getAuth, signOut } from "firebase/auth";
import { hp, wp } from "../helpers/common";
import ScreenWrapper from "../components/ScreenWrapper";
import { theme } from "../theme/theme";
import { setUser } from "../redux/slices/user";
import { useFocusEffect } from "@react-navigation/native";
// Adjust this import based on your project structure

const Settings = () => {
  const navigation = useNavigation();
  const { user } = useSelector((state) => state.user);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");

  const fetchUserData = async (userId) => {
    try {
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUsername(data.username || "User");
        setRole(data.role || "");
      }
    } catch (e) {
      console.error("Error fetching user data: ", e);
    }
  };

  // Fetch user data when component mounts
  useEffect(() => {
    if (user) {
      fetchUserData(user.uid);
    }
  }, [user]);

  // Fetch user data when screen is focused
  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        fetchUserData(user.uid);
      }
    }, [user])
  );

  const onLogout = async () => {
    try {
      await signOut(auth);
      Alert.alert("Sign Out", "You have been logged out.");
    } catch (error) {
      Alert.alert("Error", "Failed to sign out.");
    }
  };

  const handleLogout = () => {
    // Show confirmation alert
    Alert.alert("Confirm", "Are you sure you want to log out?", [
      {
        text: "Cancel",
        onPress: () => console.log("Logout cancelled"),
        style: "cancel",
      },
      {
        text: "Logout",
        onPress: onLogout,
        style: "destructive",
      },
    ]);
  };

  const handleShare = async () => {
    try {
      const result = await Share.share({
        message:
          "Join me on FloodGuard! Stay safe and connected during flood emergencies. Get real-time alerts, find relief centers, and help your community. Download now: [Your App Store Link]",
        title: "FloodGuard - Community Flood Management App",
      });
    } catch (error) {
      console.error("Error sharing:", error.message);
    }
  };

  const renderSettingOption = ({
    icon,
    title,
    action,
    screen,
    color = "#6366f1",
  }) => (
    <TouchableOpacity
      style={styles.option}
      onPress={() => (action ? action() : navigation.navigate(screen))}
    >
      <View style={styles.optionLeft}>
        <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
          <MaterialCommunityIcons name={icon} size={22} color={color} />
        </View>
        <Text style={styles.optionText}>{title}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color="#9ca3af" />
    </TouchableOpacity>
  );

  const supportAndAboutOptions = [
    {
      title: "FAQs",
      icon: "frequently-asked-questions",
      screen: "FAQs",
      color: theme.colors.blue,
    },
    {
      title: "About Us",
      icon: "information",
      screen: "AboutUs",
      color: theme.colors.blue,
    },
    {
      title: "Share",
      icon: "share-variant",
      onPress: handleShare,
      color: theme.colors.blue,
    },
  ];

  return (
    <ScrollView
      style={styles.scrollView}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollViewContent}
    >
      <View style={styles.container}>
        {/* Profile Section */}
        {user ? (
          <View style={styles.profileContainer}>
            <View style={styles.profileHeader}>
              <Image
                source={require("../assets/profile.png")}
                style={styles.profilePic}
              />
              <View style={styles.textContainer}>
                <Text style={styles.username}>{username}</Text>
                {/* 只有非 Command Center 才显示 Manage Profile */}
                {role !== "Command Center" && (
                  <TouchableOpacity
                    style={styles.editProfileButton}
                    onPress={() => navigation.navigate("Profile")}
                  >
                    <Text style={styles.editProfileText}>Manage Profile</Text>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={20}
                      color="#6366f1"
                    />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.profileContainer}>
            <View style={styles.profileHeader}>
              <Image
                source={require("../assets/profile.png")}
                style={styles.profilePic}
              />
              <View style={styles.textContainer}>
                <Text style={styles.username}>New User</Text>
                <TouchableOpacity
                  style={styles.editProfileButton}
                  onPress={() => navigation.navigate("SignIn")}
                >
                  <Text style={styles.editProfileText}>SignUp / SignIn</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color="#6366f1"
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Notification Settings */}
        {/* <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.optionsContainer}>
            {renderSettingOption({
              icon: "bell-ring",
              title: "Alert Preferences",
              screen: "Notification",
              color: "#0891b2",
            })}
            {renderSettingOption({
              icon: "volume-high",
              title: "Emergency Alert Sound",
              screen: "AlertSound",
              color: "#0891b2",
            })}
          </View>
        </View> */}

        {/* Privacy & Security */}
        {/* <View style={styles.section}>
          <Text style={styles.sectionTitle}>Privacy & Security</Text>
          <View style={styles.optionsContainer}>
            {renderSettingOption({
              icon: "shield-check",
              title: "Location Permission",
              screen: "Permissions",
              color: "#059669",
            })}

            {renderSettingOption({
              icon: "security",
              title: "Privacy Settings",
              screen: "Privacy",
              color: "#059669",
            })}
          </View>
        </View> */}

        {/* App Preferences */}
        {/* <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Preferences</Text>
          <View style={styles.optionsContainer}>
            {renderSettingOption({
              icon: "palette",
              title: "Theme",
              screen: "Theme",
              color: "#0d9488",
            })}
            {renderSettingOption({
              icon: "translate",
              title: "Language",
              screen: "Language",
              color: "#0d9488",
            })}
          </View>
        </View> */}

        {/* Support & About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support & About</Text>
          <View style={styles.optionsContainer}>
            {supportAndAboutOptions.map((option) => (
              <TouchableOpacity
                key={option.title}
                style={styles.option}
                onPress={() => {
                  if (option.onPress) {
                    option.onPress();
                  } else {
                    navigation.navigate(option.screen);
                  }
                }}
              >
                <View style={styles.optionLeft}>
                  <View
                    style={[
                      styles.iconContainer,
                      { backgroundColor: `${option.color}15` },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={option.icon}
                      size={22}
                      color={option.color}
                    />
                  </View>
                  <Text style={styles.optionText}>{option.title}</Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color="#9ca3af"
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Logout Button */}
        {user && (
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <MaterialCommunityIcons name="logout" size={20} color="#fff" />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollViewContent: {
    flexGrow: 1,
  },
  container: {
    flex: 1,
    padding: 16,
  },
  profileContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 3.84,
    elevation: 5,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  profilePic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginRight: 16,
  },
  textContainer: {
    flex: 1,
  },
  username: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 4,
  },
  editProfileButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  editProfileText: {
    fontSize: 14,
    color: "#6366f1",
    marginRight: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#4b5563",
    marginBottom: 12,
    marginLeft: 4,
  },
  optionsContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 3.84,
    elevation: 5,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  optionLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  optionText: {
    fontSize: 15,
    color: "#1f2937",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ef4444",
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  logoutText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
});

export default Settings;
