// import { getDatabase, ref, get } from "firebase/database";

// export const getUserData = async (userId) => {
//   try {
//     const db = getDatabase();
//     const userRef = ref(db, `users/${userId}`);

//     const snapshot = await get(userRef);

//     if (!snapshot.exists()) {
//       return { success: false, msg: "User not found" };
//     }

//     return { success: true, data: snapshot.val() };
//   } catch (error) {
//     console.error("Error fetching user data:", error);
//     return { success: false, msg: error.message };
//   }
// };
import { db } from '../config/firebase';
import { doc, getDoc } from 'firebase/firestore';

export const getUserData = async (userId) => {
    try {
        const userDoc = await getDoc(doc(db, 'users', userId));
        if (userDoc.exists()) {
            return {
                success: true,
                data: {
                    ...userDoc.data(),
                    id: userDoc.id
                }
            };
        }
        return { success: false, error: 'User not found' };
    } catch (error) {
        console.error('Error getting user data:', error);
        return { success: false, error: error.message };
    }
};