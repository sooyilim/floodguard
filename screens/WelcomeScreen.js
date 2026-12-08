import { View, Text, Image, TouchableOpacity } from "react-native";
import React from "react";
import ScreenWrapper from "../components/ScreenWrapper";
import { colors } from "../theme/index";
import { useNavigation } from "@react-navigation/native";

export default function WelcomeScreen() {
  const navigation = useNavigation();
  return (
    <ScreenWrapper>
      <View className="flex justify-around mt-40">
        <View className="flex-row justify-center">
          <Image
            source={require("../assets/flood3.gif")}
            className="shadow"
            style={{ width: 350, height: 350 }}
          />
        </View>
        <View className="mx-5 mb-20">
          <Text
            className={`text-center font-bold text-4xl ${colors.heading} mb-10`}
          >
            FloodGuard
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate("SignIn")}
          style={{
            backgroundColor: colors.button,
            height: 50,
            width: 220,
            justifyContent: "center",
            alignSelf: "center",
          }}
          className="shadow p-3 rounded-full mb-5"
        >
          <Text className="text-center text-white text-2xl font-bold">
            Sign In
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate("SignUp")}
          style={{
            backgroundColor: colors.button,
            height: 50,
            width: 220,
            justifyContent: "center",
            alignSelf: "center",
          }}
          className="shadow p-3 rounded-full"
        >
          <Text className="text-center text-white text-2xl font-bold">
            Sign Up
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenWrapper>
  );
}
