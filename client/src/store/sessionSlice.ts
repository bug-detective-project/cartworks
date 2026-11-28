import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { getMe } from '../api/auth.ts';
import type { User } from '../api/types.ts';

export interface SessionState {
  user: User | null;
  /** 'unknown' until the server said who is signed in: a protected screen waits for it. */
  status: 'unknown' | 'ready';
}

const initialState: SessionState = { user: null, status: 'unknown' };

/** Asks the server who is signed in. The session is a cookie the scripts cannot read, so only the server knows. */
export const loadSession = createAsyncThunk('session/load', () => getMe());

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    signedIn(state, action: PayloadAction<User>) {
      state.user = action.payload;
      state.status = 'ready';
    },
    signedOut(state) {
      state.user = null;
      state.status = 'ready';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'ready';
      })
      // The server could not be reached: the shop still works for a guest.
      .addCase(loadSession.rejected, (state) => {
        state.status = 'ready';
      });
  },
});

export const { signedIn, signedOut } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;
