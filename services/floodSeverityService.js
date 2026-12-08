import { ref, get, set } from "firebase/database";
import { database } from "../config/firebase";

export const calculateIndividualReportSeverity = (reportData) => {
  const coverageArea = parseInt(reportData.coverageArea);
  const waterLevel = parseInt(reportData.waterLevel);

  // 单个报告算法：水位60% + 覆盖范围40%
  // (不包含支持数，因为支持只在批准后才有)
  const severityScore = (waterLevel / 15) * 60 + (coverageArea / 20) * 40;

  // 根据评分确定等级
  let level, color;
  if (severityScore >= 81) {
    level = "CRITICAL";
    color = "#e74c3c";
  } else if (severityScore >= 61) {
    level = "HIGH";
    color = "#f39c12";
  } else if (severityScore >= 41) {
    level = "MEDIUM";
    color = "#f1c40f";
  } else if (severityScore >= 21) {
    level = "LOW";
    color = "#27ae60";
  } else {
    level = "VERY LOW";
    color = "#2ecc71";
  }

  return {
    success: true,
    level,
    color,
    indSeverityScore: severityScore,
  };
};

export const calculateLocalityOverallSeverity = async (
  state,
  district,
  locality
) => {
  try {
    // 1️⃣ 获取该地区所有已批准的报告
    const reportsRef = ref(database, "floodReports");
    const snapshot = await get(reportsRef);

    if (!snapshot.exists()) {
      return {
        success: false,
        error: "No reports found",
      };
    }

    // 筛选该地区的已批准报告
    const approvedReports = [];
    snapshot.forEach((childSnapshot) => {
      const report = childSnapshot.val();
      if (
        report.location?.state === state &&
        report.location?.district === district &&
        report.location?.locality === locality &&
        report.approved === true &&
        report.status === "active"
      ) {
        approvedReports.push({
          //Total Approved Reports
          id: childSnapshot.key,
          ...report,
        });
      }
    });

    if (approvedReports.length === 0) {
      //没有人report or 没有approved 的report
      return {
        success: true,
        severity: {
          avgCoverageScore: 0,
          avgWaterLevelScore: 0,
          totalResponseScore: 0,
          floodDurationScore: 0,
          color: "#95a5a6",
          normalizedScore: 0,
          level: "NONE",
          severityUpdatedAt: new Date().toISOString(),
        },
      };
    }

    // 2️⃣ 计算平均覆盖范围评分 拿floodReports approved report的coverage 和 waterLevel
    const totalCoverage = approvedReports.reduce(
      (
        sum,
        report //这行代码使用 reduce() 方法来累加所有报告的覆盖范围值 //(sum, report) => - 对每个报告执行累加操作
      ) => sum + (parseInt(report.coverageArea) || 0),
      0
    );
    const avgCoverageScore = totalCoverage / approvedReports.length;

    // 3️⃣ 计算平均水位评分
    const totalWaterLevel = approvedReports.reduce(
      (sum, report) => sum + (parseInt(report.waterLevel) || 0),
      0
    );
    const avgWaterLevelScore = totalWaterLevel / approvedReports.length;

    // 4️⃣ 计算总响应评分
    const totalReports = approvedReports.length;
    const totalSupports = approvedReports.reduce(
      (sum, report) => sum + (parseInt(report.supportCount) || 0),
      0
    );
    const totalResponses = totalReports + totalSupports;

    let totalResponseScore;
    if (totalResponses < 2) {
      totalResponseScore = 3;
    } else if (totalResponses >= 2 && totalResponses <= 4) {
      totalResponseScore = 7;
    } else if (totalResponses >= 5 && totalResponses <= 9) {
      totalResponseScore = 10;
    } else {
      // >= 10
      totalResponseScore = 15;
    }

    console.log(
      `📊 响应评分详情: 报告=${totalReports}, 支持=${totalSupports}, 总计=${totalResponses}, 评分=${totalResponseScore}`
    );

    // 在函数开始处声明变量，确保全局可访问
    let latestUpdateTime = null;

    // 5️⃣ 计算洪水持续时间评分
    // 从 floodsByLocation 获取该地点的持续时间数据
    const locationRef = ref(
      database,
      `floodsByLocation/${state}/${district}/${locality}`
    );
    const locationSnapshot = await get(locationRef);
    const locationData = locationSnapshot.val() || {};

    let floodDurationScore = 0;
    let durationHours = 0;

    if (locationData.floodDuration?.startTime) {
      const startTime = new Date(locationData.floodDuration.startTime);

      // 确定结束时间：如果洪水已结束用 endTime，否则用当前时间
      const endTime =
        locationData.floodDuration.isOngoing === false &&
        locationData.floodDuration.endTime
          ? new Date(locationData.floodDuration.endTime)
          : new Date();

      // 计算持续时间（小时）
      // 如果还没end -》now = endTime
      // now - startTime = 发生可多久 = durationHours
      durationHours = (endTime - startTime) / (1000 * 60 * 60);

      console.log(
        `⏱️ 洪水持续时间: ${durationHours.toFixed(2)}小时 (${
          locationData.floodDuration.isOngoing ? "进行中" : "已结束"
        })`
      );

      // 根据持续时间分配分数
      if (durationHours < 12) {
        floodDurationScore = 3; // 短期洪水 (<12小时)
      } else if (durationHours >= 12 && durationHours < 24) {
        floodDurationScore = 7; // 中短期洪水 (12-24小时)
      } else if (durationHours >= 24 && durationHours < 72) {
        floodDurationScore = 10; // 中期洪水 (1-3天)
      } else {
        floodDurationScore = 15; // 长期洪水 (>3天)
      }

      // 🆕 记录最近活动时间
      //latestUpdateTime = lastActivity
      latestUpdateTime = locationData.floodDuration.lastActivity
        ? new Date(locationData.floodDuration.lastActivity)
        : new Date();
    } else {
      // 如果没有 startTime，使用备用方法
      console.log("⚠️ 无法从 floodDuration 获取持续时间，使用报告时间作为备用");

      approvedReports.forEach((report) => {
        const updateTime = new Date(
          Math.max(
            new Date(report.createdAt).getTime(),
            new Date(report.approvedAt || 0).getTime(),
            new Date(report.updatedAt || 0).getTime()
          )
        );

        if (!latestUpdateTime || updateTime > latestUpdateTime) {
          latestUpdateTime = updateTime;
        }
      });

      const now = new Date();
      durationHours = latestUpdateTime
        ? Math.abs(now - latestUpdateTime) / (1000 * 60 * 60)
        : 999;

      if (durationHours < 12) {
        floodDurationScore = 3;
      } else if (durationHours >= 12 && durationHours < 24) {
        floodDurationScore = 7;
      } else if (durationHours >= 24 && durationHours < 72) {
        floodDurationScore = 10;
      } else {
        floodDurationScore = 15;
      }
    }

    // 6️⃣ 计算归一化严重程度
    const totalScore =
      avgCoverageScore +
      avgWaterLevelScore +
      totalResponseScore +
      floodDurationScore;
    const maxPossibleScore = 20 + 15 + 15 + 15;
    const normalizedScore = (totalScore / maxPossibleScore) * 100;

    // 7️⃣ 确定严重程度等级
    let level, color;
    if (normalizedScore >= 81) {
      level = "VERY HIGH";
      color = "#8B0000"; // 深红色
    } else if (normalizedScore >= 61) {
      level = "HIGH";
      color = "#e74c3c";
    } else if (normalizedScore >= 41) {
      level = "MODERATE";
      color = "#f39c12";
    } else if (normalizedScore >= 21) {
      level = "LOW";
      color = "#f1c40f";
    } else {
      level = "VERY LOW";
      color = "#27ae60";
    }

    console.log(`🎯 地区整体严重程度计算完成:`);
    console.log(`   平均覆盖范围: ${avgCoverageScore.toFixed(2)}`);
    console.log(`   平均水位: ${avgWaterLevelScore.toFixed(2)}`);
    console.log(
      `   总响应评分: ${totalResponseScore} (报告:${totalReports}, 支持:${totalSupports})`
    );
    console.log(
      `   持续时间评分: ${floodDurationScore} (${durationHours.toFixed(
        1
      )}小时前)`
    );
    console.log(`   归一化评分: ${normalizedScore.toFixed(1)}% → ${level}`);

    return {
      success: true,
      severity: {
        level,
        color,
        normalizedScore: Math.round(normalizedScore * 100) / 100,
        score:
          Math.round(
            (avgCoverageScore +
              avgWaterLevelScore +
              totalResponseScore +
              floodDurationScore) *
              100
          ) / 100,
      },
      totalResponses: totalResponses || 0,
      activeReports: approvedReports.length || 0,
      approvedReports: approvedReports.length || 0,
      totalSupports: totalSupports || 0,
      lastActivity: Math.round((durationHours || 0) * 100) / 100,
      components: {
        avgCoverageScore: Math.round(avgCoverageScore * 100) / 100,
        avgWaterLevelScore: Math.round(avgWaterLevelScore * 100) / 100,
        floodDurationScore: floodDurationScore || 0,
        totalResponseScore: totalResponseScore || 0,
        totalResponses: totalResponses || 0,
        totalReports: totalReports || 0,
        totalSupports: totalSupports || 0,
        hoursSinceLastUpdate: Math.round((durationHours || 0) * 100) / 100,
      },
      lastUpdated: latestUpdateTime?.toISOString() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("❌ 计算地区整体严重程度失败:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

export const getLocalitySeverityLevel = async (state, district, locality) => {
  const result = await calculateLocalityOverallSeverity(
    state,
    district,
    locality
  );

  if (result.success) {
    return {
      level: result.severity.level,
      color: result.severity.color,
      normalizedScore: result.severity.normalizedScore,
      score: result.severity.score, // 仅地区整体严重程度有此字段
      reportCount: result.reportCount,
      lastUpdated: result.lastUpdated,
      components: result.components,
    };
  } else {
    return {
      level: "UNKNOWN",
      color: "#95a5a6",
      normalizedScore: 0,
      score: 0, // 仅地区整体严重程度有此字段
      reportCount: 0,
      lastUpdated: null,
      components: {
        avgCoverageScore: 0,
        avgWaterLevelScore: 0,
        totalResponseScore: 0,
        floodDurationScore: 0,
        totalResponses: 0,
        totalReports: 0,
        totalSupports: 0,
        hoursSinceLastUpdate: 0,
      },
    };
  }
};

export const updateIndividualReportSeverityInDatabase = async (
  reportId,
  reportData
) => {
  try {
    // 计算单个报告严重程度
    const severityResult = calculateIndividualReportSeverity(reportData);

    // 更新到 floodReports 数据库
    const reportRef = ref(database, `floodReports/${reportId}`);
    const reportSnapshot = await get(reportRef);
    const currentReportData = reportSnapshot.val() || {};

    // 更新严重程度相关字段
    const updatedReportData = {
      ...currentReportData,
      individualSeverityDetails: {
        level: severityResult.level,
        color: severityResult.color,
        indScore: severityResult.indSeverityScore,
        severityUpdatedAt: new Date().toISOString(),
      },
    };

    await set(reportRef, updatedReportData);

    console.log(
      `✅ 单个报告严重程度已更新: ${reportId} → ${severityResult.level}`
    );

    return {
      success: true,
      severity: severityResult,
      reportId,
    };
  } catch (error) {
    console.error("❌ 更新单个报告严重程度失败:", error);
    return {
      success: false,
      error: error.message,
      reportId,
    };
  }
};

export const updateLocalitySeverityInDatabase = async (
  state,
  district,
  locality
) => {
  try {
    const severityResult = await calculateLocalityOverallSeverity(
      state,
      district,
      locality
    );

    if (severityResult.success) {
      const locationRef = ref(
        database,
        `floodsByLocation/${state}/${district}/${locality}`
      );
      const locationSnapshot = await get(locationRef);
      const currentData = locationSnapshot.val() || {};

      // 更新严重程度相关字段 - 确保所有值都不为 undefined
      const components = severityResult.components || {};
      const updatedData = {
        ...currentData,
        totalResponses: components.totalResponses || 0,
        totalReports: components.totalReports || 0,
        totalSupports: components.totalSupports || 0,
        severity: severityResult.severity.level.toLowerCase(),
        severityScore: severityResult.severity.normalizedScore || 0,
        severityDetails: {
          avgCoverageScore: components.avgCoverageScore || 0,
          avgWaterLevelScore: components.avgWaterLevelScore || 0,
          totalResponseScore: components.totalResponseScore || 0,
          floodDurationScore: components.floodDurationScore || 0,
          // totalResponses: components.totalResponses || 0,
          // totalReports: components.totalReports || 0,
          // totalSupports: components.totalSupports || 0,
          hoursSinceLastUpdate: components.hoursSinceLastUpdate || 0,
        },
        severityUpdatedAt: new Date().toISOString(),
        lastFloodActivity:
          severityResult.lastUpdated || new Date().toISOString(),
      };

      await set(locationRef, updatedData);

      console.log(
        `✅ 地区严重程度已更新到数据库: ${locality} → ${severityResult.severity.level}`
      );

      return {
        success: true,
        severity: severityResult.severity,
      };
    } else {
      return severityResult;
    }
  } catch (error) {
    console.error("❌ 更新地区严重程度到数据库失败:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};
export const updateBothSeveritiesInDatabase = async (
  reportId,
  reportData,
  state,
  district,
  locality
) => {
  try {
    console.log(`🚀 开始批量更新严重程度: 报告 ${reportId} + 地区 ${locality}`);

    // 1️⃣ 检查是否已有严重程度评分
    const reportRef = ref(database, `floodReports/${reportId}`);
    const reportSnapshot = await get(reportRef);
    const currentReportData = reportSnapshot.val() || {};

    // 2️⃣ 只有在需要时才更新报告严重程度
    let individualResult;
    if (!currentReportData.individualSeverityDetails) {
      individualResult = await updateIndividualReportSeverityInDatabase(
        reportId,
        reportData
      );
    } else {
      // 复用现有评分
      individualResult = {
        success: true,
        severity: currentReportData.individualSeverityDetails,
        reportId,
      };
      console.log(
        `ℹ️ 使用现有报告严重程度: ${currentReportData.individualSeverityDetails.level}`
      );
    }

    // 3️⃣ 更新地区严重程度（这是必须的）
    const localityResult = await updateLocalitySeverityInDatabase(
      state,
      district,
      locality
    );

    if (individualResult.success && localityResult.success) {
      console.log(
        `✅ 批量更新完成: 报告 ${individualResult.severity.level} | 地区 ${localityResult.severity.level}`
      );

      return {
        success: true,
        individual: individualResult,
        locality: localityResult,
        message: "两个严重程度都已成功更新",
      };
    } else {
      console.warn(`⚠️ 批量更新部分失败:`);
      console.warn(
        `   报告更新: ${individualResult.success ? "✅" : "❌"} ${
          !individualResult.success ? individualResult.error : ""
        }`
      );
      console.warn(
        `   地区更新: ${localityResult.success ? "✅" : "❌"} ${
          !localityResult.success ? localityResult.error : ""
        }`
      );

      return {
        success: false,
        individual: individualResult,
        locality: localityResult,
        error: "部分更新失败",
        details: {
          individualFailed: !individualResult.success,
          localityFailed: !localityResult.success,
        },
      };
    }
  } catch (error) {
    console.error("❌ 批量更新严重程度失败:", error);
    return {
      success: false,
      error: error.message,
      individual: null,
      locality: null,
    };
  }
};
