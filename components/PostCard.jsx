import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Share,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  FlatList,
} from "react-native";
import React, { useEffect, useState, useRef } from "react";
import { theme } from "../theme/theme";
import { hp, wp } from "../helpers/common";
import Avatar from "./Avatar";
import moment from "moment";
import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import RenderHtml from "react-native-render-html";
import { getFirebaseFileUrl, downloadFile } from "../services/imageService";
import { Video } from "expo-av";
import { Image } from "react-native";
import { ref, set, remove, onValue, push, get } from "firebase/database";
import { database } from "../config/firebase";
import { auth } from "../config/firebase";
import { getDoc, doc } from "firebase/firestore";
import { db } from "../config/firebase";
import { useSelector } from "react-redux";
import { useFocusEffect } from "@react-navigation/native"; // Add this import
import {
  ref as databaseRef,
  remove as removeDatabase,
} from "firebase/database";
import { updateFloodLocationStats } from "../services/locationService"; // Add this import
import { ReportActivityService } from "../services/reportActivityService"; // Add this import
import SupportButton from "./SupportButton";


const tagsStyles = {
  div: {
    color: theme.colors.dark,
    fontSize: hp(1.75),
  },
  p: {
    color: theme.colors.dark,
    fontSize: hp(1.75),
  },
  h1: {
    color: theme.colors.dark,
    fontSize: hp(2.2),
    fontWeight: "bold",
  },
  h4: {
    color: theme.colors.dark,
    fontSize: hp(1.8),
    fontWeight: "600",
  },
};

const stripHTMLTags = (html) => {
  if (!html) return "";
  return html.replace(/<[^>]*>?/g, "").trim();
};

const PostCard = ({
  item,
  currentUser,
  navigation,
  hasShadow = true,
  showStatus = false,
}) => {
  const shadowStyles = {
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  };

  const [mediaSource, setMediaSource] = useState(null);
  const [likes, setLikes] = useState([]);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const commentInputRef = useRef(null);
  // const { user } = useSelector((state) => state.user); // Redux user
  const [username, setUsername] = useState(""); // Firestore-fetched username
  const [shareCount, setShareCount] = useState(0);
  // Make sure we have a valid currentUser or use the auth instance's currentUser as fallback
  const user = currentUser || auth.currentUser;
  // Now validate if we have a valid authenticated user
  const isUserAuthenticated = !!user && typeof user.uid !== "undefined";

  // Fetch user data when component mounts
  useEffect(() => {
    if (user?.uid) {
      fetchUserData(user.uid);
    }
  }, [user?.uid]);

  // Fetch user data when screen is focused
  useFocusEffect(
    React.useCallback(() => {
      if (user?.uid) {
        fetchUserData(user.uid);
      }
    }, [user?.uid])
  );
  //SetUsername
  const fetchUserData = async (userId) => {
    try {
      console.log("Fetching user data for:", userId);
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUsername(data.username || "User");
      } else {
        setUsername("User");
      }
    } catch (e) {
      console.error("Error fetching user data: ", e);
      setUsername("User");
    }
  };

  //设置更新时间
  useEffect(() => {
    if (item && item.id) {
      setUpdatedAt(item.updatedAt);
    }
  }, []);

  //check看帖子有没有文件URL 如果有就set mediaSource 然后setuplikeslistenr
  useEffect(() => {
    if (item?.fileUrl) {
      setMediaSource({ uri: item.fileUrl });
    } else {
      setMediaSource(null);
    }
    setupLikesListener(); //为什么要在这里算like？
  }, [item?.id, item?.fileUrl]);

  useEffect(() => {
    //check当前的postID 然后里面的userIds里面有没有当前的userID 如果有就是当前user有like这个post  就true  然后每当likes”table“有变动（有人like/unlike 或者 不一样的user login时就会trigger这个useEffect）
    if (user) {
      const hasLiked = likes.some((x) => x.userId === user.uid);
      setIsLiked(hasLiked);
    }
  }, [likes, user]);

  // Modify the existing useEffect that sets up listeners
  useEffect(() => {
    if (item?.id) {
      setupLikesListener();
      setupCommentsListener(); // Add this line to set up comments listener
      setupSharesListener();
    }
  }, [item?.id]);

  const formatDate = (date) => {
    //格式化日期为相对时间（如“2小时前”）
    if (!date) return "";
    return moment(date).fromNow();
  };

  const setupLikesListener = () => {
    if (!item?.id) return;

    const likesRef = ref(database, `likes/${item.id}`); //item.id == postID
    const unsubscribe = onValue(likesRef, (snapshot) => {
      const likesData = [];
      snapshot.forEach((childSnapshot) => {
        likesData.push({
          id: childSnapshot.key,
          ...childSnapshot.val(),
        });
      });
      setLikes(likesData);
    });

    return () => unsubscribe();
  };

  const setupCommentsListener = () => {
    if (!item?.id) return;
    const commentsRef = ref(database, `comments/${item.id}`);
    const unsubscribe = onValue(commentsRef, (snapshot) => {
      const commentsData = [];
      snapshot.forEach((childSnapshot) => {
        commentsData.push({
          id: childSnapshot.key,
          ...childSnapshot.val(),
        });
      });
      commentsData.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      setComments(commentsData);
    });
    return () => unsubscribe();
  };

  const setupSharesListener = () => {
    if (!item?.id) return;
    const sharesRef = ref(database, `posts/${item.id}/shares`);
    const unsubscribe = onValue(sharesRef, (snapshot) => {
      const count = snapshot.exists() ? snapshot.val() : 0;
      setShareCount(count);
    });
    return () => unsubscribe();
  };

  const handleCommentPress = () => {
    setCommentModalVisible(true);
  };

  // In the createNotification function, modify to ensure we're using the post owner's ID
  const createNotification = async (type, postId) => {
    if (!user || !item || user.uid === item.userId) return; // Don't notify for self-actions

    try {
      // Use item.userId (post owner's ID) instead of user.uid
      const notificationRef = ref(
        database,
        `notifications/${item.userId}/${Date.now()}`
      );
      await set(notificationRef, {
        type,
        postId,
        senderName: user.displayName || username,
        senderAvatar: user.photoURL,
        message:
          type === "like"
            ? "liked your post"
            : type === "comment"
            ? "commented on your post"
            : "shared your post",
        timestamp: Date.now(),
        read: false,
      });
    } catch (error) {
      console.error("Error creating notification:", error);
    }
  };

  // Modify handleLike to include notification
  const handleLike = async () => {
    // if (!isUserAuthenticated) {
    if (!user) {
      Alert.alert("Sign In Required", "Please sign in to like posts");
      return;
    }

    try {
      const likeRef = ref(database, `likes/${item.id}/${user.uid}`);
      if (isLiked) {
        await remove(likeRef);
      } else {
        await set(likeRef, {
          userId: user.uid,
          username: user.displayName || username || "Anonymous User" ,
          createdAt: new Date().toISOString(),
        });
        // Create notification when liking
        await createNotification("like", item.id);
      }
    } catch (error) {
      console.error("Error handling like:", error);
      Alert.alert("Error", "Failed to update like status");
    }
  };

  // Modify submitComment to include notification
  const submitComment = async () => {
    if (!commentText.trim()) return;

    if (!isUserAuthenticated) {
      Alert.alert("Sign In Required", "Please sign in to add comments");
      return;
    }

    try {
      setIsSubmitting(true);
      const commentsRef = ref(database, `comments/${item.id}`);
      const commentUsername = username || "user";

      await push(commentsRef, {
        userId: user.uid,
        username: commentUsername,
        userImage: user.image || null,
        text: commentText.trim(),
        createdAt: new Date().toISOString(),
      });

      // Create notification when commenting
      await createNotification("comment", item.id);
      setCommentText("");
    } catch (error) {
      console.error("Error posting comment:", error);
      Alert.alert("Error", "Failed to post your comment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Modify handleShare to include notification
  const handleShare = async () => {
    try {
      let content = {
        title: "FloodGuard Post",
        message: stripHTMLTags(item?.body) || "",
      };

      if (item?.fileUrl) {
        content.url = item.fileUrl;
      }

      const result = await Share.share(content);
      if (result.action === Share.sharedAction) {
        const sharesRef = ref(database, `posts/${item.id}/shares`);
        const currentCount = shareCount;
        await set(sharesRef, currentCount + 1);
        // Create notification when sharing
        await createNotification("share", item.id);

        if (result.activityType) {
          console.log("Shared with activity type:", result.activityType);
        } else {
          console.log("Shared successfully");
        }
      }
    } catch (error) {
      console.error("Error sharing:", error);
      Alert.alert(
        "Sharing Failed",
        "There was an error sharing this post. Please try again."
      );
    }
  };

  const handleDeletePost = async () => {
    try {
      console.log("🗑️ Attempting to delete post:", item.id);

      // Get current status to properly handle cascade
      const postRef = ref(database, `floodReports/${item.id}`);
      const snapshot = await get(postRef);

      if (!snapshot.exists()) {
        Alert.alert("Error", "Post not found or already deleted");
        return;
      }

      const postData = snapshot.val();
      let currentStatus = "pending"; // default

      // Determine current status for proper cascade
      if (
        postData.approved === true ||
        postData.status === "active" ||
        postData.status === "approved"
      ) {
        currentStatus = "approved";
      } else if (
        postData.approved === false ||
        postData.status === "rejected"
      ) {
        currentStatus = "rejected";
      } else {
        currentStatus = "pending";
      }

      console.log("📄 Post current status for deletion:", currentStatus);

      // Delete the main post/report
      await remove(postRef);
      console.log("✅ Post deleted from floodReports");

      // Delete associated data
      const commentsRef = ref(database, `comments/${item.id}`);
      await remove(commentsRef);
      console.log("✅ Comments deleted");

      const likesRef = ref(database, `likes/${item.id}`);
      await remove(likesRef);
      console.log("✅ Likes deleted");

      // SINGLE LOCATION STATS UPDATE - handles both report and support count
      if (item.location?.state && item.location?.district) {
        try {
          const supportCount = item.supportCount || 0;

          const result = await updateFloodLocationStats(
            item.location.state,
            item.location.district,
            item.location.locality, // 添加 locality
            { status: "deleted" }, // Report deletion
            supportCount > 0 ? { increment: -supportCount } : null, // Support removal if any
            currentStatus
          );

          console.log("📊 Location stats update result:", result);

          if (result.success) {
            console.log(
              `✅ Location stats updated for deletion: ${currentStatus} report removed, ${supportCount} supports removed`
            );
          } else {
            console.error("❌ Location stats update failed:", result.error);
          }
        } catch (locationError) {
          console.warn("Failed to update location stats:", locationError);
        }
      }

      Alert.alert("Success", "Post deleted successfully");

      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (error) {
      console.error("❌ Error deleting post:", error);
      Alert.alert("Error", `Failed to delete post: ${error.message}`);
    }
  };

  const handleEditPost = () => {
    navigation.navigate("NewPost", {
      post: {
        id: item.id,
        body: item.description || item.body, // Handle both field names
        coverageArea: item.coverageArea,
        waterLevel: item.waterLevel,
        fileUrl: item.fileUrl,
        fileType: item.fileType,
        location: item.location, // This should exist in flood reports
        locationMethod: item.locationMethod, // 🎯 PASS LOCATION PREFERENCE
        userId: item.userId,
        username: item.username,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      },
      isEditing: true,
    });
  };

  const showPostOptions = () => {
    if (item.userId !== user?.uid) return null;

    Alert.alert("Post Options", "What would you like to do?", [
      {
        text: "Edit",
        onPress: handleEditPost,
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Alert.alert(
            "Delete Post",
            "Are you sure you want to delete this post?",
            [
              {
                text: "Cancel",
                style: "cancel",
              },
              {
                text: "Delete",
                style: "destructive",
                onPress: handleDeletePost,
              },
            ]
          );
        },
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  };

  const renderCommentItem = ({ item: commentItem }) => (
    <View style={styles.commentItem}>
      <Avatar
        size={hp(4)}
        uri={commentItem.userImage}
        rounded={theme.radius.md}
      />
      <View
        style={[
          styles.commentContent,
          commentItem.userId === user?.uid && styles.ownComment,
        ]}
      >
        <View style={styles.commentHeader}>
          <Text style={styles.commentUsername}>{commentItem.username}</Text>
          <Text style={styles.commentTime}>
            {formatDate(commentItem.createdAt)}
          </Text>
        </View>
        <Text style={styles.commentText}>{commentItem.text}</Text>
      </View>
    </View>
  );

  // Add these helper functions at the top of your component:
  const getWaterLevelText = (value) => {
    const levels = {
      5: "<0.5m",
      10: "0.5 – 1.0m",
      12: "1.1 – 3m",
      15: ">3m",
    };
    return levels[value] || "Unknown";
  };

  const getCoverageText = (value) => {
    const coverage = {
      5: "Small (1-2 houses)",
      10: "Few Roads",
      15: "Neighborhood",
      20: "District/Wide",
    };
    return coverage[value] || "Unknown";
  };

  const handleSupportPress = async (postId) => {
    if (!isUserAuthenticated) {
      Alert.alert(
        "Sign In Required",
        "Please sign in to support flood reports"
      );
      return;
    }

    try {
      // Check if user already supported this report
      const supportRef = ref(
        database,
        `floodReports/${postId}/supporters/${user.uid}`
      );
      const supportSnapshot = await get(supportRef);

      if (supportSnapshot.exists()) {
        // Remove support
        await remove(supportRef);

        // Decrease support count
        const reportRef = ref(database, `floodReports/${postId}`);
        const reportSnapshot = await get(reportRef);
        const currentCount = reportSnapshot.val()?.supportCount || 0;
        await set(
          ref(database, `floodReports/${postId}/supportCount`),
          Math.max(0, currentCount - 1)
        );

        // UPDATE LOCATION STATS FOR SUPPORT REMOVAL - CORRECTED
        if (item.location?.state && item.location?.district) {
          await updateFloodLocationStats(
            item.location.state,
            item.location.district,
            null, // no report data
            { increment: -1 }, // ✅ CORRECT - only support increment, no status
            null // no previous status needed for support changes
          );
        }

        Alert.alert(
          "Support Removed",
          "You are no longer supporting this flood report"
        );
      } else {
        // Add support
        await set(supportRef, {
          userId: user.uid,
          username: user.displayName || username || "Anonymous",
          timestamp: new Date().toISOString(),
        });

        // Increase support count
        const reportRef = ref(database, `floodReports/${postId}`);
        const reportSnapshot = await get(reportRef);
        const currentCount = reportSnapshot.val()?.supportCount || 0;
        await set(
          ref(database, `floodReports/${postId}/supportCount`),
          currentCount + 1
        );

        // UPDATE LOCATION STATS FOR SUPPORT ADDITION - CORRECTED
        if (item.location?.state && item.location?.district) {
          await updateFloodLocationStats(
            item.location.state,
            item.location.district,
            null, // no report data
            { increment: 1 }, // ✅ CORRECT - only support increment
            null // no previous status needed for support changes
          );
        }

        Alert.alert(
          "Support Added",
          "You are now supporting this flood report"
        );
      }
    } catch (error) {
      console.error("Error handling support:", error);
      Alert.alert("Error", "Failed to update support status");
    }
  };

  return (
    <View style={[styles.container, hasShadow && shadowStyles]}>
      {/* Only show status when explicitly requested AND it's user's own post */}
      {showStatus && item.userId === user?.uid && (
        <View style={styles.statusContainer}>
          <Text
            style={[
              styles.statusText,
              item.approved && item.status === "active"
                ? styles.activeStatus
                : item.status === "rejected"
                ? styles.rejectedStatus
                : styles.pendingStatus,
            ]}
          >
            {item.approved && item.status === "active"
              ? "✅ Active"
              : item.status === "rejected"
              ? "❌ Rejected"
              : "⏳ Pending"}
          </Text>
        </View>
      )}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <Avatar
            size={hp(4.5)}
            uri={item?.user?.image}
            rounded={theme.radius.md}
          />
          <View style={{ gap: 2 }}>
            <Text style={styles.username}>{item?.username}</Text>
            <Text style={styles.postTime}>{formatDate(item?.updatedAt)}</Text>
          </View>
        </View>

        {item.userId === currentUser?.uid && (
          <TouchableOpacity onPress={showPostOptions}>
            <MaterialCommunityIcons
              name="dots-horizontal"
              size={24}
              color={theme.colors.textLight}
            />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.postBody}>
          {/* {(item.body || item.description) && (
            <View style={styles.content}>
              {item.type === "flood_report" ? (
                // For flood reports - strip any potential HTML and show plain text
                <Text style={styles.descriptionText}>
                  {item.description?.replace(/<[^>]*>/g, "") || ""}
                </Text>
              ) : (
                // For regular posts - show body as plain text (no HTML)
                <Text style={styles.descriptionText}>
                  {item.body?.replace(/<[^>]*>/g, "") || ""}
                </Text>
              )}
            </View>
          )} */}
          {(item.body || item.description) && (
            <View style={styles.content}>
                <Text style={styles.descriptionText}>
                  {item.description?.replace(/<[^>]*>/g, "") || ""}
                </Text>
            </View>
          )}
        </View>

        {mediaSource && item?.fileType === "image" && (
          <Image source={mediaSource} style={styles.postMedia} />
        )}

        {mediaSource && item?.fileType === "video" && (
          <Video
            style={[styles.postMedia, { height: 300 }]}
            source={mediaSource}
            useNativeControls
            resizeMode="cover"
            isLooping
          />
        )}

        {/* Flood Report Details */}
          <View style={styles.floodDetails}>
            <View style={styles.floodInfoRow}>
              <MaterialCommunityIcons name="water" size={20} color="#3498db" />
              <Text style={styles.floodInfoText}>
                Water Level: {getWaterLevelText(item.waterLevel)}
              </Text>
            </View>

            <View style={styles.floodInfoRow}>
              <MaterialCommunityIcons
                name="map-marker-radius"
                size={20}
                color="#e67e22"
              />
              <Text style={styles.floodInfoText}>
                Coverage: {getCoverageText(item.coverageArea)}
              </Text>
            </View>

            {item.location && (
              <View style={styles.floodInfoRow}>
                <MaterialCommunityIcons
                  name="map-marker"
                  size={20}
                  color="#27ae60"
                />
                <Text style={styles.floodInfoText}>
                  {item.location.locality}, {item.location.district}
                </Text>
              </View>
            )}
          </View>
        

        <View style={styles.footer}>
          <View style={styles.footerButton}>
            <TouchableOpacity onPress={handleLike} style={styles.likeButton}>
              <MaterialCommunityIcons
                name={isLiked ? "heart" : "heart-outline"}
                size={24}
                color={isLiked ? theme.colors.rose : theme.colors.textLight}
              />
              {likes.length > 0 && (
                <Text
                  style={[
                    styles.count,
                    isLiked && { color: theme.colors.rose },
                  ]}
                ></Text>
              )}

   
            </TouchableOpacity>
            <Text style={styles.count}>{likes.length}</Text>
          </View>
          <View style={styles.footerButton}>
            <TouchableOpacity
              onPress={handleCommentPress}
              style={styles.actionButton}
            >
              <MaterialCommunityIcons
                name="comment-outline"
                size={24}
                color={theme.colors.textLight}
              />
              {comments.length > 0 && (
                <Text style={styles.count}>{comments.length}</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.footerButton}>
            <TouchableOpacity onPress={handleShare} style={styles.actionButton}>
              <MaterialCommunityIcons
                name="share-outline"
                size={24}
                color={theme.colors.textLight}
              />
              {shareCount > 0 && <Text style={styles.count}>{shareCount}</Text>}
            </TouchableOpacity>
          </View>
        </View>
        {/* Support Button Section */}
        <SupportButton
          reportId={item.id}
          supportUsername={username}
          initialSupportCount={item.supportCount || 0}
          onSupportChange={(newCount) => {
            // 更新父组件的数据，如果需要的话
            console.log(`Support count updated to: ${newCount}`);
          }}
        />
      </View>

      <Modal
        animationType="slide"
        transparent={true}
        visible={commentModalVisible}
        onRequestClose={() => setCommentModalVisible(false)}
        // presentationStyle="pageSheet"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Comments</Text>
                  <Text style={styles.modalSubtitle}>
                    {comments.length}{" "}
                    {comments.length === 1 ? "comment" : "comments"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setCommentModalVisible(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              <FlatList
                data={comments}
                renderItem={renderCommentItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.commentsList}
                ListEmptyComponent={
                  <View style={styles.emptyCommentsContainer}>
                    <Text style={styles.emptyCommentsText}>
                      No comments yet. Be the first to comment!
                    </Text>
                  </View>
                }
              />

              <View style={styles.commentInputContainer}>
                {isUserAuthenticated ? (
                  <>
                    <Avatar
                      size={hp(4)}
                      uri={user?.photoURL}
                      rounded={theme.radius.md}
                    />
                    <TextInput
                      ref={commentInputRef}
                      style={styles.commentInput}
                      placeholder="Write a comment..."
                      placeholderTextColor={theme.colors.textLight}
                      value={commentText}
                      onChangeText={setCommentText}
                      multiline
                    />
                    <TouchableOpacity
                      onPress={submitComment}
                      disabled={!commentText.trim() || isSubmitting}
                      style={[
                        styles.sendButton,
                        (!commentText.trim() || isSubmitting) &&
                          styles.disabledButton,
                      ]}
                    >
                      <Ionicons
                        name="send"
                        size={20}
                        color={
                          !commentText.trim() || isSubmitting
                            ? theme.colors.textLight
                            : theme.colors.primary
                        }
                      />
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.signInPrompt}>
                    <Text style={styles.signInText}>
                      Sign in to add comments
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

export default PostCard;

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginBottom: 15,
    borderRadius: theme.radius.xxl * 1.1,
    borderCurve: "continuous",
    padding: 10,
    paddingVertical: 12,
    backgroundColor: "white",
    borderWidth: 0.5,
    borderColor: theme.colors.gray,
    shadowColor: "#000",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  username: {
    fontSize: hp(1.7),
    color: theme.colors.textDark,
    fontWeight: theme.fonts.medium,
  },
  postTime: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    fontWeight: theme.fonts.medium,
  },
  content: {
    gap: 10,
  },
  postMedia: {
    height: hp(40),
    width: "100%",
    borderRadius: theme.radius.xl,
    borderCurve: "continuous",
  },
  postBody: {
    marginLeft: 5,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
  },
  footerButton: {
    marginLeft: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  count: {
    color: theme.colors.text,
    fontSize: hp(1.5),
  },
  deleteAction: {
    backgroundColor: theme.colors.rose,
    justifyContent: "center",
    alignItems: "center",
    width: 80,
    alignItems: "center",
    width: 80,
    height: "100%",
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
  },
  commentItem: {
    flexDirection: "row",
    marginBottom: 20,
    gap: 10,
  },
  commentContent: {
    flex: 1,
    backgroundColor: theme.colors.lightGray,
    padding: 10,
    borderRadius: 12,
    borderTopLeftRadius: 4,
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  commentUsername: {
    fontSize: hp(1.7),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  commentTime: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
  },
  commentText: {
    fontSize: hp(1.8),
    color: theme.colors.text,
  },
  ownComment: {
    backgroundColor: theme.colors.lightGray,
  },
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: "80%",
    paddingBottom: Platform.OS === "ios" ? 30 : 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray,
  },
  modalTitle: {
    fontSize: hp(2),
    fontWeight: theme.fonts.medium,
    color: theme.colors.textDark,
  },
  modalSubtitle: {
    fontSize: hp(1.8),
    color: theme.colors.textLight,
    fontWeight: theme.fonts.medium,
  },
  closeButton: {
    padding: 5,
  },
  commentsList: {
    padding: 15,
  },
  emptyCommentsContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyCommentsText: {
    color: theme.colors.textLight,
    fontSize: hp(1.8),
    fontWeight: theme.fonts.medium,
  },
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
  },
  commentInput: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.gray,
    borderRadius: 5,
  },
  sendButton: {
    padding: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.primary,
  },
  disabledButton: {
    backgroundColor: theme.colors.gray,
  },
  signInPrompt: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  signInText: {
    color: theme.colors.textLight,
    fontSize: hp(1.8),
    fontWeight: theme.fonts.medium,
  },
  supportSection: {
    marginTop: 10,
    width: "100%",
  },
  supportButton: {
    backgroundColor: "#e74c3c",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  supportButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  floodDetails: {
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  floodInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  floodInfoText: {
    fontSize: 14,
    color: theme.colors.textDark,
    flex: 1,
  },
  statusContainer: {
    backgroundColor: "#f0f0f0",
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 4,
    marginBottom: 10, // Add some spacing
  },
  statusText: {
    fontSize: hp(1.5),
    fontWeight: "bold",
  },
  activeStatus: {
    color: "#27ae60", // Green
  },
  pendingStatus: {
    color: "#f39c12", // Orange
  },
  rejectedStatus: {
    color: "#e74c3c", // Red - This was missing
  },
});
