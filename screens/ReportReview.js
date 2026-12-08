import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  StyleSheet,
  Linking,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ref, update, get } from "firebase/database";
import { database, auth } from "../config/firebase";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import ScreenWrapper from "../components/ScreenWrapper";
import Avatar from "../components/Avatar";
import moment from "moment";
import { updateFloodLocationStats } from "../services/locationService";
import { 
  calculateIndividualReportSeverity,
  updateBothSeveritiesInDatabase,
  updateLocalitySeverityInDatabase
} from "../services/floodSeverityService";


//in AdminDashboard.js
//<TouchableOpacity
// style={styles.reportCard}
// onPress={() => {
//   navigation.navigate("ReportReview", 
//     { report: item });
        // }}
const ReportReview = ({ navigation, route }) => {
  // ========================================
  // 📊 STATE MANAGEMENT - 状态管理
  // ========================================
  
  const { report } = route.params;  // floodReports
  const [loading, setLoading] = useState(false); 
  const [reportData, setReportData] = useState(report); // 当前报告数据

  // ========================================
  // 🔄 LIFECYCLE EFFECTS 
  // ========================================
  
  useEffect(() => {
    fetchLatestReportData();
  }, []);

  // ========================================
  // 📡 DATA FETCHING - 数据获取
  // ========================================  
  /**
   * 获取最新报告数据
   * 功能：从Firebase获取报告的最新状态，确保数据同步
   */
  const fetchLatestReportData = async () => {
    try {
      const reportRef = ref(database, `floodReports/${report.id}`);
      const snapshot = await get(reportRef);
      
      if (snapshot.exists()) {
        const latestData = { id: report.id, ...snapshot.val() };
        setReportData(latestData);
        console.log("✅ 报告数据已更新");
      } else {
        console.warn("⚠️ 报告不存在");
      }
    } catch (error) {
      console.error("Error fetching latest report data:", error);
    }
  };

  // ========================================
  // 🎯 CORE BUSINESS LOGIC - 核心业务逻辑
  // ========================================

  const handleApprove = async () => {
    Alert.alert(
      "Approve Report",
      "Are you sure you want to approve this flood report?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve",
          style: "default",
          onPress: async () => {
            setLoading(true);
            try {
              console.log("🔄 Starting approval process for:", report.id);

              // 1️⃣ 获取当前报告状态
              const reportRef = ref(database, `floodReports/${report.id}`);
              const snapshot = await get(reportRef);
              const currentData = snapshot.val();

              if (!currentData) {
                Alert.alert("Error", "Report not found");
                return;
              }

              // 2️⃣ 检测之前的状态（用于位置统计更新）
              let previousStatus = "pending"; // 默认新报告状态

              console.log("🔍 检测之前状态...");
              console.log("   当前status字段:", currentData.status);
              console.log("   当前approved字段:", currentData.approved);

              // 优先检查status字段
              if (currentData.status === "rejected") {
                previousStatus = "rejected";
                console.log("🔍 状态: 被拒绝 (通过status字段检测)");
              } else if (
                currentData.status === "active" ||
                currentData.status === "approved"
              ) {
                previousStatus = "approved";
                console.log("🔍 状态: 已批准 (通过status字段检测)");
              } else if (currentData.status === "pending") {
                previousStatus = "pending";
                console.log("🔍 状态: 待审核 (通过status字段检测)");
              }
              // 备用：检查approved字段
              else if (currentData.approved === true) {
                previousStatus = "approved";
                console.log("🔍 状态: 已批准 (通过approved字段检测)");
              } else if (currentData.approved === false && !currentData.status) {
                previousStatus = "rejected";
                console.log("🔍 状态: 被拒绝 (通过approved字段检测)");
              } else {
                previousStatus = "pending";
                console.log("🔍 状态: 默认为待审核 (新报告)");
              }

              console.log("📋 最终确定的之前状态:", previousStatus);

              // 3️⃣ 更新Firebase中的报告状态
              await update(reportRef, {
                approved: true,
                status: "active",
                approvedAt: new Date().toISOString(),
                approvedBy: auth.currentUser?.uid,
                updatedAt: new Date().toISOString(), // 确保更新时间
              });

              console.log("✅ Firebase报告状态已更新");

              // 先更新位置统计数据
              if (reportData.location?.state && reportData.location?.district && reportData.location?.locality) {
                console.log("📍 更新位置统计数据...");
                
                const locationResult = await updateFloodLocationStats(
                  reportData.location.state,
                  reportData.location.district,
                  reportData.location.locality,
                  { increment: 0, status: "approved" }, 
                  null,
                  previousStatus,
                  // 🆕 传递坐标信息
                  {
                    latitude: reportData.location.latitude,
                    longitude: reportData.location.longitude
                  }
                );

                if (locationResult.success) {
                  console.log("✅ Location stats updated successfully");
                } else {
                  console.error("❌ Location stats update failed:", locationResult.error);
                }
              } else {
                console.error("❌ Missing location data for stats update");
              }

              // 然后更新严重程度（使用更新后的统计数据）
              console.log("🎯 更新严重程度...");
              if (reportData.location?.state && reportData.location?.district && reportData.location?.locality) {
                const severityResult = await updateBothSeveritiesInDatabase(
                  report.id,
                  reportData, // { waterLevel, coverageArea, ... }
                  reportData.location.state,
                  reportData.location.district,
                  reportData.location.locality
                );

                if (severityResult.success) {
                  console.log("✅ 严重程度更新成功");
                  console.log(`   报告严重程度: ${severityResult.individual.severity.level}`);
                  console.log(`   地区严重程度: ${severityResult.locality.severity.level}`);
                } else {
                  console.warn("⚠️ 严重程度更新失败:", severityResult.error);
                }
              }
              

              // 5️⃣ 显示成功消息并返回
              Alert.alert("Success", "Report approved successfully!");
              navigation.goBack();
            } catch (error) {
              console.error("❌ Error approving report:", error);
              Alert.alert("Error", "Failed to approve report");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  
  const handleReject = async () => {
    Alert.alert(
      "Reject Report",
      "Are you sure you want to reject this flood report? The user will be notified.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reject",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              console.log("🔄 Starting rejection process for:", report.id);

              // 1️⃣ 获取当前报告状态
              const reportRef = ref(database, `floodReports/${report.id}`);
              const snapshot = await get(reportRef);
              const currentData = snapshot.val();

              if (!currentData) {
                Alert.alert("Error", "Report not found");
                return;
              }

              // 2️⃣ 检测之前的状态
              let previousStatus = "pending";
              if (
                currentData.approved === true ||
                currentData.status === "approved" ||
                currentData.status === "active"
              ) {
                previousStatus = "approved";
              }

              console.log("📋 Previous status:", previousStatus);

              // 3️⃣ 更新Firebase中的报告状态
              await update(reportRef, { //floodReports
                approved: false,
                status: "rejected",
                rejectedAt: new Date().toISOString(),
                rejectedBy: auth.currentUser?.uid,
                // updatedAt: new Date().toISOString(),
              });

              console.log("✅ Firebase报告状态已更新");

              // 4️⃣ 更新地区严重程度（仅当之前状态为已批准时）
              if (previousStatus === "approved" && reportData.location?.state && reportData.location?.district && reportData.location?.locality) {
                console.log("🎯 更新地区严重程度（移除已批准报告的影响）...");
                const localitySeverityResult = await updateLocalitySeverityInDatabase(
                  reportData.location.state,
                  reportData.location.district,
                  reportData.location.locality
                );

                if (localitySeverityResult.success) {
                  console.log(`✅ 地区严重程度已更新: ${localitySeverityResult.severity.level}`);
                } else {
                  console.warn("⚠️ 地区严重程度更新失败:", localitySeverityResult.error);
                }
              }

              // 5️⃣ 更新位置统计数据
              if (reportData.location?.state && reportData.location?.district && reportData.location?.locality) {
                console.log("📍 更新位置统计数据...");

                const locationResult = await updateFloodLocationStats(
                  reportData.location.state,
                  reportData.location.district,
                  reportData.location.locality,
                  { increment: 0, status: "rejected" },
                  null,
                  previousStatus
                );

                if (locationResult.success) {
                  if (previousStatus === "pending") {
                    console.log("✅ 位置统计更新: pendingReports -1, rejectedReports +1");
                  } else if (previousStatus === "approved") {
                    console.log("✅ 位置统计更新: approvedReports -1, activeReports -1, rejectedReports +1");
                  }
                } else {
                  console.error("❌ 位置统计更新失败:", locationResult.error);
                }
              }

              // 5️⃣ 显示成功消息并返回
              Alert.alert(
                "Success",
                "Report rejected. The user has been notified.",
                [{ text: "OK", onPress: () => navigation.goBack() }]
              );
            } catch (error) {
              console.error("❌ 拒绝报告失败:", error);
              Alert.alert("Error", "Failed to reject report: " + error.message);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // ========================================
  // 🛠️ UTILITY FUNCTIONS - 工具函数
  // ========================================
  

  const openLocation = () => {
    if (reportData.location?.latitude && reportData.location?.longitude) {
      const url = `https://maps.google.com/?q=${reportData.location.latitude},${reportData.location.longitude}`;
      Linking.openURL(url);
    } else {
      Alert.alert("Error", "Location data not available");
    }
  };


  const stripHtml = (html) => {
    return html
      ? html
          .replace(/<[^>]*>/g, "")
          .replace(/\n/g, " ")
          .trim()
      : "";
  };


  const getWaterLevelText = (value) => {
    const levels = {
      5: "Less than 0.5m",
      10: "0.5m - 1.0m",
      12: "1.1m - 3.0m",
      15: "More than 3.0m",
    };
    return levels[value];
  };

  const getCoverageText = (value) => {
    const coverage = {
      5: "Small (1-2 houses)",
      10: "Few Roads",
      15: "Neighborhood",
      20: "District/Wide",
    };
    return coverage[value];
  };


  const getRiskLevel = () => {
    return calculateIndividualReportSeverity(reportData); //单个report的severity level
  };

  // ========================================
  // 🎨 RENDER COMPONENTS - 渲染组件
  // ========================================
  
  // 计算当前报告的风险等级
  const risk = getRiskLevel();

  return (
    <ScreenWrapper>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.colors.text}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review Report</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* 👤 用户信息和风险等级 */}
        <View style={styles.userSection}>
          <Avatar
            uri={reportData.userImage}
            size={hp(6)}
            rounded={theme.radius.full}
          />
          <View style={styles.userInfo}>
            <Text style={styles.username}>{reportData.username}</Text>
            <Text style={styles.reportTime}>
              Reported {moment(reportData.createdAt).fromNow()}
            </Text>
          </View>
          <View style={[styles.riskBadge, { backgroundColor: risk.color }]}>
            <Text style={styles.riskText}>{risk.level}</Text>
          </View>
        </View>

        {/* 📝 报告描述内容 */}
        <View style={styles.contentSection}>
          <Text style={styles.sectionTitle}>Report Description</Text>
          <Text style={styles.description}>
            {stripHtml(reportData.description)}
          </Text>
        </View>

        {/* 🌊 洪水详细信息 */}
        <View style={styles.detailsSection}>
          <Text style={styles.sectionTitle}>Flood Details</Text>

          {/* 水位信息 */}
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="water" size={20} color="#3498db" />
            <Text style={styles.detailLabel}>Water Level:</Text>
            <Text style={styles.detailValue}>
              {getWaterLevelText(reportData.waterLevel)}
            </Text>
          </View>

          {/* 覆盖范围 */}
          <View style={styles.detailRow}>
            <MaterialCommunityIcons
              name="home-group"
              size={20}
              color="#e67e22"
            />
            <Text style={styles.detailLabel}>Coverage Area:</Text>
            <Text style={styles.detailValue}>
              {getCoverageText(reportData.coverageArea)}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <MaterialCommunityIcons
              name="message-alert"
              size={20}
              color="#e62222ff"
            />
            <Text style={styles.detailLabel}>Individual Risk Score:</Text>
            <Text style={styles.detailValue}>
              {risk.indSeverityScore} / 100
            </Text>
          </View>

          {/* 社区支持 */}
          {/* <View style={styles.detailRow}>
            <MaterialCommunityIcons name="heart" size={20} color="#e74c3c" />
            <Text style={styles.detailLabel}>Community Support:</Text>
            <Text style={styles.detailValue}>
              {reportData.supportCount || 0} people
            </Text>
          </View> */}
        </View>

        {/* Location */}
        <View style={styles.locationSection}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity
            style={styles.locationButton}
            onPress={openLocation}
          >
            <MaterialCommunityIcons
              name="map-marker"
              size={20}
              color={theme.colors.primary}
            />
            <View style={styles.locationInfo}>
              <Text style={styles.locationText}>
                {reportData.location?.locality}, {reportData.location?.district}
              </Text>
              <Text style={styles.locationSubText}>
                {reportData.location?.state}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="open-in-new"
              size={16}
              color={theme.colors.textLight}
            />
          </TouchableOpacity>
        </View>

        {/* Image (if available) */}
        {reportData.fileUrl && (
          <View style={styles.imageSection}>
            <Text style={styles.sectionTitle}>Attached Image</Text>
            <Image
              source={{ uri: reportData.fileUrl }}
              style={styles.reportImage}
            />
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.rejectButton]}
          onPress={handleReject}
          disabled={loading}
        >
          <MaterialCommunityIcons name="close-circle" size={20} color="white" />
          <Text style={styles.actionButtonText}>Reject</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.approveButton]}
          onPress={handleApprove}
          disabled={loading}
        >
          <MaterialCommunityIcons name="check-circle" size={20} color="white" />
          <Text style={styles.actionButtonText}>Approve</Text>
        </TouchableOpacity>
      </View>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: wp(4),
    paddingVertical: hp(2),
    backgroundColor: theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray100,
  },
  headerTitle: {
    fontSize: hp(2.2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  backButton: {
    padding: wp(2),
  },
  headerRight: {
    width: wp(10),
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    padding: hp(2),
    backgroundColor: "#f8f9fa",
    marginBottom: hp(1),
  },
  userInfo: {
    flex: 1,
    marginLeft: wp(3),
  },
  username: {
    fontSize: hp(1.8),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textDark,
  },
  reportTime: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    marginTop: hp(0.2),
  },
  riskBadge: {
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.5),
    borderRadius: theme.radius.md,
  },
  riskText: {
    color: "white",
    fontSize: hp(1.2),
    fontWeight: theme.fonts.bold,
  },
  contentSection: {
    padding: hp(2),
    marginBottom: hp(1),
  },
  sectionTitle: {
    fontSize: hp(1.8),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textDark,
    marginBottom: hp(1),
  },
  description: {
    fontSize: hp(1.6),
    color: theme.colors.text,
    lineHeight: hp(2.2),
  },
  detailsSection: {
    padding: hp(2),
    backgroundColor: "#f8f9fa",
    marginBottom: hp(1),
    
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: hp(1),
    gap: wp(2),
  },
  detailLabel: {
    fontSize: hp(1.5),
    color: theme.colors.textLight,
    flex: 1,
  },
  detailValue: {
    fontSize: hp(1.5),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
    flex: 1,
  },
  locationSection: {
    padding: hp(2),
    marginBottom: hp(1),
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: hp(1.5),
    backgroundColor: "#f8f9fa",
    borderRadius: theme.radius.md,
    gap: wp(2),
  },
  locationInfo: {
    flex: 1,
  },
  locationText: {
    fontSize: hp(1.6),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
  },
  locationSubText: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
  },
  imageSection: {
    padding: hp(2),
    marginBottom: hp(1),
  },
  reportImage: {
    width: "100%",
    height: hp(25),
    borderRadius: theme.radius.md,
  },
  actionContainer: {
    flexDirection: "row",
    padding: hp(2),
    gap: wp(3),
    backgroundColor: theme.colors.white,
    borderTopWidth: 1,
    borderTopColor: theme.colors.gray100,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: hp(1.5),
    borderRadius: theme.radius.md,
    gap: wp(2),
  },
  approveButton: {
    backgroundColor: "#27ae60",
  },
  rejectButton: {
    backgroundColor: "#e74c3c",
  },
  actionButtonText: {
    color: "white",
    fontSize: hp(1.6),
    fontWeight: theme.fonts.semibold,
  },
});

export default ReportReview;
