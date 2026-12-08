import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  userLoading: false,
  userRole: null
};

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
    },
    setUserLoading: (state, action) => {
      state.userLoading = action.payload;
    },
    setUserRole: (state, action) => {
      state.userRole = action.payload;
    }
  }
});

export const { setUser, setUserLoading, setUserRole } = userSlice.actions;
export default userSlice.reducer;
