export const createNotification = async (notification) => {
    try {
      const { data, error } = await getDocs("notifications")
        .insert(notification)
        .select()
        .single();
      if (error) {
        console.log("notification error", error);
        return { success: false, msg: "Something went wrong" };
      }
      return { success: true, data: data };
    } catch (error) {
      console.error("Notification Error: ", error.message);
      return { success: false, msg: "Something went wrong" };
    }
  };