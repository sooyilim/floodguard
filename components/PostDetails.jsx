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
import {
  FontAwesome5,
  MaterialCommunityIcons,
  Ionicons,
} from "@expo/vector-icons";
import RenderHtml from "react-native-render-html";
import { getFirebaseFileUrl, downloadFile } from "../services/imageService";
import { Video } from "expo-av";
import { Image } from "react-native";
import { ref, set, remove, onValue, push } from "firebase/database";
import { database } from "../config/firebase";
import { auth } from "../config/firebase";
import { getDoc, doc } from "firebase/firestore";
import { db } from "../config/firebase";
import { useFocusEffect } from "@react-navigation/native";
import { LongPressGestureHandler, State } from "react-native-gesture-handler";

const textStyle = {
  div: {
    color: theme.colors.dark,
    fontSize: hp(1.75),
  },
};
const tagsStyles = {
  div: textStyle,
  p: textStyle,
  ol: textStyle,
  h1: {
    color: theme.colors.dark,
  },
  h4: {
    color: theme.colors.dark,
  },
};

const PostCard = ({ item, currentUser, navigation, hasShadow = true }) => {
  const shadowStyles = {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  };

  const [mediaSource, setMediaSource] = useState(null);
  const [likes, setLikes] = useState([]);
  const [isLiked, setIsLiked] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const commentInputRef = useRef(null);
  const [username, setUsername] = useState("");
  const user = currentUser || auth.currentUser;
  const isUserAuthenticated = !!user && typeof user.uid !== "undefined";

  const fetchUserData = async (userId) => {
    try {
      console.log("Fetching user data for:", userId);
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        console.log("User data found:", data);
        setUsername(data.username || "User");
      } else {
        console.log("No user document found");
        setUsername("User");
      }
    } catch (e) {
      console.error("Error fetching user data: ", e);
      setUsername("User");
    }
  };

  useEffect(() => {
    if (user?.uid) {
      fetchUserData(user.uid);
    }
  }, [user?.uid]);

  useFocusEffect(
    React.useCallback(() => {
      if (user?.uid) {
        fetchUserData(user.uid);
      }
    }, [user?.uid])
  );

  useEffect(() => {
    if (item?.fileUrl) {
      setMediaSource({ uri: item.fileUrl });
    }
  }, [item?.fileUrl]);

  useEffect(() => {
    if (item?.uid) {
      setupLikesListener();
      setupCommentsListener();
    }
  }, [item?.uid]);

  useEffect(() => {
    if (user) {
      const hasLiked = likes.some((like) => like.userId === user.uid);
      setIsLiked(hasLiked);
    }
  }, [likes, user]);

  const setupLikesListener = () => {
    if (!item?.uid) return;
    const likesRef = ref(database, `likes/${item.uid}`);
    const unsubscribe = onValue(likesRef, (snapshot) => {
      const likesData = [];
      snapshot.forEach((childSnapshot) => {
        likesData.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setLikes(likesData);
    });
    return () => unsubscribe();
  };

  const setupCommentsListener = () => {
    if (!item?.uid) return;
    const commentsRef = ref(database, `comments/${item.uid}`);
    const unsubscribe = onValue(commentsRef, (snapshot) => {
      const commentsData = [];
      snapshot.forEach((childSnapshot) => {
        commentsData.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      commentsData.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      setComments(commentsData);
    });
    return () => unsubscribe();
  };

  const handleLike = async () => {
    if (!isUserAuthenticated) {
      Alert.alert("Sign In Required", "Please sign in to like posts");
      return;
    }
    try {
      const likeRef = ref(database, `likes/${item.uid}/${user.uid}`);
      const likeUsername = username || "user";
      if (isLiked) {
        await remove(likeRef);
      } else {
        await set(likeRef, {
          userId: user.uid,
          username: likeUsername,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("Error handling like:", error);
      Alert.alert("Error", "Failed to update like status");
    }
  };

  const handleCommentPress = () => {
    setCommentModalVisible(true);
  };

  const submitComment = async () => {
    if (!commentText.trim()) return;
    if (!isUserAuthenticated) {
      Alert.alert("Sign In Required", "Please sign in to add comments");
      return;
    }
    try {
      setIsSubmitting(true);
      const commentsRef = ref(database, `comments/${item.uid}`);
      console.log("User info for comment:", {
        uid: user.uid,
        username: username,
        email: user.email,
      });
      const commentUsername = username || "user";
      await push(commentsRef, {
        userId: user.uid,
        username: commentUsername,
        userImage: user.image || null,
        text: commentText.trim(),
        createdAt: new Date().toISOString(),
      });
      setCommentText("");
    } catch (error) {
      console.error("Error posting comment:", error);
      Alert.alert("Error", "Failed to post your comment: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteComment = async (commentId) => {
    if (!isUserAuthenticated) {
      Alert.alert("Sign In Required", "Please sign in to delete comments");
      return;
    }
    try {
      const commentRef = ref(database, `comments/${item.uid}/${commentId}`);
      await remove(commentRef);
      console.log("Comment deleted successfully:", commentId);
    } catch (error) {
      console.error("Error deleting comment:", error);
      Alert.alert("Error", "Failed to delete comment: " + error.message);
    }
  };

  const handleDeleteComment = (comment) => {
    if (!user?.uid) {
      console.log("No user UID available for deletion check");
      return;
    }
    if (comment.userId !== user.uid) {
      console.log("User cannot delete this comment - not the owner");
      return;
    }
    console.log(
      "Long press detected, showing delete confirmation for:",
      comment.id
    );
    Alert.alert(
      "Delete Comment",
      "Are you sure you want to delete this comment?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteComment(comment.id),
        },
      ]
    );
  };

  const formatDate = (date) => {
    if (!date) return "No Date";
    try {
      if (date.seconds) {
        return moment(new Date(date.seconds * 1000)).fromNow();
      }
      return moment(date).fromNow();
    } catch (error) {
      console.log("Error formatting date:", error);
      return "Invalid Date";
    }
  };

  console.log("post item: ", item);
  console.log("Current User:", user);

  const renderCommentItem = ({ item: comment }) => (
    <LongPressGestureHandler
      onHandlerStateChange={({ nativeEvent }) => {
        if (nativeEvent.state === State.ACTIVE) {
          handleDeleteComment(comment);
        }
      }}
      minDurationMs={500}
    >
      <View
        style={[
          styles.commentItem,
          comment.userId === user?.uid && styles.ownComment,
        ]}
      >
        <Avatar
          size={hp(4)}
          uri={comment.userImage}
          rounded={theme.radius.md}
        />
        <View style={styles.commentContent}>
          <View style={styles.commentHeader}>
            <Text style={styles.commentUsername}>{comment.username}</Text>
            <View style={styles.commentActions}>
              <Text style={styles.commentTime}>
                {formatDate(comment.createdAt)}
              </Text>
              {comment.userId === user?.uid && (
                <TouchableOpacity 
                  onPress={() => handleDeleteComment(comment)}
                  style={styles.deleteButton}
                >
                  <MaterialCommunityIcons 
                    name="trash-can-outline" 
                    size={16} 
                    color={theme.colors.rose}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
          <Text style={styles.commentText}>{comment.text}</Text>
        </View>
      </View>
    </LongPressGestureHandler>
  );

  // Add these new styles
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
      alignItems: "center",
      gap: 15,
    },
    footerButton: {
      marginLeft: 5,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    count: {
      color: theme.colors.text,
      fontSize: hp(1.8),
    },
    commentItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 10,
      borderRadius: 8, // Rounded corners for all comments
    },
    commentContent: {
      flex: 1,
      marginLeft: 10,
    },
    commentHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    commentUsername: {
      fontSize: hp(1.7),
      color: theme.colors.textDark,
      fontWeight: theme.fonts.bold,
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
      backgroundColor: "#6B7280", // bg-gray-500 equivalent
      borderRadius: 8, // Rounded corners
      padding: 10,
    },
    likeButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    modalContainer: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
    },
    modalContent: {
      backgroundColor: "white",
      padding: 20,
      borderRadius: 20,
      width: wp(90),
      height: hp(80),
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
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
      flexGrow: 1,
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
  });
  const handleShare = async () => {
    try {
      let content = { title: "FloodGuard Post", message: item?.body || "" };
      if (item?.fileUrl) content.url = item.fileUrl;
      const result = await Share.share(content);
      if (result.action === Share.sharedAction) {
        console.log(
          result.activityType
            ? `Shared with: ${result.activityType}`
            : "Shared successfully"
        );
      } else if (result.action === Share.dismissedAction) {
        console.log("Share dismissed");
      }
    } catch (error) {
      console.error("Error sharing:", error);
      Alert.alert("Sharing Failed", "There was an error sharing this post.");
    }
  };

  return (
    <View style={[styles.container, hasShadow && shadowStyles]}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <Avatar
            size={hp(4.5)}
            uri={item?.user?.image}
            rounded={theme.radius.md}
          />
          <View style={{ gap: 2 }}>
            <Text style={styles.username}>{item?.username}</Text>
            <Text style={styles.postTime}>{formatDate(item?.createdAt)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.postBody}>
          {(item?.body || item?.description) && (
            <RenderHtml
              contentWidth={wp(100)}
              source={{ html: item?.body || item?.description }}
              tagsStyles={tagsStyles}
            />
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
                >
                  {likes.length}
                </Text>
              )}
            </TouchableOpacity>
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
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Modal
        visible={commentModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCommentModalVisible(false)}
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
    alignItems: "center",
    gap: 15,
  },
  footerButton: {
    marginLeft: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  count: {
    color: theme.colors.text,
    fontSize: hp(1.8),
  },
  commentItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 8, // Rounded corners for all comments
  },
  commentContent: {
    flex: 1,
    marginLeft: 10,
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  commentUsername: {
    fontSize: hp(1.7),
    color: theme.colors.textDark,
    fontWeight: theme.fonts.bold,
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
    backgroundColor: "#6B7280", // bg-gray-500 equivalent
    borderRadius: 8, // Rounded corners
    padding: 10,
  },
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "white",
    padding: 20,
    borderRadius: 20,
    width: wp(90),
    height: hp(80),
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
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
    flexGrow: 1,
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
});
