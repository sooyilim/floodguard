import "react-native-gesture-handler";
import React, { useEffect } from "react";
import { View, StyleSheet, Dimensions, LogBox } from "react-native";
import { Provider } from "react-redux";
import { store } from "./redux/store";
import AppNavigation from "./navigation/appNavigation";
import { AppRegistry } from "react-native";
import { name as appName } from "./app.json";
import "./global.css";import MapView from "react-native-maps";
import { ReportActivityService } from "./services/reportActivityService";
import { auth } from "./config/firebase"; // 添加这行

// LogBox.ignoreLogs([''])
const { width, height } = Dimensions.get("window");

export default function App() {
  // 🤖 自动关闭过期报告的定时任务
  useEffect(() => {
    let interval;
    
    // 监听认证状态变化
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        // 用户已认证，运行初始任务
        const runInitialAutoCloseTask = async () => {
          try {
            console.log("🚀 User authenticated - Running initial auto-close task");
            await ReportActivityService.runAutoCloseTask();
          } catch (error) {
            console.error("Initial auto-close task failed:", error);
          }
        };

        await runInitialAutoCloseTask();

        // 设置定时器：每4小时运行一次自动关闭任务
        interval = setInterval(async () => {
          try {
            // 再次检查用户是否仍然认证
            if (auth.currentUser) {
              console.log("⏰ Running scheduled auto-close task");
              await ReportActivityService.runAutoCloseTask();
            } else {
              console.log("⚠️ Skipping scheduled auto-close task - No authenticated user");
            }
          } catch (error) {
            console.error("❌ Scheduled auto-close task failed:", error);
            // 即使出错也继续运行，不中断定时器
          }
        }, 4 * 60 * 60 * 1000); // 4小时 = 4 * 60 * 60 * 1000 毫秒
      } else {
        console.log("⚠️ No authenticated user - Skipping auto-close tasks");
        // 如果用户未认证，清除现有的定时器
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
      }
    });

    // 清理函数
    return () => {
      unsubscribe();
      if (interval) {
        clearInterval(interval);
      }
    };
  }, []);

  return (
    <Provider store={store}>
      {/* <View style={styles.container}>
        <MapView
          // provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={{
            latitude: 22.54992,
            longitude: 0,
            latitudeDelta: 10,
            longitudeDelta: 10,
          }}
        />
      </View> */}
      
      <AppNavigation />
    </Provider>
  );
}

AppRegistry.registerComponent(appName, () => App);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    width: "100%",
    height: "100%",
  },
});

// import AppNavigation from "./navigation/appNavigation";
// import "react-native-gesture-handler";
// import React from "react";
// import { View, StyleSheet, TouchableOpacity, Dimensions } from "react-native";
// import "./global.css";
// import { NavigationContainer } from "@react-navigation/native";
// import { Provider } from "react-redux";
// import { store } from "./redux/store";
// import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
// import HomeScreen from "./screens/HomeScreen";
// import ReliefCenter from "./screens/ReliefCenter";
// import Emergency from "./screens/Emergency";
// import Report from "./screens/ReportScreen";
// import { MaterialCommunityIcons } from "@expo/vector-icons";
// import { FontAwesome5 } from "@expo/vector-icons";
// import { LinearGradient } from "expo-linear-gradient";
// import SettingsStack from "./navigation/SettingStack";
// import { APIProvider, Map } from "@vis.gl/react-google-maps";
// import { AppRegistry } from "react-native";
// import { name as appName } from "./app.json";
// import { GOOGLE_MAPS_API_KEY } from "@env";

// const Tab = createBottomTabNavigator();
// const dark = "#ff4c98";
// const light = "#f8c907";

// const TabNavigator = () => {
//   return (
//     <Tab.Navigator tabBar={(props) => <MyTabBar {...props} />}>
//       <Tab.Screen name="Home" component={HomeScreen} />
//       <Tab.Screen name="Relief Center" component={ReliefCenter} />
//       <Tab.Screen name="Report" component={Report} />
//       <Tab.Screen name="Emergency" component={Emergency} />
//       <Tab.Screen name="Setting" component={SettingsStack} />
//     </Tab.Navigator>
//   );
// };

// const MyTabBar = ({ state, descriptors, navigation }) => {
//   return (
//     <View
//       style={{
//         height: 70,
//         backgroundColor: "white",
//         alignItems: "center",
//         flexDirection: "row",
//         justifyContent: "space-around",
//       }}
//     >
//       {state.routes.map((route, index) => {
//         const isFocused = state.index === index;
//         const { options } = descriptors[route.key];

//         const onPress = () => {
//           const event = navigation.emit({
//             type: "tabPress",
//             target: route.key,
//           });
//           if (!isFocused && !event.defaultPrevented) {
//             navigation.navigate(route.name);
//           }
//         };

//         const color = isFocused ? light : "#aaa";
//         return (
//           <TouchableOpacity
//             key={index}
//             onPress={() => onPress()}
//             testID={options.tabBarTestID}
//             accessibilityRole="button"
//           >
//             {index === 0 && (
//               <View style={styles.icon}>
//                 {isFocused ? (
//                   <MaterialCommunityIcons
//                     name="view-dashboard"
//                     size={24}
//                     color={color}
//                   />
//                 ) : (
//                   <MaterialCommunityIcons
//                     name="view-dashboard-outline"
//                     size={24}
//                     color={color}
//                   />
//                 )}
//               </View>
//             )}
//             {index === 1 && (
//               <View style={styles.icon}>
//                 {isFocused ? (
//                   <MaterialCommunityIcons
//                     name="home-search"
//                     size={24}
//                     color={color}
//                   />
//                 ) : (
//                   <MaterialCommunityIcons
//                     name="home-search-outline"
//                     size={24}
//                     color={color}
//                   />
//                 )}
//               </View>
//             )}
//             {index === 2 && (
//               <LinearGradient
//                 colors={[light, dark]}
//                 start={{ x: 0, y: 0 }}
//                 end={{ x: 1, y: 0 }}
//                 style={styles.middleIcon}
//               >
//                 {isFocused ? (
//                   <FontAwesome5 name="comments" size={24} color={"white"} />
//                 ) : (
//                   <FontAwesome5 name="comments" size={24} color={"white"} />
//                 )}
//               </LinearGradient>
//             )}
//             {index === 3 && (
//               <View style={styles.icon}>
//                 {isFocused ? (
//                   <MaterialCommunityIcons
//                     name="phone-log"
//                     size={24}
//                     color={color}
//                   />
//                 ) : (
//                   <MaterialCommunityIcons
//                     name="phone-log-outline"
//                     size={24}
//                     color={color}
//                   />
//                 )}
//               </View>
//             )}
//             {index === 4 && (
//               <View style={styles.icon}>
//                 {isFocused ? (
//                   <MaterialCommunityIcons
//                     name="human-handsup"
//                     size={24}
//                     color={color}
//                   />
//                 ) : (
//                   <MaterialCommunityIcons
//                     name="human-handsdown"
//                     size={24}
//                     color={color}
//                   />
//                 )}
//               </View>
//             )}
//           </TouchableOpacity>
//         );
//       })}
//     </View>
//   );
// };
