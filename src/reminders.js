import {LocalNotifications} from '@capacitor/local-notifications';
import {App} from '@capacitor/app';
import {Capacitor} from '@capacitor/core';
import {day} from './progression.js';

const base = 48100;
let pending = Promise.resolve();
export const nativeReminders = () => Capacitor.getPlatform() === 'android';

export async function notificationPermission(request = false) {
  if (!nativeReminders()) return false;
  const status = await (request ? LocalNotifications.requestPermissions() : LocalNotifications.checkPermissions());
  return status.display === 'granted' && (await LocalNotifications.areEnabled()).value;
}

export function reminderDates(now, times, last) {
  const result = [];
  for (let offset=0;offset<30;offset++) {
    for (const [slot,value] of times.entries()) {
      const [hour,minute] = value.split(':').map(Number);
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate()+offset,hour,minute);
      if (at > now && day(at)> (last ?? -Infinity)) result.push({id:base+offset*2+slot,at});
    }
  }
  return result;
}

export function refreshReminders(getProgress, getLanguage) {
  if (!nativeReminders()) return Promise.resolve(true);
  pending = pending.catch(()=>{}).then(async () => {
    const {reminders,last} = getProgress();
    const current = (await LocalNotifications.getPending()).notifications.filter(n=>n.id>=base&&n.id<base+60);
    if (current.length) await LocalNotifications.cancel({notifications:current});
    if (!reminders.enabled || !await notificationPermission()) return !reminders.enabled;
    const german = getLanguage()==='de';
    const notifications = reminderDates(new Date(),reminders.times,last).map(({id,at})=>({
      id, title:'HanziHop', body:german ? 'Zeit für eine kurze Übung. Halte deine Serie am Leben!' : 'Fai un esercizio breve per continuare la tua streak!',
      schedule:{at,allowWhileIdle:true}, smallIcon:'ic_hanzihop_notification'
    }));
    if (notifications.length) await LocalNotifications.schedule({notifications});
    return true;
  });
  return pending.catch(()=>false);
}

export function reminderEvents(onResume,onTap) {
  if (!nativeReminders()) return;
  App.addListener('appStateChange', ({isActive})=>{if(isActive) onResume();});
  LocalNotifications.addListener('localNotificationActionPerformed', ({notification})=>{
    if(notification.id>=base&&notification.id<base+60) onTap();
  });
}
