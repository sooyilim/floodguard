import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  RefreshControl,
} from "react-native";
import React, { useState, useEffect } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { MaterialIcons } from "@expo/vector-icons";
import { ReliefCenterService } from "../services/reliefCenterService";
import { useSelector } from "react-redux";
import * as Location from "expo-location";
import { db } from "../config/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  setDoc,
  doc,
  getDoc,
  onValue,
} from "firebase/firestore";
import { ref, set, get, onValue as onValueRT } from "firebase/database";
import { database } from "../config/firebase";
import { onSnapshot } from "firebase/firestore";

export default function ReliefCenter() {
  const { user } = useSelector((state) => state.user);
  const [location, setLocation] = useState(null);
  const [assignedCenter, setAssignedCenter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [isInfoExpanded, setIsInfoExpanded] = useState(false);
  const [nearbyReliefCenters, setNearbyReliefCenters] = useState([]);
  const evacuationStatusOptions = ["On the way", "Arrived", "Left"];
  const [evacuationStatuses, setEvacuationStatuses] = useState("On the way");

  useEffect(() => {
    assignUserToCenter();
  }, [user]);

  useEffect(() => {
    // 获取定位，不管用户是否登录
    const getLocation = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const currentLocation = await Location.getCurrentPositionAsync({});
        const coords = {
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        };
        setLocation(coords);
      }
    };
    getLocation();
  }, []);

  useEffect(() => {
    if (location) {
      loadNearbyReliefCenters();
    }
  }, [location]);

  useEffect(() => {
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const riskLevel = data.riskLevel || "Unknown";
        const riskScore = data.riskScore || 0;
        if (data.assignedCenter) {
          setAssignedCenter({
            ...data.assignedCenter,
            riskLevel,
            riskScore,
          });
        }
      }
    });

    return () => unsubscribe();
  }, [user]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await assignUserToCenter();
    await loadNearbyReliefCenters();
    setIsRefreshing(false);
  };

  // 获取所有 flood areas 从 Firebase Realtime Database
  async function getFloodAreas() {
    try {
      const floodAreas = [];
      const rootRef = ref(database, "floodsByLocation");
      const snapshot = await get(rootRef);
      if (snapshot.exists()) {
        const data = snapshot.val();
        for (const state in data) {
          for (const district in data[state]) {
            for (const locality in data[state][district]) {
              const area = data[state][district][locality];
              if (
                area.coordinate &&
                typeof area.coordinate.latitude === "number" &&
                typeof area.coordinate.longitude === "number" &&
                area.severity &&
                ["moderate", "high", "very high"].includes(area.severity)
              ) {
                floodAreas.push({
                  coordinate: area.coordinate,
                  severity: area.severity,
                  state,
                  district,
                  locality,
                });
              }
            }
          }
        }
      }
      return floodAreas;
    } catch (error) {
      console.error("Error fetching flood areas:", error);
      return [];
    }
  }

  // 获取用户当前定位并分配救援中心
  const assignUserToCenter = async () => {
    try {
      setLoading(true);
      console.log("🔍 开始分配救援中心流程");

      if (!user) {
        console.log("❌ 用户未登录");
        setAssignedCenter(null);
        setLoading(false);
        return;
      }

      // 首先检查用户是否已经有分配状态
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists() && userDoc.data().assignedCenter) {
        const existingAssignment = userDoc.data().assignedCenter;

        // 如果用户已经有分配且状态不是 "Pending"，则保持现有状态
        if (
          existingAssignment.status &&
          existingAssignment.status !== "Pending"
        ) {
          // 获取救援中心详细信息
          const centerResult = await ReliefCenterService.getReliefCenterById(
            existingAssignment.centerId
          );
          if (centerResult.success) {
            const center = centerResult.data;

            // 获取定位以计算距离
            const { status } =
              await Location.requestForegroundPermissionsAsync();
            if (status === "granted") {
              const currentLocation = await Location.getCurrentPositionAsync(
                {}
              );
              const coords = {
                latitude: currentLocation.coords.latitude,
                longitude: currentLocation.coords.longitude,
              };
              setLocation(coords);

              setAssignedCenter({
                ...center,
                distance: calculateDistance(
                  coords.latitude,
                  coords.longitude,
                  center.latitude,
                  center.longitude
                ).toFixed(2),
                status: existingAssignment.status,
                centerStatus: center.status,
                contact: center.contactNumber,
              });
            } else {
              setAssignedCenter({
                ...center,
                status: existingAssignment.status,
                contact: center.contactNumber,
              });
            }
          }
          setLoading(false);
          return;
        }
      }

      // 获取定位
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const currentLocation = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };
      setLocation(coords);

      // 获取 flood areas
      const floodAreas = await getFloodAreas();
      console.log("🌊 获取到的洪水区域数量:", floodAreas.length);

      let matchedFloodArea = null;
      for (const area of floodAreas) {
        const distance = calculateDistance(
          coords.latitude,
          coords.longitude,
          area.coordinate.latitude,
          area.coordinate.longitude
        );

        console.log(
          `🌊 检查洪水区域: ${area.state}-${area.district}-${
            area.locality
          }, 距离: ${distance.toFixed(2)}km, 严重程度: ${area.severity}`
        );
        if (
          distance <= 3 &&
          ["moderate", "high", "very high"].includes(area.severity)
        ) {
          matchedFloodArea = area;
          console.log("✅ 匹配到洪水区域:", matchedFloodArea);

          break;
        }
      }

      if (!matchedFloodArea) {
        console.log("❌ 没有匹配到洪水区域 - 可能原因:");
        console.log("   - 距离最近洪水区域超过3公里");
        console.log("   - 洪水严重程度不符合要求");
        console.log("   - 洪水数据不完整");
        setAssignedCenter(null);
        setLoading(false);
        return;
      }

      // 获取附近救援中心
      const centersResult = await ReliefCenterService.getNearbyReliefCenters(
        coords,
        20
      );
      const centers = centersResult.success ? centersResult.data : [];
      console.log("🏥 获取到的救援中心数量:", centers.length);

      if (centers.length === 0) {
        console.log("❌ 20公里内没有救援中心");
        setAssignedCenter(null);
        setLoading(false);
        return;
      }

      // 按距离排序
      centers.sort(
        (a, b) =>
          calculateDistance(
            coords.latitude,
            coords.longitude,
            a.latitude,
            a.longitude
          ) -
          calculateDistance(
            coords.latitude,
            coords.longitude,
            b.latitude,
            b.longitude
          )
      );

      // 调用新的分配逻辑
      await assignUserToCenterWithRiskPriority(user, coords, centers);
    } catch (error) {
      console.error("❌ 分配救援中心时出错:", error);
      setAssignedCenter(null);
    } finally {
      setLoading(false);
    }
  };

  // 基于风险优先级的分配逻辑
  const assignUserToCenterWithRiskPriority = async (user, coords, centers) => {
    try {
      console.log(`🎯 开始为用户分配救援中心: ${user.displayName || user.uid}`);

      // 获取用户当前风险分数
      const currentUserDoc = await getDoc(doc(db, "users", user.uid));
      const currentUserData = currentUserDoc.exists()
        ? currentUserDoc.data()
        : {};
      const currentUserRiskScore = currentUserData.riskScore || 0;

      console.log(`🔍 当前用户风险分数: ${currentUserRiskScore}`);

      let assigned = false;
      for (const center of centers) {
        const centerDistance = calculateDistance(
          coords.latitude,
          coords.longitude,
          center.latitude,
          center.longitude
        );

        console.log(`🏥 检查救援中心: ${center.name}`);
        console.log(`   距离: ${centerDistance.toFixed(2)}km`);
        console.log(`   容量: ${center.capacity}`);

        // 获取当前中心所有待处理的分配（包括当前用户如果已分配）
        const usersRef = collection(db, "users");
        const pendingQuery = query(
          usersRef,
          where("assignedCenter.centerId", "==", center.id),
          where("assignedCenter.status", "==", "Pending")
        );
        const pendingSnapshot = await getDocs(pendingQuery);

        // 获取已确认用户（OnTheWay/Arrived）- 这些占用固定位置
        const confirmedQuery = query(
          usersRef,
          where("assignedCenter.centerId", "==", center.id),
          where("assignedCenter.status", "in", ["OnTheWay", "Arrived"])
        );
        const confirmedSnapshot = await getDocs(confirmedQuery);
        const confirmedCount = confirmedSnapshot.size;

        console.log(`   已确认用户: ${confirmedCount}`);
        console.log(`   待处理用户: ${pendingSnapshot.size}`);

        // 计算可用的待处理位置
        const availablePendingSlots = center.capacity - confirmedCount;

        if (availablePendingSlots <= 0) {
          console.log(`   ❌ 中心已满（已确认用户占满容量）`);
          continue; // 跳到下一个中心
        }

        // 收集所有候选用户（现有待处理 + 当前用户）
        const candidates = [];

        // 添加现有待处理用户
        for (const doc of pendingSnapshot.docs) {
          const userData = doc.data();
          candidates.push({
            uid: doc.id,
            riskScore: userData.riskScore || 0,
            displayName: userData.displayName || doc.id,
            isCurrentUser: false,
            existingAssignment: userData.assignedCenter,
          });
        }

        // 添加当前用户（如果还未在此中心）
        const currentUserAlreadyPending = candidates.some(
          (c) => c.uid === user.uid
        );
        if (!currentUserAlreadyPending) {
          candidates.push({
            uid: user.uid,
            riskScore: currentUserRiskScore,
            displayName: user.displayName || user.uid,
            isCurrentUser: true,
            existingAssignment: null,
          });
        }

        // 按风险分数排序（高风险优先）
        candidates.sort((a, b) => b.riskScore - a.riskScore);

        console.log(`   候选用户排序:`);
        candidates.forEach((candidate, index) => {
          console.log(
            `     ${index + 1}. ${candidate.displayName} (风险分数: ${
              candidate.riskScore
            })`
          );
        });

        // 选择前N个用户（N = 可用待处理位置）
        const selectedUsers = candidates.slice(0, availablePendingSlots);
        const rejectedUsers = candidates.slice(availablePendingSlots);

        console.log(
          `   选中用户 (${selectedUsers.length}/${availablePendingSlots}):`
        );
        selectedUsers.forEach((user) => {
          console.log(
            `     ✅ ${user.displayName} (风险分数: ${user.riskScore})`
          );
        });

        if (rejectedUsers.length > 0) {
          console.log(`   被拒绝用户 (${rejectedUsers.length}):`);
          rejectedUsers.forEach((user) => {
            console.log(
              `     ❌ ${user.displayName} (风险分数: ${user.riskScore})`
            );
          });
        }

        // 检查当前用户是否被选中
        const currentUserSelected = selectedUsers.some(
          (u) => u.uid === user.uid
        );

        if (currentUserSelected) {
          // 当前用户被选中，执行分配更新

          // 首先移除所有被拒绝用户的分配
          for (const rejectedUser of rejectedUsers) {
            if (rejectedUser.existingAssignment) {
              console.log(
                `🔄 移除被拒绝用户的分配: ${rejectedUser.displayName}`
              );
              await setDoc(
                doc(db, "users", rejectedUser.uid),
                { assignedCenter: null },
                { merge: true }
              );

              // 尝试为被移除用户重新分配到其他中心
              const rejectedUserDoc = await getDoc(
                doc(db, "users", rejectedUser.uid)
              );
              if (rejectedUserDoc.exists()) {
                await reassignUserToNextBestCenter(
                  { uid: rejectedUser.uid, ...rejectedUserDoc.data() },
                  centers.filter((c) => c.id !== center.id), // 排除当前中心
                  coords
                );
              }
            }
          }

          // 分配当前用户（如果还未分配）
          if (!currentUserAlreadyPending) {
            await setDoc(
              doc(db, "users", user.uid),
              {
                assignedCenter: {
                  centerId: center.id,
                  centerName: center.name,
                  status: "Pending",
                  assignedAt: new Date().toISOString(),
                },
              },
              { merge: true }
            );
          }

          console.log(`✅ 成功分配到救援中心: ${center.name}`);

          // 获取完整的中心信息
          const centerResult = await ReliefCenterService.getReliefCenterById(
            center.id
          );
          if (centerResult.success) {
            const fullCenter = centerResult.data;
            setAssignedCenter({
              ...fullCenter,
              distance: centerDistance.toFixed(2),
              status: "Pending",
              contact: fullCenter.contactNumber,
            });
          }

          assigned = true;
          break;
        } else {
          console.log(`   ❌ 当前用户风险分数不够高，无法分配到此中心`);
          // 继续检查下一个中心
        }
      }

      if (!assigned) {
        console.log(`❌ 无法为用户分配到任何救援中心`);
        setAssignedCenter(null);
      }
    } catch (error) {
      console.error("分配救援中心时出错:", error);
      setAssignedCenter(null);
    }
  };

  // 获取附近20km所有救援中心
  const loadNearbyReliefCenters = async () => {
    if (!location) return;
    try {
      const nearbyResult = await ReliefCenterService.getNearbyReliefCenters(
        location,
        20
      );
      if (nearbyResult.success) {
        setNearbyReliefCenters(
          nearbyResult.data.map((center) => ({
            ...center,
            distance: calculateDistance(
              location.latitude,
              location.longitude,
              center.latitude,
              center.longitude
            ).toFixed(2),
          }))
        );
      }
    } catch (error) {
      setNearbyReliefCenters([]);
    }
  };

  // 辅助函数：为用户重新分配到下一个最佳中心
  const reassignUserToNextBestCenter = async (
    user,
    availableCenters,
    coords
  ) => {
    console.log(`🔄 尝试为用户重新分配: ${user.displayName || user.uid}`);

    // 按距离排序可用中心
    const sortedCenters = availableCenters
      .map((center) => ({
        ...center,
        distance: calculateDistance(
          coords.latitude,
          coords.longitude,
          center.latitude,
          center.longitude
        ),
      }))
      .sort((a, b) => a.distance - b.distance);

    // 递归调用分配逻辑
    await assignUserToCenterWithRiskPriority(user, coords, sortedCenters);
  };

  // 距离计算函数
  function calculateDistance(lat1, lon1, lat2, lon2) {
    const toRad = (value) => (value * Math.PI) / 180;
    const R = 6371; // km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  const handleGetDirections = async (latitude, longitude, centerName = "") => {
    // 使用经纬度坐标构建 Apple Maps URL
    const url = `https://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=d`;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Navigation Error", "Maps application is not available");
      }
    } catch (error) {
      Alert.alert("Error", "Could not open navigation");
    }
  };

  // Assigned Center 简单展示
  const renderAssignedCenter = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Assigning relief center...</Text>
        </View>
      );
    }
    if (!assignedCenter) {
      return (
        <View style={styles.nearestCenterCard}>
          <Text style={styles.centerName}>No assigned relief center</Text>
          <Text style={styles.detailText}>
            {!user
              ? "Please log in to be assigned a relief center if you are within a flood zone."
              : location && !assignedCenter
              ? "You are currently in a safe area and do not need to be assigned to a relief center."
              : "You are not within a moderate or critical flood area, or all centers are full."}
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.nearestCenterCard}>
        <Text style={styles.centerName}>{assignedCenter.name}</Text>
        {/* <Text style={styles.detailText}>
          Location: {assignedCenter.latitude}, {assignedCenter.longitude}
        </Text> */}
        <Text style={styles.detailText}>
          Status: {assignedCenter.centerStatus}
        </Text>
        <Text style={styles.detailText}>
          Capacity: {assignedCenter.occupied}/{assignedCenter.capacity}
        </Text>
        <Text style={styles.detailText}>Contact: {assignedCenter.contact}</Text>
        <Text style={styles.detailText}>
          Distance: {assignedCenter.distance} km
        </Text>

        {/* Action Buttons Row */}
        <View style={styles.actionButtonsRow}>
          {/* Call Button */}
          <TouchableOpacity
            style={styles.callButton}
            onPress={() => {
              const phoneNumber =
                assignedCenter.contact ||
                assignedCenter.phone ||
                assignedCenter.contactNumber;
              if (phoneNumber) {
                const url = `tel:${phoneNumber.replace(/[^0-9+]/g, "")}`;
                Linking.canOpenURL(url).then((supported) => {
                  if (supported) {
                    Linking.openURL(url);
                  } else {
                    Alert.alert("Phone calls are not supported on this device");
                  }
                });
              } else {
                Alert.alert("Phone number not available");
              }
            }}
          >
            <MaterialCommunityIcons name="phone" size={20} color="#fff" />
          </TouchableOpacity>
          {/* Directions Button */}
          <TouchableOpacity
            style={styles.directionsButton}
            onPress={() =>
              handleGetDirections(
                assignedCenter.latitude,
                assignedCenter.longitude,
                assignedCenter.name
              )
            }
          >
            <MaterialCommunityIcons name="navigation" size={16} color="white" />
            <Text style={styles.directionsText}>Get Directions</Text>
          </TouchableOpacity>
        </View>

        {/* 状态选择按钮组 */}
        {/* <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          {evacuationStatusOptions.map((status) => (
            <TouchableOpacity
              key={status}
              style={{
                padding: 8,
                backgroundColor:
                  evacuationStatuses === status ? "#6366f1" : "#e5e7eb",
                borderRadius: 6,
              }}
              onPress={() => handleStatusChange(status)}
            >
              <Text
                style={{
                  color: evacuationStatuses === status ? "white" : "#374151",
                }}
              >
                {status}
              </Text>
            </TouchableOpacity>
          ))}
        </View> */}

        {assignedCenter?.status === "Arrived" ? (
          <View style={{ marginTop: 12 }}>
            <Text
              style={{
                color: "#10b981",
                fontWeight: "600",
                fontSize: 16,
                textAlign: "center",
              }}
            >
              Arrived
            </Text>
            {assignedCenter?.arrivedAt && (
              <Text style={{ color: "#6b7280", fontSize: 14, marginTop: 4 }}>
                Arrived At:{" "}
                {new Date(assignedCenter.arrivedAt).toLocaleString()}
              </Text>
            )}
          </View>
        ) : (
          <TouchableOpacity
            disabled={assignedCenter?.status !== "Pending"}
            style={{
              padding: 10,
              backgroundColor:
                assignedCenter?.status === "Pending" ? "#6366f1" : "#d1d5db",
              borderRadius: 8,
              marginTop: 12,
            }}
            onPress={() => {
              Alert.alert(
                "Confirm Action",
                "Are you sure you want to notify the center that you are on the way? You cannot change this status after confirming.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Confirm",
                    style: "destructive",
                    onPress: async () => {
                      try {
                        await setDoc(
                          doc(db, "users", user.uid),
                          {
                            assignedCenter: {
                              centerId:
                                assignedCenter.centerId || assignedCenter.id,
                              centerName:
                                assignedCenter.centerName ||
                                assignedCenter.name,
                              status: "OnTheWay",
                              assignedAt:
                                assignedCenter.assignedAt ||
                                new Date().toISOString(),
                            },
                          },
                          { merge: true }
                        );
                        setAssignedCenter({
                          ...assignedCenter,
                          status: "OnTheWay",
                        });
                        Alert.alert(
                          "Status Updated",
                          "You are now on the way to the relief center. The center has been notified."
                        );
                      } catch (error) {
                        Alert.alert("Error", "Failed to update status.");
                      }
                    },
                  },
                ]
              );
            }}
          >
            <Text
              style={{
                color: "white",
                fontWeight: "600",
                fontSize: 16,
                textAlign: "center",
              }}
            >
              {assignedCenter?.status === "Pending"
                ? "I'm On The Way"
                : "On The Way"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // 状态变更处理
  const handleStatusChange = async (newStatus) => {
    try {
      // 1. 更新 Firestore users 集合
      await setDoc(
        doc(db, "users", user.uid),
        {
          evacuationStatuses: newStatus,
          assignedCenter: {
            ...assignedCenter, // 保持完整的对象结构
            status: newStatus, // 只更新状态        },
          },
        },
        { merge: true }
      );

      // 2. 更新 Realtime Database reliefCenters 节点
      const residentRef = ref(
        database,
        `reliefCenters/${assignedCenter.centerId}/assignedResidents/${user.uid}`
      );
      await set(residentRef, {
        username: user.username,
        status: newStatus,
        assignedAt: new Date().toISOString(),
      });

      // 3. 可选：本地状态更新
      setEvacuationStatuses(newStatus);
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
      }
    >
      {/* General Evacuation Guidelines */}
      <TouchableOpacity
        style={styles.infoCard}
        onPress={() => setShowGuidelines(!showGuidelines)}
      >
        <View style={styles.infoHeader}>
          <MaterialCommunityIcons
            name="alert-octagon"
            size={24}
            color="#6366f1"
          />
          <Text style={styles.infoTitle}>General Evacuation Guidelines</Text>
          <MaterialCommunityIcons
            name={showGuidelines ? "chevron-up" : "chevron-down"}
            size={24}
            color="#6366f1"
            style={styles.infoIcon}
          />
        </View>
        {showGuidelines && (
          <View style={styles.infoContent}>
            <Text style={styles.infoText}>
              • Stay calm and follow official instructions{"\n"}• Avoid
              Elevators{"\n"}• Move to higher ground if instructed{"\n"}• Do not
              drive through flooded areas{"\n"}• Keep monitoring official
              announcements{"\n"}• Assit anyone who needs help evacuating
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Why Assigned Centers */}
      <TouchableOpacity
        style={styles.infoCard}
        onPress={() => setIsInfoExpanded(!isInfoExpanded)}
      >
        <View style={styles.infoHeader}>
          <MaterialIcons name="info" size={24} color="#6366f1" />
          <Text style={styles.infoTitle}>Why Assigned Centers?</Text>
          <MaterialCommunityIcons
            name={isInfoExpanded ? "chevron-up" : "chevron-down"}
            size={24}
            color="#6366f1"
            style={styles.infoIcon}
          />
        </View>

        {isInfoExpanded && (
          <View style={styles.infoContent}>
            <Text style={[styles.infoText, { marginBottom: 3 }]}>
              • Prevents Overcrowding{"\n"}• Reduce Panic and Chaos{"\n"}•
              Ensures Sufficient Capacity{"\n"}• Faster and More Efficient
              Evacuations{"\n"}• Better Resource Management{"\n"}• Special Needs
              Consideration{"\n"}• Better Coordination with Emergency Services
              {"\n"}
            </Text>
            <Text style={styles.infoText}>
              Relief centers are assigned based on multiple factors:
            </Text>
            <View style={styles.factorsList}>
              <View style={styles.factorItem}>
                <MaterialCommunityIcons
                  name="account-circle"
                  size={20}
                  color="#6366f1"
                />
                <Text style={styles.factorText}>Your Prority Score</Text>
              </View>
              <View style={styles.factorItem}>
                <MaterialCommunityIcons
                  name="home-flood"
                  size={20}
                  color="#6366f1"
                />
                <Text style={styles.factorText}>
                  Flood Severity Score in your area
                </Text>
              </View>
              <View style={styles.factorItem}>
                <MaterialCommunityIcons
                  name="map-marker-radius"
                  size={20}
                  color="#6366f1"
                />
                <Text style={styles.factorText}>Distance & accessibility</Text>
              </View>
            </View>
          </View>
        )}
      </TouchableOpacity>

      {/* Assigned Center 简单展示 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>My Assigned Center</Text>
        {renderAssignedCenter()}
      </View>

      {/* Nearby Relief Centers (within 20km) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nearby Relief Centers</Text>
        {nearbyReliefCenters.length === 0 ? (
          <Text style={{ color: "#6b7280", marginTop: 2 }}>
            {" "}
            No relief centers found nearby.
          </Text>
        ) : (
          nearbyReliefCenters.map((center, idx) => (
            <View key={idx} style={styles.nearestCenterCard}>
              <Text style={styles.centerName}>{center.name}</Text>
              {/* <Text style={styles.detailText}>
                Location:{" "}
                {center.latitude &&
                center.longitude &&
                typeof center.latitude === "number" &&
                typeof center.longitude === "number"
                  ? `${center.latitude.toFixed(1)}, ${center.longitude.toFixed(
                      1
                    )}`
                  : "Location not available"}
              </Text> */}
              <Text style={styles.detailText}>Status: {center.status}</Text>
              <Text style={styles.detailText}>
                Capacity: {center.occupied}/{center.capacity}
              </Text>
              <Text style={styles.detailText}>Contact: {center.contact}</Text>
              <Text style={styles.detailText}>
                Distance: {center.distance} km
              </Text>

              <View style={styles.actionButtonsRow}>
                {/* Call Button */}
                <TouchableOpacity
                  style={styles.callButton}
                  onPress={() => {
                    const phoneNumber =
                      center.contact || center.phone || center.contactNumber;
                    if (phoneNumber) {
                      const url = `tel:${phoneNumber.replace(/[^0-9+]/g, "")}`;
                      Linking.canOpenURL(url).then((supported) => {
                        if (supported) {
                          Linking.openURL(url);
                        } else {
                          Alert.alert(
                            "Phone calls are not supported on this device"
                          );
                        }
                      });
                    } else {
                      Alert.alert("Phone number not available");
                    }
                  }}
                >
                  <MaterialCommunityIcons name="phone" size={20} color="#fff" />
                </TouchableOpacity>

                {center.latitude && center.longitude && (
                  <TouchableOpacity
                    style={styles.directionsButton}
                    onPress={() =>
                      handleGetDirections(
                        center.latitude,
                        center.longitude,
                        center.name
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name="navigation"
                      size={16}
                      color="white"
                    />
                    <Text style={styles.directionsText}>Get Directions</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  infoText: {
    fontSize: 14,
    color: "#4b5563",
    marginBottom: 12,
  },
  factorsList: {
    gap: 8,
  },
  factorItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  factorText: {
    fontSize: 14,
    color: "#4b5563",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  centerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: "white",
    fontSize: 12,
    fontWeight: "500",
  },
  cardDetails: {
    gap: 8,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailText: {
    marginTop: 5,
    fontSize: 14,
    color: "#4b5563",
  },
  updateTime: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 12,
    fontStyle: "italic",
  },
  nearestCenterCard: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  distanceText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  directionsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3b82f6",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
  },
  directionsText: {
    color: "white",
    fontWeight: "500",
    fontSize: 14,
  },
  loadingContainer: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#6b7280",
    fontWeight: "500",
  },
  infoIcon: {
    marginLeft: "auto",
  },
  infoContent: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 12,
  },
  actionButtonsRow: {
    flexDirection: "row",
    marginTop: 8,
    gap: 8,
  },
  callButton: {
    backgroundColor: "#10b981",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 40,
  },
});
