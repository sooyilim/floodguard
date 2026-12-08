import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import React, { useEffect, useState } from "react";
import { ref, query, orderByChild, onValue } from "firebase/database";
import { auth, database } from "../config/firebase";
import { getUserData } from "../services/userService";
import { hp, wp } from "../helpers/common";
import { theme } from "../theme/theme";
import ScreenWrapper from "../components/ScreenWrapper";
import PostCard from "../components/PostCard";
import Loading from "../components/loading";
import Avatar from "../components/Avatar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

const OwnPost = () => {
  const navigation = useNavigation();
  const user = auth.currentUser;
  const [userProfile, setUserProfile] = useState(null);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalLikes, setTotalLikes] = useState(0);
  const [totalComments, setTotalComments] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const pendingCount = userPosts.filter(
    (post) => post.status === "pending"
  ).length;
  const activeCount = userPosts.filter(
    (post) => post.approved && post.status === "active"
  ).length;
  const rejectedCount = userPosts.filter(
    (post) => post.status === "rejected"
  ).length;

  useEffect(() => {
    if (user) {
      fetchUserProfile();
      setupUserPostsListener();
    }
  }, [user]);

  const fetchUserProfile = async () => {
    try {
      console.log("Fetching user profile for:", user.uid);
      const userData = await getUserData(user.uid);
      console.log("User data received:", userData);

      if (userData.success && userData.data) {
        console.log("Setting user profile with:", userData.data);
        setUserProfile(userData.data);
      } else {
        // Fallback to auth display name if Firestore data is not available
        setUserProfile({
          username: user.displayName,
          email: user.email,
        });
      }
    } catch (error) {
      console.error("Error fetching user profile:", error);
      // Fallback to auth data on error
      setUserProfile({
        username: user.displayName,
        email: user.email,
      });
    }
  };

  const setupUserPostsListener = () => {
    try {
      const postsRef = ref(database, "floodReports");
      const likesRef = ref(database, "likes");
      const commentsRef = ref(database, "comments");

      const unsubscribe = onValue(postsRef, (snapshot) => {
        onValue(likesRef, (likesSnapshot) => {
          onValue(commentsRef, (commentsSnapshot) => {
            const postsData = [];
            let totalLikesCount = 0;
            let totalCommentsCount = 0;
            let totalSharesCount = 0;

            snapshot.forEach((childSnapshot) => {
              const post = {
                id: childSnapshot.key,
                ...childSnapshot.val(),
              };

              if (post.userId === user.uid) {
                // Count likes
                const postLikes = likesSnapshot.child(post.id).val();
                const likesCount = postLikes
                  ? Object.keys(postLikes).length
                  : 0;

                // Count comments
                const postComments = commentsSnapshot.child(post.id).val();
                const commentsCount = postComments
                  ? Object.keys(postComments).length
                  : 0;

                // Get shares
                const sharesCount = post.shares || 0;

                totalLikesCount += likesCount;
                totalCommentsCount += commentsCount;
                totalSharesCount += sharesCount;

                post.likesCount = likesCount;
                post.commentsCount = commentsCount;
                post.sharesCount = sharesCount;
                postsData.push(post);
              }
            });

            postsData.sort(
              (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
            );
            setTotalLikes(totalLikesCount);
            setTotalComments(totalCommentsCount);
            setTotalShares(totalSharesCount);
            setUserPosts(postsData);
            setLoading(false);
            setRefreshing(false);
          });
        });
      });

      return () => unsubscribe();
    } catch (error) {
      console.error("Error setting up posts listener:", error);
      setLoading(false);
      setRefreshing(false);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={hp(3)}
            color={theme.colors.text}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Flood Reports</Text>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.profileSection}>
        <View style={styles.avatarContainer}>
          <Avatar
            uri={user?.photoURL}
            size={hp(12)}
            rounded={theme.radius.full}
          />
          <View style={styles.activeIndicator} />
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.username}>
            {userProfile?.username ||
              userProfile?.displayName ||
              user?.displayName ||
              "User"}
          </Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        {/* Report Status Overview */}
        <View style={styles.statusOverview}>
          <View style={styles.statusGrid}>
            <View style={[styles.statusCard, styles.activeCard]}>
              <MaterialCommunityIcons
                name="check-circle"
                size={24}
                color="#27ae60"
              />
              <Text style={styles.statusNumber}>{activeCount}</Text>
              <Text style={styles.statusLabel}>Active</Text>
            </View>

            <View style={[styles.statusCard, styles.pendingCard]}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={24}
                color="#f39c12"
              />
              <Text style={styles.statusNumber}>{pendingCount}</Text>
              <Text style={styles.statusLabel}>Pending</Text>
            </View>

            <View style={[styles.statusCard, styles.rejectedCard]}>
              <MaterialCommunityIcons
                name="close-circle"
                size={24}
                color="#e74c3c"
              />
              <Text style={styles.statusNumber}>{rejectedCount}</Text>
              <Text style={styles.statusLabel}>Rejected</Text>
            </View>
          </View>
        </View>

        {/* Engagement Stats */}
        <View style={styles.engagementStats}>
          <View style={styles.engagementRow}>
            <View style={styles.engagementItem}>
              <Text style={styles.engagementNumber}>{userPosts.length}</Text>
              <Text style={styles.engagementLabel}>Total</Text>
            </View>
            <View style={styles.engagementItem}>
              <Text style={styles.engagementNumber}>{totalLikes}</Text>
              <Text style={styles.engagementLabel}>Likes</Text>
            </View>

            <View style={styles.engagementItem}>
              <Text style={styles.engagementNumber}>{totalComments}</Text>
              <Text style={styles.engagementLabel}>Comments</Text>
            </View>

            <View style={styles.engagementItem}>
              <Text style={styles.engagementNumber}>{totalShares}</Text>
              <Text style={styles.engagementLabel}>Shares</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );

  const onRefresh = () => {
    setRefreshing(true);
    setupUserPostsListener();
  };

  if (loading) {
    return (
      <ScreenWrapper>
        <View style={styles.loadingContainer}>
          <Loading />
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <FlatList
          data={userPosts}
          ListHeaderComponent={renderHeader}
          renderItem={({ item }) => (
            <PostCard
              item={item}
              currentUser={user}
              hasShadow={false}
              navigation={navigation}
              showStatus={true}
            />
          )}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No posts yet</Text>
          }
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
      </View>
    </ScreenWrapper>
  );
};

export default OwnPost;

// Add these styles and modify existing ones
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  headerContainer: {
    backgroundColor: theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray100,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: wp(4),
  },
  headerTitle: {
    fontSize: hp(2.2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  backButton: {
    padding: wp(2),
  },
  headerRight: {
    width: wp(10),
  },
  profileSection: {
    alignItems: "center",
    backgroundColor: theme.colors.white,
    paddingBottom: hp(3),
  },
  avatarContainer: {
    position: "relative",
  },
  activeIndicator: {
    position: "absolute",
    bottom: 5,
    right: 5,
    width: hp(2),
    height: hp(2),
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.success,
    borderWidth: 2,
    borderColor: theme.colors.white,
  },
  userInfo: {
    alignItems: "center",
    marginTop: hp(1),
    marginBottom: hp(2),
  },
  username: {
    fontSize: hp(2.8),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
    marginBottom: hp(0.5),
  },
  email: {
    fontSize: hp(1.8),
    color: theme.colors.textLight,
  },

  // Status Overview Section
  statusOverview: {
    width: "100%",
    paddingHorizontal: wp(4),
    marginBottom: hp(2),
  },
  overviewTitle: {
    fontSize: hp(2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
    marginBottom: hp(1.5),
    textAlign: "center",
  },
  statusGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: wp(2),
  },
  statusCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: theme.radius.lg,
    paddingVertical: hp(2),
    paddingHorizontal: wp(3),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#f0f0f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  statusNumber: {
    fontSize: hp(2.8),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
    marginTop: hp(0.5),
    marginBottom: hp(0.3),
  },
  statusLabel: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    fontWeight: theme.fonts.medium,
  },

  // Engagement Stats Section
  engagementStats: {
    width: "100%",
    paddingHorizontal: wp(4),
  },
  sectionTitle: {
    fontSize: hp(1.8),
    fontWeight: theme.fonts.semibold,
    color: theme.colors.textDark,
    marginBottom: hp(1.5),
    textAlign: "center",
  },
  engagementRow: {
    flexDirection: "row",
    backgroundColor: "#f8f9fa",
    borderRadius: theme.radius.lg,
    padding: hp(1.5),
    justifyContent: "space-around",
  },
  engagementItem: {
    alignItems: "center",
    gap: hp(0.5),
  },
  engagementNumber: {
    fontSize: hp(1.8),
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  engagementLabel: {
    fontSize: hp(1.2),
    color: theme.colors.textLight,
    fontWeight: theme.fonts.medium,
  },

  // Rest of existing styles
  listContainer: {
    paddingHorizontal: wp(4),
    paddingBottom: hp(2),
    gap: hp(2),
  },
  emptyText: {
    textAlign: "center",
    fontSize: hp(2),
    color: theme.colors.textLight,
    marginTop: hp(4),
    fontWeight: theme.fonts.medium,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.white,
  },
});
