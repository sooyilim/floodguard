import { database } from "../config/firebase";
import { ref, get } from "firebase/database";

export class ReliefCenterService {  // Get all relief centers in a specific state/district from Realtime Database
  static async getReliefCenters(state = null, district = null) {
    try {
      const reliefCentersRef = ref(database, "reliefCenters");
      const snapshot = await get(reliefCentersRef);

      const centers = [];
      if (snapshot.exists()) {
        const data = snapshot.val();
        Object.entries(data).forEach(([id, center]) => {
          // 只统计 status === "Active"
          if (
            center.status === "Active" &&
            (!state ||
              (center.state &&
                center.state.trim().toLowerCase() ===
                  state.trim().toLowerCase())) &&
            (!district ||
              (center.district &&
                center.district.trim().toLowerCase() ===
                  district.trim().toLowerCase()))
          ) {
            centers.push({
              id,
              name: center.name,
              centerName: center.name,
              latitude: center.latitude,
              longitude: center.longitude,
              capacity: center.capacity,
              contact: center.contactNumber,
              occupied: center.occupied || 0,
              status: center.status,
              state: center.state,
              district: center.district,
              locality: center.locality,
              createdAt: center.createdAt,
            });
          }
        });
      }

      centers.sort((a, b) =>
        (a.centerName || "").localeCompare(b.centerName || "")
      );
      return { success: true, data: centers };
    } catch (error) {
      console.error("Error fetching relief centers from Realtime DB:", error);
      return { success: false, error: error.message };
    }
  }

  // Get nearby relief centers based on user location
  static async getNearbyReliefCenters(userLocation, maxDistance = 50) {
    try {
      const allCenters = await this.getReliefCenters();

      if (!allCenters.success) {
        return allCenters;
      }

      const centersWithDistance = allCenters.data.map((center) => {
        const distance = this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          center.latitude,
          center.longitude
        );

        return {
          ...center,
          distance: distance,
        };
      });

      // Filter by distance and sort
      const nearbyCenters = centersWithDistance
        .filter((center) => center.distance <= maxDistance)
        .sort((a, b) => a.distance - b.distance);

      return { success: true, data: nearbyCenters };
    } catch (error) {
      console.error("Error fetching nearby relief centers:", error);
      return { success: false, error: error.message };
    }
  }

  // Assign user to relief center
  // static async assignUserToReliefCenter(userId, centerId, userRiskData) {
  //   try {
  //     // Get center information
  //     const centerDoc = await getDoc(doc(db, "users", centerId));
  //     if (!centerDoc.exists()) {
  //       throw new Error("Relief center not found");
  //     }

  //     const centerData = centerDoc.data();

  //     // Check capacity
  //     if (centerData.occupied >= centerData.capacity) {
  //       throw new Error("Relief center is at full capacity");
  //     }

  //     // Create assignment record
  //     const assignmentData = {
  //       userId: userId,
  //       centerId: centerId,
  //       assignedAt: new Date().toISOString(),
  //       status: "assigned", // assigned, arrived, cancelled
  //       riskLevel: userRiskData.riskLevel,
  //       riskScore: userRiskData.riskScore,
  //       priority: this.calculateAssignmentPriority(userRiskData),
  //       estimatedArrivalWindow: this.calculateArrivalWindow(
  //         userRiskData.riskLevel
  //       ),
  //     };

  //     // Add assignment to assignments collection
  //     const assignmentRef = await addDoc(
  //       collection(db, "assignments"),
  //       assignmentData
  //     );

  //     // Update relief center occupied count
  //     await updateDoc(doc(db, "users", centerId), {
  //       occupied: centerData.occupied + 1,
  //       lastUpdated: new Date().toISOString(),
  //     });

  //     // Update user assignment status
  //     await updateDoc(doc(db, "users", userId), {
  //       assignedCenterId: centerId,
  //       assignmentId: assignmentRef.id,
  //       assignmentStatus: "assigned",
  //       assignedAt: new Date().toISOString(),
  //     });

  //     return {
  //       success: true,
  //       data: {
  //         assignmentId: assignmentRef.id,
  //         centerName: centerData.name,
  //         centerAddress: centerData.address,
  //       },
  //     };
  //   } catch (error) {
  //     console.error("Error assigning user to relief center:", error);
  //     return { success: false, error: error.message };
  //   }
  // }

  // Find best available relief center for user
  static async findBestReliefCenter(userLocation, userRiskData) {
    try {
      const nearbyCenters = await this.getNearbyReliefCenters(userLocation);

      if (!nearbyCenters.success || nearbyCenters.data.length === 0) {
        return { success: false, error: "No relief centers found nearby" };
      }

      // Filter available centers (not at full capacity)
      const availableCenters = nearbyCenters.data.filter(
        (center) =>
          center.occupied < center.capacity && center.status === "active"
      );

      if (availableCenters.length === 0) {
        return {
          success: false,
          error: "All nearby relief centers are at full capacity",
        };
      }

      // Score centers based on distance, capacity, and user risk level
      const scoredCenters = availableCenters.map((center) => {
        let score = 0;

        // Distance factor (closer is better)
        const maxDistance = Math.max(
          ...availableCenters.map((c) => c.distance)
        );
        score += (1 - center.distance / maxDistance) * 40;

        // Capacity factor (more available space is better)
        const availableCapacity = center.capacity - center.occupied;
        const maxAvailable = Math.max(
          ...availableCenters.map((c) => c.capacity - c.occupied)
        );
        score += (availableCapacity / maxAvailable) * 30;

        // Priority matching (high-risk users get priority)
        if (
          userRiskData.riskLevel === "Very High" ||
          userRiskData.riskLevel === "High"
        ) {
          score += 30;
        }

        return {
          ...center,
          score: score,
        };
      });

      // Sort by score (highest first)
      scoredCenters.sort((a, b) => b.score - a.score);

      return { success: true, data: scoredCenters[0] };
    } catch (error) {
      console.error("Error finding best relief center:", error);
      return { success: false, error: error.message };
    }
  }

  // Calculate assignment priority based on user risk data
  // static calculateAssignmentPriority(userRiskData) {
  //   const riskLevelPriority = {
  //     "Very High": 5,
  //     High: 4,
  //     Moderate: 3,
  //     Low: 2,
  //     "Very Low": 1,
  //   };

  //   let priority = riskLevelPriority[userRiskData.riskLevel] || 1;

  //   // Adjust for specific factors
  //   if (userRiskData.components.priorityScore > 80) priority += 1;
  //   if (userRiskData.components.exposureScore > 80) priority += 1;

  //   return Math.min(priority, 5); // Cap at 5
  // }

  // Calculate estimated arrival window
  // static calculateArrivalWindow(riskLevel) {
  //   switch (riskLevel) {
  //     case "Very High":
  //       return "30 minutes";
  //     case "High":
  //       return "1 hour";
  //     case "Moderate":
  //       return "2 hours";
  //     default:
  //       return "4 hours";
  //   }
  // }

  // Mark user as arrived at relief center
  // static async markUserArrived(assignmentId, userId) {
  //   try {
  //     // Update assignment status
  //     await updateDoc(doc(db, "assignments", assignmentId), {
  //       status: "arrived",
  //       arrivedAt: new Date().toISOString(),
  //     });

  //     // Update user status
  //     await updateDoc(doc(db, "users", userId), {
  //       assignmentStatus: "arrived",
  //       arrivedAt: new Date().toISOString(),
  //     });

  //     return { success: true };
  //   } catch (error) {
  //     console.error("Error marking user as arrived:", error);
  //     return { success: false, error: error.message };
  //   }
  // }

  // Cancel user assignment (free up capacity)
  // static async cancelAssignment(assignmentId, userId, centerId) {
  //   try {
  //     // Update assignment status
  //     await updateDoc(doc(db, "assignments", assignmentId), {
  //       status: "cancelled",
  //       cancelledAt: new Date().toISOString(),
  //     });

  //     // Clear user assignment
  //     await updateDoc(doc(db, "users", userId), {
  //       assignedCenterId: null,
  //       assignmentId: null,
  //       assignmentStatus: null,
  //       assignedAt: null,
  //     });

  //     // Decrease relief center occupied count
  //     const centerDoc = await getDoc(doc(db, "users", centerId));
  //     if (centerDoc.exists()) {
  //       const centerData = centerDoc.data();
  //       await updateDoc(doc(db, "users", centerId), {
  //         occupied: Math.max(0, centerData.occupied - 1),
  //         lastUpdated: new Date().toISOString(),
  //       });
  //     }

  //     return { success: true };
  //   } catch (error) {
  //     console.error("Error cancelling assignment:", error);
  //     return { success: false, error: error.message };
  //   }
  // }

  static async getReliefCenterById(centerId) { //centerId = user.uid
    try {
      const centerRef = ref(database, `reliefCenters/${centerId}`);
      const snapshot = await get(centerRef);
      
      if (snapshot.exists()) {
        const centerData = snapshot.val();
        return {
          success: true,
          data: { 
            id: centerId, 
            ...centerData 
          }
        };
      } else {
        return {
          success: false,
          error: "Relief center not found"
        };
      }
    } catch (error) {
      console.error("Error getting relief center by ID:", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get assigned users for a relief center
  static async getAssignedUsers(centerId) {
    try {
      const assignmentsRef = collection(db, "assignments");
      const q = query(
        assignmentsRef,
        where("centerId", "==", centerId),
        where("status", "in", ["assigned", "arrived"]),
        orderBy("priority", "desc"),
        orderBy("assignedAt", "asc")
      );

      const snapshot = await getDocs(q);
      const assignments = [];

      for (const assignmentDoc of snapshot.docs) {
        const assignmentData = assignmentDoc.data();

        // Get user data
        const userDoc = await getDoc(doc(db, "users", assignmentData.userId));
        const userData = userDoc.exists() ? userDoc.data() : {};

        assignments.push({
          id: assignmentDoc.id,
          ...assignmentData,
          user: userData,
        });
      }

      return { success: true, data: assignments };
    } catch (error) {
      console.error("Error fetching assigned users:", error);
      return { success: false, error: error.message };
    }
  }

  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
