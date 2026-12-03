import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyATvUaNIYdtvo5NlsI4TdZiuyaiDYDdn6U',
  authDomain: 'adjas-7a67b.firebaseapp.com',
  projectId: 'adjas-7a67b',
  storageBucket: 'adjas-7a67b.firebasestorage.app',
  messagingSenderId: '812415973407',
  appId: '1:812415973407:web:1624d11fb0afb1becebd2a',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'zh-TW'; // 驗證信、重設密碼信使用中文
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
