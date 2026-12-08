import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Alert,
} from "react-native";
import React, { useEffect, useState } from "react";
import { ref, onValue, query, orderByChild } from "firebase/database";
import { hp, wp } from "../helpers/common";
import ScreenWrapper from "../components/ScreenWrapper";
import { theme } from "../theme/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import Avatar from "../components/Avatar";
import PostCard from "../components/PostCard";
import Loading from "../components/loading";
import { getUserData } from "../services/userService";
import { auth, database } from "../config/firebase";

const ReportScreen = () => {
  // ========================================
  // 🔧 SETUP - 初始化变量和状态
  // ========================================
  const user = auth.currentUser;
  const navigation = useNavigation();

  // State 管理
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // ========================================
  // 🎯 EFFECTS - 页面加载时执行的逻辑
  // ========================================
  // 1. 设置帖子监听器 (页面加载时)
  useEffect(() => {
    setupPostsListener();
  }, []);

  // 2. 设置通知监听器 (用户登录时)
  useEffect(() => {
      // 只有在 user 存在时才执行订阅逻辑
    if (user) {

    // 指定要监听的 Firebase Realtime Database 路径
    // 这里监听的是当前用户的通知节点
      const notificationsRef = ref(database, `notifications/${user.uid}`);

    // 调用 onValue 开始监听 notificationsRef 这个路径的数据
    // 一旦该路径的数据发生变化，就会触发下面的回调函数 (snapshot)
    // onValue 本身会返回一个取消订阅函数 (unsubscribe)
      const unsubscribe = onValue(notificationsRef, (snapshot) => {

        let count = 0;
        snapshot.forEach((childSnapshot) => {
          // 遍历 snapshot 下的每一个子节点 (即每条通知)
          const notification = childSnapshot.val();
          // 只统计未读的通知 (read === false)
          if (notification && notification.read === false) {
            count++;
          }
        });
        // 更新 React state，触发 UI 重新渲染
        setUnreadNotifications(count);
      });
    // useEffect 的清理函数
    // 当依赖项 [user] 变化 或 组件卸载时，会执行这里
    // 这里调用 unsubscribe() 来停止监听，避免内存泄漏和重复监听
      return () => unsubscribe();
    }
  }, [user]); // 依赖 user，只有 user 改变时才会重新运行 useEffect


  // ========================================
  // 📊 DATA FUNCTIONS - 数据处理函数
  // ========================================
  // 设置帖子监听器 - 从Firebase获取所有flood reports
  const setupPostsListener = () => {
    try {
      const reportsRef = ref(database, "floodReports");

      const unsubscribe = onValue(reportsRef, async (snapshot) => {
        try {
          const reportsData = [];
          
          // 1. 处理每个报告
          snapshot.forEach((childSnapshot) => {
            const report = {
              id: childSnapshot.key,
              ...childSnapshot.val(), // 这里是NewPost存进去的资料
            };

            // Debug logging
            console.log("Processing report:", {
              id: report.id,
              description: report.description,
              approved: report.approved,
              status: report.status,
              hasDescription: !!report.description,
            });

            // 2. 只显示已批准的reports
            if (report.approved === true && report.status === "active") {
              reportsData.push(report);
            }
          });
          
          // 3. 按更新时间排序 (最新在前)
          reportsData.sort(
            (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
          );

          // 4. 获取每个报告的用户数据
          const reportsWithUserData = await Promise.all(
            reportsData.map(async (report) => {
              const userData = await getUserData(report.userId);
              return {
                ...report,
                user: userData.success ? userData.data : {},
              };
            })
          );

          setPosts(reportsWithUserData); //posts 就是所有filtered对了的reports/posts
          setLoading(false);
          setRefreshing(false);
        } catch (error) {
          console.error("Error processing flood reports:", error);
          setLoading(false);
          setRefreshing(false);
        }
      });

      return () => unsubscribe();
    } catch (error) {
      console.error("Error setting up reports listener:", error);
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setupPostsListener();
  };

  // ========================================
  // 🚀 EVENT HANDLERS - 用户交互处理函数
  // ========================================
  // 未登录用户点击创建帖子
  const handleAuthRequiredPost = () => {
    Alert.alert("Sign In Required", "Please sign in to create a flood report", [
      {
        text: "OK",
        style: "default",
      },
    ]);
  };

  // 未登录用户点击通知
  const handleAuthRequiredNoti = () => {
    Alert.alert("Sign In Required", "Please sign in to view notifications", [
      {
        text: "OK",
        style: "default",
      },
    ]);
  };

  // 未登录用户点击查看自己的帖子
  const handleAuthRequiredOwnPost = () => {
    Alert.alert(
      "Sign In Required",
      "Please sign in to view your flood reports",
      [
        {
          text: "OK",
          style: "default",
        },
      ]
    );
  };

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Flood Reports</Text>
          <View style={styles.icons}>
            {/* 1. 创建新帖子按钮 */}
            <Pressable
              onPress={() =>
                user ? navigation.navigate("NewPost") : handleAuthRequiredPost()
              }
            >
              <MaterialCommunityIcons
                name="plus-box-multiple-outline"
                size={hp(3.2)}
                color={theme.colors.text}
              />
            </Pressable>
            
            {/* 2. 通知按钮 (带badge) */}
            <Pressable
              onPress={() =>
                user
                  ? navigation.navigate("Notifications")
                  : handleAuthRequiredNoti()
              }
            >
              <View style={styles.notificationContainer}>
                <MaterialCommunityIcons
                  name="bell-outline"
                  size={hp(3.2)}
                  color={theme.colors.text}
                />
                {user && unreadNotifications > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>

            {/* 3. 用户头像 (点击查看自己的帖子) */}
            <Pressable
              onPress={() =>
                user
                  ? navigation.navigate("ownPost")
                  : handleAuthRequiredOwnPost()
              }
            >
              <Avatar
                uri={user?.photoURL}
                size={hp(4.3)}
                rounded={theme.radius.sm}
                style={{ borderWidth: 2 }}
              />
            </Pressable>
          </View>
        </View>

        {/* ========== POSTS 列表区域 ========== */}
        <FlatList
          data={posts} // 显示的帖子数据
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listStyle}
          keyExtractor={(x) => x.id} // 每个帖子的唯一key
          renderItem={({ item }) => (
            // 渲染每个帖子 - 传递3个重要props
            <PostCard 
              item={item}           // 帖子数据
              currentUser={user}    // 当前用户
              navigation={navigation} // 导航对象 (让PostCard可以navigate)
            />
          )}
          // 没有帖子时显示的内容
          ListEmptyComponent={
            !loading && (
              <Text style={styles.noPosts}>No flood reports available</Text>
            )
          }
          // 加载中显示的内容
          ListFooterComponent={
            loading && (
              <View style={{ marginVertical: posts.length == 0 ? 200 : 30 }}>
                <Loading />
              </View>
            )
          }
          // 下拉刷新功能
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
      </View>
    </ScreenWrapper>
  );
};

export default ReportScreen;

// Existing styles remain the same
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 20,
    marginHorizontal: wp(4),
  },
  title: {
    color: theme.colors.text,
    fontSize: hp(3),
    fontWeight: theme.fonts.bold,
  },
  icons: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  notificationContainer: {
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: theme.colors.rose,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: "white",
    fontSize: hp(1.4),
    fontWeight: theme.fonts.bold,
  },
  
  // 列表相关样式
  listStyle: {
    paddingTop: 20,
    paddingHorizontal: wp(4),
  },
  noPosts: {
    fontSize: hp(2),
    textAlign: "center",
    color: theme.colors.text,
  },
  
  // 描述文本样式
  descriptionText: {
    fontSize: hp(1.75),
    color: theme.colors.dark,
    lineHeight: hp(2.3),
  },
});
