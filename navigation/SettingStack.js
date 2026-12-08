import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import Settings from "../screens/Setting";
import Profile from "../screens/Profile";
import SignUp from "../screens/SignUp";
import SignIn from "../screens/SignIn";
import EditProfile from "../screens/editProfile";
import DetailsForm from "../screens/DetailsForm";
import EmergencyContact from "../screens/EmergencyContact";
import FAQs from "../screens/FAQs";
import AboutUs from "../screens/AboutUs";

const Stack = createStackNavigator();

const SettingsStack = ({ navigation, route }) => {
  React.useLayoutEffect(() => {
    const routeName = getFocusedRouteNameFromRoute(route);
    if (routeName === "SignIn" || routeName === "SignUp") {
      navigation.setOptions({
        tabBarStyle: { display: "none" },
        tabBarVisible: false,
      });
    } else {
      navigation.setOptions({
        tabBarStyle: { display: "flex" },
        tabBarVisible: true,
      });
    }
  }, [navigation, route]);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="Settings"
        component={Settings}
        options={{
          headerShown: true,
          headerTitle: "Setting",
        }}
      />
      <Stack.Screen
        name="SignUp"
        component={SignUp}
        options={{
          headerShown: false,
          tabBarVisible: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Stack.Screen
        name="SignIn"
        component={SignIn}
        options={{
          headerShown: false,
          tabBarVisible: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Stack.Screen
        name="Profile"
        component={Profile}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfile}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="DetailsForm"
        component={DetailsForm}
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="EmergencyContact"
        component={EmergencyContact}
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="FAQs"
        component={FAQs}
        options={{
          headerShown: true,
          headerTitle: "FAQs",
        }}
      />
      <Stack.Screen
        name="AboutUs"
        component={AboutUs}
        options={{
          headerShown: true,
          headerTitle: "About Us",
        }}
      />

      {/* <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{ headerShown: false }}
      /> */}
    </Stack.Navigator>
  );
};

export default SettingsStack;
