import { ref, set, get } from "firebase/database";
import { database } from "../config/firebase";

// 🆕 添加坐标聚合函数
// const aggregateCoordinates = async (state, district, locality, newCoordinate) => {
//   try {
//     // 获取该地区所有已批准的报告
//     const reportsRef = ref(database, "floodReports");
//     const snapshot = await get(reportsRef);
    
//     if (!snapshot.exists()) {
//       return newCoordinate;
//     }
    
//     const validCoordinates = [];
    
//     // 收集该地区所有已批准报告的坐标
//     snapshot.forEach((childSnapshot) => {
//       const report = childSnapshot.val();
//       if (
//         report.location?.state === state &&
//         report.location?.district === district &&
//         report.location?.locality === locality &&
//         report.approved === true &&
//         report.location?.latitude &&
//         report.location?.longitude
//       ) {
//         validCoordinates.push({
//           latitude: parseFloat(report.location.latitude),
//           longitude: parseFloat(report.location.longitude)
//         });
//       }
//     });
    
//     // 如果有新坐标，添加到列表中
//     if (newCoordinate?.latitude && newCoordinate?.longitude) {
//       validCoordinates.push({
//         latitude: parseFloat(newCoordinate.latitude),
//         longitude: parseFloat(newCoordinate.longitude)
//       });
//     }
    
//     if (validCoordinates.length === 0) {
//       return null;
//     }
    
//     // 计算平均坐标（中心点）
//     const avgLatitude = validCoordinates.reduce((sum, coord) => sum + coord.latitude, 0) / validCoordinates.length;
//     const avgLongitude = validCoordinates.reduce((sum, coord) => sum + coord.longitude, 0) / validCoordinates.length;
    
//     console.log(`📍 坐标聚合结果 ${state}/${district}/${locality}:`, {
//       totalCoordinates: validCoordinates.length,
//       averageCoordinate: { latitude: avgLatitude, longitude: avgLongitude },
//       originalCoordinates: validCoordinates
//     });
    
//     return {
//       latitude: parseFloat(avgLatitude.toFixed(6)),
//       longitude: parseFloat(avgLongitude.toFixed(6))
//     };
//   } catch (error) {
//     console.error("坐标聚合失败:", error);
//     return newCoordinate;
//   }
// };

export const updateFloodLocationStats = async (
  state,
  district,
  locality,
  reportData, //floodReportsData
  supportData = null,
  previousStatus = null,
  coordinate = null // 新增：从用户报告获取的坐标
) => {
  try {
    if (!state || !district || !locality) {
      console.warn(
        "Missing state, district, or locality for location stats update"
      );
      return { success: false, error: "Missing location data" };
    }

    // 🔧 使用三层结构：state/district/locality
    const locationRef = ref(
      database,
      `floodsByLocation/${state}/${district}/${locality}`
    );
    const snapshot = await get(locationRef);
    const currentData = snapshot.val() || {};

    // Initialize with safe default values
    const floodsByLocationData = {
      // 计数字段
      totalReports: parseInt(currentData.totalReports) || 0,
      pendingReports: parseInt(currentData.pendingReports) || 0,
      approvedReports: parseInt(currentData.approvedReports) || 0,
      activeReports: parseInt(currentData.activeReports) || 0,
      rejectedReports: parseInt(currentData.rejectedReports) || 0,
      totalSupports: parseInt(currentData.totalSupports) || 0,
      TotalResponses: parseInt(currentData.TotalResponses) || 0,

      // 保留时间字段
      updatedAt: currentData.updatedAt || new Date().toISOString(),

      // ✅ 关键修复：保留所有严重程度相关字段
      severity: currentData.severity || "low",
      severityScore: currentData.severityScore || 0,
      severityRawScore: currentData.severityRawScore || 0,
      severityDetails: currentData.severityDetails || {},
      severityUpdatedAt: currentData.severityUpdatedAt || new Date().toISOString(),
      lastFloodActivity: currentData.lastFloodActivity || new Date().toISOString(),
      
      // 🆕 添加坐标字段：优先使用新提供的坐标，否则保留现有坐标
      ...(coordinate && {
        coordinate: {
          latitude: parseFloat(coordinate.latitude),
          longitude: parseFloat(coordinate.longitude)
        }
      }),
      
      // 如果没有新坐标但已有坐标，则保留现有坐标
      ...(currentData.coordinate && !coordinate && {
        coordinate: currentData.coordinate
      })
    };
    
    const reportIncrement = parseInt(reportData?.increment) || 0;
    const supportIncrement = parseInt(supportData?.increment) || 0;

    const updatedFloodsByLocData = {
      ...floodsByLocationData,
      // updatedAt: floodsByLocationData.updatedAt || new Date().toISOString(),
    };

    // Handle status transitions FIRST
    // reportData = floodReportsData
    if (reportData?.status) {
      switch (reportData.status) {
        case "pending":
          // NEW REPORT SUBMISSION: Only pendingReports +1
          updatedFloodsByLocData.pendingReports = Math.max(
            0,
            updatedFloodsByLocData.pendingReports + 1
          );
          break;

        case "approved":
          if (previousStatus === "pending") {
            // PENDING → APPROVED
            console.log("✅ PENDING → APPROVED");
            updatedFloodsByLocData.pendingReports = Math.max(
              0,
              updatedFloodsByLocData.pendingReports - 1
            );
            updatedFloodsByLocData.totalReports = Math.max(
              0,
              updatedFloodsByLocData.totalReports + 1
            );
            updatedFloodsByLocData.activeReports = Math.max(
              0,
              updatedFloodsByLocData.activeReports + 1
            );
            updatedFloodsByLocData.approvedReports = Math.max(
              0,
              updatedFloodsByLocData.approvedReports + 1
            );
            // 🕒 更新最新洪水发生时间 - 当报告被批准且变为活跃状态时
            updatedFloodsByLocData.updatedAt = new Date().toISOString();
            console.log("📅 Updated flood occurrence time for approved report");
          } else if (previousStatus === "rejected") {
            // REJECTED → APPROVED
            console.log("✅ REJECTED → APPROVED");
            updatedFloodsByLocData.rejectedReports = Math.max(
              0,
              updatedFloodsByLocData.rejectedReports - 1
            );
            updatedFloodsByLocData.totalReports = Math.max(
              0,
              updatedFloodsByLocData.totalReports + 1
            );
            updatedFloodsByLocData.activeReports = Math.max(
              0,
              updatedFloodsByLocData.activeReports + 1
            );
            updatedFloodsByLocData.approvedReports = Math.max(
              0,
              updatedFloodsByLocData.approvedReports + 1
            );
            // 🕒 更新最新洪水发生时间 - 当被拒绝的报告重新被批准时
            updatedFloodsByLocData.updatedAt = new Date().toISOString();
            console.log(
              "📅 Updated flood occurrence time for re-approved report"
            );
          }
          break;

        case "rejected":
          if (previousStatus === "pending") {
            // PENDING → REJECTED
            console.log("❌ PENDING → REJECTED");
            updatedFloodsByLocData.pendingReports = Math.max(
              0,
              updatedFloodsByLocData.pendingReports - 1
            );
            updatedFloodsByLocData.rejectedReports = Math.max(
              0,
              updatedFloodsByLocData.rejectedReports + 1
            );
          } else if (
            previousStatus === "approved" ||
            previousStatus === "active"
          ) {
            // APPROVED → REJECTED
            console.log("❌ APPROVED → REJECTED");
            updatedFloodsByLocData.totalReports = Math.max(
              0,
              updatedFloodsByLocData.totalReports - 1
            );
            updatedFloodsByLocData.approvedReports = Math.max(
              0,
              updatedFloodsByLocData.approvedReports - 1
            );
            updatedFloodsByLocData.activeReports = Math.max(
              0,
              updatedFloodsByLocData.activeReports - 1
            );
            updatedFloodsByLocData.rejectedReports = Math.max(
              0,
              updatedFloodsByLocData.rejectedReports + 1
            );
          }
          break;

        case "deleted":
          // DELETION: Handle both report and support removal in one go
          console.log("🗑️ REPORT DELETION");
          if (previousStatus === "approved" || previousStatus === "active") {
            console.log("🗑️ DELETING APPROVED REPORT");
            updatedFloodsByLocData.totalReports = Math.max(
              0,
              updatedFloodsByLocData.totalReports - 1
            );
            updatedFloodsByLocData.activeReports = Math.max(
              0,
              updatedFloodsByLocData.activeReports - 1
            );
            updatedFloodsByLocData.approvedReports = Math.max(
              0,
              updatedFloodsByLocData.approvedReports - 1
            );

            // ALSO handle support removal for approved posts
            if (supportIncrement !== 0) {
              updatedFloodsByLocData.totalSupports = Math.max(
                0,
                updatedFloodsByLocData.totalSupports + supportIncrement
              );
              console.log(
                `   totalSupports: ${floodsByLocationData.totalSupports} → ${
                  updatedFloodsByLocData.totalSupports
                } (removed ${Math.abs(supportIncrement)} supports)`
              );
            }

            console.log(
              `   totalReports: ${floodsByLocationData.totalReports} → ${updatedFloodsByLocData.totalReports}`
            );
            console.log(
              `   activeReports: ${floodsByLocationData.activeReports} → ${updatedFloodsByLocData.activeReports}`
            );
            console.log(
              `   approvedReports: ${floodsByLocationData.approvedReports} → ${updatedFloodsByLocData.approvedReports}`
            );
          } else if (previousStatus === "rejected") {
            console.log("🗑️ DELETING REJECTED REPORT");
            updatedFloodsByLocData.rejectedReports = Math.max(
              0,
              updatedFloodsByLocData.rejectedReports - 1
            );

            // Handle support removal for rejected posts (if any)
            if (supportIncrement !== 0) {
              updatedFloodsByLocData.totalSupports = Math.max(
                0,
                updatedFloodsByLocData.totalSupports + supportIncrement
              );
              console.log(
                `   totalSupports: ${floodsByLocationData.totalSupports} → ${
                  updatedFloodsByLocData.totalSupports
                } (removed ${Math.abs(supportIncrement)} supports)`
              );
            }
          } else if (previousStatus === "pending") {
            console.log("🗑️ DELETING PENDING REPORT");
            updatedFloodsByLocData.pendingReports = Math.max(
              0,
              updatedFloodsByLocData.pendingReports - 1
            );

            // Handle support removal for pending posts (if any)
            if (supportIncrement !== 0) {
              updatedFloodsByLocData.totalSupports = Math.max(
                0,
                updatedFloodsByLocData.totalSupports + supportIncrement
              );
              console.log(
                `   totalSupports: ${floodsByLocationData.totalSupports} → ${
                  updatedFloodsByLocData.totalSupports
                } (removed ${Math.abs(supportIncrement)} supports)`
              );
            }
          }
          break;
      }
    } else {
      // Handle standalone support operations (not part of deletion)
      if (supportIncrement !== 0) {
        updatedFloodsByLocData.totalSupports = Math.max(
          0,
          updatedFloodsByLocData.totalSupports + supportIncrement
        );
        console.log(`📊 Standalone support update: ${supportIncrement}`);
        console.log(
          `   totalSupports: ${floodsByLocationData.totalSupports} → ${updatedFloodsByLocData.totalSupports}`
        );
      }
    }

    // Calculate TotalResponses AFTER all updates
    updatedFloodsByLocData.TotalResponses =
      updatedFloodsByLocData.totalReports +
      updatedFloodsByLocData.totalSupports;

    // Calculate basic severity based on TotalResponses for location stats
    // Note: Detailed flood severity calculation is handled in floodSeverityService.js
    // if (updatedFloodsByLocData.TotalResponses >= 10) {
    //   updatedFloodsByLocData.severity = "high";
    // } else if (updatedFloodsByLocData.TotalResponses >= 5) {
    //   updatedFloodsByLocData.severity = "moderate";
    // } else {
    //   updatedFloodsByLocData.severity = "low";
    // }

    // 🆕 管理 floodDuration 逻辑
    const timestamp = new Date().toISOString();
    const currentFloodDuration = currentData.floodDuration || {};

    // 初始化或更新 floodDuration
    let floodDuration = {
      //startTime:我只要第一个approved report的currentData.floodDuration.startTime
      startTime:
        currentFloodDuration.startTime ||
        (reportData?.status === "approved" && previousStatus === "pending"
          ? timestamp
          : null),
      //lastActivity: 当有新的approved report && 新的support count就会更新lastActivity as current timestamp?
      lastActivity: shouldUpdateActivity
        ? timestamp
        : currentFloodDuration.lastActivity || timestamp,
      //isOngoing: if now - lastActivity > 48 == true
      isOngoing: currentFloodDuration.isOngoing !== false,
      //endTime: if now - lastActivity > 48 then set the endtime = current timestamp, 所以要隔多久算一次endtime？ 如果没有endtime就是null？
      endTime: currentFloodDuration.endTime || null,
      //durationHours:有了endtime才/能算到 end time - start time
      durationHours: currentFloodDuration.durationHours || 0,
      // lastUpdated: timestamp,
    };

    // 🎯 处理不同类型的活动
    const shouldUpdateActivity =
      (reportData?.status && reportData.status !== "deleted") ||
      supportIncrement !== 0;

    if (shouldUpdateActivity) {
      // 更新最后活动时间
      floodDuration.lastActivity = timestamp;

      // 如果是第一次活动，设置开始时间
      if (!floodDuration.startTime) {
        floodDuration.startTime = timestamp;
        console.log(
          `🏁 Starting flood duration tracking for ${state}/${district}/${locality}`
        );
      }

      // 计算持续时间
      if (floodDuration.startTime) {
        const startMs = new Date(floodDuration.startTime).getTime();
        const endMs = floodDuration.endTime
          ? new Date(floodDuration.endTime).getTime()
          : Date.now();
        const durationMs = endMs - startMs;
        floodDuration.durationHours =
          Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100;
      }

      // 确保状态为进行中（除非被手动设置为结束）
      floodDuration.isOngoing = true;

      console.log(
        `⏰ Updated location activity: ${state}/${district}/${locality} (${floodDuration.durationHours}h ongoing)`
      );
    }

    // 重新激活已结束的洪水
    if (
      !floodDuration.isOngoing &&
      floodDuration.endTime &&
      shouldUpdateActivity
    ) {
      floodDuration.isOngoing = true;
      floodDuration.endTime = null;
      console.log(`🔄 Reactivating flood in ${state}/${district}/${locality}`);
    }

    // 添加到更新数据中
    updatedFloodsByLocData.floodDuration = floodDuration;

    // Validate all numeric fields -> 最最最latest/validate好了的的floodsByLocationData
    // 这段代码check updatedFloodsByLocData 对象中的所有属性，对数值进行验证和清理，确保：
    // 数值有效性 - 所有数字都不是 NaN
    // 数值非负 - 所有数字都 ≥ 0
    // 数据完整性 - 非数字字段保持原值
    const validatedStats = {};
    Object.keys(updatedFloodsByLocData).forEach((key) => {
      const value = updatedFloodsByLocData[key];
      if (typeof value === "number") {
        validatedStats[key] = isNaN(value) ? 0 : Math.max(0, value);
      } else {
        validatedStats[key] = value;
      }
    });

    await set(locationRef, validatedStats);

    // 🎯 更新地区整体严重程度 (仅当有状态变更时)
    // if (reportData?.status) {
    //   console.log("🌍 更新地区整体严重程度...");
    //   await updateLocalitySeverityInDatabase(state, district, locality);
    // }

    return { success: true, data: validatedStats };
  } catch (error) {
    console.error("Error updating location stats:", error);
    return { success: false, error: error.message };
  }
};
