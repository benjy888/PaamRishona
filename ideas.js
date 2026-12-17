// מאגר הרעיונות. כדי להוסיף רעיון: להעתיק שורה, לתת לה id חדש, ולשמור.
// cat:     coffee | food | trip | sport | learn
// size:    half (חצי שעה) | eve (ערב) | day (חצי יום)
// shabbat: true אם אפשר לעשות את זה גם בשבת

export const CATS = {
  coffee: 'קפה',
  food: 'אוכל',
  trip: 'טיולים',
  sport: 'ספורט',
  learn: 'ללמוד',
};

export const SIZES = { half: 'חצי שעה', eve: 'ערב', day: 'חצי יום' };

// הטקס הקבוע: תמיד זמין בתכנון, גם בלי שבחרתם בו
export const RITUAL = {
  id: 'coffee-new-place', cat: 'coffee', size: 'eve', shabbat: false, art: 0,
  title: 'קפה במקום חדש',
  desc: 'גזייה או תרמוס, ונקודה ששניכם עוד לא ישבתם בה.',
};

export const IDEAS = [
  // קפה
  { id: 'blind-beans', cat: 'coffee', size: 'half', art: 1, title: 'טעימה עיוורת', desc: 'ארבעה סוגי פולים, בלי לדעת מה זה מה. ציון לכל כוס ותיאור מוגזם ככל האפשר.' },
  { id: 'latte-art', cat: 'coffee', size: 'half', art: 0, title: 'קרב ציורי קצף', desc: 'לומדים מסרטון לצייר לב על קפוצ׳ינו. מי שיצא לו כתם מכין קפה מחר בבוקר.' },
  { id: 'new-brew', cat: 'coffee', size: 'half', art: 1, title: 'שיטת הכנה שלא ניסיתם', desc: 'פינג׳אן, פילטר, מקינטה או קולד ברו. אותם פולים, טעם אחר.' },
  { id: 'roast', cat: 'coffee', size: 'eve', art: 1, title: 'לקלות פולים בבית', desc: 'פולים ירוקים, מחבת וחלון פתוח. למחרת שותים את מה שיצא.' },
  { id: 'roastery', cat: 'coffee', size: 'day', art: 1, title: 'ביקור בבית קלייה', desc: 'לבקש הסבר מהקולה, ולחזור הביתה עם שקית שכל אחד בחר לשני.' },
  { id: 'sunrise-coffee', cat: 'coffee', size: 'half', art: 0, title: 'קפה של זריחה', desc: 'להתעורר מוקדם מדי, לשבת מול מזרח, לא לדבר עד הלגימה השלישית.' },
  { id: 'coffee-dessert', cat: 'coffee', size: 'eve', art: 0, title: 'קינוח על בסיס קפה', desc: 'טירמיסו, גרניטה או משהו שתמציאו. התנאי: אף אחד מכם לא הכין אותו קודם.' },

  // אוכל
  { id: 'country-draw', cat: 'food', size: 'eve', art: 0, title: 'מדינה בהגרלה', desc: 'מגרילים מדינה, מבשלים ממנה מנה אחת ושמים את המוזיקה שלה ברקע.' },
  { id: 'blind-chef', cat: 'food', size: 'half', art: 0, title: 'ידיים של אחד, עיניים של השני', desc: 'אחד מרכיב סלט או כריך בעיניים עצומות, השני רק מכוון. בלי סכינים ובלי אש.' },
  { id: 'handmade-pasta', cat: 'food', size: 'eve', art: 1, title: 'פסטה ביד', desc: 'קמח, ביצים ומערוך. הצורות לא חייבות להיות דומות למשהו.' },
  { id: 'one-ingredient', cat: 'food', size: 'eve', art: 0, title: 'מרכיב שאף פעם לא קניתם', desc: 'הולכים לשוק או לסופר, בוחרים דבר אחד לא מוכר, ורק אז מחפשים מה עושים איתו.' },
  { id: 'sushi', cat: 'food', size: 'eve', art: 0, title: 'ערב רולים', desc: 'מגלגלים סושי אחד לשנייה, לפי מה שאתם חושבים שהצד השני יאהב.' },
  { id: 'bread', cat: 'food', size: 'eve', art: 1, title: 'לחם מאפס', desc: 'כל אחד עושה כיכר משלו, ואז טועמים בלי לדעת של מי.' },
  { id: 'fire-cook', cat: 'food', size: 'day', art: 1, title: 'ארוחה שלמה על מדורה', desc: 'במקום שמותר להדליק בו. כולל קינוח, וזה לא יכול להיות מרשמלו.' },
  { id: 'grandma', cat: 'food', size: 'eve', art: 1, title: 'מתכון משפחתי', desc: 'מתקשרים למי שיודע להכין אותו, ומבשלים לפי ההוראות בטלפון.' },
  { id: 'taste-words', cat: 'food', size: 'half', shabbat: true, art: 0, title: 'טעימות בעיניים עצומות', desc: 'שבעה דברים מהמקרר. מתארים כל טעם בלי לומר את שם האוכל.' },
  { id: 'long-meal', cat: 'food', size: 'eve', shabbat: true, art: 0, title: 'ארוחה בשבע מנות', desc: 'שבע מנות קטנות שהוכנו מראש, ולכל מנה שאלה אחת ששניכם עונים עליה.' },

  // טיולים
  { id: 'sunrise-hike', cat: 'trip', size: 'day', art: 0, title: 'טיול זריחה', desc: 'יוצאים בחושך, מגיעים עם האור, ואוכלים ארוחת בוקר למעלה.' },
  { id: 'cranes', cat: 'trip', size: 'day', art: 0, title: 'עגורים בעמק החולה', desc: 'בחורף, לקראת השקיעה, כשכולם חוזרים לישון במים.' },
  { id: 'new-trail', cat: 'trip', size: 'day', art: 0, title: 'מסלול שאף אחד מכם לא הלך', desc: 'אחד בוחר את המסלול, השני בוחר איפה עוצרים.' },
  { id: 'stars', cat: 'trip', size: 'eve', art: 1, title: 'כוכבים ותרמוס', desc: 'מתרחקים מהאורות, שוכבים על שמיכה, וממציאים קבוצת כוכבים חדשה.' },
  { id: 'coin-drive', cat: 'trip', size: 'eve', art: 0, title: 'נסיעה לפי מטבע', desc: 'בכל צומת מטילים מטבע: ימינה או שמאלה. אחרי חצי שעה עוצרים ומגלים איפה אתם.' },
  { id: 'town', cat: 'trip', size: 'day', art: 0, title: 'עיירה שלא הייתם בה', desc: 'בלי תכנון. שואלים את האדם הראשון שפוגשים איפה כדאי לאכול.' },
  { id: 'camp', cat: 'trip', size: 'day', art: 1, title: 'לילה באוהל', desc: 'גם אם זה ממש קרוב לבית. טלפונים נשארים באוטו.' },
  { id: 'spring', cat: 'trip', size: 'day', art: 0, title: 'מעיין חדש', desc: 'מוצאים מעיין שלא טבלתם בו. מי שנכנס אחרון מכין את הקפה.' },
  { id: 'silent-walk', cat: 'trip', size: 'half', shabbat: true, art: 0, title: 'הליכה בשקט', desc: 'עשרים דקות בלי מילים. בדרך חזרה כל אחד מספר על שלושה דברים שראה.' },
  { id: 'local-tourists', cat: 'trip', size: 'half', shabbat: true, art: 0, title: 'תיירים בבית', desc: 'הולכים ברגל לשביל או לפינה ליד הבית שמעולם לא נכנסתם אליהם.' },
  { id: 'field-guide', cat: 'trip', size: 'half', shabbat: true, art: 1, title: 'חמישה צמחים', desc: 'יוצאים עם ספר צמחים מודפס ומנסים לזהות חמישה בדרך, בלי לקטוף.' },

  // ספורט
  { id: 'climb', cat: 'sport', size: 'eve', art: 1, title: 'קיר טיפוס', desc: 'שניכם מתחילים מהמסלול הכי קל, ומעודדים בקול לא פרופורציונלי.' },
  { id: 'sup', cat: 'sport', size: 'day', art: 2, title: 'סאפ', desc: 'לעמוד על גלשן, ליפול, לנסות יחד על אותו גלשן, ליפול שוב.' },
  { id: 'dance', cat: 'sport', size: 'eve', art: 3, title: 'שיעור ריקוד ראשון', desc: 'סלסה, בצ׳אטה או סווינג. מהסלון או מסטודיו.' },
  { id: 'acro', cat: 'sport', size: 'half', art: 1, title: 'אקרו יוגה למתחילים', desc: 'סרטון אחד, מזרן אחד, והרבה כריות מסביב.' },
  { id: 'disc', cat: 'sport', size: 'half', art: 0, title: 'גולף פריזבי', desc: 'בוחרים שישה עצים ומשחקים מסלול. הניקוד נשכח בדרך הביתה.' },
  { id: 'skate', cat: 'sport', size: 'eve', art: 4, title: 'החלקה', desc: 'על קרח או על גלגלים. מותר ואפילו רצוי להחזיק ידיים.' },
  { id: 'other-sport', cat: 'sport', size: 'eve', art: 1, title: 'ענף ששניכם גרועים בו', desc: 'בדמינטון, טניס שולחן, באולינג. אם אחד מכם טוב בזה, בוחרים משהו אחר.' },

  // ללמוד
  { id: 'teach-20', cat: 'learn', size: 'half', shabbat: true, art: 0, title: 'עשרים דקות שיעור', desc: 'כל אחד מלמד את השני משהו שהוא יודע. מותר לשאול שאלות טיפשיות.' },
  { id: 'ceramics', cat: 'learn', size: 'eve', art: 1, title: 'קרמיקה', desc: 'כל אחד מכין ספל לשני. אלה יהיו הספלים החדשים שלכם.' },
  { id: 'portraits', cat: 'learn', size: 'half', art: 1, title: 'דיוקן בלי להסתכל על הדף', desc: 'חמש דקות, עיניים רק על הצד השני. תולים את התוצאה.' },
  { id: 'ai-story', cat: 'learn', size: 'half', art: 0, title: 'הסיפור שלכם עם AI', desc: 'יוצרים יחד שיר או ספר מצויר על איך שהכרתם, ומתקנים את מה שהוא המציא.' },
  { id: 'ten-words', cat: 'learn', size: 'half', shabbat: true, art: 0, title: 'עשר מילים בשפה חדשה', desc: 'בוחרים שפה, לומדים עשר מילים, ומשתמשים רק בהן לחמש דקות.' },
  { id: 'cards-game', cat: 'learn', size: 'eve', shabbat: true, art: 0, title: 'משחק שלא שיחקתם', desc: 'משחק קופסה או קלפים חדש. קוראים את החוקים ביחד, עד הסוף.' },
  { id: 'questions', cat: 'learn', size: 'eve', shabbat: true, art: 0, title: 'עשר שאלות שלא שאלתם', desc: 'כל אחד מכין מראש חמש שאלות על פתקים. שולפים בתורות.' },
  { id: 'lecture', cat: 'learn', size: 'eve', art: 0, title: 'הרצאה על משהו אקראי', desc: 'דבורים, חלל, איטליה של הרנסנס. אחר כך מספרים זה לזו מה נשאר.' },
  { id: 'letter', cat: 'learn', size: 'half', art: 1, title: 'מכתב לעוד שנה', desc: 'כותבים יחד, חותמים את המעטפה, ורושמים ביומן מתי לפתוח.' },
];
