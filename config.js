// הגדרות הסנכרון. עד שממלאים אותן, האפליקציה עובדת רק על המכשיר הזה.
// מדביקים כאן את מה ש-Firebase נותן: Project settings > Your apps > Web app.
// הערכים האלה אינם סודיים. מה שמגן על המידע הוא firestore.rules והקוד הפרטי שלכם.
export const firebaseConfig = {
  apiKey: "AIzaSyBhUv323e--wlnxkzVXwp5V_8fs9asWeWw",
  authDomain: "paam-rishona.firebaseapp.com",
  projectId: "paam-rishona",
  storageBucket: "paam-rishona.firebasestorage.app",
  messagingSenderId: "1099278245390",
  appId: "1:1099278245390:web:ff05dcc5a2663b18efe65f"
};

// חיבור ליומן Google (לא חובה). מדביקים כאן את ה־Client ID מ־Google Cloud, לפי ה־README.
// בלי זה, הכפתור ״להוסיף ליומן״ פותח אירוע מוכן ביומן Google.
export const googleClientId = null;
