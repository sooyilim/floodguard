import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from "react-native";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import ScreenWrapper from "../components/ScreenWrapper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { auth, db, database } from "../config/firebase";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  getDocs,
} from "firebase/firestore";
import { ref, set, get, update } from "firebase/database";

export default function ReliefCenterHome() {
  const [centerData, setCenterData] = useState(null);
  const [assignedResidents, setAssignedResidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    currentOccupancy: 0,
    totalCapacity: 0,
    pending: 0,
    onTheWay: 0,
    arrived: 0,
  });
  useEffect(() => {
    if (!centerData) return;
    updateStatsAndRealtimeDB(assignedResidents, auth.currentUser.uid);
  }, [centerData, assignedResidents]);

  useEffect(() => {
    let unsubscribe = null;
    const fetchCenterData = async () => {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }

      if (!auth.currentUser) {
        console.log("用户未登录，清理状态");
        setAssignedResidents([]);
        setCenterData(null);
        setLoading(false);
        return;
      }
      try {
        const docRef = doc(db, "users", auth.currentUser.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const ctrData = docSnap.data();
          if (ctrData.role === "Relief Center") {
            setCenterData(ctrData);
            await setupReliefCenterInRealtimeDB(ctrData);

            // 监听分配的居民
            const usersRef = collection(db, "users");
            const q = query(
              usersRef,
              where("role", "==", "Resident"),
              where("assignedCenter.centerId", "==", auth.currentUser.uid)
            );
            unsubscribe = onSnapshot(
              q,
              (snapshot) => {
                console.log("📊 查询结果数量:", snapshot.size);
                const residents = [];
                snapshot.forEach((doc) => {
                  residents.push({ id: doc.id, ...doc.data() });
                });
                setAssignedResidents(residents);
                updateStatsAndRealtimeDB(residents, auth.currentUser.uid);
              },
              (error) => {
                console.error("onSnapshot: ", error);
                if (error.code === "permission-denied" && !auth.currentUser) {
                  console.log("User Logout, ignore permission error");
                  return;
                }
                Alert.alert("Error", "Snapshot Failed");
              }
            );
          }
        }
      } catch (error) {
        console.error("Failed to get Relief Center Information: ", error);
      }
      setLoading(false);
    };

    fetchCenterData();

    return () => {
      if (unsubscribe) {
        console.log("Clear Firestore 监听器");
        unsubscribe();
      }
    };
  }, []);

  // 在 Realtime Database 中设置救援中心信息
  const setupReliefCenterInRealtimeDB = async (ctrData) => {
    try {
      const centerRef = ref(database, `reliefCenters/${auth.currentUser.uid}`);
      await set(centerRef, {
        id: auth.currentUser.uid,
        name: ctrData.centerName || "Relief Center",
        capacity: ctrData.capacity || 0,
        status: ctrData.status || "Active",
        contactNumber: ctrData.phone || "",
        latitude: ctrData.latitude || 0,
        longitude: ctrData.longitude || 0,
        occupied: 0,
        lastStatusUpdate: new Date().toISOString(),
        state: ctrData.state || "",
        district: ctrData.district || "",
        locality: ctrData.district || "",
      });
    } catch (error) {
      console.error("设置救援中心信息到 Realtime DB 失败:", error);
    }
  };

  // 实时监听分配的居民
  const loadAssignedResidents = async (centerId) => {
    try {
      console.log("🔍 开始监听分配的居民，centerId:", centerId);
      console.log("🔍 当前用户:", auth.currentUser?.uid);
      console.log("🔍 当前用户角色:", auth.currentUser?.email);

      const usersRef = collection(db, "users");
      console.log("🔍 usersRef 创建成功");

      const q = query(
        usersRef,
        where("role", "==", "Resident"),
        where("assignedCenter.centerId", "==", centerId)
      );
      console.log("🔍 查询对象创建成功");

      // 添加调试：先用 getDocs 测试一次
      console.log("🧪 测试：先用 getDocs 查询一次");
      try {
        const testSnapshot = await getDocs(q);
        console.log("🧪 getDocs 测试结果数量:", testSnapshot.size);
        testSnapshot.forEach((doc) => {
          console.log("🧪 getDocs 测试数据:", doc.data());
        });
      } catch (testError) {
        console.error("🧪 getDocs 测试失败:", testError);
      }

      // 使用实时监听器
      console.log("🔍 开始设置 onSnapshot 监听器");
      const unsubscribe = onSnapshot(
        q,
        async (snapshot) => {
          console.log(
            "✅ onSnapshot 成功回调被触发 - 时间:",
            new Date().toISOString()
          );
          console.log("📊 查询结果数量:", snapshot.size);
          console.log("📊 snapshot.empty:", snapshot.empty);
          console.log("📊 snapshot.metadata:", snapshot.metadata);

          const residents = [];
          snapshot.forEach((doc) => {
            const residentData = { id: doc.id, ...doc.data() };
            console.log("👤 resident:", residentData);
            residents.push(residentData);
          });

          console.log("📊 处理后的 residents 数组长度:", residents.length);
          setAssignedResidents(residents);
          // await updateStatsAndRealtimeDB(residents, centerId);
        },
        (error) => {
          console.error(
            "❌ onSnapshot 监听器错误 - 时间:",
            new Date().toISOString()
          );
          console.error("❌ 错误对象:", error);
          console.error("❌ 错误代码:", error.code);
          console.error("❌ 错误消息:", error.message);
          if (error.code === "permission-denied") {
            console.error("❌ 权限被拒绝，请检查 Firestore 安全规则");
            Alert.alert("权限错误", "无法访问居民数据，请检查权限设置");
          }
        }
      );

      console.log(
        "🔍 onSnapshot 监听器设置完成 - 时间:",
        new Date().toISOString()
      );

      // 添加超时检测
      setTimeout(() => {
        console.log("⏰ 5秒超时检查 - onSnapshot 是否已触发回调");
      }, 5000);

      return unsubscribe;
    } catch (error) {
      console.error("❌ 设置监听器时出错:", error);
      Alert.alert("错误", "设置数据监听失败");
    }
  };

  // 更新统计数据和 Realtime Database
  const updateStatsAndRealtimeDB = async (residents, centerId) => {
    try {
      // 计算各状态的用户数量
      const pending = residents.filter(
        (r) => r.assignedCenter.status === "Pending"
      ).length;
      const onTheWay = residents.filter(
        (r) => r.assignedCenter.status === "OnTheWay"
      ).length;
      const arrived = residents.filter(
        (r) => r.assignedCenter.status === "Arrived"
      ).length;
      const totalOccupied = pending + onTheWay + arrived;

      // 获取救援中心容量
      let totalCapacity = centerData?.capacity;

      // 更新本地状态
      setStats({
        currentOccupancy: totalOccupied,
        totalCapacity: totalCapacity,
        pending: pending,
        onTheWay: onTheWay,
        arrived: arrived,
      });

      if (!centerId) {
        console.error(
          "❌ centerId is undefined, aborting update to Realtime DB"
        );
        return;
      }

      // 修复：使用 totalOccupied 而不是未定义的 occupied
      const safeOccupied =
        typeof totalOccupied === "number" && !isNaN(totalOccupied)
          ? totalOccupied
          : 0;
      const safePending =
        typeof pending === "number" && !isNaN(pending) ? pending : 0;
      const safeOnTheWay =
        typeof onTheWay === "number" && !isNaN(onTheWay) ? onTheWay : 0;
      const safeArrived =
        typeof arrived === "number" && !isNaN(arrived) ? arrived : 0;

      console.log(
        `🔧 调试信息 - centerId: ${centerId}, totalOccupied: ${totalOccupied}`
      );

      const centerRef = ref(database, `reliefCenters/${centerId}`);
      await update(centerRef, {
        occupied: safeOccupied,
        pending: safePending,
        onTheWay: safeOnTheWay,
        arrived: safeArrived,
        lastUpdated: new Date().toISOString(),
      });

      console.log(
        `📈 更新 Realtime DB - Capacity: ${totalOccupied}, Pending: ${pending}, OnTheWay: ${onTheWay}, Arrived: ${arrived}`
      );
    } catch (error) {
      console.error("更新统计数据和 Realtime DB 失败:", error);
    }
  };
  // 标记居民已到达
  const handleMarkArrived = async (resident) => {
    try {
      Alert.alert(
        "Confirm Arrival",
        `Confirm ${resident.username} has arrived at the relief center?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Confirm",
            style: "default",
            onPress: async () => {
              await setDoc(
                doc(db, "users", resident.id),
                {
                  assignedCenter: {
                    ...resident.assignedCenter,
                    status: "Arrived",
                    arrivedAt: new Date().toISOString(),
                  },
                },
                { merge: true }
              );
              Alert.alert("Success", "Resident status updated to Arrived");
            },
          },
        ]
      );
    } catch (error) {
      console.error("Failed to mark resident as arrived:", error);
      Alert.alert("Error", "Failed to update status");
    }
  };

  // 刷新数据
  const onRefresh = async () => {
    setRefreshing(true);
    // 重新获取救援中心数据
    if (auth.currentUser) {
      const docRef = doc(db, "users", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setCenterData(docSnap.data());
      }
    }
    setRefreshing(false);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return "#f59e0b";
      case "OnTheWay":
        return "#3b82f6";
      case "Arrived":
        return "#10b981";
      default:
        return "#6b7280";
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "Pending":
        return "Pending";
      case "OnTheWay":
        return "On The Way";
      case "Arrived":
        return "Arrived";
      default:
        return status;
    }
  };

  const StatCard = ({ title, value, icon, color = theme.colors.primary }) => (
    <View style={styles.statCard}>
      <MaterialCommunityIcons name={icon} size={24} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  );

  const ResidentCard = ({ resident }) => (
    <View style={styles.residentCard}>
      <View style={styles.residentHeader}>
        <View style={styles.residentInfo}>
          <Text style={styles.residentName}>{resident.username}</Text>
          <Text style={styles.residentEmail}>Email: {resident.email}</Text>
          {resident.phone && (
            <Text style={styles.residentPhone}>Phone: {resident.phone}</Text>
          )}
          {resident.riskLevel && (
            <Text style={styles.residentPriority}>
              Risk Level: {resident.priorityLevel}
            </Text>
          )}
          {resident.priorityLevel && (
            <Text style={styles.residentPriority}>
              Priority Level: {resident.priorityLevel}
            </Text>
          )}
        </View>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: getStatusColor(resident.assignedCenter?.status),
            },
          ]}
        >
          <Text style={styles.statusText}>
            {getStatusText(resident.assignedCenter?.status)}
          </Text>
        </View>
      </View>

      <View style={styles.residentActions}>
        <Text style={styles.assignedTime}>
          Assigned At:{" "}
          {new Date(resident.assignedCenter?.assignedAt).toLocaleString(
            "zh-CN"
          )}
        </Text>

        {resident.assignedCenter?.status === "OnTheWay" && (
          <TouchableOpacity
            style={styles.arrivedButton}
            onPress={() => handleMarkArrived(resident)}
          >
            <MaterialCommunityIcons
              name="check-circle"
              size={20}
              color="white"
            />
            <Text style={styles.arrivedButtonText}>Mark as Arrived</Text>
          </TouchableOpacity>
        )}

        {resident.assignedCenter?.status === "Arrived" &&
          resident.assignedCenter?.arrivedAt && (
            <Text style={styles.arrivedTime}>
              Arrived At:{" "}
              {new Date(resident.assignedCenter?.arrivedAt).toLocaleString(
                "zh-CN"
              )}
            </Text>
          )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <ScreenWrapper>
        <View style={styles.loadingContainer}>
          <Text>Loading...</Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    // <ScreenWrapper>
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        {/* <Text style={styles.welcomeText}>
            Welcome, {centerData?.username}
          </Text> */}
        <Text style={styles.welcomeText}>{centerData?.centerName}</Text>
        <Text style={styles.centerStatus}>Status: {centerData?.status}</Text>
      </View>

      <View style={styles.statsContainer}>
        <StatCard
          title="Capacity"
          value={`${stats.currentOccupancy}/${stats.totalCapacity}`}
          icon="account-group"
          color="#10b981"
        />
        <StatCard
          title="Pending"
          value={stats.pending}
          icon="clock-outline"
          color="#f59e0b"
        />
        <StatCard
          title="On The Way"
          value={stats.onTheWay}
          icon="car"
          color="#3b82f6"
        />
        <StatCard
          title="Arrived"
          value={stats.arrived}
          icon="check-circle"
          color="#10b981"
        />
      </View>

      <View style={styles.residentsSection}>
        <Text style={styles.sectionTitle}>
          Assigned Residents‘ Status ({assignedResidents.length})
        </Text>

        {assignedResidents.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="account-off"
              size={48}
              color="#9ca3af"
            />
            <Text style={styles.emptyText}>No assigned residents</Text>
            <Text style={styles.emptySubText}>
              Assigned residents will appear here when they are allocated to
              this relief center.
            </Text>
          </View>
        ) : (
          assignedResidents.map((resident) => (
            <ResidentCard key={resident.id} resident={resident} />
          ))
        )}
      </View>
    </ScrollView>
    // </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    padding: wp(5),
    // backgroundColor: theme.colors.primary,
  },
  welcomeText: {
    fontSize: hp(2.5),
    fontWeight: "bold",
    color: theme.colors.black,
  },
  centerName: {
    fontSize: hp(1.8),
    color: theme.colors.white,
    opacity: 0.9,
    marginTop: 4,
  },
  centerStatus: {
    fontSize: hp(2),
    color: theme.colors.black,
    opacity: 0.8,
    marginTop: 2,
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: wp(4),
    gap: wp(2),
    marginTop: -15,
  },
  statCard: {
    flex: 1,
    minWidth: wp(20),
    backgroundColor: theme.colors.white,
    padding: wp(3),
    borderRadius: 12,
    alignItems: "center",
    shadowColor: theme.colors.gray,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: hp(2),
    fontWeight: "bold",
    color: theme.colors.text,
    marginTop: hp(0.5),
  },
  statTitle: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    marginTop: hp(0.3),
    textAlign: "center",
  },
  residentsSection: {
    padding: wp(4),
  },
  sectionTitle: {
    fontSize: hp(2),
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: hp(2),
  },
  residentCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  residentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  residentInfo: {
    flex: 1,
  },
  residentName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  residentEmail: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 2,
  },
  residentPhone: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 2,
  },
  residentPriority: {
    fontSize: 14,
    // color: "#dc2626",
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  residentActions: {
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 12,
  },
  assignedTime: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 8,
  },
  arrivedTime: {
    fontSize: 12,
    color: "#10b981",
    fontWeight: "500",
  },
  arrivedButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10b981",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: "flex-start",
    gap: 6,
  },
  arrivedButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: "#9ca3af",
    marginTop: 12,
    textAlign: "center",
  },
  emptySubText: {
    fontSize: 14,
    color: "#d1d5db",
    marginTop: 8,
    textAlign: "center",
  },
});
