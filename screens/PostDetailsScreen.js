import React, { useEffect, useState } from "react";
import {
  View,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { theme } from "../theme/theme";
import { hp } from "../helpers/common";
import PostCard from "../components/PostCard";
import ScreenWrapper from "../components/ScreenWrapper";
import { ref, get, onValue } from "firebase/database";
import { database } from "../config/firebase";
import Avatar from "../components/Avatar";
import { formatDistanceToNow } from "date-fns";

const PostDetailsScreen = ({ route, navigation }) => {
  const { postId } = route.params;
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState([]);

  useEffect(() => {
    const fetchPostDetails = async () => {
      try {
        const postRef = ref(database, `floodReports/${postId}`);
        const snapshot = await get(postRef);

        if (snapshot.exists()) {
          const postData = {
            uid: postId,
            ...snapshot.val(),
          };

          setPost(postData);
        }

        // Set up comments listener
        const commentsRef = ref(database, `comments/${postId}`);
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
      } catch (error) {
        console.error("Error fetching post:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPostDetails();
  }, [postId]);

  const renderComment = (comment) => (
    <View key={comment.id} style={styles.commentContainer}>
      <Avatar size={hp(4)} uri={comment.userImage} rounded={theme.radius.md} />
      <View style={styles.commentContent}>
        <Text style={styles.commentUsername}>{comment.username}</Text>
        <Text style={styles.commentText}>{comment.text}</Text>
        <Text style={styles.commentTime}>
          {formatDistanceToNow(new Date(comment.createdAt), {
            addSuffix: true,
          })}
        </Text>
      </View>
    </View>
  );

  return (
    <ScreenWrapper>
      <ScrollView style={{ flex: 1, backgroundColor: theme.colors.white }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            padding: 16,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.gray100,
          }}
        >
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons
              name="arrow-left"
              size={hp(3)}
              color={theme.colors.text}
            />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.colors.primary}
            style={{ flex: 1 }}
          />
        ) : post ? (
          <>
            <PostCard item={post} hasShadow={false} navigation={navigation} />
            <View style={styles.commentsSection}>
              <Text style={styles.commentsTitle}>
                Comments ({comments.length})
              </Text>
              {comments.map(renderComment)}
              {comments.length === 0 && (
                <Text style={styles.noComments}>No comments yet</Text>
              )}
            </View>
          </>
        ) : (
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <Text>Post not found</Text>
          </View>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = {
  commentsSection: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.gray100,
  },
  commentsTitle: {
    fontSize: hp(2),
    fontWeight: "bold",
    marginBottom: 16,
    color: theme.colors.textDark,
  },
  commentContainer: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 12,
  },
  commentContent: {
    flex: 1,
  },
  commentUsername: {
    fontSize: hp(1.8),
    fontWeight: "bold",
    color: theme.colors.textDark,
  },
  commentText: {
    fontSize: hp(1.8),
    color: theme.colors.text,
    marginTop: 4,
  },
  commentTime: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    marginTop: 4,
  },
  noComments: {
    textAlign: "center",
    color: theme.colors.textLight,
    fontSize: hp(1.8),
    marginTop: 16,
  },
};

export default PostDetailsScreen;
