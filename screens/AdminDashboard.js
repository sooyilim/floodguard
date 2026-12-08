import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  StyleSheet,
  ScrollView,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ref, onValue, get, update } from "firebase/database";
import { database, auth } from "../config/firebase";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import ScreenWrapper from "../components/ScreenWrapper";
import Avatar from "../components/Avatar";
import moment from "moment";
import DropDownPicker from "react-native-dropdown-picker";
import { 
  calculateIndividualReportSeverity,
  updateBothSeveritiesInDatabase,
  updateLocalitySeverityInDatabase
} from "../services/floodSeverityService";
// import { CommandCenterService } from "../services/commandCenterService";

const AdminDashboard = ({ navigation }) => {
  // ========================================
  // 📊 STATE MANAGEMENT - 状态管理
  // ========================================
  
  // 1️⃣ 数据状态 - 存储报告和统计信息
  const [allReports, setAllReports] = useState([]);           // 所有报告原始数据
  const [filteredReports, setFilteredReports] = useState([]); // 过滤后的报告
  const [stats, setStats] = useState({                        // 统计数据
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  });

  // 2️⃣ UI状态 - 控制界面显示
  const [loading, setLoading] = useState(true);               // 加载状态
  const [refreshing, setRefreshing] = useState(false);        // 刷新状态

  // 3️⃣ 过滤器状态 - 控制数据筛选
  const [activeTab, setActiveTab] = useState("pending");      // 当前激活的标签页
  const [selectedState, setSelectedState] = useState("all");  // 选中的州
  const [selectedDistrict, setSelectedDistrict] = useState("all"); // 选中的地区

  // 4️⃣ 下拉菜单状态 - 控制UI交互
  const [stateOpen, setStateOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [stateItems, setStateItems] = useState([]);
  const [districtItems, setDistrictItems] = useState([]);
  const [filtersExpanded, setFiltersExpanded] = useState(true);

  // ========================================
  // 🗺️ GEOGRAPHIC DATA - 地理数据配置
  // ========================================
  const malaysiaNegeri = [
    { label: "All States", value: "all" },
    { label: "Johor", value: "Johor" },
    { label: "Kedah", value: "Kedah" },
    { label: "Kelantan", value: "Kelantan" },
    { label: "Melaka", value: "Melaka" },
    { label: "Negeri Sembilan", value: "Negeri Sembilan" },
    { label: "Pahang", value: "Pahang" },
    { label: "Perak", value: "Perak" },
    { label: "Perlis", value: "Perlis" },
    { label: "Pulau Pinang", value: "Pulau Pinang" },
    { label: "Sabah", value: "Sabah" },
    { label: "Sarawak", value: "Sarawak" },
    { label: "Selangor", value: "Selangor" },
    { label: "Terengganu", value: "Terengganu" },
    { label: "Kuala Lumpur", value: "Kuala Lumpur" },
    { label: "Labuan", value: "Labuan" },
    { label: "Putrajaya", value: "Putrajaya" },
  ];

  // ========================================
  // 🔄 EFFECTS 
  // ========================================

  // 1️⃣ 组件初始化
  useEffect(() => {
    setupReportsListener();  // 设置Firebase监听器
    setStateItems(malaysiaNegeri);  // 初始化州选项
  }, []);

  // 2️⃣ 当选中的州或报告数据变化时，更新地区选项
  useEffect(() => {
    console.log("AdminDashboard: ", { selectedState });
    updateDistrictOptions();
  }, [selectedState, allReports]);

  // 3️⃣ 当筛选条件变化时，重新应用过滤器
  useEffect(() => {
    applyFilters();
  }, [activeTab, selectedState, selectedDistrict, allReports]);

  // ========================================
  // 📡 DATA FETCHING - 数据获取
  // ========================================
  
  /**
   * 设置Firebase实时监听器
   * 功能：监听floodReports节点的变化，实时更新数据和统计
   */
  const setupReportsListener = () => {
    try {
      const reportsRef = ref(database, "floodReports");

      const unsubscribe = onValue(reportsRef, (snapshot) => {
        const reportsData = []; //reportsData = floodReports
        const statsData = { pending: 0, approved: 0, rejected: 0, total: 0 };

        snapshot.forEach((childSnapshot) => { 
          const report = { //reportsData 的子数据
            id: childSnapshot.key,
            ...childSnapshot.val(),
          };

          reportsData.push(report); //report=reportsData的子数据
          statsData.total++;

          // 根据状态统计
          if (report.status === "rejected" && report.approved === false) {
            statsData.rejected++;
          } else if (report.status === "active" && report.approved === true) {
            statsData.approved++;
          } else if (report.status === "pending" && report.approved === false) {
            statsData.pending++;
          }
        });

        // 按创建时间排序（最新的在前）
        reportsData.sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );

        console.log("📊 数据统计:", statsData); //{"approved": 1, "pending": 2, "rejected": 0, "total": 3}
        console.log("📝 报告数量:", reportsData.length); //3

        setAllReports(reportsData);
        setStats(statsData);
        setLoading(false);
        setRefreshing(false);
      });

      return () => unsubscribe();
    } catch (error) {
      console.error("Error setting up reports listener:", error);
      setLoading(false);
      setRefreshing(false);
    }
  };

  // ========================================
  // 🔍 FILTERING LOGIC - 过滤逻辑
  // ========================================
  
  /**
   * 更新地区选项
   * 功能：根据选中的州，动态生成对应的地区选项
   */
  const updateDistrictOptions = () => {    
    if (selectedState === "all") {
      // 获取地区
      const allDistricts = [
        ...new Set(
          allReports
            .map((report) => report.location?.district)
            .filter((district) => district) //过滤掉null/undefined的值
        ),
      ].sort(); //对地区名称按字母顺序排序

      const districtOptions = [
        { label: "All Districts", value: "all" },
        ...allDistricts.map((district) => ({
          label: district,
          value: district,
        })),
      ];

      setDistrictItems(districtOptions);
      console.log("📍 所有地区选项:", districtOptions.length);
    } else {
      // 获取选中州的地区
      const stateDistricts = [
        ...new Set(
          allReports
            .filter((report) => report.location?.state === selectedState)
            .map((report) => report.location?.district)
            .filter((district) => district)
        ),
      ].sort();

      const districtOptions = [
        { label: "All Districts", value: "all" },
        ...stateDistricts.map((district) => ({
          label: district,
          value: district,
        })),
      ];

      setDistrictItems(districtOptions);
      console.log(`📍 ${selectedState} 地区选项:`, districtOptions.length);
    }
  };

  /**
   * 应用过滤器
   * 功能：根据当前的筛选条件过滤报告数据
   */
  const applyFilters = () => {
    let filtered = allReports;
    const originalLength = filtered.length;

    // 1️⃣ 按状态过滤
    switch (activeTab) {
      case "pending":
        filtered = filtered.filter((report) => report.status === "pending");
        break;
      case "approved":
        filtered = filtered.filter(
          (report) => report.approved && report.status === "active"
        );
        break;
      case "rejected":
        filtered = filtered.filter(
          (report) => report.status === "rejected"
        );
        break;
    }
    console.log(`   状态过滤后 (${activeTab}):`, filtered.length);

    // Filter by state
    if (selectedState !== "all") {
      filtered = filtered.filter(
        (report) => report.location?.state === selectedState
      );
      console.log(`   州过滤后 (${selectedState}):`, filtered.length);
    }

    // Filter by district
    if (selectedDistrict !== "all") {
      filtered = filtered.filter(
        (report) => report.location?.district === selectedDistrict
      );
      console.log(`   地区过滤后 (${selectedDistrict}):`, filtered.length);
    }

    console.log("✅ 过滤完成，最终结果:", filtered.length);
    setFilteredReports(filtered);
  };

  // ========================================
  // 🎨 UI HELPER FUNCTIONS - UI辅助函数
  // ========================================
  
  /**
   * 获取状态徽章样式
   * 功能：根据报告状态返回对应的UI样式
   */
  const getStatusBadge = (report) => {
    if (report.status === "pending") {
      return {
        text: "PENDING",
        color: "#f39c12",
        bgColor: "#fff3cd",
        icon: "clock-outline",
      };
    } else if (report.approved && report.status === "active") {
      return {
        text: "APPROVED",
        color: "#27ae60",
        bgColor: "#d4edda",
        icon: "check-circle",
      };
    } else if (report.status === "rejected") {
      return {
        text: "REJECTED",
        color: "#e74c3c",
        bgColor: "#f8d7da",
        icon: "close-circle",
      };
    }
  };

  /**
   * 清理HTML文本
   * 功能：从HTML字符串中移除标签和实体
   */
  const cleanHtmlFromText = (htmlString) => {
    if (!htmlString) return "";

    // 移除HTML标签
    let cleanText = htmlString.replace(/<[^>]*>/g, "");

    // 解码常见的HTML实体
    cleanText = cleanText
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&nbsp;/g, " ");

    // 移除多余的空白
    cleanText = cleanText.trim().replace(/\s+/g, " ");

    return cleanText;
  };

  /**
   * 获取水位文本
   * 功能：将水位数值转换为可读文本
   */
  const getWaterLevelText = (value) => {
    const levels = {
      5: "<0.5m",
      10: "0.5-1.0m",
      12: "1.1-3m",
      15: ">3m",
    };
    return levels[value] || "Unknown";
  };

  /**
   * 获取覆盖范围文本
   * 功能：将覆盖范围数值转换为可读文本
   */
  const getCoverageText = (value) => {
    const coverage = {
      5: "Small (1-2 houses)",
      10: "Few Roads",
      15: "Neighborhood", 
      20: "District/Wide",
    };
    return coverage[value];
  };

  // ========================================
  // 🎯 EVENT HANDLERS - 事件处理函数
  // ========================================
  

  const onRefresh = () => {
    console.log("🔄 用户触发刷新");
    setRefreshing(true);
    setupReportsListener();
  };


  const getRiskLevel = (reportData) => {
    return calculateIndividualReportSeverity(reportData);
  };


  function renderTabButton(tab, label, count, icon) {
    const isActive = activeTab === tab;

    return (
      <TouchableOpacity
        style={[styles.tabButton, isActive && styles.activeTabButton]}
        onPress={() => {
          console.log(`🏷️ 切换到标签: ${tab}`);
          setActiveTab(tab);
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={hp(2)}
          color={isActive ? "white" : theme.colors.gray}
        />
        <Text style={[styles.tabText, isActive && styles.activeTabText]}>
          {label}
        </Text>
        <View style={[styles.countBadge, isActive && styles.activeCountBadge]}>
          <Text style={[styles.countText, isActive && styles.activeCountText]}>
            {count}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  /**
   * 渲染报告项
   * 功能：显示单个报告卡片，包含状态、描述、位置等信息
   */
  const renderReportItem = ({ item }) => {
    const statusBadge = getStatusBadge(item);
    const cleanDescription = cleanHtmlFromText(item.description);
    const risk = getRiskLevel(item); 

    return (
      <TouchableOpacity
        style={styles.reportCard}
        onPress={() => {
          navigation.navigate("ReportReview", { report: item });
        }}
      >
        {/* 报告头部 - 用户信息和状态 */}
        <View style={styles.reportHeader}>
          <Avatar
            uri={item.userImage}
            size={hp(5)}
            rounded={theme.radius.full}
          />
          <View style={styles.reportInfo}>
            <Text style={styles.username}>{item.username}</Text>
            <Text style={styles.reportTime}>
              {moment(item.createdAt).fromNow()}
            </Text>
          </View>
          <View style={styles.statusAndRiskContainer}>
            {/* 状态徽章 */}
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusBadge.bgColor },
              ]}
            >
              <MaterialCommunityIcons
                name={statusBadge.icon}
                size={14}
                color={statusBadge.color}
              />
              <Text style={[styles.statusText, { color: statusBadge.color }]}>
                {statusBadge.text}
              </Text>
            </View>
            {/* 风险等级徽章 */}
            <View style={[styles.riskBadge, { backgroundColor: risk.color }]}>
              <Text style={styles.riskText}>{risk.level}</Text>
            </View>
          </View>
        </View>

        {/* 报告描述 */}
        <Text style={styles.reportDescription} numberOfLines={2}>
          {cleanDescription}
        </Text>

        {/* 1. Coverage Area */}
        <View style={styles.detailRow}>
          <MaterialCommunityIcons
            name="home-group"
            size={16}
            color="#e67e22"
          />
          <Text style={styles.detailLabel}>Coverage Area:</Text>
          <Text style={styles.detailValue}>
            {getCoverageText(item.coverageArea)}
          </Text>
        </View>

        {/* 2. Water Level */}
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="water" size={16} color="#3498db" />
          <Text style={styles.detailLabel}>Water Level:</Text>
          <Text style={styles.detailValue}>
            {getWaterLevelText(item.waterLevel)}
          </Text>
        </View>

        {/* 3. Risk Score */}
        <View style={styles.detailRow}>
          <MaterialCommunityIcons
            name="message-alert"
            size={16}
            color="#e62222ff"
          />
          <Text style={styles.detailLabel}>Risk Score:</Text>
          <Text style={styles.detailValue}>
            {risk.indSeverityScore}/100
          </Text>
        </View>

        {/* 4. Location */}
        <View style={styles.detailRow}>
          <MaterialCommunityIcons
            name="map-marker"
            size={16}
            color="#27ae60"
          />
          <Text style={styles.detailLabel}>Location:</Text>
          <Text style={styles.detailValue}>
            {item.location?.locality}, {item.location?.district}
          </Text>
        </View>

        {/* 操作提示 */}
        <View style={styles.actionHint}>
          <Text style={styles.actionText}>Tap to review →</Text>
        </View>
      </TouchableOpacity>
    );
  };

  /**
   * 渲染头部组件
   * 功能：显示页面标题、统计数据、筛选器等
   */
  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Main Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Report Review & Approval</Text>
        </View>
      </View>

      {/* Stats Overview */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <MaterialCommunityIcons
            name="clock-outline"
            size={24}
            color="#f39c12"
          />
          <Text style={styles.statNumber}>{stats.pending}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <MaterialCommunityIcons
            name="check-circle"
            size={24}
            color="#27ae60"
          />
          <Text style={styles.statNumber}>{stats.approved}</Text>
          <Text style={styles.statLabel}>Approved</Text>
        </View>
        <View style={styles.statCard}>
          <MaterialCommunityIcons
            name="close-circle"
            size={24}
            color="#e74c3c"
          />
          <Text style={styles.statNumber}>{stats.rejected}</Text>
          <Text style={styles.statLabel}>Rejected</Text>
        </View>
        <View style={styles.statCard}>
          <MaterialCommunityIcons
            name="file-document"
            size={24}
            color="#34495e"
          />
          <Text style={styles.statNumber}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
      </View>

      {/* Status Filter Tabs */}
      <View style={styles.tabsContainer}>
        {renderTabButton("pending", "Pending", stats.pending, "clock-outline")}
        {renderTabButton("approved", "Approved", stats.approved, "check-circle")}
        {renderTabButton("rejected", "Rejected", stats.rejected, "close-circle")}
      </View>

      {/* 🗺️ 地理位置筛选器 */}
      <View style={[styles.filtersContainer, { zIndex: 3000 }]}>
        <Text style={styles.filterTitle}>📍 Filter by Location</Text>

        {filtersExpanded && (
          <View style={styles.dropdownRow}>
            {/* 州选择器 */}
            <View style={[styles.dropdownContainer, { zIndex: 2000 }]}>
              <Text style={styles.dropdownLabel}>State:</Text>
              <DropDownPicker
                open={stateOpen}
                value={selectedState}
                items={stateItems}
                setOpen={setStateOpen}
                setValue={setSelectedState}
                setItems={setStateItems}
                placeholder="Select State"
                style={styles.dropdown}
                textStyle={styles.dropdownText}
                dropDownContainerStyle={styles.dropdownList}
                zIndex={2000}
                zIndexInverse={1000}
                listMode="SCROLLVIEW"
                scrollViewProps={{ nestedScrollEnabled: true }}
                maxHeight={200}
                searchable={false}
                onSelectItem={(item) => {
                  console.log("🗺️ 选择州:", item.value);
                }}
              />
            </View>

            {/* 地区选择器 */}
            <View style={[styles.dropdownContainer, { zIndex: 1000 }]}>
              <Text style={styles.dropdownLabel}>District:</Text>
              <DropDownPicker
                open={districtOpen}
                value={selectedDistrict}
                items={districtItems}
                setOpen={setDistrictOpen}
                setValue={setSelectedDistrict}
                setItems={setDistrictItems}
                placeholder="Select District"
                style={styles.dropdown}
                textStyle={styles.dropdownText}
                dropDownContainerStyle={styles.dropdownList}
                zIndex={1000}
                zIndexInverse={2000}
                listMode="SCROLLVIEW"
                scrollViewProps={{ nestedScrollEnabled: true }}
                maxHeight={200}
                searchable={false}
                onSelectItem={(item) => {
                  console.log("🏘️ 选择地区:", item.value);
                }}
              />
            </View>
          </View>
        )}
      </View>

      {/* 📋 结果摘要 */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsTitle}>
          {filteredReports.length} {activeTab} report
          {filteredReports.length !== 1 ? "s" : ""}
          {selectedState !== "all" && ` in ${selectedState}`}
          {selectedDistrict !== "all" && `, ${selectedDistrict}`}
        </Text>
      </View>
    </View>
  );

  // ========================================
  // 📱 MAIN RENDER - 主渲染
  // ========================================

  // 加载状态
  if (loading) {
    return (
      <ScreenWrapper>
        <View style={styles.loadingContainer}>
          <MaterialCommunityIcons
            name="loading"
            size={hp(4)}
            color={theme.colors.primary}
          />
          <Text style={styles.loadingText}>Loading reports...</Text>
        </View>
      </ScreenWrapper>
    );
  }

  // 主界面
  return (
    <ScreenWrapper>
      <FlatList
        data={filteredReports}
        keyExtractor={(item) => item.id}
        renderItem={renderReportItem}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={hp(6)}
              color={theme.colors.textLight}
            />
            <Text style={styles.emptyText}>No {activeTab} reports found</Text>
            <Text style={styles.emptySubText}>
              {selectedState !== "all" || selectedDistrict !== "all"
                ? "Try adjusting your location filters"
                : `No reports with ${activeTab} status`}
            </Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: theme.colors.white,
  },
  headerContainer: {
    backgroundColor: theme.colors.white,
    paddingBottom: hp(2),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: wp(4),
    paddingVertical: hp(2),
  },
  headerTitle: {
    fontSize: hp(2.8),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
    marginBottom: hp(2),
  },
  headerSubtitle: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    marginTop: hp(0.2),
  },
  profileButton: {
    padding: wp(2),
  },

  // Stats Section
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: wp(4),
    marginBottom: hp(2),
  },
  statCard: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    borderRadius: theme.radius.md,
    padding: hp(1.5),
    alignItems: "center",
    marginHorizontal: wp(1),
  },
  statNumber: {
    fontSize: hp(2.2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
    marginTop: hp(0.5),
  },
  statLabel: {
    fontSize: hp(1.2),
    color: theme.colors.textLight,
    marginTop: hp(0.2),
  },
  // Tabs Section
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: wp(4),
    marginBottom: hp(2),
    gap: wp(2),
  },
  tabButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: hp(1.2),
    paddingHorizontal: wp(3),
    borderRadius: theme.radius.md,
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: theme.colors.gray100,
    gap: wp(2),
  },
  activeTabButton: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  tabText: {
    fontSize: hp(1.4),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textLight,
  },
  activeTabText: {
    color: "white",
  },
  countBadge: {
    backgroundColor: "white",
    borderRadius: theme.radius.full,
    paddingHorizontal: wp(2),
    paddingVertical: hp(0.2),
    minWidth: wp(6),
    alignItems: "center",
  },
  activeCountBadge: {
    backgroundColor: theme.colors.primary,
  },
  countText: {
    fontSize: hp(1.2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  activeCountText: {
    color: theme.colors.textDark,
  },
  filtersContainer: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(2),
    backgroundColor: "#f8f9fa",
    marginBottom: hp(1),
    zIndex: 3000,
  },
  filterHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: hp(1.5),
  },
  filterTitle: {
    fontSize: hp(1.6),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textDark,
    marginBottom: hp(1.5),
  },
  dropdownRow: {
    flexDirection: "row",
    gap: wp(3),
  },
  dropdownContainer: {
    flex: 1,
  },
  dropdownLabel: {
    fontSize: hp(1.4),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
    marginBottom: hp(0.5),
  },
  dropdown: {
    backgroundColor: "white",
    borderColor: theme.colors.gray100,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    minHeight: hp(5),
    zIndex: 5000,
  },
  dropdownText: {
    fontSize: hp(1.4),
    color: theme.colors.textDark,
  },
  dropdownList: {
    backgroundColor: "white",
    borderColor: theme.colors.gray100,
    borderWidth: 1,
    borderRadius: theme.radius.md,
  },

  // Results Header
  resultsHeader: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(1),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray100,
  },
  resultsTitle: {
    fontSize: hp(1.6),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textDark,
  },

  // Report Cards
  reportCard: {
    backgroundColor: theme.colors.white,
    marginHorizontal: wp(4),
    marginBottom: hp(2),
    borderRadius: theme.radius.lg,
    padding: hp(2),
    borderWidth: 1,
    borderColor: theme.colors.gray100,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: -1,
  },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: hp(1),
  },
  reportInfo: {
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
  statusAndRiskContainer: {
    alignItems: "flex-end",
    gap: hp(0.5),
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: wp(2),
    paddingVertical: hp(0.5),
    borderRadius: theme.radius.sm,
    gap: 4,
  },
  statusText: {
    fontSize: hp(1.2),
    fontWeight: theme.fonts.bold,
  },
  riskBadge: {
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.5),
    borderRadius: theme.radius.md,
    minWidth: wp(15),
    alignItems: "center",
  },
  riskText: {
    color: "white",
    fontSize: hp(1.2),
    fontWeight: theme.fonts.bold,
  },
  riskScoreContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: hp(1),
    gap: wp(1),
  },
  riskScoreText: {
    fontSize: hp(1.4),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
  },
  reportDescription: {
    fontSize: hp(1.6),
    color: theme.colors.text,
    lineHeight: hp(2.2),
    marginBottom: hp(1),
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: hp(0.8),
    gap: wp(2),
  },
  detailLabel: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    flex: 1,
  },
  detailValue: {
    fontSize: hp(1.4),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
    flex: 1.5,
  },
  actionHint: {
    alignItems: "center",
    paddingTop: hp(1),
    borderTopWidth: 1,
    borderTopColor: theme.colors.gray100,
    marginTop: hp(1),
  },
  actionText: {
    fontSize: hp(1.4),
    color: theme.colors.primary,
    fontWeight: theme.fonts.medium,
  },

  // Loading & Empty States
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: hp(2),
  },
  loadingText: {
    fontSize: hp(1.8),
    color: theme.colors.textLight,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: hp(),
    gap: hp(1),
    zIndex: -1,
  },
  emptyText: {
    fontSize: hp(2),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textLight,
  },
  emptySubText: {
    fontSize: hp(1.6),
    color: theme.colors.textLight,
    textAlign: "center",
  },
});

export default AdminDashboard;
