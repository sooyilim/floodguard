import { React, useEffect, useState } from "react";
import { View, TouchableOpacity, StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useDispatch, useSelector } from "react-redux";
import { onAuthStateChanged } from "firebase/auth";
import { setUser } from "../redux/slices/user";
import { auth } from "../config/firebase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { FontAwesome5 } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ReliefCenter from "../screens/ReliefCenter";
import Emergency from "../screens/Emergency";
import SettingsStack from "./SettingStack";
import ReportStack from "./ReportStack";
import ReliefCenterHome from "../screens/ReliefCenterHome";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import HomeStack from "./HomeStack";
import AdminStack from "./AdminStack";
import AdminDashboard from "../screens/AdminDashboard.js";
import SignIn from "../screens/SignIn";
import SignUp from "../screens/SignUp";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const dark = "#884cffff";
const light = "#4707f8ff";
// const dark = "#ff4c98";
// const light = "#f8c907";

export default function AppNavigation() {
  const { user } = useSelector((state) => state.user);
  const [userRole, setUserRole] = useState(null);
  const dispatch = useDispatch();

  // onAuthStateChanged(auth, (u) => {
  //   console.log("got user: ", u);
  //   dispatch(setUser(u));
  // });

  // useEffect(() => {
  //   const unsubscribe = onAuthStateChanged(auth, (u) => {
  //     console.log("Got user: ", u);
  //     dispatch(setUser(u));
  //   });
  //   return () => unsubscribe(); // Cleanup function to remove the listener
  // }, [dispatch]);

  //Firebase Authentication Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      console.log(
        "Auth state changed:",
        u ? "User signed in" : "User signed out"
      ); // Debug log

      if (u) {
        try {
          // Fetch user role from Firestore
          const userDoc = await getDoc(doc(db, "users", u.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            console.log("User role from Firestore:", userData.role); // Debug log
            setUserRole(userData.role);
          } else {
            console.log("User document not found, defaulting to Resident");
            setUserRole("Resident"); // Default fallback
          }

          // Only dispatch serializable user data
          dispatch(
            setUser({
              uid: u.uid,
              email: u.email,
              emailVerified: u.emailVerified,
            })
          );
        } catch (error) {
          console.error("Error fetching user role:", error);
          setUserRole("Resident"); // Fallback on error
        }
      } else {
        setUserRole(null);
        dispatch(setUser(null));
      }
    });

    return () => unsubscribe();
  }, [dispatch]);

  // Relief Center Tab Navigator
  const ReliefCenterTabs = () => (
    <Tab.Navigator tabBar={(props) => <MyTabBar {...props} />}>
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Relief Center Dashboard"
        component={ReliefCenterHome}
        screenOptions={{
          headerShown: true,
        }}
      />
      <Tab.Screen
        name="Report"
        component={ReportStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Emergency Line"
        component={Emergency}
        screenOptions={{
          headerShown: true,
        }}
      />
      <Tab.Screen
        name="Setting"
        component={SettingsStack}
        options={{
          headerShown: false,
        }}
      />
    </Tab.Navigator>
  );
  // Command Center Tab Navigator
  const CommandCenterTabs = () => (
    <Tab.Navigator tabBar={(props) => <MyTabBar {...props} />}>
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Report Review"
        component={AdminStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Report"
        component={ReportStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Emergency Line"
        component={Emergency}
        options={{
          headerShown: true,
        }}
      />
      <Tab.Screen
        name="Setting"
        component={SettingsStack}
        options={{
          headerShown: false,
        }}
      />
    </Tab.Navigator>
  );

  //Custom Tab Bar
  //state: current status of the tab navigation
  //descriptors: give extra info/settings about each tab/screen (eg: title...)
  //navigation: let me navigate between tabs
  const MyTabBar = ({ state, descriptors, navigation }) => {
    const currentRoute = state.routes[state.index];
    const { options } = descriptors[currentRoute.key];

    // Hide tab bar for specific routes
    if (currentRoute.state) {
      const routeName =
        currentRoute.state.routes[currentRoute.state.index].name;
      if (
        routeName === "SignIn" ||
        routeName === "SignUp" ||
        routeName === "Profile" ||
        routeName === "DetailsForm" ||
        routeName === "EmergencyContact" ||
        routeName === "FAQs" ||
        routeName === "AboutUs" ||
        routeName === "NewPost" ||
        routeName === "ownPost" ||
        routeName === "Notifications" ||
        routeName === "PostDetailsScreen" ||
        routeName === "StateDetails" ||
        routeName === "Weather" ||
        routeName === "Warning" ||
        routeName === "ReportReview" ||
        routeName === "FloodSummary" ||
        routeName === "ResidentInfo" ||
        routeName === "ReliefCenterInfo"
      ) {
        return null;
      }
    }

    const getTabIcon = (index, isFocused) => {
      const color = isFocused ? light : "#aaa";

      // Command Center specific icons
      if (userRole === "Command Center") {
        switch (index) {
          case 0: // Dashboard
            return (
              <MaterialCommunityIcons
                name={isFocused ? "view-dashboard" : "view-dashboard-outline"}
                size={24}
                color={color}
              />
            );
          case 1: // Resources
            return (
              <MaterialCommunityIcons
                name={isFocused ? "home-search" : "home-search-outline"}
                size={24}
                color={color}
              />
            );
          case 2: // Report (middle button)
            return (
              <LinearGradient
                colors={[light, dark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.middleIcon}
              >
                <MaterialCommunityIcons
                  name={isFocused ? "message-plus" : "message-plus-outline"}
                  size={24}
                  color="white"
                />
              </LinearGradient>
            );
          case 3: // Emergency
            return (
              <MaterialCommunityIcons
                name={isFocused ? "phone-log" : "phone-log-outline"}
                size={24}
                color={color}
              />
            );
          case 4: // Settings
            return (
              <MaterialCommunityIcons
                name={isFocused ? "human-handsup" : "human-handsdown"}
                size={24}
                color={color}
              />
            );
          default:
            return null;
        }
      }

      // Relief Center icons
      if (userRole === "Relief Center") {
        switch (index) {
          case 0: // Home
            return (
              <MaterialCommunityIcons
                name={isFocused ? "view-dashboard" : "view-dashboard-outline"}
                size={24}
                color={color}
              />
            );
          case 1: // Resources
            return (
              <MaterialCommunityIcons
                name={isFocused ? "home-search" : "home-search-outline"}
                size={24}
                color={color}
              />
            );
          case 2: // Report (middle button)
            return (
              <LinearGradient
                colors={[light, dark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.middleIcon}
              >
                <FontAwesome5 name="comments" size={24} color="white" />
              </LinearGradient>
            );
          case 3: // Emergency
            return (
              <MaterialCommunityIcons
                name={isFocused ? "phone-log" : "phone-log-outline"}
                size={24}
                color={color}
              />
            );
          case 4: // Settings
            return (
              <MaterialCommunityIcons
                name={isFocused ? "human-handsup" : "human-handsdown"}
                size={24}
                color={color}
              />
            );
          default:
            return null;
        }
      }

      // Resident icons (default)
      switch (index) {
        case 0: // Home
          return (
            <MaterialCommunityIcons
              name={isFocused ? "view-dashboard" : "view-dashboard-outline"}
              size={24}
              color={color}
            />
          );
        case 1: // Relief Center Information
          return (
            <MaterialCommunityIcons
              name={isFocused ? "home-search" : "home-search-outline"}
              size={24}
              color={color}
            />
          );
        case 2: // Report (middle button)
          return (
            <LinearGradient
              colors={[light, dark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.middleIcon}
            >
              <FontAwesome5 name="comments" size={24} color="white" />
            </LinearGradient>
          );
        case 3: // Emergency
          return (
            <MaterialCommunityIcons
              name={isFocused ? "phone-log" : "phone-log-outline"}
              size={24}
              color={color}
            />
          );
        case 4: // Settings
          return (
            <MaterialCommunityIcons
              name={isFocused ? "human-handsup" : "human-handsdown"}
              size={24}
              color={color}
            />
          );
        default:
          return null;
      }
    };

    return (
      <View
        style={{
          height: 70,
          backgroundColor: "white",
          alignItems: "center",
          flexDirection: "row",
          justifyContent: "space-around",
        }}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={index}
              onPress={onPress}
              testID={options.tabBarTestID}
              accessibilityRole="button"
              style={index === 2 ? {} : styles.icon}
            >
              {getTabIcon(index, isFocused)}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const ResidentTabs = () => (
    <Tab.Navigator tabBar={(props) => <MyTabBar {...props} />}>
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Relief Center Information"
        component={ReliefCenter}
        screenOptions={{
          headerShown: true,
        }}
      />
      <Tab.Screen
        name="Report"
        component={ReportStack}
        options={{
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Emergency Line"
        component={Emergency}
        screenOptions={{
          headerShown: true,
        }}
      />
      <Tab.Screen
        name="Setting"
        component={SettingsStack}
        options={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            display: "none",
          },
        })}
      />
    </Tab.Navigator>
  );

  const getTabNavigator = () => {
    switch (userRole) {
      case "Command Center":
        return CommandCenterTabs;
      case "Relief Center":
        return ReliefCenterTabs;
      default:
        return ResidentTabs;
    }
  };

  console.log("Current userRole in navigation:", userRole); // Debug log

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Root" component={getTabNavigator()} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  middleIcon: {
    bottom: 18,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "blue",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "black",
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.6,
    elevation: 8,
  },
  icon: {
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
});
