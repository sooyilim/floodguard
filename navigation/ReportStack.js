import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import ReportScreen from "../screens/ReportScreen";
import NewPost from "../screens/NewPost.jsx";
import Notifications from "../screens/notifications";
import OwnPost from "../screens/ownPost";
import PostDetailsScreen from "../screens/PostDetailsScreen";
import SignIn from "../screens/SignIn";
import SignUp from "../screens/SignUp";
import ARMeasurement from "../components/ARMeasurement.jsx";

const Stack = createStackNavigator();

const ReportStack = () => {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="ReportMain"
        component={ReportScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Sign In"
        component={SignIn}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Sign Up"
        component={SignUp}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ownPost"
        component={OwnPost}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="NewPost"
        component={NewPost}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Notifications"
        component={Notifications}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PostDetailsScreen"
        component={PostDetailsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ARMeasurement"
        component={ARMeasurement}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
};

export default ReportStack;
