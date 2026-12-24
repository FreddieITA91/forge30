package it.forge30.app;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.Build;
import java.util.Calendar;
import org.json.*;

/** Fine del recupero e promemoria delle sedute: funzionano anche a schermo spento e ad app chiusa. */
public class Alarms extends BroadcastReceiver {
  static final String REST = "rest", DONE = "restdone", REMIND = "remind", PREFS = "forge";
  static final int ID_REST = 1, ID_DONE = 2, ID_REMIND = 3;

  static void channels(Context c) {
    NotificationManager n = c.getSystemService(NotificationManager.class);
    NotificationChannel r = new NotificationChannel(REST, "Recupero in corso", NotificationManager.IMPORTANCE_LOW);
    NotificationChannel d = new NotificationChannel(DONE, "Recupero finito", NotificationManager.IMPORTANCE_HIGH);
    d.enableVibration(true);
    d.setVibrationPattern(new long[] {0, 250, 120, 250});
    d.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
    NotificationChannel m = new NotificationChannel(REMIND, "Promemoria", NotificationManager.IMPORTANCE_DEFAULT);
    n.createNotificationChannel(r);
    n.createNotificationChannel(d);
    n.createNotificationChannel(m);
  }

  static PendingIntent open(Context c) {
    return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  static Notification.Builder note(Context c, String channel, String title, String text) {
    return new Notification.Builder(c, channel).setSmallIcon(R.drawable.icon_note).setColor(0xFFFF5A26).setContentTitle(title).setContentText(text)
      .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open(c)).setAutoCancel(true);
  }

  static PendingIntent fire(Context c, String action, int code, String title, String text) {
    return PendingIntent.getBroadcast(c, code, new Intent(c, Alarms.class).setAction(action).putExtra("title", title).putExtra("text", text), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  static void rest(Context c, long until, String title, String text) {
    channels(c);
    c.getSystemService(NotificationManager.class).cancel(ID_DONE);
    c.getSystemService(NotificationManager.class).notify(ID_REST, note(c, REST, title, text).setOngoing(true).setOnlyAlertOnce(true).setUsesChronometer(true).setChronometerCountDown(true)
      .setWhen(until).setShowWhen(true).setTimeoutAfter(Math.max(1000, until - System.currentTimeMillis())).build());
    at(c, until, fire(c, DONE, 1, title, text));
  }

  static void at(Context c, long when, PendingIntent p) {
    AlarmManager a = c.getSystemService(AlarmManager.class);
    if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
    else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
  }

  static void restStop(Context c) {
    c.getSystemService(AlarmManager.class).cancel(fire(c, DONE, 1, "", ""));
    NotificationManager n = c.getSystemService(NotificationManager.class);
    n.cancel(ID_REST);
    n.cancel(ID_DONE);
  }

  /** json: [{day:0..6 (0 = lunedì, ogni settimana) oppure date:"AAAA-MM-GG" (una volta), hour, minute, title, text}] */
  static void reminders(Context c, String json) {
    c.getSharedPreferences(PREFS, 0).edit().putString("reminders", json).apply();
    AlarmManager a = c.getSystemService(AlarmManager.class);
    for (int d = 0; d < 30; d++) a.cancel(fire(c, REMIND, 100 + d, "", ""));
    try {
      JSONArray l = new JSONArray(json);
      for (int i = 0; i < Math.min(30, l.length()); i++) {
        JSONObject o = l.getJSONObject(i);
        Calendar k = Calendar.getInstance();
        String[] date = o.optString("date").split("-");
        if (date.length == 3) k.set(Integer.parseInt(date[0]), Integer.parseInt(date[1]) - 1, Integer.parseInt(date[2]));
        k.set(Calendar.HOUR_OF_DAY, o.getInt("hour"));
        k.set(Calendar.MINUTE, o.getInt("minute"));
        k.set(Calendar.SECOND, 0);
        boolean gone = k.getTimeInMillis() <= System.currentTimeMillis() + 30000;
        if (date.length == 3) { if (gone) continue; }
        else {
          int d = o.getInt("day");
          if (d < 0 || d > 6) continue;
          k.add(Calendar.DAY_OF_MONTH, (d - (k.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 7) % 7);
          if (k.getTimeInMillis() <= System.currentTimeMillis() + 30000) k.add(Calendar.DAY_OF_MONTH, 7);
        }
        a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), fire(c, REMIND, 100 + i, o.getString("title"), o.getString("text")));
      }
    } catch (JSONException | NumberFormatException e) { /* elenco non valido: nessun promemoria */ }
  }

  @Override public void onReceive(Context c, Intent i) {
    String a = i.getAction();
    if (a == null) return;
    channels(c);
    NotificationManager n = c.getSystemService(NotificationManager.class);
    if (DONE.equals(a)) {
      n.cancel(ID_REST);
      if (!MainActivity.visible) n.notify(ID_DONE, note(c, DONE, "Recupero finito", i.getStringExtra("title") + ", " + i.getStringExtra("text")).setCategory(Notification.CATEGORY_ALARM).build());
      return;
    }
    if (REMIND.equals(a) && !MainActivity.visible) n.notify(ID_REMIND, note(c, REMIND, i.getStringExtra("title"), i.getStringExtra("text")).build());
    reminders(c, c.getSharedPreferences(PREFS, 0).getString("reminders", "[]"));
  }
}
