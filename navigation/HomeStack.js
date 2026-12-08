import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HomeScreen } from "../screens/HomeScreen"; // Changed to named import
import StateDetailsScreen from "../screens/StateDetailsScreen";
import { weather, WeatherScreen } from "../screens/weather";
import WeatherAlertsScreen from "../screens/warning";
import NewPost from "../screens/NewPost";
import FloodSummary from "../screens/floodSummary";
import ResidentInfo from "../screens/residentInfo";
import ReliefCenterInfo from "../screens/reliefCenterInfo";

const Stack = createNativeStackNavigator();

export default function HomeStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        screenOptions={{
          headerShown: true,
        }}
        // options={{
        //   title: "Flood Alert",
        //   headerStyle: {
        //     backgroundColor: "#f3f4f6",
        //   },
        //   headerShadowVisible: false,
        // }}
      />
      <Stack.Screen
        name="StateDetails"
        component={StateDetailsScreen}
        options={({ route }) => ({
          title: route.params.state.state,
          headerStyle: {
            backgroundColor: "#f3f4f6",
          },
          headerShadowVisible: false,
        })}
      />
      <Stack.Screen
        name="Weather"
        component={WeatherScreen}
        options={({ route }) => ({
          title: "Weather",
          headerStyle: {
            backgroundColor: "#f3f4f6",
          },
          headerShadowVisible: false,
        })}
      />
      <Stack.Screen
        name="Warning"
        component={WeatherAlertsScreen}
        options={({ route }) => ({
          title: "Weather Warnings",
          headerStyle: {
            backgroundColor: "#f3f4f6",
          },
          headerShadowVisible: false,
        })}
      />
      <Stack.Screen
        name="NewPost"
        component={NewPost}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="FloodSummary"
        component={FloodSummary}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ResidentInfo"
        component={ResidentInfo}
        options={{
          headerShown: true,
          title: "Resident Information",
          headerStyle: {
            backgroundColor: "#f3f4f6",
          },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="ReliefCenterInfo"
        component={ReliefCenterInfo}
        options={{
          headerShown: true,
          title: "Relief Center Information",
          headerStyle: {
            backgroundColor: "#f3f4f6",
          },
          headerShadowVisible: false,
        }}
      />
    </Stack.Navigator>
  );
}
