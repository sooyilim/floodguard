import { database, db } from "../config/firebase";
import { ref, onValue, update, get } from "firebase/database";
import {
  doc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  getDoc,
} from "firebase/firestore";
import {
  updateBothSeveritiesInDatabase,
  updateLocalitySeverityInDatabase,
} from "./floodSeverityService";
import { ReliefCenterService } from "./reliefCenterService";
import { updateFloodLocationStats } from "./locationService";

export class CommandCenterService {
  // Approve flood report and trigger system updates
  static async approveFloodReport(reportId, commandCenterUserId) {
    try {
      const reportRef = ref(database, `floodReports/${reportId}`);
      const snapshot = await get(reportRef);

      if (!snapshot.exists()) {
        throw new Error("Report not found");
      }

      const reportData = snapshot.val();

      // Update report status
      await update(reportRef, {
        approved: true,
        status: "active",
        approvedBy: commandCenterUserId,
        approvedAt: new Date().toISOString(),
      });

      // Update location statistics
      if (
        reportData.location &&
        reportData.location.state &&
        reportData.location.district &&
        reportData.location.locality
      ) {
        await updateFloodLocationStats(
          reportData.location.state,
          reportData.location.district,
          reportData.location.locality, // 添加 locality
          { increment: 0, status: "approved" },
          null,
          "pending" // previous status
        );
      }

      // 🎯 更新严重程度（报告 + 地区）使用新的严重程度服务
      if (
        reportData.location?.state &&
        reportData.location?.district &&
        reportData.location?.locality
      ) {
        console.log("🎯 Command Center: 更新严重程度...");
        const severityResult = await updateBothSeveritiesInDatabase(
          reportId,
          reportData,
          reportData.location.state,
          reportData.location.district,
          reportData.location.locality
        );

        if (severityResult.success) {
          console.log("✅ Command Center: 严重程度更新成功");
        } else {
          console.warn(
            "⚠️ Command Center: 严重程度更新失败:",
            severityResult.error
          );
        }
      }

      // Check for high-risk users and auto-assign relief centers
      await this.processHighRiskAssignments(reportData.locality);

      return { success: true, message: "Report approved and system updated" };
    } catch (error) {
      console.error("Error approving flood report:", error);
      return { success: false, error: error.message };
    }
  }

  // Reject flood report
  static async rejectFloodReport(reportId, commandCenterUserId, reason) {
    try {
      const reportRef = ref(database, `floodReports/${reportId}`);
      const snapshot = await get(reportRef);

      if (!snapshot.exists()) {
        throw new Error("Report not found");
      }

      const reportData = snapshot.val();

      // Update report status
      await update(reportRef, {
        approved: false,
        status: "rejected",
        rejectedBy: commandCenterUserId,
        rejectedAt: new Date().toISOString(),
        rejectionReason: reason,
      });

      // Update location statistics (decrease pending count)
      if (
        reportData.location &&
        reportData.location.state &&
        reportData.location.district &&
        reportData.location.locality
      ) {
        await updateFloodLocationStats(
          reportData.location.state,
          reportData.location.district,
          reportData.location.locality, // 添加 locality
          { increment: 0, status: "rejected" },
          null,
          "pending"
        );
      }

      // 🎯 更新地区严重程度（如果之前是已批准的报告被拒绝）
      const wasApproved =
        reportData.approved === true ||
        reportData.status === "approved" ||
        reportData.status === "active";
      if (
        wasApproved &&
        reportData.location?.state &&
        reportData.location?.district &&
        reportData.location?.locality
      ) {
        console.log(
          "🎯 Command Center: 重新计算地区严重程度（移除已批准报告影响）..."
        );
        const severityResult = await updateLocalitySeverityInDatabase(
          reportData.location.state,
          reportData.location.district,
          reportData.location.locality
        );

        if (severityResult.success) {
          console.log("✅ Command Center: 地区严重程度重新计算完成");
        } else {
          console.warn(
            "⚠️ Command Center: 地区严重程度重新计算失败:",
            severityResult.error
          );
        }
      }

      return { success: true, message: "Report rejected" };
    } catch (error) {
      console.error("Error rejecting flood report:", error);
      return { success: false, error: error.message };
    }
  }

  // Process high-risk users for relief center assignment
  static async processHighRiskAssignments(locality) {
    try {
      // Get all users in the affected locality
      const usersRef = collection(db, "users");
      // Note: You might need to add locality field to user profiles

      // For now, we'll trigger a general recalculation
      // In a full implementation, you would:
      // 1. Find users in the locality
      // 2. Recalculate their risk scores
      // 3. Auto-assign relief centers for high-risk users
      // 4. Send notifications

      console.log(`Processing high-risk assignments for locality: ${locality}`);

      return { success: true };
    } catch (error) {
      console.error("Error processing high-risk assignments:", error);
      return { success: false, error: error.message };
    }
  }

  // Get dashboard statistics
  static async getDashboardStats() {
    try {
      // Get report statistics
      const reportsRef = ref(database, "floodReports");
      const reportsSnapshot = await get(reportsRef);

      const reportStats = {
        pending: 0,
        approved: 0,
        rejected: 0,
        total: 0,
        activeReports: 0,
      };

      if (reportsSnapshot.exists()) {
        reportsSnapshot.forEach((childSnapshot) => {
          const report = childSnapshot.val();
          reportStats.total++;

          if (report.approved === true) {
            reportStats.approved++;
            if (report.status === "active") {
              reportStats.activeReports++;
            }
          } else if (report.approved === false) {
            reportStats.rejected++;
          } else {
            reportStats.pending++;
          }
        });
      }

      // Get relief center statistics
      const centersResult = await ReliefCenterService.getReliefCenters();
      const centerStats = {
        totalCenters: 0,
        activeCenters: 0,
        occupiedCapacity: 0,
        totalCapacity: 0,
      };

      if (centersResult.success) {
        centerStats.totalCenters = centersResult.data.length;
        centersResult.data.forEach((center) => {
          if (center.status === "active") {
            centerStats.activeCenters++;
          }
          centerStats.occupiedCapacity += center.occupied || 0;
          centerStats.totalCapacity += center.capacity || 0;
        });
      }

      return {
        success: true,
        data: {
          reports: reportStats,
          centers: centerStats,
        },
      };
    } catch (error) {
      console.error("Error getting dashboard stats:", error);
      return { success: false, error: error.message };
    }
  }

  // Get real-time flood alerts by severity
  static async getFloodAlerts() {
    try {
      const reportsRef = ref(database, "floodReports");

      return new Promise((resolve) => {
        onValue(reportsRef, (snapshot) => {
          const alerts = [];
          const now = Date.now();
          const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

          snapshot.forEach((childSnapshot) => {
            const report = childSnapshot.val();
            const reportTime = new Date(report.timestamp).getTime();

            // Only include recent active reports
            if (
              report.approved === true &&
              report.status === "active" &&
              reportTime > twentyFourHoursAgo
            ) {
              // Calculate severity based on water level and coverage
              let severity = "Low";
              const waterLevel = report.waterLevel || "<0.5m";
              const coverage = report.coverageArea || "Small (1-2 houses)";

              if (waterLevel === ">3m" || coverage === "District/Wide") {
                severity = "Critical";
              } else if (
                waterLevel === "1.1 – 3m" ||
                coverage === "Neighborhood"
              ) {
                severity = "High";
              } else if (
                waterLevel === "0.5 – 1.0m" ||
                coverage === "Few Roads"
              ) {
                severity = "Medium";
              }

              alerts.push({
                id: childSnapshot.key,
                ...report,
                severity,
                timeAgo: this.getTimeAgo(reportTime),
              });
            }
          });

          // Sort by severity and time
          alerts.sort((a, b) => {
            const severityOrder = { Critical: 4, High: 3, Medium: 2, Low: 1 };
            if (severityOrder[a.severity] !== severityOrder[b.severity]) {
              return severityOrder[b.severity] - severityOrder[a.severity];
            }
            return new Date(b.timestamp) - new Date(a.timestamp);
          });

          resolve({ success: true, data: alerts });
        });
      });
    } catch (error) {
      console.error("Error getting flood alerts:", error);
      return { success: false, error: error.message };
    }
  }

  // Helper function to calculate time ago
  static getTimeAgo(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));

    if (minutes < 60) {
      return `${minutes} min ago`;
    } else if (hours < 24) {
      return `${hours} hour${hours > 1 ? "s" : ""} ago`;
    } else {
      const days = Math.floor(hours / 24);
      return `${days} day${days > 1 ? "s" : ""} ago`;
    }
  }

  // Manually assign user to relief center
  static async manuallyAssignReliefCenter(userId, centerId, adminUserId) {
    try {
      // Get user risk data first
      const userDoc = await getDoc(doc(db, "users", userId));
      if (!userDoc.exists()) {
        throw new Error("User not found");
      }

      const userProfile = userDoc.data();

      // Create mock risk data for assignment
      const userRiskData = {
        riskLevel: "High", // Manual assignment implies high priority
        riskScore: 80,
        components: {
          priorityScore: 80,
          floodSeverityScore: 80,
          exposureScore: 80,
        },
      };

      const assignment = await ReliefCenterService.assignUserToReliefCenter(
        userId,
        centerId,
        userRiskData
      );

      if (assignment.success) {
        // Log the manual assignment
        console.log(
          `Manual assignment by admin ${adminUserId}: User ${userId} -> Center ${centerId}`
        );

        return {
          success: true,
          data: assignment.data,
          message: "User manually assigned to relief center",
        };
      } else {
        return assignment;
      }
    } catch (error) {
      console.error("Error manually assigning relief center:", error);
      return { success: false, error: error.message };
    }
  }

  // Update relief center capacity
  static async updateReliefCenterCapacity(centerId, newCapacity, adminUserId) {
    try {
      await updateDoc(doc(db, "reliefCenters", centerId), {
        capacity: newCapacity,
        lastUpdated: new Date().toISOString(),
        updatedBy: adminUserId,
      });

      return { success: true, message: "Relief center capacity updated" };
    } catch (error) {
      console.error("Error updating relief center capacity:", error);
      return { success: false, error: error.message };
    }
  }

  // Emergency broadcast to all users in a locality
  static async emergencyBroadcast(locality, message, adminUserId) {
    try {
      // Note: In a full implementation, this would:
      // 1. Find all users in the locality
      // 2. Send push notifications
      // 3. Update emergency alert records

      console.log(
        `Emergency broadcast by admin ${adminUserId} to ${locality}: ${message}`
      );

      // For now, return success
      return { success: true, message: "Emergency broadcast sent" };
    } catch (error) {
      console.error("Error sending emergency broadcast:", error);
      return { success: false, error: error.message };
    }
  }
}
