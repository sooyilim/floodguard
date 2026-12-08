import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { getFirebaseFileUrl } from "./imageService";
import { Share } from "react-native";
import { FirebaseError } from "firebase/app";

export const createOrUpdatePost = async (post) => {
  try {
    if (post.file && typeof post.file == "object") {
      let isImage = post?.file?.type == "image";
      let folderName = isImage ? "postImages" : "postVideos";
      let fileResult = await uploadFile(folderName, post?.file?.uri, isImage);
      if (fileResult.success) post.file = fileResult.data;
      else {
        return fileResult;
      }
    }
  } catch (error) {
    console.log("createPost error: ", error);
    return { success: false, msg: "Could not create your post" };
  }
};

// export const fetchPosts = async (limit = 10) => {
//   try {
//     const { data, error } = await supabase
//       .from("posts")
//       .select(`
//         *,
//         user:users(userId,username)`)
//       .order("created", { ascending: false })
//       .limit(limit);

//     if (error) {
//       console.log("fetchPost error: ", error);
//       return { success: false, msg: "Could not fetch the post" };
//     }

//     return { success: true, data: data };
//   } catch (error) {
//     console.log("fetchPost error: ", error);
//     return { success: false, msg: "Could not fetch the post" };
//   }
// };

export const fetchPosts = async (limit = 10) => {
  try {
    const querySnapshot = await getDocs(collection(db, "posts"));
    const posts = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    return { success: true, data: posts };
  } catch (error) {
    console.error("Error fetching posts:", error.message);
    return { success: false, msg: "Could not fetch posts" };
  }
};


export const fetchPostDetails = async (postId) => {
  try {
    const {data,error} = await Firebase
    .from('posts')
    .select(`*, user: users (id, name, image),postLikes (*)`)
    .eq('id', postId)
    .single()
    
    if(error){
      console.log('fetchPostDetails error: ', error)
      return { success: false, msg: 'Could not fetch the post details' }
      }
    return { success: true, data: posts };
  } catch (error) {
    console.error("Error fetching posts:", error.message);
    return { success: false, msg: "Could not fetch the posts details " };
  }
};

export const createPostLike = async (postLike) => {
  try {
    const { data, error } = await getDocs("postLikes")
      .insert(postLike)
      .select()
      .single();
    if (error) {
      console.log("postLike error", error);
      return { success: false, msg: "Could not like the post" };
    }
    return { success: true, data: data };
  } catch (error) {
    console.error("Post Like Error: ", error.message);
    return { success: false, msg: "Could not like the post" };
  }
};

export const removePostLike = async (postId, userId) => {
  try {
    const { data, error } = await getDocs("postLikes")
      .delete()
      .eq("userId", userId)
      .eq("postId", postId);

    if (error) {
      console.log("postLike error", error);
      return { success: false, msg: "Could remove the post like" };
    }
    return { success: true, data: data };
  } catch (error) {
    console.error("Post Like Error: ", error.message);
    return { success: false, msg: "Could not remove the post like" };
  }
};


