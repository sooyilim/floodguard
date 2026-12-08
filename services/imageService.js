import { getStorage, ref, getDownloadURL } from "firebase/storage";

export const getUserImageSrc = imagePath => {
    if(imagePath){
        return {uri: imagePath}
    }else{
        return require('../assets/profile.png')
    }
}

// export const getUserImageSrc = async (imagePath) => {
//   if (imagePath) {
//     try {
//       const url = await storage().ref(imagePath).getDownloadURL();
//       return { uri: url };
//     } catch (error) {
//       console.error("Error fetching user image: ", error);
//       return require("../assets/profile.png");
//     }
//   } else {
//     return require("../assets/profile.png");
//   }
// };

export const getFirebaseFileUrl = async (filePath) => {
  if (!filePath) return require('../assets/profile.png');

  // If it's already a full URL, return it directly
  if (filePath.startsWith("http")) {
    return { uri: filePath };
  }

  try {
    const url = await storage().ref(filePath).getDownloadURL();
    return { uri: url };
  } catch (error) {
    console.error("Error fetching file: ", error);
    return null;
  }
};
