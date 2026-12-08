export class UserPriorityService {
  
  static calculatePriorityScore(userProfile) {
    let score = 0;

    // 年龄计算 (最高20分)
    if (userProfile.age < 5 || userProfile.age > 65) {
      score += 20;
    }

    // 洪水易发区域 (最高15分)
    if (userProfile.floodZone === "Yes") {
      score += 15;
    }

    // 🚶‍♂️ 行动能力 (最高30分)
    switch (userProfile.mobility) {
      case "Needs Assistance":
        score += 20;
        break;
      case "Bedridden":
        score += 30;
        break;
    //   case "Limited Mobility":
    //     score += 15;
    //     break;
    //   case "Mobile":
      default:
        score += 0;
        break;
    }

    // 🏠 建筑材料安全性 (最高10分)
    switch (userProfile.buildingMaterial) {
      case "Wood":
        score += 10; // 木结构最危险
        break;
      case "Unreinforced":
        score += 7; // 未加固砖结构危险
        break;
      case "Mix-material":
        score += 5; // 混合材料中等风险
        break;
      case "Reinforced":
      default:
        score += 0; // 钢筋混凝土最安全
        break;
    }

    // 🏢 楼层高度 (最高10分)
    switch (userProfile.storeys) {
      case "1":
        score += 10; // 一层最危险，容易被淹没
        break;
      case "2":
        score += 5; // 二层较危险
        break;
      case "3":
        score += 3; // 三层中等风险
        break;
      case "4+":
      default:
        score += 0; // 四层以上最安全，可避难到高层
        break;
    }


    // 🏥 健康状况 (最高70分)
    const healthConditions = userProfile.healthConditions || [];
    if (healthConditions.includes("Heart Disease")) score += 15;
    if (healthConditions.includes("Respiratory Issues")) score += 15;
    if (healthConditions.includes("Chronic Illness")) score += 15;
    if (healthConditions.includes("Pregnancy")) score += 10;
    if (healthConditions.includes("Infant")) score += 10;
    if (healthConditions.includes("Other")) score += 5;

    // 🚑 医疗援助需求 (最高20分)
    if (userProfile.medicalAssistance === "Yes") {
      score += 20;
    }

    // 转换为百分比 (基于175分满分)
    const normalizedScore = Math.min((score / 175) * 100, 100);
    
    console.log(`🎯 User Priority Calculation:
      Age: ${userProfile.age} (Score contribution: age-based)
      Flood Zone: ${userProfile.floodZone}
      Building Material: ${userProfile.buildingMaterial}
      Number of Storeys: ${userProfile.storeys}
      Mobility: ${userProfile.mobility}
      Health Conditions: ${healthConditions.join(', ') || 'None'}
      Medical Assistance: ${userProfile.medicalAssistance}
      Raw Score: ${score}/175
      Final Score: ${normalizedScore.toFixed(1)}%
    `);

    return normalizedScore;
  }


  static getPriorityLevel(score) {
    if (score >= 81) { // 80%
      return {
        level: "VERY HIGH",
        color: "#dc2626", // red-600
        description: "需要立即救援"
      };
    } else if (score >= 61) { // 60%
      return {
        level: "HIGH", 
        color: "#ea580c", // orange-600
        description: "高优先级救援"
      };
    } else if (score >= 41) { // 40%
      return {
        level: "MODERATE",
        color: "#ca8a04", // yellow-600
        description: "中等优先级"
      };
    } else if (score >= 21) { // 20%
      return {
        level: "LOW",
        color: "#16a34a", // green-600
        description: "低优先级"
      };
    } else {
      return {
        level: "VERY LOW",
        color: "#059669", // emerald-600
        description: "极低优先级"
      };
    }
  }


  static calculateUserPriority(userProfile) {
    const score = this.calculatePriorityScore(userProfile); //score = normalizedScore
    const priority = this.getPriorityLevel(score);
    
    return {
      score,
      level: priority.level,
      color: priority.color,
      description: priority.description,
      timestamp: new Date().toISOString()
    };
  }
}
