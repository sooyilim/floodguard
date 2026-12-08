import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AdminDashboard from "../screens/AdminDashboard.js";
import ReportReview from "../screens/ReportReview";

const Stack = createNativeStackNavigator();

export default function AdminStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="AdminDashboard"
        component={AdminDashboard}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="ReportReview"
        component={ReportReview}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}
