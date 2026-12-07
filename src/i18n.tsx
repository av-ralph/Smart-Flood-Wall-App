// English and Filipino for everything residents see. The admin dashboard stays in English.
// `t(key, vars)` reads the current language; changing it redraws the app (LangProvider remounts its children).
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { getCache, setCache } from './storage';

export type Lang = 'en' | 'fil';

const en = {
  // status words
  'status.normal': 'Normal', 'status.warning': 'Warning', 'status.critical': 'Critical',
  // time
  'time.never': 'never', 'time.s': '{n} s ago', 'time.min': '{n} min ago', 'time.h': '{n} h ago', 'time.day': '1 day ago', 'time.days': '{n} days ago',
  'time.today': 'Today', 'time.months': 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
  // tabs
  'tab.dashboard': 'Dashboard', 'tab.history': 'History', 'tab.hotlines': 'Hotlines', 'tab.settings': 'Settings',
  // common
  'common.tryAgain': 'Try again', 'common.refresh': 'Refresh', 'common.noSensors': 'No sensors yet',
  'common.offlineTitle': 'No internet on this phone', 'common.serverDown': 'Server unavailable', 'common.serverProblem': 'Server problem',
  'common.showingFrom': ' Showing data from {ago}.', 'common.hotlines': 'Emergency hotlines',
  // api errors
  'err.offline': 'Your phone is not connected to the internet. Turn on mobile data or Wi-Fi.',
  'err.slow': 'The Smart Flood Watch server is taking too long to answer.',
  'err.down': 'The Smart Flood Watch server is not answering. It may be down or restarting.',
  'err.server': 'The server had a problem. Try again in a moment.',
  'err.session': 'Your session ended. Please sign in again.',
  // dashboard
  'dash.noSensorsBody': 'The admin has not added a water-level sensor. Readings appear here as soon as one reports.',
  'dash.now': 'Water level now', 'dash.lastKnown': 'Last known water level',
  'dash.meanCritical': 'At or above the Critical line. Follow your barangay’s instructions.',
  'dash.meanWarning': 'Above the Warning line, {n} cm below Critical. Get ready.',
  'dash.meanNormal': '{n} cm below the Warning line.',
  'dash.stale': 'Not updating. The level may have changed since {time}.',
  'dash.updated': 'Updated', 'dash.lastReading': 'Last reading',
  'dash.noReadings': 'No readings yet', 'dash.maintenance': '{code} is under maintenance.',
  'dash.notSent': '{code} has not sent a water level. This fills in when the ESP32 reports.',
  'dash.sensor': 'ESP32 sensor',
  'conn.online': 'Online', 'conn.offline': 'Offline', 'conn.waiting': 'Not connected', 'conn.maintenance': 'Maintenance', 'conn.unknown': 'Unknown',
  'dash.every': 'Reports every {n} s', 'dash.lastReport': 'Last report {ago}', 'dash.beingFixed': 'Being worked on', 'dash.never': 'Never reported',
  'dash.lines': 'Alert lines', 'dash.wallTop': 'Flood wall · top at {n} cm', 'dash.noReading': 'No reading yet',
  'dash.atTop': 'Water at the top of the wall', 'dash.belowTop': '{n} cm below the top',
  'dash.refreshes': 'Refreshes every 10 s', 'dash.last': ', last {time}',
  'dash.aid': 'A monitoring aid. Always follow official warnings from your barangay and DRRMO.',
  'dash.latestAlert': 'Latest alert', 'dash.noAlert': 'No Warning or Critical alert recorded for {code}.',
  'dash.recent': 'Recent readings', 'dash.seeHistory': 'See history', 'dash.recentFailed': 'Could not load recent readings.',
  'dash.noReadingsDot': 'No readings yet.',
  // sensor pills
  'pill.online': 'Sensor online', 'pill.unknown': 'Sensor status unknown', 'pill.offline': 'Sensor offline', 'pill.waiting': 'Not connected', 'pill.maintenance': 'Maintenance',
  // alerts rebuilt in the chosen language
  'alert.warning': '{code} reached {n} cm, at or above Warning ({line} cm)',
  'alert.critical': '{code} reached {n} cm, at or above Critical ({line} cm)',
  'alert.recovered': '{code} is back below Warning at {n} cm',
  'alert.offline': '{code} stopped reporting', 'alert.online': '{code} is reporting again',
  // history
  'hist.title': 'History', 'hist.noSensorsBody': 'History appears once a sensor is added and reports.',
  'hist.alerts': 'Alerts', 'hist.readings': 'Readings', 'hist.failed': 'Could not load the history',
  'hist.noAlerts': 'No Warning or Critical alerts', 'hist.noAlertsBody': '{code} has not reached the Warning line ({n} cm) in the stored history.',
  'hist.noReadingsBody': '{code} has not sent a reading yet.',
  'hist.footer': 'Philippine time. The server keeps readings for a limited number of days.',
  // hotlines
  'hot.subtitle': 'Tap a number to call. Works without internet.', 'hot.national': 'National emergency',
  'hot.nationalBody': 'Police, fire and ambulance, anywhere in the Philippines', 'hot.call911': 'Call 911',
  'hot.local': 'Local numbers', 'hot.loading': 'Loading the numbers…', 'hot.none': 'No local numbers yet. Call 911 in an emergency.',
  'hot.notSet': 'NUMBER NOT SET YET', 'hot.notSetTitle': 'Number not set yet',
  'hot.notSetBody': '{name} still has a placeholder number. Ask your barangay for the real one. For an emergency now, call 911.',
  'hot.close': 'Close', 'hot.cantCall': 'Cannot start a call', 'hot.dialYourself': 'Dial {number} for {name} from your phone app.',
  'hot.saved': 'Showing the numbers saved on this phone. Pull down to update.',
  'hot.unreachable': 'Could not reach the server. Pull down to try again.',
  'hot.kept': 'Numbers are kept up to date by your barangay.', 'hot.placeholders': ' Numbers marked NOT SET YET are placeholders.',
  'hot.callLabel': 'Call {name}, {number}', 'hot.notSetLabel': 'number not set yet',
  // settings
  'set.title': 'Settings', 'set.noAccount': 'No account needed', 'set.language': 'Language', 'set.languageBody': 'For the water levels, alerts and notifications',
  'set.server': 'Server', 'set.address': 'Address', 'set.status': 'Status', 'set.phoneOffline': 'This phone is offline', 'set.notAnswering': 'Not answering',
  'set.connected': 'Connected · checked {ago}', 'set.checking': 'Checking…', 'set.checkAgain': 'Check again',
  'set.about': 'About', 'set.version': 'Version {v}',
  'set.aboutBody': 'Shows the water level the flood wall sensors send to the barangay server. Readings can be late when a sensor or the internet is down, and the app does not replace official warnings. Always follow your barangay, DRRMO and PAGASA.',
  'set.forAdmins': 'For barangay admins', 'set.adminSignIn': 'Admin sign in', 'set.adminBody': 'Manage sensors, alert rules and admin accounts',
  // phone alerts
  'pa.title': 'Flood alerts on this phone', 'pa.on': 'Alerts are on', 'pa.off': 'Alerts are off',
  'pa.onBody': 'Shown while the app is open or in the background', 'pa.offBody': 'Turn on to be warned when the water rises',
  'pa.which': 'Which alerts', 'pa.both': 'Warning and Critical', 'pa.critOnly': 'Critical only',
  'pa.critOnlyBody': 'Only when the water reaches Critical.', 'pa.bothBody': 'Warning, Critical, back to normal, and when a sensor stops reporting.',
  'pa.loud': 'Loud alarm sound', 'pa.loudBody': 'A siren for Warning and Critical, even when the phone is on silent',
  'pa.note': 'The app checks for new alerts every 15 seconds while it runs. During a storm, keep it open or in the background instead of closing it.',
  'pa.blocked': 'Notifications blocked', 'pa.notHere': 'Not available here', 'pa.openSettings': 'Open phone settings',
  'pa.unsupported': 'Notifications work in the Android app, not in this browser preview.',
  'pa.denied': 'Notifications are blocked for Smart Flood Watch. Allow them in your phone settings to get flood alerts.',
  'pa.tapSettings': ' Tap to open settings.',
  // notifications
  'n.critical': 'CRITICAL flood level', 'n.warning': 'Flood warning', 'n.recovered': 'Back to normal', 'n.offline': 'Sensor offline', 'n.online': 'Sensor back online',
  'n.tailCritical': ' Follow your barangay’s instructions.', 'n.tailWarning': ' Get ready and watch for updates.',
  'n.channelAlarm': 'Flood alarm (loud)', 'n.channelAlarmBody': 'Warning and Critical water levels, played as an alarm',
  'n.channel': 'Flood alerts', 'n.channelBody': 'Back to normal and sensor status',
  // first-run prompt
  'pr.title': 'Get flood alerts on this phone',
  'pr.body': 'Your phone will sound an alarm and show a notification when the water at a flood wall reaches Warning or Critical while the app is running. No account needed.',
  'pr.p1': 'Warning and Critical water levels', 'pr.p2': 'A loud siren, even on silent', 'pr.p3': 'Keep the app open or in the background during a storm', 'pr.p4': 'Change it anytime in Settings',
  'pr.allow': 'Allow flood alerts', 'pr.later': 'Not now',
  // exit
  'ex.title': 'Leave Smart Flood Watch?',
  'ex.on': 'Closing the app stops flood alerts on this phone. During a storm, press Home instead to keep alerts coming.',
  'ex.off': 'Flood alerts are off on this phone. You can turn them on in Settings.',
  'ex.badgeOn': 'Alerts stop when you exit', 'ex.badgeOff': 'Alerts off', 'ex.stay': 'Stay', 'ex.exit': 'Exit app',
  // crashes and start-up
  'app.wrong': 'Something went wrong', 'app.wrongBody': 'This screen could not be shown. Restart it to load the latest data.', 'app.restart': 'Restart',
  'app.connecting': 'Connecting to the server…', 'app.signOut': 'Sign out',
} as const;

export type Key = keyof typeof en;

const fil: Record<Key, string> = {
  'status.normal': 'Normal', 'status.warning': 'Babala', 'status.critical': 'Kritikal',
  'time.never': 'hindi pa', 'time.s': '{n} seg ang nakalipas', 'time.min': '{n} min ang nakalipas', 'time.h': '{n} oras ang nakalipas', 'time.day': '1 araw ang nakalipas', 'time.days': '{n} araw ang nakalipas',
  'time.today': 'Ngayong araw', 'time.months': 'Ene,Peb,Mar,Abr,May,Hun,Hul,Ago,Set,Okt,Nob,Dis',
  'tab.dashboard': 'Dashboard', 'tab.history': 'Kasaysayan', 'tab.hotlines': 'Hotline', 'tab.settings': 'Setting',
  'common.tryAgain': 'Subukan muli', 'common.refresh': 'I-refresh', 'common.noSensors': 'Wala pang sensor',
  'common.offlineTitle': 'Walang internet ang teleponong ito', 'common.serverDown': 'Hindi sumasagot ang server', 'common.serverProblem': 'May problema ang server',
  'common.showingFrom': ' Ipinapakita ang datos mula {ago}.', 'common.hotlines': 'Mga emergency hotline',
  'err.offline': 'Hindi nakakonekta sa internet ang telepono mo. Buksan ang mobile data o Wi-Fi.',
  'err.slow': 'Matagal sumagot ang server ng Smart Flood Watch.',
  'err.down': 'Hindi sumasagot ang server ng Smart Flood Watch. Maaaring sira ito o nagre-restart.',
  'err.server': 'Nagkaproblema ang server. Subukan muli maya-maya.',
  'err.session': 'Natapos ang session mo. Mag-sign in muli.',
  'dash.noSensorsBody': 'Hindi pa nagdaragdag ang admin ng sensor ng tubig. Lalabas dito ang mga basa kapag may nag-ulat na.',
  'dash.now': 'Taas ng tubig ngayon', 'dash.lastKnown': 'Huling alam na taas ng tubig',
  'dash.meanCritical': 'Nasa o lampas na sa linyang Kritikal. Sundin ang utos ng inyong barangay.',
  'dash.meanWarning': 'Lampas na sa linyang Babala, {n} cm na lang bago Kritikal. Maghanda.',
  'dash.meanNormal': '{n} cm pa bago ang linyang Babala.',
  'dash.stale': 'Hindi nag-a-update. Maaaring nagbago na ang taas mula {time}.',
  'dash.updated': 'Na-update', 'dash.lastReading': 'Huling basa',
  'dash.noReadings': 'Wala pang basa', 'dash.maintenance': 'Inaayos ang {code}.',
  'dash.notSent': 'Hindi pa nagpapadala ng taas ng tubig ang {code}. Lalabas ito kapag nag-ulat na ang ESP32.',
  'dash.sensor': 'Sensor na ESP32',
  'conn.online': 'Online', 'conn.offline': 'Offline', 'conn.waiting': 'Hindi konektado', 'conn.maintenance': 'Inaayos', 'conn.unknown': 'Hindi tiyak',
  'dash.every': 'Nag-uulat bawat {n} seg', 'dash.lastReport': 'Huling ulat {ago}', 'dash.beingFixed': 'Inaayos', 'dash.never': 'Hindi pa nag-uulat',
  'dash.lines': 'Mga linya ng alerto', 'dash.wallTop': 'Flood wall · taas na {n} cm', 'dash.noReading': 'Wala pang basa',
  'dash.atTop': 'Nasa tuktok na ng pader ang tubig', 'dash.belowTop': '{n} cm pa bago ang tuktok',
  'dash.refreshes': 'Nagre-refresh bawat 10 seg', 'dash.last': ', huli {time}',
  'dash.aid': 'Gabay lamang sa pagbabantay. Laging sundin ang opisyal na babala ng inyong barangay at DRRMO.',
  'dash.latestAlert': 'Pinakabagong alerto', 'dash.noAlert': 'Walang naitalang alertong Babala o Kritikal para sa {code}.',
  'dash.recent': 'Mga huling basa', 'dash.seeHistory': 'Tingnan ang kasaysayan', 'dash.recentFailed': 'Hindi ma-load ang mga huling basa.',
  'dash.noReadingsDot': 'Wala pang basa.',
  'pill.online': 'Online ang sensor', 'pill.unknown': 'Hindi tiyak ang sensor', 'pill.offline': 'Offline ang sensor', 'pill.waiting': 'Hindi konektado', 'pill.maintenance': 'Inaayos',
  'alert.warning': 'Umabot sa {n} cm ang tubig sa {code}, lampas na sa Babala ({line} cm)',
  'alert.critical': 'Umabot sa {n} cm ang tubig sa {code}, lampas na sa Kritikal ({line} cm)',
  'alert.recovered': 'Bumaba na sa ilalim ng Babala ang tubig sa {code}, {n} cm',
  'alert.offline': 'Huminto sa pag-uulat ang {code}', 'alert.online': 'Nag-uulat na muli ang {code}',
  'hist.title': 'Kasaysayan', 'hist.noSensorsBody': 'Lalabas ang kasaysayan kapag may sensor nang nag-uulat.',
  'hist.alerts': 'Mga alerto', 'hist.readings': 'Mga basa', 'hist.failed': 'Hindi ma-load ang kasaysayan',
  'hist.noAlerts': 'Walang alertong Babala o Kritikal', 'hist.noAlertsBody': 'Hindi pa umaabot ang {code} sa linyang Babala ({n} cm) sa naitalang kasaysayan.',
  'hist.noReadingsBody': 'Hindi pa nagpapadala ng basa ang {code}.',
  'hist.footer': 'Oras sa Pilipinas. Itinatago ng server ang mga basa nang ilang araw lamang.',
  'hot.subtitle': 'I-tap ang numero para tumawag. Gumagana kahit walang internet.', 'hot.national': 'Pambansang emergency',
  'hot.nationalBody': 'Pulis, bumbero at ambulansya, saanman sa Pilipinas', 'hot.call911': 'Tumawag sa 911',
  'hot.local': 'Mga lokal na numero', 'hot.loading': 'Kinukuha ang mga numero…', 'hot.none': 'Wala pang lokal na numero. Tumawag sa 911 kung may emergency.',
  'hot.notSet': 'WALA PANG NUMERO', 'hot.notSetTitle': 'Wala pang numero',
  'hot.notSetBody': 'Pansamantalang numero pa lang ang nakalagay sa {name}. Itanong sa inyong barangay ang tunay na numero. Kung may emergency ngayon, tumawag sa 911.',
  'hot.close': 'Isara', 'hot.cantCall': 'Hindi makatawag', 'hot.dialYourself': 'I-dial ang {number} para sa {name} sa phone app mo.',
  'hot.saved': 'Ipinapakita ang mga numerong naka-save sa teleponong ito. Hilahin pababa para i-update.',
  'hot.unreachable': 'Hindi maabot ang server. Hilahin pababa para subukan muli.',
  'hot.kept': 'Ang inyong barangay ang nag-a-update ng mga numero.', 'hot.placeholders': ' Pansamantala pa ang mga numerong may markang WALA PANG NUMERO.',
  'hot.callLabel': 'Tawagan ang {name}, {number}', 'hot.notSetLabel': 'wala pang numero',
  'set.title': 'Setting', 'set.noAccount': 'Hindi kailangan ng account', 'set.language': 'Wika', 'set.languageBody': 'Para sa taas ng tubig, mga alerto at notification',
  'set.server': 'Server', 'set.address': 'Address', 'set.status': 'Kalagayan', 'set.phoneOffline': 'Offline ang teleponong ito', 'set.notAnswering': 'Hindi sumasagot',
  'set.connected': 'Konektado · sinuri {ago}', 'set.checking': 'Sinusuri…', 'set.checkAgain': 'Suriin muli',
  'set.about': 'Tungkol sa app', 'set.version': 'Bersyon {v}',
  'set.aboutBody': 'Ipinapakita ang taas ng tubig na ipinapadala ng mga sensor sa flood wall sa server ng barangay. Maaaring maantala ang mga basa kapag sira ang sensor o walang internet, at hindi kapalit ng opisyal na babala ang app na ito. Laging sundin ang inyong barangay, DRRMO at PAGASA.',
  'set.forAdmins': 'Para sa mga admin ng barangay', 'set.adminSignIn': 'Pag-sign in ng admin', 'set.adminBody': 'Pamahalaan ang mga sensor, patakaran ng alerto at mga admin account',
  'pa.title': 'Mga alerto ng baha sa teleponong ito', 'pa.on': 'Naka-on ang mga alerto', 'pa.off': 'Naka-off ang mga alerto',
  'pa.onBody': 'Lumalabas habang bukas ang app o nasa background', 'pa.offBody': 'I-on para mabalaan kapag tumataas ang tubig',
  'pa.which': 'Aling mga alerto', 'pa.both': 'Babala at Kritikal', 'pa.critOnly': 'Kritikal lang',
  'pa.critOnlyBody': 'Kapag umabot lang sa Kritikal ang tubig.', 'pa.bothBody': 'Babala, Kritikal, pagbalik sa normal, at kapag huminto sa pag-uulat ang sensor.',
  'pa.loud': 'Malakas na alarma', 'pa.loudBody': 'Sirena para sa Babala at Kritikal, kahit naka-silent ang telepono',
  'pa.note': 'Sinusuri ng app ang mga bagong alerto bawat 15 segundo habang tumatakbo ito. Kapag may bagyo, iwanang bukas o nasa background ang app sa halip na isara.',
  'pa.blocked': 'Naka-block ang mga notification', 'pa.notHere': 'Hindi magagamit dito', 'pa.openSettings': 'Buksan ang setting ng telepono',
  'pa.unsupported': 'Gumagana ang mga notification sa Android app, hindi sa browser preview na ito.',
  'pa.denied': 'Naka-block ang mga notification para sa Smart Flood Watch. Payagan ang mga ito sa setting ng telepono para makatanggap ng alerto ng baha.',
  'pa.tapSettings': ' I-tap para buksan ang setting.',
  'n.critical': 'KRITIKAL na taas ng baha', 'n.warning': 'Babala sa baha', 'n.recovered': 'Balik na sa normal', 'n.offline': 'Offline ang sensor', 'n.online': 'Online na muli ang sensor',
  'n.tailCritical': ' Sundin ang utos ng inyong barangay.', 'n.tailWarning': ' Maghanda at abangan ang mga update.',
  'n.channelAlarm': 'Alarma sa baha (malakas)', 'n.channelAlarmBody': 'Babala at Kritikal na taas ng tubig, tumutunog na parang alarma',
  'n.channel': 'Mga alerto ng baha', 'n.channelBody': 'Pagbalik sa normal at kalagayan ng sensor',
  'pr.title': 'Makatanggap ng alerto ng baha sa teleponong ito',
  'pr.body': 'Tutunog ang alarma at lalabas ang notification sa telepono mo kapag umabot sa Babala o Kritikal ang tubig sa flood wall habang tumatakbo ang app. Hindi kailangan ng account.',
  'pr.p1': 'Babala at Kritikal na taas ng tubig', 'pr.p2': 'Malakas na sirena, kahit naka-silent', 'pr.p3': 'Iwanang bukas o nasa background ang app kapag may bagyo', 'pr.p4': 'Mababago ito anumang oras sa Setting',
  'pr.allow': 'Payagan ang mga alerto', 'pr.later': 'Mamaya na',
  'ex.title': 'Lumabas sa Smart Flood Watch?',
  'ex.on': 'Kapag isinara ang app, titigil ang mga alerto ng baha sa teleponong ito. Kapag may bagyo, pindutin na lang ang Home para tuloy ang mga alerto.',
  'ex.off': 'Naka-off ang mga alerto ng baha sa teleponong ito. Maaari mo itong i-on sa Setting.',
  'ex.badgeOn': 'Titigil ang alerto kapag lumabas', 'ex.badgeOff': 'Naka-off ang alerto', 'ex.stay': 'Manatili', 'ex.exit': 'Lumabas',
  'app.wrong': 'May nangyaring mali', 'app.wrongBody': 'Hindi maipakita ang screen na ito. I-restart para makuha ang pinakabagong datos.', 'app.restart': 'I-restart',
  'app.connecting': 'Kumokonekta sa server…', 'app.signOut': 'Mag-sign out',
};

const DICT: Record<Lang, Record<Key, string>> = { en, fil };
let current: Lang = 'en';
const KEY = 'lang';

/** The text for `key` in the current language, with {name} placeholders filled in. */
export function t(key: Key, vars?: Record<string, string | number>) {
  let s = DICT[current][key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
export const currentLang = () => current;

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang: () => {} });
export const useLang = () => useContext(LangContext);

/** Loads the saved language before drawing, and redraws everything when it changes. */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang | null>(null);
  useEffect(() => { getCache<Lang>(KEY).then((l) => { current = l === 'fil' ? 'fil' : 'en'; setLangState(current); }); }, []);
  const setLang = (l: Lang) => { current = l; setLangState(l); setCache(KEY, l); };
  if (!lang) return null;
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <View key={lang} style={{ flex: 1 }}>{children}</View>
    </LangContext.Provider>
  );
}

/** An alert's message in the current language. The server writes English; Filipino is rebuilt from the alert's data. */
export function alertText(a: { kind: string; message: string; level_cm: number | null }, d?: { code: string; warning_cm: number; critical_cm: number } | null) {
  if (current === 'en') return a.message;
  const code = d?.code ?? a.message.split(' ')[0] ?? '';
  const n = a.level_cm == null ? '—' : String(Math.round(a.level_cm));
  if (a.kind === 'warning') return t('alert.warning', { code, n, line: d ? Math.round(d.warning_cm) : '—' });
  if (a.kind === 'critical') return t('alert.critical', { code, n, line: d ? Math.round(d.critical_cm) : '—' });
  if (a.kind === 'recovered') return t('alert.recovered', { code, n });
  if (a.kind === 'offline') return t('alert.offline', { code });
  if (a.kind === 'online') return t('alert.online', { code });
  return a.message;
}
