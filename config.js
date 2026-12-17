// הגדרות הסנכרון. עד שממלאים אותן, האפליקציה עובדת רק על המכשיר הזה.
// מדביקים כאן את מה ש-Firebase נותן: Project settings > Your apps > Web app.
// הערכים האלה אינם סודיים. מה שמגן על המידע הוא firestore.rules והקוד הפרטי שלכם.
export const firebaseConfig = null;
/* דוגמה:
export const firebaseConfig = {
  apiKey: "...",
  authDomain: "....firebaseapp.com",
  projectId: "...",
  appId: "..."
};
*/

// חיבור ליומן Google (לא חובה). מדביקים כאן את ה־Client ID מ־Google Cloud, לפי ה־README.
// בלי זה, הכפתור ״להוסיף ליומן״ פותח אירוע מוכן ביומן Google.
export const googleClientId = null;
