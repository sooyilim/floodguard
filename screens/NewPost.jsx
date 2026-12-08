import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  Pressable,
  Modal,
  Keyboard,
  TouchableWithoutFeedback
} from "react-native";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { ref, set, update, push, remove, get } from "firebase/database";
import { database, auth, storage, db } from "../config/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
} from "firebase/storage";
import * as ImagePicker from "expo-image-picker";
import { Video } from "expo-av";
import RichTextEditor from "../components/RichTextEditor";
import ScreenWrapper from "../components/ScreenWrapper";
import BackButton from "../components/backButton";
import ARMeasurement from "../components/ARMeasurement";
import * as Location from "expo-location";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { updateFloodLocationStats } from "../services/locationService";
import { updateIndividualReportSeverityInDatabase } from "../services/floodSeverityService";
import HumanScaleMeasurement from "../components/HumanScaleMeasurement";

const NewPost = ({ navigation, route }) => {
  // ========================================
  // SETUP
  // ========================================
  const { post, isEditing } = route.params || {};
  const user = auth.currentUser;
  const editor = useRef(null);
  const bodyRef = useRef(post?.body || "");

  // ========================================
  // STATE MANAGEMENT
  // ========================================
  const [content, setContent] = useState(post?.body || "");
  const [username, setUsername] = useState("");
  const [submissionStatus, setSubmissionStatus] = useState("draft"); // 'draft', 'submitting', 'pending'

  // 提交状态
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // 洪水报告特定状态
  const [waterLevel, setWaterLevel] = useState(post?.waterLevel || null);
  const [coverageArea, setCoverageArea] = useState(post?.coverageArea || null);
  const [showARMeasurement, setShowARMeasurement] = useState(false);

  // 媒体文件状态
  const [file, setFile] = useState(null);

  // 位置相关状态
  const [useCurrentLocation, setUseCurrentLocation] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [showMap, setShowMap] = useState(false);

  // ========================================
  // CONFIGURATION DATA
  // ========================================
  const coverageOptions = [
    { label: "Small (1-2 houses)", value: 5 },
    { label: "Few Roads", value: 10 },
    { label: "Neighborhood", value: 15 },
    { label: "District/Wide", value: 20 },
  ];

  const waterLevelOptions = [
    { label: "<0.5m", value: 5 },
    { label: "0.5 – 1.0m", value: 10 },
    { label: "1.1 – 3m", value: 12 },
    { label: ">3m", value: 15 },
  ];

  // ========================================
  // EFFECTS
  // ========================================
  // 1. 获取用户数据 (组件加载时)
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        if (user) {
          const userRef = doc(db, "users", user.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            setUsername(userSnap.data().username || "User");
          } else {
            console.log("No user data found");
          }
        }
      } catch (error) {
        console.log("Error fetching user data:", error);
      }
    };
    fetchUserData();
  }, [user]);

  // 2. Edit现有report时
  useEffect(() => {
    console.log("🔄 Edit - NewPost useEffect triggered");
    console.log("🔄 Route params:", route.params);

    if (post && isEditing) {
      console.log("🔧 EDITING MODE - Setting initial values");
      console.log("📊 Full Post object:", JSON.stringify(post, null, 2));
      console.log("📊 Post data received:", {
        coverageArea: post.coverageArea,
        waterLevel: post.waterLevel,
        location: post.location,
        body: post.body,
      });

      // 设置内容
      setContent(post.body || "");
      bodyRef.current = post.body || "";

      // 设置覆盖面积和水位（类型转换）
      const savedCoverageArea = post.coverageArea;
      const savedWaterLevel = post.waterLevel;

      const coverageAreaValue =
        typeof savedCoverageArea === "string"
          ? parseInt(savedCoverageArea)
          : savedCoverageArea;
      const waterLevelValue =
        typeof savedWaterLevel === "string"
          ? parseInt(savedWaterLevel)
          : savedWaterLevel;

      setCoverageArea(coverageAreaValue || null);
      setWaterLevel(waterLevelValue || null);

      // 设置位置数据
      if (post.location) {
        console.log("📍 Setting location:", post.location);
        setSelectedLocation(post.location);

        // 保留原始位置偏好
        if (post.locationMethod !== undefined) {
          const wasCurrentLocation = post.locationMethod === "current";
          setUseCurrentLocation(wasCurrentLocation);
          console.log(
            "📍 Restored location method:",
            wasCurrentLocation ? "current" : "map"
          );
        } else {
          setUseCurrentLocation(false);
          console.log(
            "📍 No stored location method, defaulting to map selection"
          );
        }
      }

      // 设置文件
      if (post.fileUrl) {
        console.log("📁 Setting file:", post.fileUrl);
        setFile({
          uri: post.fileUrl,
          type: post.fileType === "image" ? "image/jpeg" : "video/mp4",
        });
      }

      console.log("✅ All editing values set");
    }
  }, [post, isEditing]);

  // 3. 状态变化调试 (开发用)
  useEffect(() => {
    console.log(
      "🔄 State changed - coverageArea:",
      coverageArea,
      typeof coverageArea
    );
    console.log(
      "🔄 State changed - waterLevel:",
      waterLevel,
      typeof waterLevel
    );
  }, [coverageArea, waterLevel]);

  // 4. 设置编辑器内容 (编辑器准备好时)
  useEffect(() => {
    if (editor.current && post?.body) {
      console.log("Setting editor content:", post.body);
      editor.current.setContentHTML(post.body);
    }
  }, [editor.current, post?.body]);

  // 5. 设置导航栏按钮 (内容或状态变化时)
  useEffect(() => {
    if (isEditing) {
      navigation.setOptions({
        title: "Edit Post",
        headerRight: () => (
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={!content.trim() || isSubmitting}
            style={styles.submitButton}
          >
            <Text
              style={[
                styles.submitButtonText,
                (!content.trim() || isSubmitting) && styles.disabledButton,
              ]}
            >
              Update
            </Text>
          </TouchableOpacity>
        ),
      });
    } else {
      navigation.setOptions({
        title: "New Post",
        headerRight: () => (
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={!content.trim() || isSubmitting}
            style={styles.submitButton}
          >
            <Text
              style={[
                styles.submitButtonText,
                (!content.trim() || isSubmitting) && styles.disabledButton,
              ]}
            >
              Post
            </Text>
          </TouchableOpacity>
        ),
      });
    }
  }, [content, isSubmitting, isEditing]);

  // ========================================
  // EVENT HANDLERS
  // ========================================

  // **AR测量完成处理**
  const handleMeasurementComplete = (measurement) => {
    // 根据测量值选择合适的水位选项
    let selectedLevel = null;
    if (measurement < 0.5) {
      selectedLevel = 5; // "<0.5m"
    } else if (measurement <= 1.0) {
      selectedLevel = 10; // "0.5 – 1.0m"
    } else if (measurement <= 3.0) {
      selectedLevel = 12; // "1.1 – 3m"
    } else {
      selectedLevel = 15; // ">3m"
    }

    setWaterLevel(selectedLevel);
    setShowARMeasurement(false);
  };

  // **user 选current location的时候 *不是select on map的时候**
  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Location permission is required for flood reporting"
        );
        return null;
      }

      const location = await Location.getCurrentPositionAsync({});

      // 获取地址详情
      const address = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      const locationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        // address: address[0] || {},
        state: address[0]?.region || "",
        district: address[0]?.subregion || "",
        locality: address[0]?.city || address[0]?.district || "",
        // timestamp: new Date().toISOString(),
      };

      setSelectedLocation(locationData);
      return locationData;
    } catch (error) {
      console.error("Error getting location:", error);
      Alert.alert(
        "Location Error",
        "Unable to get your location. Please try again."
      );
      return null;
    }
  };

  const onPick = async (isImage) => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please grant media library permissions to upload images/videos."
        );
        return;
      }

      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: isImage
          ? ImagePicker.MediaTypeOptions.Images
          : ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.7,
        ...(isImage && { aspect: [4, 3] }),
      });

      if (!result.canceled) {
        setFile(result.assets[0]);
      }
    } catch (error) {
      console.error("Error picking media:", error);
      Alert.alert("Error", "Failed to select media. Please try again.");
    }
  };

  const getFileType = (file) => {
    if (!file) return null;
    const type = file.type || file.uri;
    if (type.includes("image")) return "image";
    if (type.includes("video")) return "video";
    return null;
  };

  const uploadFile = async () => {
    if (!file) return null;
    setUploading(true);

    try {
      const response = await fetch(file.uri);
      const blob = await response.blob();

      const user = auth.currentUser;
      if (!user) throw new Error("User not authenticated");

      const filename = file.uri.split("/").pop();
      const fileRef = storageRef(
        storage,
        `posts/${user.uid}/${Date.now()}_${filename}`
      );

      return new Promise((resolve, reject) => {
        const uploadTask = uploadBytesResumable(fileRef, blob);

        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress =
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            console.log("Upload is " + progress + "% done");
          },
          (error) => {
            setUploading(false);
            reject(error);
          },
          async () => {
            try {
              const downloadURL = await getDownloadURL(fileRef);
              setUploading(false);
              resolve(downloadURL);
            } catch (error) {
              setUploading(false);
              reject(error);
            }
          }
        );
      });
    } catch (error) {
      setUploading(false);
      throw error;
    }
  };

  const handleSubmit = async () => {
    if ((!content.trim() && !file) || !coverageArea || !waterLevel) {
      Alert.alert(
        "Incomplete Report",
        "Please provide:\n• Description or photo\n• Coverage area\n• Water level"
      );
      return;
    }

    if (!user) {
      Alert.alert("Error", "You must be signed in to submit a flood report");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmissionStatus("submitting");

      // 获取位置（当前位置或选择的位置）
      const reportLocation = selectedLocation || (await getCurrentLocation());
      if (!reportLocation) {
        setIsSubmitting(false);
        setSubmissionStatus("draft");
        return;
      }

      const fileUrl = file ? await uploadFile() : null;

      if (isEditing) {
        const reportRef = ref(database, `floodReports/${post.id}`);
        const timestamp = new Date().toISOString();

        const updateData = {
          description: content.trim(),
          coverageArea,
          waterLevel,
          fileUrl,
          fileType: file ? getFileType(file) : null,
          location: reportLocation,
          locationMethod: useCurrentLocation ? "current" : "map",
          updatedAt: timestamp,
          lastActivity: timestamp,
          status: "pending",
          approved: false,
        };

        await update(reportRef, updateData);

        try {
          const severityResult = await updateIndividualReportSeverityInDatabase(
            post.id,
            updateData
          );

          if (severityResult.success) {
            console.log(
              `✅ 报告严重程度已更新: ${severityResult.severity.normalizedScore} - ${severityResult.severity.level}`
            );
          } else {
            console.warn("⚠️ 报告严重程度更新失败:", severityResult.error);
          }
        } catch (severityError) {
          console.warn("Failed to update report severity:", severityError);
        }
        Alert.alert(
          "Report Updated",
          "Your flood report has been updated and sent for re-approval.",
          [{ text: "OK", onPress: () => navigation.goBack() }]
        );
      } else {
        // 创建新洪水报告
        const newReportRef = push(ref(database, "floodReports"));
        const timestamp = new Date().toISOString();

        const reportData = {
          id: newReportRef.key,
          // type: "flood_report",

          userId: user.uid,
          username: username || user.displayName || "Anonymous User",
          userImage: user.photoURL,

          description: content.trim(),
          fileUrl,
          fileType: file ? getFileType(file) : null,

          coverageArea,
          waterLevel,

          location: reportLocation,
          locationMethod: useCurrentLocation ? "current" : "map",

          createdAt: timestamp,
          updatedAt: timestamp,
          lastActivity: timestamp,

          status: "pending",
          approved: false,
          // supportCount: 0,

          floodDuration: {
            startTime: timestamp,
            endTime: null,
            // isOngoing: false,
            durationHours: 0,
            lastUpdated: timestamp,
          },
        };

        // 保存主报告
        await set(newReportRef, reportData);

        // floodSeverityService.js
        // UPDATE Individual Report Severity
        // to FloodReports
        try {
          console.log("🎯 计算并保存单个报告严重程度...");
          const severityResult = await updateIndividualReportSeverityInDatabase(
            reportData.id,
            reportData
          );

          if (severityResult.success) {
            console.log(
              `✅ 报告严重程度已更新: ${severityResult.severity.color} - ${severityResult.severity.level} - ${severityResult.severity.indSeverityScore}`
            );
          } else {
            console.warn("⚠️ 报告严重程度更新失败:", severityResult.error);
          }
        } catch (severityError) {
          console.warn("Failed to update report severity:", severityError);
        }

        // 更新位置统计 - 使用统一的 locationService
        if (
          reportData.location.state &&
          reportData.location.district &&
          reportData.location.locality
        ) {
          try {
            console.log("� DEBUG - 使用 locationService 更新位置统计:", {
              state: reportData.location.state,
              district: reportData.location.district,
              locality: reportData.location.locality,
            });

            // locationService.js
            await updateFloodLocationStats(
              reportData.location.state,
              reportData.location.district,
              reportData.location.locality,
              { increment: 0, status: "pending" },
              null,
              null,
              {
                latitude: reportData.location.latitude,
                longitude: reportData.location.longitude,
              }
            );
            console.log(
              "✅ Location stats updated: pendingReports +1, severity calculated"
            );
          } catch (locationError) {
            console.warn("Failed to update location stats:", locationError);
          }
        } else {
          console.warn("❌ 缺少完整位置信息:", reportData.location);
        }

        Alert.alert(
          "Report Submitted",
          "Your flood report has been sent to the Command Center for verification.",
          [{ text: "OK", onPress: () => navigation.goBack() }]
        );
      }

      setSubmissionStatus("pending");
    } catch (error) {
      console.error("Error submitting flood report:", error);
      Alert.alert(
        "Submission Failed",
        "Failed to submit report. Please try again."
      );
      setSubmissionStatus("draft");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenWrapper>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible ={false}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <BackButton style={styles.backButton} />
              <Text style={styles.title}>
                {isEditing ? "Edit Flood Report" : "Report Flood Incident"}
              </Text>
            </View>

            <View style={styles.profileContainer}>
              <Image
                source={
                  user?.photoURL
                    ? { uri: user.photoURL }
                    : require("../assets/profile.png")
                }
                style={styles.profilePic}
              />
              <View style={styles.textContainer}>
                <Text style={styles.username}>
                  {username || user?.displayName || "User"}
                </Text>
              </View>

              <View style={{ width: "100%", marginTop: 10 }}>
                <Text style={{ fontWeight: "bold", marginBottom: 5 }}>
                  Coverage Area {coverageArea && `(Selected: ${coverageArea})`}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    marginBottom: 10,
                  }}
                >
                  {coverageOptions.map((opt) => {
                    const isSelected = coverageArea === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        style={{
                          backgroundColor: isSelected
                            ? theme.colors.primary
                            : "#eee",
                          padding: 8,
                          borderRadius: 8,
                          marginRight: 8,
                          marginBottom: 8,
                        }}
                        onPress={() => {
                          setCoverageArea(opt.value);
                        }}
                      >
                        <Text
                          style={{
                            color: isSelected ? "#fff" : "#333",
                          }}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={{ width: "100%", marginTop: 10 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontWeight: "bold", marginBottom: 5 }}>
                      Water Level
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowARMeasurement(true)}
                      style={styles.arButton}
                    >
                      <Text style={styles.arButtonText}>
                        Human Scale Measurement
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {showARMeasurement && (
                    <Modal
                      visible={showARMeasurement}
                      animationType="slide"
                      transparent={true}
                    >
                      <View style={styles.arModalOverlay}>
                        <View style={styles.arModalContent}>
                          <View style={styles.arModalHeader}>
                            <Text style={styles.arModalTitle}>
                              Water Level Measurement
                            </Text>
                            <TouchableOpacity
                              style={styles.arModalCloseBtn}
                              onPress={() => setShowARMeasurement(false)}
                            >
                              <MaterialCommunityIcons
                                name="close"
                                size={24}
                                color="#333"
                              />
                            </TouchableOpacity>
                          </View>
                          <View style={styles.arModalWebView}>
                            <HumanScaleMeasurement
                              onComplete={(score) => {
                                setWaterLevel(score); // 这里自动选中分数
                                setShowARMeasurement(false);
                              }}
                              onCancel={() => setShowARMeasurement(false)}
                            />
                          </View>
                        </View>
                      </View>
                    </Modal>
                  )}
                </View>
                <Text
                  style={{
                    fontWeight: "bold",
                    marginBottom: 5,
                    color: theme.colors.text,
                  }}
                >
                  Water Level (Required){" "}
                  {waterLevel && `(Selected: ${waterLevel})`} *
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {waterLevelOptions.map((opt) => {
                    const isSelected = waterLevel === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        style={{
                          backgroundColor: isSelected
                            ? theme.colors.primary
                            : "#eee",
                          padding: 8,
                          borderRadius: 8,
                          marginRight: 8,
                          marginBottom: 8,
                        }}
                        onPress={() => {
                          setWaterLevel(opt.value);
                        }}
                      >
                        <Text
                          style={{
                            color: isSelected ? "#fff" : "#333",
                          }}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={styles.locationSection}>
                <Text style={styles.sectionTitle}>Flood Location *</Text>

                <View style={styles.locationOptions}>
                  <TouchableOpacity
                    style={[
                      styles.locationButton,
                      useCurrentLocation && styles.selectedButton,
                    ]}
                    onPress={() => {
                      setUseCurrentLocation(true);
                      getCurrentLocation();
                    }}
                  >
                    <MaterialCommunityIcons
                      name="crosshairs-gps"
                      size={20}
                      color={useCurrentLocation ? "#fff" : "#333"}
                    />
                    <Text
                      style={[
                        styles.buttonText,
                        useCurrentLocation && styles.selectedButtonText,
                      ]}
                    >
                      Use Current Location
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.locationButton,
                      !useCurrentLocation && styles.selectedButton,
                    ]}
                    onPress={() => {
                      setUseCurrentLocation(false);
                      setShowMap(true);
                    }}
                  >
                    <MaterialCommunityIcons
                      name="map-marker"
                      size={20}
                      color={!useCurrentLocation ? "#fff" : "#333"}
                    />
                    <Text
                      style={[
                        styles.buttonText,
                        !useCurrentLocation && styles.selectedButtonText,
                      ]}
                    >
                      Select on Map
                    </Text>
                  </TouchableOpacity>
                </View>

                {selectedLocation && (
                  <View style={styles.selectedLocationDisplay}>
                    <Text style={styles.locationText}>
                      📍 {selectedLocation.locality},{" "}
                      {selectedLocation.district}, {selectedLocation.state}
                    </Text>
                  </View>
                )}
              </View>

              {/* Map Modal for location selection */}
              {showMap && (
                <Modal
                  visible={showMap}
                  animationType="slide"
                  presentationStyle="fullScreen"
                >
                  <SafeAreaView style={styles.mapContainer}>
                    <View style={styles.mapHeader}>
                      <TouchableOpacity
                        style={styles.headerButton}
                        onPress={() => setShowMap(false)}
                      >
                        <Text style={styles.cancelText}>Cancel</Text>
                      </TouchableOpacity>
                      <Text style={styles.mapTitle}>Select Flood Location</Text>
                      <TouchableOpacity
                        style={styles.headerButton}
                        onPress={() => setShowMap(false)}
                      >
                        <Text style={styles.doneText}>Done</Text>
                      </TouchableOpacity>
                    </View>

                    <MapView
                      style={styles.map}
                      initialRegion={{
                        latitude: selectedLocation?.latitude || 4.2105,
                        longitude: selectedLocation?.longitude || 101.9758,
                        latitudeDelta: 0.0922,
                        longitudeDelta: 0.0421,
                      }}
                      onPress={async (e) => {
                        const coordinate = e.nativeEvent.coordinate;

                        try {
                          // Reverse geocode the selected point
                          const address = await Location.reverseGeocodeAsync({
                            latitude: coordinate.latitude,
                            longitude: coordinate.longitude,
                          });

                          const locationData = {
                            latitude: coordinate.latitude,
                            longitude: coordinate.longitude,
                            address: address[0] || {},
                            state: address[0]?.region || "",
                            district: address[0]?.subregion || "",
                            locality:
                              address[0]?.city || address[0]?.district || "",
                            timestamp: new Date().toISOString(),
                          };

                          setSelectedLocation(locationData);
                        } catch (error) {
                          console.error("Error reverse geocoding:", error);
                          // Still set location even if geocoding fails
                          const locationData = {
                            latitude: coordinate.latitude,
                            longitude: coordinate.longitude,
                            address: {},
                            state: "",
                            district: "",
                            locality: "",
                            timestamp: new Date().toISOString(),
                          };
                          setSelectedLocation(locationData);
                        }
                      }}
                    >
                      {selectedLocation && (
                        <Marker
                          coordinate={{
                            latitude: selectedLocation.latitude,
                            longitude: selectedLocation.longitude,
                          }}
                          title="Flood Location"
                          description={`${selectedLocation.locality}, ${selectedLocation.district}`}
                        />
                      )}
                    </MapView>
                  </SafeAreaView>
                </Modal>
              )}

              <View style={styles.textEditor}>
                <RichTextEditor
                  editorRef={editor}
                  onChange={(body) => {
                    bodyRef.current = body;
                    setContent(body);
                  }}
                  initialContent={post?.body || ""}
                />
              </View>
              {file && (
                <View style={styles.file}>
                  {getFileType(file) === "video" ? (
                    <Video
                      style={{ flex: 1 }}
                      source={{ uri: file.uri }}
                      useNativeControls
                      resizeMode="cover"
                      isLooping
                    />
                  ) : (
                    <Image
                      source={{ uri: file.uri }}
                      resizeMode="cover"
                      style={{ flex: 1 }}
                    />
                  )}

                  <Pressable
                    style={styles.closeIcon}
                    onPress={() => setFile(null)}
                  >
                    <MaterialIcons name="delete" size={20} color="white" />
                  </Pressable>
                </View>
              )}
              <View style={styles.media}>
                <Text style={styles.addImageText}>Add to your post</Text>
                <View style={styles.mediaIcons}>
                  <TouchableOpacity onPress={() => onPick(true)}>
                    <MaterialIcons
                      name="image"
                      size={30}
                      color={theme.colors.dark}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => onPick(false)}>
                    <MaterialIcons
                      name="videocam"
                      size={33}
                      color={theme.colors.dark}
                    />
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                style={styles.postButton}
                onPress={handleSubmit}
                disabled={isSubmitting || uploading}
              >
                <Text style={styles.postButtonText}>
                  {isEditing ? "Update" : "Submit"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </ScrollView>
      </TouchableWithoutFeedback>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    
    padding: 20,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    width: "100%",
    marginBottom: 10,
    marginHorizontal: wp(4),
  },
  title: {
    color: theme.colors.text,
    fontSize: hp(2.7),
    fontWeight: theme.fonts.bold,
  },
  profileContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    borderRadius: 15,
    width: "90%",
    flexDirection: "column",
  },
  profilePic: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: "#ddd",
    marginBottom: 10,
  },
  textContainer: {
    alignItems: "center",
    flex: 1,
  },
  username: {
    fontSize: hp(2.5),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.text,
    textAlign: "center",
  },
  textEditor: {
    width: "100%",
    marginTop: 15,
    alignItems: "center",
  },
  media: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1.5,
    padding: 12,
    paddingHorizontal: 18,
    borderRadius: theme.radius.xl,
    borderColor: theme.colors.gray,
    width: "100%",
    marginTop: 15,
  },
  mediaIcons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  addImageText: {
    fontSize: hp(1.9),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.text,
  },
  file: {
    height: hp(30),
    width: "100%",
    borderRadius: theme.radius.xl,
    overflow: "hidden",
    borderCurve: "continuous",
    marginTop: 20,
  },
  closeIcon: {
    position: "absolute",
    top: 10,
    right: 10,
    padding: 7,
    borderRadius: 50,
    backgroundColor: "rgba(255,0,0,0.6)",
  },
  postButtonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: hp(2),
    fontWeight: "bold",
  },
  postButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: hp(2),
    paddingHorizontal: hp(10),
    borderRadius: 12,
    shadowColor: theme.colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
    marginTop: 20,
  },
  submitButton: {
    marginRight: 15,
  },
  submitButtonText: {
    color: theme.colors.primary,
    fontSize: hp(1.8),
    fontWeight: theme.fonts.medium,
  },
  disabledButton: {
    color: theme.colors.textLight,
  },
  arButton: {
    backgroundColor: theme.colors.primary,
    padding: 8,
    borderRadius: 8,
    marginBottom: 5,
  },
  arButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "bold",
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff3cd",
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    gap: 8,
  },
  statusText: {
    color: "#856404",
    fontSize: 14,
    fontWeight: "500",
  },
  locationSection: {
    width: "100%",
    marginTop: 15,
    padding: 15,
    borderRadius: 8,
    backgroundColor: "#f9f9f9",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  sectionTitle: {
    fontWeight: "bold",
    marginBottom: 10,
    color: theme.colors.text,
  },
  locationOptions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  locationButton: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  selectedButton: {
    backgroundColor: theme.colors.primary,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: theme.fonts.medium,
    marginLeft: 5,
    color: theme.colors.primary,
  },
  selectedButtonText: {
    color: "#fff",
  },
  selectedLocationDisplay: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#e1f5fe",
    borderWidth: 1,
    borderColor: "#b3e5fc",
  },
  locationText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  mapContainer: {
    flex: 1,
    backgroundColor: "#fff",
    marginTop: 20,
  },
  mapHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: "#fff",
    marginTop: 30,
    zIndex: 1000, // Ensure header is above map
  },
  headerButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 70,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)", // Add background for better visibility
  },
  cancelText: {
    fontSize: 16,
    color: "#e74c3c",
    fontWeight: "600",
  },
  mapTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.text,
    textAlign: "center",
    flex: 1,
    marginHorizontal: 10,
  },
  doneText: {
    fontSize: 16,
    color: theme.colors.primary,
    fontWeight: "600",
  },
  map: {
    flex: 1,
  },
  arModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  arModalContent: {
    width: "92%",
    height: "80%",
    backgroundColor: "#fff",
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 12,
  },
  arModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#f0f8ff",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  arModalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#005577",
  },
  arModalCloseBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: "#e0e0e0",
  },
  arModalWebView: {
    flex: 1,
    backgroundColor: "#fff",
  },
});

export default NewPost;
