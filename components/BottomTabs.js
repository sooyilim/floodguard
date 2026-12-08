import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";
import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons"; // Icon library

// Dummy Screens
const HomeScreen = () => (
  <View>
  </View>
);
const ReportFloodScreen = () => (
  <View>
    <Text>Report Flood</Text>
  </View>
);
const ShelterScreen = () => (
  <View>
    <Text>Available Shelters</Text>
  </View>
);
const EmergencyScreen = () => (
  <View>
    <Text>Emergency Help</Text>
  </View>
);
const ProfileScreen = () => (
  <View>
    <Text>Profile</Text>
  </View>
);

// Create Bottom Tabs
const Tab = createBottomTabNavigator();

const BottomTabs = () => {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ color, size }) => {
            let iconName;

            if (route.name === "Home") iconName = "home";
            else if (route.name === "Report") iconName = "alert-circle";
            else if (route.name === "Shelters") iconName = "bed";
            else if (route.name === "Emergency") iconName = "call";
            else if (route.name === "Profile") iconName = "person";

            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: "#007AFF", // Active icon color
          tabBarInactiveTintColor: "gray", // Inactive icon color
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Report" component={ReportFloodScreen} />
        <Tab.Screen name="Shelters" component={ShelterScreen} />
        <Tab.Screen name="Emergency" component={EmergencyScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

export default BottomTabs;
