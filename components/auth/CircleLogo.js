import React from "react";
import { View, Image } from "react-native";

const CircleLogo = () => (
  <View
    style={{
      justifyContent: "center",
      alignItems: "center",
    }}
  >
    <Image
      source={require("../../assets/logoRemoveBg.png")}
      style={{ width: 300, height: 120, marginVertical: 50, marginTop: -80}}
    ></Image>
  </View>
);

export default CircleLogo;
