import {
  ref,
  update,
  get,
  runTransaction,
  set,
  remove,
} from "firebase/database";
import { database } from "../config/firebase";
import { updateFloodLocationStats } from "./locationService";
import { updateLocalitySeverityInDatabase } from "./floodSeverityService";

export class ReportActivityService {
  static async handleSupportToggle(
    reportId,
    userId,
    supportUsername,
    addSupport //=true -》添加支持
  ) {
    try {
      const reportRef = ref(database, `floodReports/${reportId}`);
      const supporterRef = ref(
        database,
        `floodReports/${reportId}/supporters/${userId}`
      );
      const timestamp = new Date().toISOString();

      const result = await runTransaction(reportRef, (current) => {
        if (!current) return current;

        const supportCount =
          (current.supportCount || 0) + (addSupport ? 1 : -1);
        current.supportCount = Math.max(0, supportCount);

        current.lastActivity = timestamp;

        return current;
      });

      if (result.committed && result.snapshot.val()) {
        if (addSupport) {
          await set(supporterRef, {
            userId: userId,
            username: supportUsername,
            supportedAt: timestamp,
          });
        } else {
          await remove(supporterRef);
        }

        const report = result.snapshot.val();

        if (
          report.approved &&
          report.location?.state &&
          report.location?.district &&
          report.location?.locality
        ) {
          await updateFloodLocationStats(
            report.location.state,
            report.location.district,
            report.location.locality,
            null, // reportData
            { increment: addSupport ? 1 : -1 }, // supportData
            null
          );
        }

        console.log(
          `📊 Support ${
            addSupport ? "added" : "removed"
          } for report ${reportId}, supporters record ${
            addSupport ? "created" : "deleted"
          }`
        );
        return report.supportCount;
      } else {
        throw new Error(
          `Transaction failed or report not found for reportId: ${reportId}`
        );
      }
    } catch (error) {
      console.error("Error handling support toggle:", error);
      throw error;
    }
  }

  // 标记报告结束或恢复进行中状态
  static async setReportOngoingState(reportId, isOngoing, endTime = null) {
    try {
      const reportRef = ref(database, `floodReports/${reportId}`);
      const snap = await get(reportRef);

      if (!snap.exists()) {
        throw new Error("Report not found");
      }

      const report = snap.val();
      const startTime = report.floodDuration?.startTime || report.createdAt;
      const timestamp = new Date().toISOString();

      // 如果标记为结束但没有提供结束时间，使用当前时间
      const finalEndTime = !isOngoing ? endTime || timestamp : null;

      const durationHours = finalEndTime
        ? Math.max(
            0,
            (new Date(finalEndTime) - new Date(startTime)) / (1000 * 60 * 60)
          )
        : Math.max(0, (Date.now() - new Date(startTime)) / (1000 * 60 * 60));

      const updatedDuration = {
        startTime,
        endTime: finalEndTime,
        isOngoing,
        durationHours: Math.round(durationHours * 100) / 100,
        lastUpdated: timestamp,
      };

      await update(reportRef, {
        floodDuration: updatedDuration,
        updatedAt: timestamp,
      });

      if (
        report.approved &&
        report.location?.state &&
        report.location?.district &&
        report.location?.locality
      ) {
        await updateLocalitySeverityInDatabase(
          report.location.state,
          report.location.district,
          report.location.locality
        );
      }

      console.log(
        `📊 Report ${reportId} ${isOngoing ? "resumed" : "ended"}, duration: ${
          updatedDuration.durationHours
        }h`
      );
      return updatedDuration;
    } catch (error) {
      console.error("Error setting report ongoing state:", error);
      throw error;
    }
  }

  // 自动关闭过期的报告 - 基于地区活动而非单个报告
  static async autoCloseStaleReports(thresholdHours = 48) {
    try {
      console.log(
        `🔄 Starting auto-close check (threshold: ${thresholdHours}h)`
      );

      const reportsRef = ref(database, "floodReports");
      const snapshot = await get(reportsRef);

      if (!snapshot.exists()) {
        console.log("No reports found");
        return [];
      }

      const reports = snapshot.val();
      const now = Date.now();
      const thresholdMs = thresholdHours * 60 * 60 * 1000;
      const closedReports = [];

      const locationsRef = ref(database, "floodsByLocation");
      const locationsSnapshot = await get(locationsRef);
      const locationsData = locationsSnapshot.exists()
        ? locationsSnapshot.val()
        : {};

      for (const [reportId, report] of Object.entries(reports)) {
        if (!report.floodDuration?.isOngoing) continue;

        const location = report.location;
        if (!location?.state || !location?.district || !location?.locality)
          continue;

        const locationData =
          locationsData[location.state]?.[location.district]?.[
            location.locality
          ];
        const lastActivity = locationData?.floodDuration?.lastActivity;

        if (!lastActivity) continue;

        const timeSinceLastActivity = now - new Date(lastActivity).getTime();

        if (timeSinceLastActivity > thresholdMs) {
          try {
            await this.setReportOngoingState(reportId, false, lastActivity);
            closedReports.push({
              reportId,
              location: `${location.state}/${location.district}/${location.locality}`,
              lastActivity,
              hoursStale:
                Math.round((timeSinceLastActivity / (1000 * 60 * 60)) * 100) /
                100,
            });

            console.log(
              `✅ Auto-closed report ${reportId} based on location activity (${Math.round(
                timeSinceLastActivity / (1000 * 60 * 60)
              )}h stale)`
            );
          } catch (error) {
            console.error(`❌ Failed to auto-close report ${reportId}:`, error);
          }
        }
      }

      console.log(
        `🏁 Auto-close completed: ${closedReports.length} reports closed`
      );
      return closedReports;
    } catch (error) {
      console.error("Error in auto-close process:", error);
      throw error;
    }
  }

  static async runAutoCloseTask() {
    try {
      console.log(`🕐 [${new Date().toISOString()}] Running auto-close task`);

      // 1. 关闭过期的个别报告
      const result = await this.autoCloseStaleReports(48); // 48小时阈值

      if (result.length > 0) {
        console.log(`📈 Auto-closed ${result.length} stale reports:`, result);
      } else {
        console.log("📊 No stale reports found");
      }

      // 2. 处理地区级别的自动降级
      const locationResults = await this.autoDowngradeStaleLocations();

      if (locationResults.length > 0) {
        console.log(
          `🌍 Auto-downgraded ${locationResults.length} stale locations:`,
          locationResults
        );
      } else {
        console.log("🗺️ No stale locations found");
      }

      return {
        closedReports: result,
        downgradedLocations: locationResults,
      };
    } catch (error) {
      console.error("Auto-close task failed:", error);
      return {
        closedReports: [],
        downgradedLocations: [],
      };
    }
  }

  // 🆕 自动降级地区洪水状态
  static async autoDowngradeStaleLocations() {
    try {
      console.log("🌍 Starting location auto-downgrade check");

      const locationsRef = ref(database, "floodsByLocation");
      const snapshot = await get(locationsRef);

      if (!snapshot.exists()) {
        console.log("No location data found");
        return [];
      }

      const locations = snapshot.val();
      const now = Date.now();
      const inactivityThreshold = 48 * 60 * 60 * 1000; // 48小时（毫秒）
      const downgradedLocations = [];

      // 遍历所有地点数据
      for (const state in locations) {
        for (const district in locations[state]) {
          for (const locality in locations[state][district]) {
            try {
              const data = locations[state][district][locality];

              // 跳过已经标记为不活跃的地点
              if (!data.floodDuration?.isOngoing) continue;

              // 确保有最后活动时间
              if (!data.floodDuration?.lastActivity) {
                console.log(
                  `⚠️ Missing lastActivity for ${state}/${district}/${locality}`
                );
                continue;
              }

              // 计算自上次活动以来的时间（毫秒）
              const lastActivityStr = data.floodDuration.lastActivity;
              const lastActivityTime = new Date(lastActivityStr).getTime();

              // 如果时间解析失败，记录警告并跳过
              if (isNaN(lastActivityTime)) {
                console.warn(
                  `⚠️ Invalid lastActivity date for ${state}/${district}/${locality}: ${lastActivityStr}`
                );
                continue;
              }

              const timeSinceLastActivity = now - lastActivityTime;
              const hoursSinceLastActivity =
                timeSinceLastActivity / (1000 * 60 * 60);

              // 检查是否超过48小时无活动
              if (timeSinceLastActivity > inactivityThreshold) {
                console.log(
                  `🔍 Found inactive location: ${state}/${district}/${locality} - ${Math.round(
                    hoursSinceLastActivity
                  )}h inactive`
                );

                const locationRef = ref(
                  database,
                  `floodsByLocation/${state}/${district}/${locality}`
                );

                await update(locationRef, {
                  "floodDuration/isOngoing": false,
                  "floodDuration/endTime": lastActivityStr,
                  "floodDuration/lastUpdated": new Date().toISOString(),
                });

                // 计算总持续时间
                const startTime = data.floodDuration?.startTime;
                if (startTime) {
                  const startMs = new Date(startTime).getTime();

                  // 如果开始时间解析失败，记录警告
                  if (isNaN(startMs)) {
                    console.warn(
                      `⚠️ Invalid startTime date for ${state}/${district}/${locality}: ${startTime}`
                    );
                  } else {
                    const durationHours =
                      (lastActivityTime - startMs) / (1000 * 60 * 60);
                    const roundedDuration =
                      Math.round(durationHours * 100) / 100;

                    await update(locationRef, {
                      "floodDuration/durationHours": roundedDuration,
                    });

                    console.log(
                      `⏱️ Duration calculated: ${roundedDuration}h for ${state}/${district}/${locality}`
                    );
                  }
                }

                // 添加到已处理列表
                downgradedLocations.push({
                  location: `${state}/${district}/${locality}`,
                  lastActivityTime: lastActivityStr,
                  inactiveHours: Math.round(hoursSinceLastActivity),
                  durationHours: data.floodDuration?.durationHours || 0,
                });

                console.log(
                  `✅ Ended flood in ${state}/${district}/${locality} after ${Math.round(
                    hoursSinceLastActivity
                  )}h of inactivity`
                );
              }
            } catch (error) {
              // 为每个地点添加单独的错误处理，防止一个地点失败影响整个过程
              console.error(
                `❌ Error processing location ${state}/${district}/${locality}:`,
                error
              );
            }
          }
        }
      }

      console.log(
        `🏁 Location auto-downgrade completed: ${downgradedLocations.length} locations processed`
      );
      return downgradedLocations;
    } catch (error) {
      console.error("❌ Error in location auto-downgrade process:", error);
      return [];
    }
  }

  static async processLocationDowngrade(
    state,
    district,
    locality,
    data,
    hoursStale
  ) {
    const locationRef = ref(
      database,
      `floodsByLocation/${state}/${district}/${locality}`
    );
    const currentLevel = data.riskLevel || "low";
    const timestamp = new Date().toISOString();

    const thresholds = {
      high: 12, // 72小时后从 high → medium
      medium: 24, // 96小时后从 medium → low
      low: 48, // 120小时后从 low → not ongoing
    };

    let action = null;
    let newLevel = currentLevel;

    // 根据当前级别和时间决定是否降级
    if (currentLevel === "high" && hoursStale > thresholds.high) {
      newLevel = "medium";
      action = "downgrade";
    } else if (currentLevel === "medium" && hoursStale > thresholds.medium) {
      newLevel = "low";
      action = "downgrade";
    } else if (currentLevel === "low" && hoursStale > thresholds.low) {
      action = "end_ongoing";
    }

    if (action) {
      const updates = {
        riskLevel: newLevel,
        "floodDuration/lastUpdated": timestamp,
      };

      if (action === "end_ongoing") {
        updates["floodDuration/isOngoing"] = false;
        updates["floodDuration/endTime"] =
          data.floodDuration?.lastActivity || timestamp;

        // 计算总持续时间
        const startTime = data.floodDuration?.startTime;
        if (startTime) {
          const totalHours =
            (new Date(updates["floodDuration/endTime"]) - new Date(startTime)) /
            (1000 * 60 * 60);
          updates["floodDuration/durationHours"] =
            Math.round(totalHours * 100) / 100;
        }
      }

      await update(locationRef, updates);

      console.log(
        `📉 ${
          action === "end_ongoing" ? "Ended" : "Downgraded"
        } ${state}/${district}/${locality}: ${currentLevel} → ${
          newLevel || "not ongoing"
        } (${Math.round(hoursStale)}h stale)`
      );

      return {
        action,
        oldLevel: currentLevel,
        newLevel: newLevel || "not ongoing",
      };
    }

    return null;
  }
}
